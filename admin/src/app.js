import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ADMIN_DIR } from './config.js';
import { verifyLogin } from './password.js';
import { createSessions, createLoginLimiter, sameOrigin, clientIp, securityHeaders } from './security.js';
import { createContentService, SECTIONS } from './content.js';
import { IMAGE_NAME_RE } from './validate.js';
import { IMAGE_DIRS, MAX_UPLOAD_BYTES, sniffImage, makeFileName, createPendingUploads, contentTypeFor } from './images.js';
import { ConflictError, RepoError } from './repo/errors.js';

const PUBLIC_DIR = path.join(ADMIN_DIR, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

/** 啟動時把 public/ 讀進記憶體（檔案很少），避免任何路徑穿越問題 */
function loadPublicFiles() {
  const files = new Map();
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(abs);
      else {
        const rel = '/' + path.relative(PUBLIC_DIR, abs).split(path.sep).join('/');
        const body = fs.readFileSync(abs);
        files.set(rel, {
          body,
          type: TYPES[path.extname(ent.name)] || 'application/octet-stream',
          etag: `"${createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`,
        });
      }
    }
  };
  walk(PUBLIC_DIR);
  return files;
}

export function createApp({ config, repo }) {
  const app = new Hono();
  const sessions = createSessions(config);
  const limiter = createLoginLimiter();
  const pending = createPendingUploads();
  const content = createContentService({ repo, pending, siteUrl: config.siteUrl });
  const files = loadPublicFiles();

  const sendFile = (c, rel, extraHeaders = {}) => {
    const f = files.get(rel);
    if (!f) return c.notFound();
    if (c.req.header('if-none-match') === f.etag) return c.body(null, 304, { ETag: f.etag });
    return c.body(f.body, 200, { 'Content-Type': f.type, ETag: f.etag, 'Cache-Control': 'no-cache', ...extraHeaders });
  };

  app.use('*', securityHeaders());

  app.onError((err, c) => {
    if (err instanceof ConflictError) return c.json({ error: err.message, conflict: true }, 409);
    if (err instanceof RepoError) {
      console.error('[repo]', err.status || '', err.message, err.detail || '');
      return c.json({ error: err.message }, 502);
    }
    console.error(err);
    return c.json({ error: '伺服器發生錯誤，請稍後再試' }, 500);
  });

  // ── 公開路由 ──────────────────────────────────────────
  app.get('/healthz', (c) => c.text('ok'));
  app.get('/robots.txt', (c) => c.text('User-agent: *\nDisallow: /\n'));
  for (const rel of files.keys()) {
    if (rel.startsWith('/assets/')) app.get(rel, (c) => sendFile(c, rel));
  }

  app.get('/login', (c) => (sessions.current(c) ? c.redirect('/') : sendFile(c, '/login.html')));

  app.post('/login', bodyLimit({ maxSize: 4096, onError: (c) => c.json({ error: '資料太大' }, 413) }), async (c) => {
    if (!sameOrigin(c)) return c.json({ error: '請從後台登入頁登入' }, 403);
    const ip = clientIp(c);
    const blocked = limiter.attempt(ip);
    if (blocked) {
      const msg = blocked.global ? '登入失敗次數太多，登入暫時關閉' : '登入失敗次數太多';
      if (blocked.global) console.warn(`[login] 全域登入失敗次數已達上限，暫停登入 ${blocked.wait} 分鐘`);
      return c.json({ error: `${msg}，請 ${blocked.wait} 分鐘後再試` }, 429);
    }
    let body = {};
    try {
      body = (await c.req.json()) || {};
    } catch {}
    const str = (v) => (typeof v === 'string' ? v : '');
    const ok = await verifyLogin(config, str(body.username), str(body.password));
    if (!ok) {
      await new Promise((r) => setTimeout(r, 600 + Math.random() * 600));
      return c.json({ error: '帳號或密碼不正確' }, 401);
    }
    limiter.success(ip);
    sessions.issue(c);
    return c.json({ ok: true });
  });

  app.post('/logout', (c) => {
    if (!sameOrigin(c)) return c.json({ error: '不允許的請求來源' }, 403);
    sessions.clear(c);
    return c.json({ ok: true });
  });

  if (repo.kind === 'mock') {
    // 假前台：讓本機也能測「發布狀態」
    app.get('/__mock-site/version.json', (c) =>
      c.json({ commit: repo.deployedCommit(), builtAt: new Date().toISOString() }),
    );
  }

  // ── 以下需要登入 ──────────────────────────────────────
  const requireAuth = async (c, next) => {
    if (!sessions.current(c)) {
      if (c.req.path.startsWith('/api/') || c.req.method !== 'GET') return c.json({ error: '登入已過期，請重新登入', auth: true }, 401);
      return c.redirect('/login');
    }
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD' && !sameOrigin(c)) {
      return c.json({ error: '不允許的請求來源' }, 403);
    }
    await next();
  };
  app.use('/api/*', requireAuth);
  app.use('/img/*', requireAuth);

  app.get('/', requireAuth, (c) => sendFile(c, '/app.html'));

  app.get('/api/me', (c) => c.json({ username: config.username, mock: repo.kind === 'mock', repo: config.repo, branch: config.branch }));

  app.get('/api/status', async (c) => c.json(await content.status()));

  const section = (c) => {
    const name = c.req.param('name');
    return Object.hasOwn(SECTIONS, name) ? name : null;
  };

  app.get('/api/content/:name', async (c) => {
    const name = section(c);
    if (!name) return c.json({ error: '沒有這個項目' }, 404);
    return c.json(await content.load(name));
  });

  app.put(
    '/api/content/:name',
    bodyLimit({ maxSize: 512 * 1024, onError: (c) => c.json({ error: '資料太大' }, 413) }),
    async (c) => {
      const name = section(c);
      if (!name) return c.json({ error: '沒有這個項目' }, 404);
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: '資料格式錯誤' }, 400);
      }
      const sha = typeof body?.sha === 'string' && /^[0-9a-f]{40}$/.test(body.sha) ? body.sha : null;
      const result = await content.save(name, body?.data, sha);
      if (!result.ok) {
        const n = result.errors.length;
        return c.json({ error: n === 1 ? result.errors[0].message : `有 ${n} 個地方需要修正`, errors: result.errors }, 422);
      }
      return c.json(result);
    },
  );

  app.post(
    '/api/upload',
    bodyLimit({
      maxSize: MAX_UPLOAD_BYTES,
      // 還沒收完就拒絕：告訴瀏覽器這條連線不要再用
      onError: (c) => c.json({ error: '照片太大了（上限 6MB）' }, 413, { Connection: 'close' }),
    }),
    async (c) => {
      // 先把（已限制大小的）內容讀完再檢查，避免連線被提前關閉
      const buf = Buffer.from(await c.req.arrayBuffer());
      const kind = c.req.query('kind');
      if (!Object.hasOwn(IMAGE_DIRS, kind)) return c.json({ error: '上傳類型不正確' }, 400);
      if (buf.length > MAX_UPLOAD_BYTES) return c.json({ error: '照片太大了（上限 6MB）' }, 413);
      const img = sniffImage(buf);
      if (!img) return c.json({ error: '只能上傳 JPG、PNG 或 WebP 照片' }, 415);
      const snap = await content.snapshot();
      const existing = content.imagesIn(snap, kind);
      const name = makeFileName(kind, c.req.query('hint'), img.ext, (n) => existing.has(n) || pending.has(kind, n));
      const sha = await repo.createBlob(buf);
      pending.add(kind, name, sha, buf.length);
      return c.json({ ok: true, image: name, url: `/img/${kind}/${name}?v=${sha.slice(0, 12)}`, size: buf.length });
    },
  );

  // 照片一律經由後台轉送（需要登入），GitHub token 不會出現在瀏覽器
  app.get('/img/:kind/:name', async (c) => {
    const kind = c.req.param('kind');
    const name = c.req.param('name');
    if (!Object.hasOwn(IMAGE_DIRS, kind) || !IMAGE_NAME_RE.test(name)) return c.notFound();
    const snap = await content.snapshotCached();
    const sha = snap.files.get(`${IMAGE_DIRS[kind]}/${name}`) || pending.get(kind, name)?.sha;
    if (!sha) return c.notFound();
    const etag = `"${sha}"`;
    const headers = { ETag: etag, 'Cache-Control': 'private, max-age=86400', 'Content-Type': contentTypeFor(name) };
    if (c.req.header('if-none-match') === etag) return c.body(null, 304, headers);
    return c.body(await repo.getBlob(sha), 200, headers);
  });

  app.get('/api/history', async (c) => c.json({ commits: await content.history(40) }));

  app.post('/api/restore', bodyLimit({ maxSize: 4096 }), async (c) => {
    let body = {};
    try {
      body = (await c.req.json()) || {};
    } catch {}
    if (typeof body.sha !== 'string' || !/^[0-9a-f]{40}$/.test(body.sha) || !['at', 'before'].includes(body.mode)) {
      return c.json({ error: '還原參數不正確' }, 400);
    }
    const r = await content.restore(body.sha, body.mode);
    return r.ok ? c.json(r) : c.json({ error: r.error }, 422);
  });

  app.notFound((c) => (c.req.path.startsWith('/api/') ? c.json({ error: '找不到' }, 404) : c.text('Not found', 404)));
  return app;
}

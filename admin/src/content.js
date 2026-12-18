// 讀取／儲存／還原內容。每次存檔都以 GitHub 上最新的 commit 為基礎，
// JSON 與新增／刪除的照片在同一個 commit 裡完成。
import { validators } from './validate.js';
import { IMAGE_DIRS } from './images.js';
import { ConflictError, RepoError } from './repo/errors.js';

export const SECTIONS = {
  courses: { label: '課程' },
  products: { label: '主打商品' },
  works: { label: '作品牆' },
  contact: { label: '聯絡資訊' },
  booking: { label: '預約須知' },
  studio: { label: '理念與合作' },
};
export const SECTION_NAMES = Object.keys(SECTIONS);
/** 只有這六個檔案能被寫入；路徑一律由伺服器組出來 */
export const jsonPath = (name) => {
  if (!Object.hasOwn(SECTIONS, name)) throw new Error(`unknown section ${name}`);
  return `src/data/content/${name}.json`;
};
export const CONTENT_PATHS = ['src/data/content', IMAGE_DIRS.works, IMAGE_DIRS.products];
const TRAILER = 'Edited-via: admin';

export const imageUrl = (kind, name, sha) => `/img/${kind}/${encodeURIComponent(name)}${sha ? `?v=${sha.slice(0, 12)}` : ''}`;

const serialize = (data) => `${JSON.stringify(data, null, 2)}\n`;

function taipeiTime(iso) {
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

export function createContentService({ repo, pending, siteUrl }) {
  // 同一個後台程序內的存檔依序進行
  let chain = Promise.resolve();
  const serial = (fn) => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => {});
    return run;
  };

  let headCache = null;
  /** 這個程序最後一次寫入的 commit。GitHub 剛更新完 ref 後，讀取有時還會拿到舊的 sha */
  let lastWrite = null;
  async function latestHead() {
    const head = await repo.getHead();
    if (lastWrite && head !== lastWrite.sha && Date.now() - lastWrite.at < 60_000) {
      // 讀到的 head 比自己剛寫入的還舊 → 是 GitHub 的延遲，用自己寫入的那個
      try {
        if ((await repo.compare(head, lastWrite.sha)) === 'ahead') return lastWrite.sha;
      } catch {}
    }
    return head;
  }
  const wrote = (sha) => {
    lastWrite = { sha, at: Date.now() };
    statusCache = null;
    headCache = null;
  };

  /** 照片轉送用：10 秒內重複使用最新 commit，避免每張圖都問一次 GitHub */
  async function snapshotCached() {
    if (!headCache || Date.now() - headCache.at > 10_000) headCache = { at: Date.now(), sha: await latestHead() };
    return snapshot(headCache.sha);
  }

  async function snapshot(commitSha) {
    const head = commitSha || (await latestHead());
    if (!commitSha) headCache = { at: Date.now(), sha: head };
    const t = await repo.getTree(head);
    return { head, ...t };
  }

  async function readJson(snap, name) {
    const sha = snap.files.get(jsonPath(name));
    if (!sha) throw new RepoError(`repo 裡找不到 ${jsonPath(name)}`, { status: 404 });
    const buf = await repo.getBlob(sha);
    return { data: JSON.parse(buf.toString('utf8')), sha };
  }

  const imagesIn = (snap, kind) => {
    const prefix = `${IMAGE_DIRS[kind]}/`;
    const out = new Map();
    for (const [p, sha] of snap.files) if (p.startsWith(prefix) && !p.slice(prefix.length).includes('/')) out.set(p.slice(prefix.length), sha);
    return out;
  };

  const courseRefs = (courses) => {
    const refs = new Map(); // work image → [course names]
    for (const g of courses) for (const c of g.items || []) if (c.work) refs.set(c.work, [...(refs.get(c.work) || []), c.name]);
    return refs;
  };

  // ── 讀取 ───────────────────────────────────────────────
  async function load(name) {
    const snap = await snapshot();
    const { data, sha } = await readJson(snap, name);
    const res = { data, sha, head: snap.head };
    if (name === 'works' || name === 'products') {
      const files = imagesIn(snap, name);
      res.images = Object.fromEntries([...files].map(([n, s]) => [n, imageUrl(name, n, s)]));
    }
    if (name === 'works') {
      const courses = (await readJson(snap, 'courses')).data;
      res.usedBy = Object.fromEntries(courseRefs(courses));
    }
    if (name === 'courses') {
      const works = (await readJson(snap, 'works')).data;
      const files = imagesIn(snap, 'works');
      res.works = works.map((w) => ({ image: w.image, title: w.title, url: imageUrl('works', w.image, files.get(w.image)) }));
    }
    return res;
  }

  // ── 儲存 ───────────────────────────────────────────────
  /**
   * branch 在讀取之後被別的 commit（例如工程師推了程式碼）往前推進時，GitHub 會拒絕更新 ref。
   * 這時用最新的 commit 重新做一次：若這個 JSON 本身沒被別人改過就能直接存，改過則照樣回報衝突。
   */
  async function retryOnMovedHead(fn) {
    for (let i = 0; ; i++) {
      try {
        return await fn();
      } catch (e) {
        if (!(e instanceof ConflictError) || !e.headMoved || i >= 2) throw e;
        headCache = null;
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
  }

  function save(name, input, baseSha) {
    return serial(() => retryOnMovedHead(() => saveOnce(name, input, baseSha)));
  }

  async function saveOnce(name, input, baseSha) {
    const snap = await snapshot();
    const current = await readJson(snap, name);
    if (!baseSha || current.sha !== baseSha) throw new ConflictError();

    const ctx = {};
    const kind = name === 'works' || name === 'products' ? name : null;
    let existing;
    if (kind) {
      existing = imagesIn(snap, kind);
      ctx.imageExists = (n) => existing.has(n) || pending.has(kind, n);
    }
    if (name === 'courses') {
      ctx.workImages = new Set((await readJson(snap, 'works')).data.map((w) => w.image));
    }
    const { data, errors } = validators[name](input, ctx);

    const changes = [];
    let added = [];
    let removed = [];
    if (kind && !errors.length) {
      const oldImages = new Set(current.data.map((x) => x.image));
      const newImages = new Set(data.map((x) => x.image));
      added = [...newImages].filter((n) => !existing.has(n));
      removed = [...oldImages].filter((n) => !newImages.has(n));
      if (kind === 'works') {
        const refs = courseRefs((await readJson(snap, 'courses')).data);
        for (const n of removed) {
          if (refs.has(n)) {
            const title = current.data.find((w) => w.image === n)?.title || n;
            errors.push({
              path: [],
              message: `「${title}」是課程「${refs.get(n).join('、')}」的成品照，不能刪除。請先到「課程」把成品照換掉，再回來刪除。`,
            });
          }
        }
      }
      for (const n of added) {
        const up = pending.get(kind, n);
        if (!up) errors.push({ path: [], message: `照片 ${n} 已失效，請重新上傳` });
        else changes.push({ path: `${IMAGE_DIRS[kind]}/${n}`, sha: up.sha });
      }
      for (const n of removed) if (existing.has(n)) changes.push({ path: `${IMAGE_DIRS[kind]}/${n}`, sha: null });
    }
    if (errors.length) return { ok: false, errors };

    const text = serialize(data);
    const before = (await repo.getBlob(current.sha)).toString('utf8');
    if (text !== before) {
      changes.unshift({ path: jsonPath(name), sha: await repo.createBlob(Buffer.from(text, 'utf8')) });
    }
    if (!changes.length) return { ok: true, unchanged: true, sha: current.sha, head: snap.head, data };

    const detail = [added.length && `新增 ${added.length} 張照片`, removed.length && `移除 ${removed.length} 張照片`]
      .filter(Boolean)
      .join('、');
    const message = `後台：更新${SECTIONS[name].label}${detail ? `（${detail}）` : ''}\n\n${TRAILER}`;
    const commit = await repo.commitChanges({ headSha: snap.head, treeSha: snap.treeSha, changes, message });
    wrote(commit);
    if (kind) for (const n of added) pending.remove(kind, n);
    const jsonChange = changes.find((c) => c.path === jsonPath(name));
    return { ok: true, commit, sha: jsonChange ? jsonChange.sha : current.sha, head: commit, data };
  }

  // ── 修改紀錄與還原 ───────────────────────────────────────
  async function history(limit = 30) {
    const commits = await repo.listCommits(CONTENT_PATHS, limit);
    return commits.map((c) => {
      const lines = c.message.split('\n');
      return {
        sha: c.sha,
        short: c.sha.slice(0, 7),
        title: lines[0],
        viaAdmin: c.message.includes(TRAILER),
        date: c.date,
        time: taipeiTime(c.date),
        hasParent: !!c.parent,
      };
    });
  }

  /** mode 'at'：還原成這個 commit 之後的樣子；'before'：還原成這個 commit 之前的樣子 */
  function restore(sha, mode) {
    return serial(() => retryOnMovedHead(async () => {
      const commit = await repo.getCommit(sha);
      const targetSha = mode === 'before' ? commit.parent : commit.sha;
      if (!targetSha) return { ok: false, error: '這已經是最早的版本，無法再往前還原' };
      const target = await snapshot(targetSha);
      const head = await snapshot();

      for (const n of SECTION_NAMES) {
        if (!target.files.has(jsonPath(n))) return { ok: false, error: '這個版本太舊（當時還沒有後台的資料格式），無法還原' };
      }
      // 還原前先確認那個版本的資料本身是有效的
      const workImgs = imagesIn(target, 'works');
      const prodImgs = imagesIn(target, 'products');
      const data = {};
      for (const n of SECTION_NAMES) data[n] = (await readJson(target, n)).data;
      const ctxFor = {
        works: { imageExists: (x) => workImgs.has(x) },
        products: { imageExists: (x) => prodImgs.has(x) },
        courses: { workImages: new Set(Array.isArray(data.works) ? data.works.map((w) => w.image) : []) },
      };
      for (const n of SECTION_NAMES) {
        if (validators[n](data[n], ctxFor[n] || {}).errors.length) {
          return { ok: false, error: `這個版本的「${SECTIONS[n].label}」資料不完整，無法還原` };
        }
      }

      const changes = [];
      const inScope = (p) => p.startsWith('src/data/content/') || CONTENT_PATHS.slice(1).some((d) => p.startsWith(d + '/'));
      for (const [p, s] of target.files) if (inScope(p) && head.files.get(p) !== s) changes.push({ path: p, sha: s });
      for (const p of head.files.keys()) if (inScope(p) && !target.files.has(p)) changes.push({ path: p, sha: null });
      if (!changes.length) return { ok: true, unchanged: true };

      const when = taipeiTime((await repo.getCommit(targetSha)).date);
      const message = `後台：還原內容到 ${when} 的版本（${targetSha.slice(0, 7)}）\n\nRestored-from: ${targetSha}\n${TRAILER}`;
      const newSha = await repo.commitChanges({ headSha: head.head, treeSha: head.treeSha, changes, message });
      wrote(newSha);
      return { ok: true, commit: newSha, changed: changes.length };
    }));
  }

  // ── 發布狀態 ───────────────────────────────────────────
  let statusCache = null;
  async function status() {
    if (statusCache && Date.now() - statusCache.at < 8_000) return statusCache.value;
    const [latest] = await repo.listCommits(CONTENT_PATHS, 1);
    let site = null;
    try {
      const r = await fetch(`${siteUrl}/version.json`, { signal: AbortSignal.timeout(8_000), cache: 'no-store' });
      if (r.ok) site = await r.json();
    } catch {}
    let state = 'unknown';
    if (latest && site && typeof site.commit === 'string' && /^[0-9a-f]{7,40}$/.test(site.commit)) {
      try {
        const rel = await repo.compare(site.commit, latest.sha);
        state = rel === 'ahead' ? 'pending' : rel === 'identical' || rel === 'behind' ? 'live' : 'unknown';
      } catch {
        state = 'unknown';
      }
    }
    const value = {
      state,
      siteUrl: siteUrl.includes('/__mock-site') ? null : siteUrl,
      latest: latest && {
        short: latest.sha.slice(0, 7),
        title: latest.message.split('\n')[0],
        time: taipeiTime(latest.date),
        minutesAgo: Math.floor((Date.now() - Date.parse(latest.date)) / 60_000),
      },
      site: site && { commit: typeof site.commit === 'string' ? site.commit.slice(0, 7) : null, builtAt: site.builtAt || null },
    };
    statusCache = { at: Date.now(), value };
    return value;
  }

  return { load, save, history, restore, status, snapshot, snapshotCached, imagesIn };
}

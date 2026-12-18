// 端對端測試：用 mock 模式（暫存資料夾當假 GitHub）啟動後台，透過 HTTP 走一遍主要流程。
// 執行：npm test（不需要 GitHub token，不會改到專案檔案）
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../src/password.js';
import { createLoginLimiter, clientIp } from '../src/security.js';
import { sniffImage, createPendingUploads } from '../src/images.js';
import { createMockRepo } from '../src/repo/mock.js';
import { createContentService } from '../src/content.js';

const ADMIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ADMIN, '..');
const mockDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atticart-mock-'));
const PORT = 18787 + Math.floor(Math.random() * 1000);
const BASE = `http://localhost:${PORT}`;
const PASSWORD = 'correct horse battery';

const server = spawn(process.execPath, ['server.js'], {
  cwd: ADMIN,
  env: {
    ...process.env,
    ADMIN_USERNAME: 'atticart',
    ADMIN_PASSWORD_HASH: await hashPassword(PASSWORD),
    SESSION_SECRET: 'x'.repeat(40),
    GITHUB_MOCK_DIR: mockDir,
    MOCK_DEPLOY_DELAY_MS: '3000',
    PORT: String(PORT),
    RAILWAY_ENVIRONMENT: '',
    RAILWAY_PROJECT_ID: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

let cookie = '';
async function req(method, url, { body, raw, headers = {}, origin = BASE, auth = true } = {}) {
  const h = { ...headers };
  if (origin) h.Origin = origin;
  if (auth && cookie) h.Cookie = cookie;
  if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
  const res = await fetch(BASE + url, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined), redirect: 'manual' });
  const sc = res.headers.get('set-cookie');
  if (sc && auth) cookie = sc.split(';')[0];
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, json, text, headers: res.headers };
}
const worktree = (p) => path.join(mockDir, 'worktree', p);
const readWT = (p) => JSON.parse(fs.readFileSync(worktree(p), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 產生真正可解碼的 PNG（RGB 漸層） */
function makePng(w, hgt) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(hgt, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 3 + 1) * hgt);
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) raw.set([x * 6, y * 8, 128], y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push(['PASS', name]);
  } catch (e) {
    results.push(['FAIL', name, e]);
  }
}

try {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${BASE}/healthz`)).ok) break;
    } catch {}
    await sleep(100);
  }

  await test('healthz 與安全標頭', async () => {
    const r = await req('GET', '/healthz', { auth: false });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  });

  await test('未登入：API 401、頁面導向登入、照片不能看', async () => {
    assert.equal((await req('GET', '/api/content/courses', { auth: false })).status, 401);
    const r = await req('GET', '/', { auth: false });
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('location'), '/login');
    assert.equal((await req('GET', '/img/works/forest-wreath.jpg', { auth: false })).status, 302);
  });

  await test('登入：密碼錯誤 401、跨站 403、連續失敗 429', async () => {
    const ip = { 'X-Forwarded-For': '203.0.113.9, 10.0.0.1' };
    assert.equal((await req('POST', '/login', { body: { username: 'atticart', password: 'nope' }, headers: ip, auth: false })).status, 401);
    assert.equal((await req('POST', '/login', { body: { username: 'atticart', password: PASSWORD }, origin: 'https://evil.example', auth: false })).status, 403);
    for (let i = 0; i < 4; i++) await req('POST', '/login', { body: { username: 'x', password: 'y' }, headers: ip, auth: false });
    const r = await req('POST', '/login', { body: { username: 'atticart', password: PASSWORD }, headers: ip, auth: false });
    assert.equal(r.status, 429, '第 6 次（即使密碼正確）應被擋');
  });

  await test('登入成功，cookie 為 HttpOnly + SameSite=Strict', async () => {
    const r = await req('POST', '/login', { body: { username: 'atticart', password: PASSWORD } });
    assert.equal(r.status, 200);
    const sc = r.headers.get('set-cookie');
    assert.match(sc, /HttpOnly/i);
    assert.match(sc, /SameSite=Strict/i);
    assert.equal((await req('GET', '/api/me')).status, 200);
  });

  await test('竄改 cookie 無效（含 base64url 填充位元）', async () => {
    const saved = cookie;
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    // 改內容的第一個字
    cookie = saved.replace(/=(.)/, (_, ch) => `=${ch === 'e' ? 'f' : 'e'}`);
    assert.equal((await req('GET', '/api/me')).status, 401);
    // 只改簽章最後一個字的填充位元：解碼後 bytes 相同，仍必須被拒絕
    cookie = saved.replace(/.$/, (ch) => B64[B64.indexOf(ch) ^ 1]);
    assert.equal((await req('GET', '/api/me')).status, 401);
    cookie = saved;
    assert.equal((await req('GET', '/api/me')).status, 200);
  });

  await test('登入限流：偽造 X-Forwarded-For 第一段輪替 IP 無法繞過', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await req('POST', '/login', { body: { username: 'x', password: 'y' }, headers: { 'X-Forwarded-For': `198.51.100.${i}, 10.0.0.2` }, auth: false });
      assert.equal(r.status, 401);
    }
    const r = await req('POST', '/login', { body: { username: 'x', password: 'y' }, headers: { 'X-Forwarded-For': '198.51.100.99, 10.0.0.2' }, auth: false });
    assert.equal(r.status, 429);
  });

  await test('同源檢查接受 proxy 的 X-Forwarded-Host', async () => {
    const r = await req('POST', '/logout', { origin: 'https://admin.example.tw', headers: { 'X-Forwarded-Host': 'admin.example.tw' }, auth: false });
    assert.equal(r.status, 200);
    const bad = await req('POST', '/logout', { origin: 'https://evil.example', headers: { 'X-Forwarded-Host': 'admin.example.tw' }, auth: false });
    assert.equal(bad.status, 403);
  });

  await test('CSRF：沒有 Origin 或外站 Origin 的修改請求被擋', async () => {
    const { json } = await req('GET', '/api/content/booking');
    assert.equal((await req('PUT', '/api/content/booking', { body: { data: json.data, sha: json.sha }, origin: null })).status, 403);
    assert.equal((await req('PUT', '/api/content/booking', { body: { data: json.data, sha: json.sha }, origin: 'https://evil.example' })).status, 403);
  });

  let coursesSha;
  await test('編輯課程價格 → 一個 commit，訊息有中文與 Edited-via trailer', async () => {
    const { json } = await req('GET', '/api/content/courses');
    coursesSha = json.sha;
    assert.ok(json.works.length > 0, '課程頁要附作品清單');
    json.data[0].items[0].price = 'NT$1,350';
    const r = await req('PUT', '/api/content/courses', { body: { data: json.data, sha: json.sha } });
    assert.equal(r.status, 200, r.text);
    assert.equal(readWT('src/data/content/courses.json')[0].items[0].price, 'NT$1,350');
    const h = await req('GET', '/api/history');
    assert.equal(h.json.commits[0].title, '後台：更新課程');
    assert.equal(h.json.commits[0].viaAdmin, true);
  });

  await test('衝突：用舊的 sha 存檔 → 409「內容已被更新」', async () => {
    const { json } = await req('GET', '/api/content/courses');
    json.data[0].items[0].price = 'NT$9,999';
    const r = await req('PUT', '/api/content/courses', { body: { data: json.data, sha: coursesSha } });
    assert.equal(r.status, 409);
    assert.equal(r.json.conflict, true);
    assert.match(r.json.error, /內容已被更新/);
    assert.equal(readWT('src/data/content/courses.json')[0].items[0].price, 'NT$1,350', '不可覆蓋');
  });

  await test('發布狀態：剛存檔是「發布中」，延遲後變「已上線」', async () => {
    const s1 = await req('GET', '/api/status');
    assert.equal(s1.json.state, 'pending');
    await sleep(8500);
    const s2 = await req('GET', '/api/status');
    assert.equal(s2.json.state, 'live');
  });

  await test('無效資料：聯絡資訊欄位錯誤 → 422 + 欄位路徑 + 中文訊息', async () => {
    const { json } = await req('GET', '/api/content/contact');
    const before = fs.readFileSync(worktree('src/data/content/contact.json'), 'utf8');
    const bad = { ...json.data, phone: '12345', email: 'not-an-email', company: '  ', facebook: 'javascript:alert(1)' };
    const r = await req('PUT', '/api/content/contact', { body: { data: bad, sha: json.sha } });
    assert.equal(r.status, 422);
    const byPath = Object.fromEntries(r.json.errors.map((e) => [e.path.join('.'), e.message]));
    assert.match(byPath.phone, /電話格式/);
    assert.match(byPath.email, /Email/);
    assert.match(byPath.company, /請填寫公司名稱/);
    assert.match(byPath.facebook, /網址/);
    assert.equal(fs.readFileSync(worktree('src/data/content/contact.json'), 'utf8'), before);
  });

  await test('無效資料：課程 id 重複、成品照不在作品牆、id 格式', async () => {
    const { json } = await req('GET', '/api/content/courses');
    json.data[0].items[1].id = json.data[0].items[0].id;
    json.data[0].items[2].work = 'not-a-work.jpg';
    json.data[1].items[0].id = 'Bad ID';
    const r = await req('PUT', '/api/content/courses', { body: { data: json.data, sha: json.sha } });
    assert.equal(r.status, 422);
    const paths = r.json.errors.map((e) => e.path.join('.'));
    assert.ok(paths.includes('0.items.1.id'));
    assert.ok(paths.includes('0.items.2.work'));
    assert.ok(paths.includes('1.items.0.id'));
  });

  await test('上傳：非圖片 415、超過 6MB 413、路徑注入被擋', async () => {
    const txt = await req('POST', '/api/upload?kind=works', { raw: Buffer.from('<?php echo 1; ?>'.repeat(20)), headers: { 'Content-Type': 'image/jpeg' } });
    assert.equal(txt.status, 415);
    assert.equal((await req('POST', '/api/upload?kind=../../src', { raw: Buffer.alloc(100), headers: { 'Content-Type': 'image/jpeg' } })).status, 400);
    assert.equal((await req('GET', '/api/content/..%2F..%2Fpackage')).status, 404);
    const { json } = await req('GET', '/api/content/works');
    json.data[0].image = '../../../server.jpg';
    const r = await req('PUT', '/api/content/works', { body: { data: json.data, sha: json.sha } });
    assert.equal(r.status, 422);
    const big = Buffer.alloc(6 * 1024 * 1024 + 10, 0);
    big[0] = 0xff; big[1] = 0xd8; big[2] = 0xff;
    // 伺服器在收完之前就回 413 並關閉連線，fetch 可能直接失敗；兩者都算擋下
    const bigRes = await req('POST', '/api/upload?kind=works', { raw: big, headers: { 'Content-Type': 'image/jpeg' } }).catch(() => ({ status: 413 }));
    assert.equal(bigRes.status, 413);
  });

  let newImage;
  await test('新增作品（上傳照片）→ JSON 與照片同一個 commit', async () => {
    const jpg = fs.readFileSync(path.join(REPO, 'src/assets/works/forest-wreath.jpg'));
    const up = await req('POST', '/api/upload?kind=works&hint=Moon%20Lamp%20夜燈', { raw: jpg, headers: { 'Content-Type': 'image/jpeg' } });
    assert.equal(up.status, 200, up.text);
    newImage = up.json.image;
    assert.match(newImage, /^moon-lamp\.jpg$/);
    assert.equal((await req('GET', up.json.url)).status, 200, '還沒存檔也能預覽');
    const { json } = await req('GET', '/api/content/works');
    json.data.push({ title: '月亮夜燈', medium: '測試', image: newImage, alt: '測試用照片' });
    const r = await req('PUT', '/api/content/works', { body: { data: json.data, sha: json.sha } });
    assert.equal(r.status, 200, r.text);
    assert.ok(fs.existsSync(worktree(`src/assets/works/${newImage}`)));
    assert.equal(readWT('src/data/content/works.json').at(-1).image, newImage);
    const h = await req('GET', '/api/history');
    assert.equal(h.json.commits[0].title, '後台：更新作品牆（新增 1 張照片）');
    const img = await req('GET', `/img/works/${newImage}`);
    assert.equal(img.status, 200);
    assert.equal(img.headers.get('content-type'), 'image/jpeg');
  });

  await test('刪除被課程使用的作品 → 擋下並說明', async () => {
    const { json } = await req('GET', '/api/content/works');
    assert.ok(json.usedBy['pearl-moon-painting.jpg']);
    const data = json.data.filter((w) => w.image !== 'pearl-moon-painting.jpg');
    const r = await req('PUT', '/api/content/works', { body: { data, sha: json.sha } });
    assert.equal(r.status, 422);
    assert.match(r.json.error, /珍珠寶石月亮繪畫/);
    assert.ok(fs.existsSync(worktree('src/assets/works/pearl-moon-painting.jpg')));
  });

  await test('刪除沒被使用的作品 → 照片同一個 commit 刪除', async () => {
    const { json } = await req('GET', '/api/content/works');
    const data = json.data.filter((w) => w.image !== 'forest-wreath.jpg');
    const r = await req('PUT', '/api/content/works', { body: { data, sha: json.sha } });
    assert.equal(r.status, 200, r.text);
    assert.ok(!fs.existsSync(worktree('src/assets/works/forest-wreath.jpg')));
  });

  await test('課程成品照改用新作品（課程驗證讀取最新作品牆）', async () => {
    const { json } = await req('GET', '/api/content/courses');
    assert.ok(json.works.some((w) => w.image === newImage));
    json.data[0].items[0].work = newImage;
    const r = await req('PUT', '/api/content/courses', { body: { data: json.data, sha: json.sha } });
    assert.equal(r.status, 200, r.text);
  });

  await test('商品換照片 → 新照片加入、舊照片刪除；UTM 參數被移除', async () => {
    // 只有檔頭的假 PNG 讀不出尺寸（會讓網站 build 失敗）→ 拒絕
    const fake = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200)]);
    assert.equal((await req('POST', '/api/upload?kind=products', { raw: fake, headers: { 'Content-Type': 'image/png' } })).status, 415);
    const png = makePng(40, 30);
    const up = await req('POST', '/api/upload?kind=products', { raw: png, headers: { 'Content-Type': 'image/png' } });
    assert.equal(up.status, 200, up.text);
    assert.match(up.json.image, /^product-\d{8}\.png$/);
    const { json } = await req('GET', '/api/content/products');
    const old = json.data[1].image;
    json.data[1].image = up.json.image;
    json.data[1].href = 'https://www.pinkoi.com/product/KxtpFAg6?utm_source=x&ref=1';
    const r = await req('PUT', '/api/content/products', { body: { data: json.data, sha: json.sha } });
    assert.equal(r.status, 200, r.text);
    assert.ok(fs.existsSync(worktree(`src/assets/products/${up.json.image}`)));
    assert.ok(!fs.existsSync(worktree(`src/assets/products/${old}`)));
    assert.equal(readWT('src/data/content/products.json')[1].href, 'https://www.pinkoi.com/product/KxtpFAg6?ref=1');
  });

  await test('沒有變動的存檔不產生 commit', async () => {
    const before = (await req('GET', '/api/history')).json.commits.length;
    const { json } = await req('GET', '/api/content/studio');
    const r = await req('PUT', '/api/content/studio', { body: { data: json.data, sha: json.sha } });
    assert.equal(r.json.unchanged, true);
    assert.equal((await req('GET', '/api/history')).json.commits.length, before);
  });

  await test('還原：回到「刪除森林小樹圈」之前 → JSON 與照片都回來', async () => {
    const { commits } = (await req('GET', '/api/history')).json;
    const del = commits.find((c) => c.title === '後台：更新作品牆（移除 1 張照片）');
    assert.ok(del);
    const r = await req('POST', '/api/restore', { body: { sha: del.sha, mode: 'before' } });
    assert.equal(r.status, 200, r.text);
    assert.ok(fs.existsSync(worktree('src/assets/works/forest-wreath.jpg')));
    assert.ok(readWT('src/data/content/works.json').some((w) => w.image === 'forest-wreath.jpg'));
    // 回到那之前 = 後面的修改（課程成品照、商品照片）也被取消
    assert.notEqual(readWT('src/data/content/courses.json')[0].items[0].work, newImage);
    const h = (await req('GET', '/api/history')).json.commits[0];
    assert.match(h.title, /^後台：還原內容到 /);
    const again = await req('POST', '/api/restore', { body: { sha: del.sha, mode: 'before' } });
    assert.equal(again.json.unchanged, true);
  });

  await test('還原參數檢查', async () => {
    assert.equal((await req('POST', '/api/restore', { body: { sha: 'HEAD~1', mode: 'at' } })).status, 400);
  });

  await test('登出後無法再使用', async () => {
    const r = await req('POST', '/logout');
    assert.equal(r.status, 200);
    assert.equal((await req('GET', '/api/me')).status, 401);
  });

  // ── 單元測試（不經過 HTTP）────────────────────────────
  await test('登入限流：不分 IP 的全域上限（偽造 IP 也擋得住），成功登入不會被計入', async () => {
    const lim = createLoginLimiter({ max: 5, globalMax: 10 });
    for (let i = 0; i < 10; i++) assert.equal(lim.attempt(`192.0.2.${i}`), null);
    const b = lim.attempt('192.0.2.200');
    assert.equal(b.global, true);
    assert.ok(b.wait >= 1);
    const lim2 = createLoginLimiter({ max: 2, globalMax: 3 });
    for (let i = 0; i < 5; i++) {
      assert.equal(lim2.attempt('203.0.113.1'), null);
      lim2.success('203.0.113.1');
    }
    assert.equal(lim2.attempt('203.0.113.2'), null);
  });

  await test('clientIp：優先 X-Real-IP，其次 X-Forwarded-For 最右邊', async () => {
    const fake = (hd) => ({ req: { header: (n) => hd[n] } });
    assert.equal(clientIp(fake({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '1.2.3.4, 203.0.113.7' })), '203.0.113.7');
    assert.equal(clientIp(fake({ 'x-forwarded-for': '1.2.3.4, 203.0.113.8' })), '203.0.113.8');
  });

  await test('sniffImage：讀得出尺寸才接受', async () => {
    const jpg = fs.readFileSync(path.join(REPO, 'src/assets/works/forest-wreath.jpg'));
    assert.equal(sniffImage(jpg).ext, 'jpg');
    assert.ok(sniffImage(jpg).width > 0);
    assert.deepEqual([sniffImage(makePng(7, 5)).width, sniffImage(makePng(7, 5)).height], [7, 5]);
    assert.equal(sniffImage(Buffer.concat([jpg.subarray(0, 4), Buffer.alloc(100)])), null);
  });

  await test('存檔時 branch 被別的 commit 推進 → 自動以最新 commit 重試（不算衝突）', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atticart-mock-unit-'));
    try {
      const repo = createMockRepo({ dir, seedDir: REPO });
      const realCommit = repo.commitChanges;
      let pushed = false;
      repo.commitChanges = async (args) => {
        if (!pushed) {
          // 模擬工程師剛好在這時候推了程式碼
          pushed = true;
          const head = await repo.getHead();
          const sha = await repo.createBlob(Buffer.from('code change'));
          await realCommit({ headSha: head, treeSha: `tree:${head}`, changes: [{ path: 'README.md', sha }], message: 'code' });
        }
        return realCommit(args);
      };
      const svc = createContentService({ repo, pending: createPendingUploads(), siteUrl: 'http://localhost:1' });
      const cur = await svc.load('booking');
      const r = await svc.save('booking', { ...cur.data, slotsNote: '測試重試' }, cur.sha);
      assert.equal(r.ok, true);
      const tree = (await repo.getTree(await repo.getHead())).files;
      assert.ok(tree.has('README.md'), '不可蓋掉別人的 commit');
      assert.match((await repo.getBlob(tree.get('src/data/content/booking.json'))).toString('utf8'), /測試重試/);

      // GitHub 剛更新 ref 後讀到舊 head：連續存第二次不能誤判成衝突
      const staleHead = await repo.getHead();
      const r2 = await svc.save('booking', { ...cur.data, slotsNote: '第二次' }, r.sha);
      assert.equal(r2.ok, true);
      const realGetHead = repo.getHead;
      repo.getHead = async () => staleHead;
      const r3 = await svc.save('booking', { ...cur.data, slotsNote: '第三次' }, r2.sha);
      repo.getHead = realGetHead;
      assert.equal(r3.ok, true);
      assert.equal(r3.data.slotsNote, '第三次');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
} finally {
  server.kill();
  fs.rmSync(mockDir, { recursive: true, force: true });
}

let failed = 0;
for (const [s, name, e] of results) {
  console.log(`${s === 'PASS' ? '✓' : '✗'} ${name}`);
  if (e) {
    failed++;
    if (process.env.DEBUG) console.log(e.stack, e.cause);
    console.log(`    ${e.message.split('\n').join('\n    ')}`);
  }
}
console.log(`\n${results.length - failed}/${results.length} 通過`);
if (failed) {
  console.log('\n--- server log ---\n' + serverLog);
  process.exit(1);
}

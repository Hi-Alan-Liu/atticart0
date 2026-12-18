// Railway 前台：把 astro build 產生的 dist/ 當靜態網站送出（不需要額外套件）
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./dist/', import.meta.url));
const port = Number(process.env.PORT) || 4321;

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

async function resolveFile(pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const file = normalize(join(root, rel));
  if (!file.startsWith(root.replace(/[\/]$/, '') + sep) && file !== root.replace(/[\/]$/, '')) return null;
  for (const candidate of [file, join(file, 'index.html'), `${file}.html`]) {
    try {
      const s = await stat(candidate);
      if (s.isFile()) return { path: candidate, size: s.size };
    } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const { pathname } = new URL(req.url, 'http://x');
  let found = await resolveFile(pathname);
  let status = 200;
  if (!found) {
    found = await resolveFile('/404.html');
    status = 404;
  }
  if (!found) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  const ext = extname(found.path).toLowerCase();
  res.writeHead(status, {
    'Content-Type': types[ext] || 'application/octet-stream',
    'Content-Length': found.size,
    // _astro/ 內的檔名帶雜湊，可以長期快取；其他檔案每次都確認是否更新
    'Cache-Control': pathname.startsWith('/_astro/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(found.path).pipe(res);
}).listen(port, () => console.log(`ATTIC ART site on :${port}`));

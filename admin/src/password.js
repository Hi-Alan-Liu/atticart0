// 密碼雜湊：scrypt，格式 scrypt:N:r:p:<salt base64url>:<hash base64url>
// 用冒號分隔（不用 $），貼到 .env 或 Railway 變數都不需要跳脫。
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';

const KEYLEN = 64;

function scryptAsync(password, salt, N, r, p) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEYLEN, { N, r, p, maxmem: 256 * N * r + 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

export async function hashPassword(password, { N = 32768, r = 8, p = 1 } = {}) {
  const salt = randomBytes(16);
  const key = await scryptAsync(String(password).normalize('NFKC'), salt, N, r, p);
  return `scrypt:${N}:${r}:${p}:${salt.toString('base64url')}:${key.toString('base64url')}`;
}

export function parsePasswordHash(str) {
  const m = /^scrypt:(\d+):(\d+):(\d+):([A-Za-z0-9_-]{16,}):([A-Za-z0-9_-]{40,})$/.exec(String(str).trim());
  if (!m) return null;
  const [N, r, p] = [m[1], m[2], m[3]].map(Number);
  if (N < 1024 || (N & (N - 1)) !== 0 || N > 2 ** 20 || r < 1 || r > 32 || p < 1 || p > 16) return null;
  const key = Buffer.from(m[5], 'base64url');
  if (key.length !== KEYLEN) return null;
  return { N, r, p, salt: Buffer.from(m[4], 'base64url'), key };
}

/** 固定時間比較；不論帳號對錯都會跑一次 scrypt，避免從回應時間猜出帳號 */
export async function verifyLogin(config, username, password) {
  const parsed = parsePasswordHash(config.passwordHash);
  const key = await scryptAsync(String(password ?? '').normalize('NFKC'), parsed.salt, parsed.N, parsed.r, parsed.p);
  const passOk = timingSafeEqual(key, parsed.key);
  const digest = (s) => createHash('sha256').update(String(s ?? '')).digest();
  const userOk = timingSafeEqual(digest(String(username ?? '').trim()), digest(config.username));
  return passOk && userOk;
}

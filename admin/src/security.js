// 登入狀態（HMAC 簽章 cookie）、同源檢查（CSRF）、登入失敗次數限制、安全標頭
import { createHmac, createHash, timingSafeEqual, randomBytes } from 'node:crypto';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { getConnInfo } from '@hono/node-server/conninfo';

const SESSION_HOURS = 12;

export function isLocalHost(host) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host || '');
}

function cookieName(c) {
  return isLocalHost(c.req.header('host')) ? 'atticadmin' : '__Host-atticadmin';
}

export function createSessions(config) {
  // 密碼或帳號一改，舊的登入全部失效
  const key = createHash('sha256')
    .update(`${config.sessionSecret}\0${config.passwordHash}\0${config.username}`)
    .digest();
  const mac = (s) => createHmac('sha256', key).update(s).digest();

  function encode(payload) {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${body}.${mac(body).toString('base64url')}`;
  }

  function decode(token) {
    if (typeof token !== 'string' || token.length > 2048) return null;
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    // 比對字串而不是解碼後的 bytes：base64url 結尾的填充位元不同也會被拒絕（簽章不可變形）
    const expected = Buffer.from(mac(body).toString('base64url'));
    const given = Buffer.from(sig);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    try {
      const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      if (typeof p.exp !== 'number' || p.exp < Date.now()) return null;
      return p;
    } catch {
      return null;
    }
  }

  function issue(c) {
    const now = Date.now();
    const exp = now + SESSION_HOURS * 3600_000;
    setCookie(c, cookieName(c), encode({ u: config.username, iat: now, exp, n: randomBytes(6).toString('base64url') }), {
      httpOnly: true,
      secure: !isLocalHost(c.req.header('host')),
      sameSite: 'Strict',
      path: '/',
      maxAge: SESSION_HOURS * 3600,
    });
  }

  function clear(c) {
    deleteCookie(c, cookieName(c), { path: '/', secure: !isLocalHost(c.req.header('host')) });
  }

  /** 回傳目前登入資料；剩不到一半時間時自動延長（持續使用不會被登出） */
  function current(c) {
    const p = decode(getCookie(c, cookieName(c)));
    if (p && p.exp - Date.now() < (SESSION_HOURS * 3600_000) / 2) issue(c);
    return p;
  }

  return { issue, clear, current };
}

/**
 * 所有會修改資料的請求都必須來自本站頁面（Origin 與 Host 相同），擋掉跨站偽造請求。
 * Railway 的 proxy 會保留 Host；保險起見也接受 X-Forwarded-Host（跨站的瀏覽器請求無法自訂這個標頭）。
 */
export function sameOrigin(c) {
  const hosts = [c.req.header('host'), c.req.header('x-forwarded-host')?.split(',')[0].trim()].filter(Boolean);
  const origin = c.req.header('origin');
  if (origin) {
    try {
      return hosts.includes(new URL(origin).host);
    } catch {
      return false;
    }
  }
  return c.req.header('sec-fetch-site') === 'same-origin';
}

/**
 * 用戶端 IP（只用於登入限流）。X-Forwarded-For 的第一段是用戶端自己可以亂填的，
 * 所以優先用 proxy 設定的 X-Real-IP（Railway 會提供），其次取 X-Forwarded-For 最右邊（最後一個 proxy 加上的）那段。
 * 即使這些都被偽造，另外還有不分 IP 的全域上限（見 createLoginLimiter）。
 */
export function clientIp(c) {
  const real = c.req.header('x-real-ip')?.trim();
  if (real) return real.slice(0, 64);
  const xff = c.req.header('x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1].slice(0, 64);
  }
  try {
    return getConnInfo(c).remote.address || 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * 登入限流：每個 IP 15 分鐘內最多 max 次失敗；另外不分 IP 全部加起來最多 globalMax 次，
 * 超過就暫停所有登入到時間窗結束（就算有人偽造 IP 輪替，也無法大量猜共用密碼）。
 * 嘗試在驗證密碼「之前」就計數，同時送出大量請求也無法繞過；登入成功再把那一次扣回來。
 */
export function createLoginLimiter({ max = 5, globalMax = 30, windowMs = 15 * 60_000, maxEntries = 10_000 } = {}) {
  const fails = new Map();
  const GLOBAL = '#all'; // 不可能是 IP 的鍵
  const prune = () => {
    const now = Date.now();
    for (const [k, r] of fails) if (now - r.first > windowMs) fails.delete(k);
  };
  setInterval(prune, 60_000).unref();
  const waitFor = (key, limit) => {
    const r = fails.get(key);
    if (!r) return 0;
    if (Date.now() - r.first > windowMs) {
      fails.delete(key);
      return 0;
    }
    return r.count >= limit ? Math.max(1, Math.ceil((r.first + windowMs - Date.now()) / 60_000)) : 0;
  };
  const bump = (key) => {
    const r = fails.get(key);
    if (!r || Date.now() - r.first > windowMs) {
      if (fails.size >= maxEntries) prune();
      // 被塞滿時丟掉最舊的 IP 紀錄（全域計數永遠保留）
      while (fails.size >= maxEntries) {
        const oldest = [...fails.keys()].find((k) => k !== GLOBAL);
        if (oldest === undefined) break;
        fails.delete(oldest);
      }
      fails.set(key, { count: 1, first: Date.now() });
    } else r.count++;
  };
  return {
    /** 回傳需要等待的分鐘數與原因；null 表示可以嘗試（並已計入一次） */
    attempt(ip) {
      const g = waitFor(GLOBAL, globalMax);
      if (g) return { wait: g, global: true };
      const w = waitFor(ip, max);
      if (w) return { wait: w, global: false };
      bump(ip);
      bump(GLOBAL);
      return null;
    },
    success(ip) {
      fails.delete(ip);
      const g = fails.get(GLOBAL);
      if (g && g.count > 0) g.count--;
    },
  };
}

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' blob: data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join('; ');

export function securityHeaders() {
  return async (c, next) => {
    await next();
    const h = c.res.headers;
    h.set('Content-Security-Policy', CSP);
    h.set('X-Frame-Options', 'DENY');
    h.set('X-Content-Type-Options', 'nosniff');
    h.set('Referrer-Policy', 'no-referrer');
    h.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    h.set('Cross-Origin-Opener-Policy', 'same-origin');
    h.set('Cross-Origin-Resource-Policy', 'same-origin');
    h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    if (!isLocalHost(c.req.header('host'))) h.set('Strict-Transport-Security', 'max-age=31536000');
    if (!h.has('Cache-Control')) h.set('Cache-Control', 'no-store');
  };
}

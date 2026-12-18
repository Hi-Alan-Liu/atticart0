// 上傳照片：檢查檔頭（magic bytes）、產生安全檔名、暫存在 GitHub blob，等存檔時一起 commit
import { randomBytes } from 'node:crypto';

export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;
export const IMAGE_DIRS = { works: 'src/assets/works', products: 'src/assets/products' };

// 網站 build 時 sharp 預設的像素上限（約 16384×16384）；超過會讓 build 失敗
const MAX_PIXELS = 268_402_689;

/**
 * 回傳 { ext, type, width, height }；不是 jpeg/png/webp、或讀不出尺寸則回傳 null。
 * 只看檔頭不夠：只有檔頭的假圖片會通過，但會讓網站 build（sharp）失敗，所以也要讀得出寬高。
 */
export function sniffImage(buf) {
  if (buf.length < 64) return null;
  let img = null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) img = { ext: 'jpg', type: 'image/jpeg', ...jpegSize(buf) };
  else if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    if (buf.subarray(12, 16).toString('latin1') === 'IHDR') {
      img = { ext: 'png', type: 'image/png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
  } else if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') {
    img = { ext: 'webp', type: 'image/webp', ...webpSize(buf) };
  }
  if (!img || !(img.width > 0) || !(img.height > 0) || img.width * img.height > MAX_PIXELS) return null;
  return img;
}

function jpegSize(buf) {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return {};
    const marker = buf[i + 1];
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    // SOF0–SOF15（排除 DHT C4、JPG C8、DAC CC）
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    if (marker === 0xda || len < 2) return {};
    i += 2 + len;
  }
  return {};
}

function webpSize(buf) {
  const chunk = buf.subarray(12, 16).toString('latin1');
  if (chunk === 'VP8 ' && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L' && buf[20] === 0x2f) {
    const b = buf.readUInt32LE(21);
    return { width: (b & 0x3fff) + 1, height: ((b >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
  }
  return {};
}

export function contentTypeFor(name) {
  if (/\.png$/i.test(name)) return 'image/png';
  if (/\.webp$/i.test(name)) return 'image/webp';
  return 'image/jpeg';
}

/** 由使用者給的名稱取英數 slug；中文等會被略過，全部略過時用日期＋亂數 */
export function slugify(hint) {
  return String(hint || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}

export function makeFileName(kind, hint, ext, taken) {
  let base = slugify(hint);
  if (!base || !/^[a-z0-9]/.test(base)) {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    base = `${kind === 'products' ? 'product' : 'work'}-${d}`;
  }
  let name = `${base}.${ext}`;
  while (taken(name)) name = `${base}-${randomBytes(2).toString('hex')}.${ext}`;
  return name;
}

/** 已上傳、還沒存檔的照片（記在記憶體；後台重新啟動會清空，需重新上傳） */
export function createPendingUploads({ ttlMs = 12 * 3600_000, max = 60 } = {}) {
  const map = new Map(); // `${kind}/${name}` → { sha, size, at }
  const prune = () => {
    const now = Date.now();
    for (const [k, v] of map) if (now - v.at > ttlMs) map.delete(k);
    while (map.size > max) map.delete(map.keys().next().value);
  };
  return {
    add(kind, name, sha, size) {
      prune();
      map.set(`${kind}/${name}`, { sha, size, at: Date.now() });
    },
    get(kind, name) {
      const v = map.get(`${kind}/${name}`);
      if (v && Date.now() - v.at > ttlMs) {
        map.delete(`${kind}/${name}`);
        return null;
      }
      return v || null;
    },
    has(kind, name) {
      return !!this.get(kind, name);
    },
    remove(kind, name) {
      map.delete(`${kind}/${name}`);
    },
  };
}

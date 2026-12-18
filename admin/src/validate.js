// 伺服器端驗證：規則與 src/data/site.ts（zod）一致，並且稍微嚴格一點，
// 確保後台存進去的內容一定能通過網站 build。錯誤訊息為中文、對應到欄位路徑。
//
// 每個 validateX(input, ctx) 回傳 { data, errors }：
//   data   整理過的內容（去頭尾空白、空的選填欄位拿掉、欄位順序固定）
//   errors [{ path: ['items', 0, 'name'], message: '請填寫名稱' }]

export const IMAGE_NAME_RE = /^[a-z0-9][a-z0-9-]*\.(jpe?g|png|webp)$/i;
const ID_RE = /^[a-z0-9-]+$/;
const PHONE_RE = /^0\d[\d-]{6,12}$/;
// 與 zod 3 的 email 規則相同
const EMAIL_RE = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9-]*\.)+[A-Z]{2,}$/i;
const FOCUS_WORD = '(?:\\d{1,3}%|left|center|right|top|bottom)';
const FOCUS_RE = new RegExp(`^${FOCUS_WORD}(?: ${FOCUS_WORD})?$`);

class Checker {
  constructor() {
    this.errors = [];
  }
  err(path, message) {
    this.errors.push({ path, message });
  }

  /** 必填文字 */
  text(v, path, label, max = 300) {
    if (v !== undefined && v !== null && typeof v !== 'string') {
      this.err(path, `${label}格式不正確`);
      return '';
    }
    const s = (v ?? '').trim();
    if (!s) this.err(path, `請填寫${label}`);
    else if (s.length > max) this.err(path, `${label}太長了（最多 ${max} 字）`);
    return s;
  }

  /** 選填文字：空白視為沒填 */
  opt(v, path, label, max = 300) {
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'string') {
      this.err(path, `${label}格式不正確`);
      return undefined;
    }
    const s = v.trim();
    if (s.length > max) this.err(path, `${label}太長了（最多 ${max} 字）`);
    return s || undefined;
  }

  url(v, path, label) {
    const s = this.text(v, path, label, 500);
    if (!s) return s;
    try {
      const u = new URL(s);
      if (!/^https?:$/.test(u.protocol)) throw new Error();
    } catch {
      this.err(path, `${label}不是有效的網址（要以 https:// 開頭）`);
    }
    return s;
  }

  list(v, path, label, { min = 0, max = 200 } = {}) {
    if (v === undefined || v === null) v = [];
    if (!Array.isArray(v)) {
      this.err(path, `${label}格式不正確`);
      return [];
    }
    if (v.length < min) this.err(path, min === 1 ? `${label}至少要有一項` : `${label}至少要有 ${min} 項`);
    if (v.length > max) this.err(path, `${label}最多 ${max} 項`);
    return v.slice(0, max);
  }

  obj(v, path, label) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      this.err(path, `${label}格式不正確`);
      return {};
    }
    return v;
  }

  textList(v, path, label, itemLabel, opts) {
    return this.list(v, path, label, opts).map((s, i) => this.text(s, [...path, i], itemLabel, opts?.itemMax ?? 300));
  }

  image(v, path, label, exists) {
    const s = this.text(v, path, label, 120);
    if (!s) return s;
    if (!IMAGE_NAME_RE.test(s)) this.err(path, '圖片檔名只能用英數與 -');
    else if (exists && !exists(s)) this.err(path, `找不到照片 ${s}，請重新上傳`);
    return s;
  }
}

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const done = (ch, data) => ({ data, errors: ch.errors });

// ── contact.json ──────────────────────────────────────────
export function validateContact(input) {
  const ch = new Checker();
  const o = ch.obj(input, [], '聯絡資訊');
  const phone = ch.text(o.phone, ['phone'], '電話', 30);
  if (phone && !PHONE_RE.test(phone)) ch.err(['phone'], '電話格式例：0973-277-157（只能有數字和 -）');
  const email = ch.text(o.email, ['email'], 'Email', 200);
  if (email && !EMAIL_RE.test(email)) ch.err(['email'], 'Email 格式不正確，例：atticart0@gmail.com');
  return done(ch, {
    company: ch.text(o.company, ['company'], '公司名稱', 100),
    address: ch.text(o.address, ['address'], '地址', 200),
    mapUrl: ch.url(o.mapUrl, ['mapUrl'], 'Google 地圖連結'),
    phone,
    email,
    facebook: ch.url(o.facebook, ['facebook'], 'Facebook 網址'),
    instagram: ch.url(o.instagram, ['instagram'], 'Instagram 網址'),
    pinkoi: stripUtm(ch.url(o.pinkoi, ['pinkoi'], 'Pinkoi 商店網址')),
    messenger: ch.url(o.messenger, ['messenger'], 'Messenger 連結'),
    igDirect: ch.url(o.igDirect, ['igDirect'], 'IG 私訊連結'),
  });
}

/** 網站會自動加 UTM；後台存乾淨的網址，把貼進來的 utm_ 參數拿掉 */
export function stripUtm(s) {
  if (!s) return s;
  try {
    const u = new URL(s);
    if (![...u.searchParams.keys()].some((k) => k.startsWith('utm_'))) return s;
    for (const k of [...u.searchParams.keys()]) if (k.startsWith('utm_')) u.searchParams.delete(k);
    return u.toString();
  } catch {
    return s;
  }
}

// ── studio.json ───────────────────────────────────────────
export function validateStudio(input) {
  const ch = new Checker();
  const o = ch.obj(input, [], '內容');
  return done(ch, {
    philosophy: ch.textList(o.philosophy, ['philosophy'], '理念段落', '段落內容', { min: 1, max: 10, itemMax: 400 }),
    clients: ch.textList(o.clients, ['clients'], '合作單位', '單位名稱', { max: 60, itemMax: 60 }),
    spaceUses: ch.textList(o.spaceUses, ['spaceUses'], '包場用途', '用途', { max: 30, itemMax: 60 }),
    spaceCapacityNote: ch.text(o.spaceCapacityNote, ['spaceCapacityNote'], '包場人數說明', 300),
  });
}

// ── booking.json ──────────────────────────────────────────
export function validateBooking(input) {
  const ch = new Checker();
  const o = ch.obj(input, [], '預約須知');
  return done(
    ch,
    clean({
      steps: ch.textList(o.steps, ['steps'], '預約步驟', '步驟內容', { min: 1, max: 10, itemMax: 200 }),
      slotsNote: ch.opt(o.slotsNote, ['slotsNote'], '時段說明', 200),
    }),
  );
}

// ── works.json ────────────────────────────────────────────
/** ctx.imageExists(name)：照片已在 repo 或剛上傳 */
export function validateWorks(input, ctx = {}) {
  const ch = new Checker();
  const list = ch.list(input, [], '作品', { min: 1, max: 80 });
  const seen = new Map();
  const data = list.map((raw, i) => {
    const w = ch.obj(raw, [i], '作品');
    const item = {
      title: ch.text(w.title, [i, 'title'], '作品名稱', 60),
      medium: ch.text(w.medium, [i, 'medium'], '類別／材質', 80),
      image: ch.image(w.image, [i, 'image'], '照片', ctx.imageExists),
      alt: ch.text(w.alt, [i, 'alt'], '照片描述', 300),
    };
    if (item.image) {
      if (seen.has(item.image)) ch.err([i, 'image'], `這張照片和第 ${seen.get(item.image) + 1} 件作品重複了`);
      else seen.set(item.image, i);
    }
    return item;
  });
  return done(ch, data);
}

// ── products.json ─────────────────────────────────────────
export function validateProducts(input, ctx = {}) {
  const ch = new Checker();
  const list = ch.list(input, [], '商品', { min: 1, max: 30 });
  const seen = new Map();
  const data = list.map((raw, i) => {
    const p = ch.obj(raw, [i], '商品');
    const item = {
      name: ch.text(p.name, [i, 'name'], '商品名稱', 60),
      desc: ch.text(p.desc, [i, 'desc'], '簡短說明', 120),
      price: ch.text(p.price, [i, 'price'], '價格', 40),
      href: stripUtm(ch.url(p.href, [i, 'href'], 'Pinkoi 商品網址')),
      image: ch.image(p.image, [i, 'image'], '商品照片', ctx.imageExists),
      alt: ch.text(p.alt, [i, 'alt'], '照片描述', 300),
    };
    if (item.image) {
      if (seen.has(item.image)) ch.err([i, 'image'], `這張照片和第 ${seen.get(item.image) + 1} 個商品重複了`);
      else seen.set(item.image, i);
    }
    return item;
  });
  return done(ch, data);
}

// ── courses.json ──────────────────────────────────────────
/** ctx.workImages：作品牆目前的照片檔名（Set） */
export function validateCourses(input, ctx = {}) {
  const ch = new Checker();
  const groups = ch.list(input, [], '課程分類', { min: 1, max: 12 });
  const ids = new Map();
  const data = groups.map((raw, gi) => {
    const g = ch.obj(raw, [gi], '課程分類');
    const items = ch.list(g.items, [gi, 'items'], '課程', { max: 40 }).map((rawItem, i) => {
      const p = [gi, 'items', i];
      const c = ch.obj(rawItem, p, '課程');
      const id = typeof c.id === 'string' ? c.id.trim() : '';
      if (!id) ch.err([...p, 'id'], '請填寫網址代號（id）');
      else if (!ID_RE.test(id) || id.length > 60) ch.err([...p, 'id'], '網址代號只能用小寫英文、數字與 -');
      else if (ids.has(id)) ch.err([...p, 'id'], `網址代號「${id}」和「${ids.get(id)}」重複了`);
      const name = ch.text(c.name, [...p, 'name'], '課程名稱', 60);
      if (id && !ids.has(id)) ids.set(id, name || id);

      let audience;
      if (c.audience !== undefined && c.audience !== null) {
        audience = ch.list(c.audience, [...p, 'audience'], '適合對象', { max: 8 })
          .map((s, ai) => (typeof s === 'string' ? s.trim() : s))
          .filter((s) => s !== '')
          .map((s, ai) => ch.text(s, [...p, 'audience', ai], '適合對象', 30));
        if (!audience.length) audience = undefined;
      }

      const work = ch.opt(c.work, [...p, 'work'], '成品照', 120);
      if (work) {
        if (!IMAGE_NAME_RE.test(work)) ch.err([...p, 'work'], '成品照檔名格式不正確');
        else if (ctx.workImages && !ctx.workImages.has(work)) {
          ch.err([...p, 'work'], `成品照 ${work} 不在作品牆裡，請重新選擇`);
        }
      }
      const workFocus = ch.opt(c.workFocus, [...p, 'workFocus'], '縮圖焦點', 30);
      if (workFocus && !FOCUS_RE.test(workFocus)) ch.err([...p, 'workFocus'], '縮圖焦點格式例：50% 60%（左右% 上下%）');

      return clean({
        id,
        name,
        note: ch.text(c.note, [...p, 'note'], '說明', 120),
        duration: ch.opt(c.duration, [...p, 'duration'], '時長', 40),
        price: ch.opt(c.price, [...p, 'price'], '價格', 40),
        unit: ch.opt(c.unit, [...p, 'unit'], '單位', 20),
        tag: ch.opt(c.tag, [...p, 'tag'], '標籤', 12),
        audience,
        slots: ch.opt(c.slots, [...p, 'slots'], '可預約時段', 80),
        work,
        workFocus: work ? workFocus : undefined,
      });
    });
    return clean({
      title: ch.text(g.title, [gi, 'title'], '分類名稱', 30),
      en: ch.text(g.en, [gi, 'en'], '英文小標', 30),
      groupNote: ch.opt(g.groupNote, [gi, 'groupNote'], '分類說明', 200),
      items,
    });
  });
  return done(ch, data);
}

export const validators = {
  contact: validateContact,
  studio: validateStudio,
  booking: validateBooking,
  works: validateWorks,
  products: validateProducts,
  courses: validateCourses,
};

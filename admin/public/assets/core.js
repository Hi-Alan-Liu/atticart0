// 共用小工具：建立 DOM、呼叫 API、提示訊息、確認視窗、表單欄位、照片縮圖上傳
// 所有使用者內容都用 textContent 放進畫面（不使用 innerHTML），避免 XSS。

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}
/** 換掉元素內容；null/false 會被略過（replaceChildren 會把 null 變成文字） */
export function fill(el, ...children) {
  el.replaceChildren();
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === undefined || c === null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

// 線條圖示（固定內容，非使用者資料）
const ICONS = {
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
  book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5M8 7h7"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M12 9v11M4 13h16M12 9c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/>',
  frame: '<rect x="4" y="3" width="16" height="18" rx="1"/><rect x="7" y="6" width="10" height="12"/><path d="M7 15l3-3 3 3 2-2 2 2"/>',
  phone: '<path d="M5 4h4l2 5-3 2a11 11 0 005 5l2-3 5 2v4a1 1 0 01-1 1A17 17 0 014 5a1 1 0 011-1z"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  moon: '<path d="M20 14A8 8 0 1110 4a7 7 0 0010 10z"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
};
export function icon(name, cls = '') {
  const span = document.createElement('span');
  span.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  return span.firstChild;
}

// ── API ───────────────────────────────────────────────
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `發生錯誤（${status}）`);
    this.status = status;
    this.body = body || {};
  }
}

export async function api(method, url, body, { raw = false, headers = {} } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: raw ? headers : body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, { error: '網路連線有問題，請確認網路後再試一次' });
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.auth) {
    toast('登入已過期，請重新登入', 'err');
    setTimeout(() => location.assign('/login'), 1500);
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// ── 提示訊息 ───────────────────────────────────────────
export function toast(msg, type = '', ms = 4200) {
  const box = document.getElementById('toasts');
  if (!box) return;
  const el = h('div', { class: `toast ${type}`, role: type === 'err' ? 'alert' : 'status' }, msg);
  box.append(el);
  // 最多同時顯示 3 則
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => {
    el.classList.add('leave');
    setTimeout(() => el.remove(), 300);
  }, ms);
}

// ── 確認視窗 ───────────────────────────────────────────
export function confirmDialog({ title, text, ok = '確定', cancel = '取消', danger = false }) {
  return new Promise((resolve) => {
    const dlg = h('dialog', { 'aria-labelledby': 'dlg-t' });
    const close = (v) => {
      dlg.close();
      dlg.remove();
      resolve(v);
    };
    dlg.append(
      h(
        'div',
        { class: 'dlg' },
        h('h2', { id: 'dlg-t' }, title),
        text ? h('p', {}, text) : null,
        h(
          'div',
          { class: 'actions' },
          cancel ? h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, cancel) : null,
          h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, type: 'button', onclick: () => close(true) }, ok),
        ),
      ),
    );
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      close(false);
    });
    document.body.append(dlg);
    dlg.showModal();
  });
}

// ── 欄位 ───────────────────────────────────────────────
let uid = 0;
export const nextId = (p = 'f') => `${p}${++uid}`;

/**
 * 文字欄位，直接綁定 obj[key]
 * opts: { label, help, optional, multiline, type, placeholder, path, ctx, list, onInput, inputmode, autocomplete }
 */
export function field(obj, key, opts) {
  const id = nextId();
  const { ctx } = opts;
  const path = [...(opts.path || []), key].join('.');
  const err = ctx?.errorFor(path);
  const attrs = {
    id,
    name: key,
    value: obj[key] ?? '',
    placeholder: opts.placeholder,
    inputmode: opts.inputmode,
    autocomplete: opts.autocomplete || 'off',
    list: opts.list,
    spellcheck: opts.type === 'url' || opts.type === 'email' ? 'false' : undefined,
    'aria-invalid': err ? 'true' : undefined,
    'aria-describedby': `${id}-h`,
  };
  const input = opts.multiline
    ? h('textarea', { ...attrs, rows: opts.rows || 3 })
    : h('input', { ...attrs, type: opts.type || 'text' });
  if (opts.multiline) input.value = obj[key] ?? '';
  const wrap = h(
    'div',
    { class: `field${err ? ' has-error' : ''}`, dataset: { path } },
    h('label', { for: id }, opts.label, opts.optional ? h('span', { class: 'opt' }, '（選填）') : null),
    input,
    err ? h('p', { class: 'err-msg' }, err) : null,
    opts.help ? h('p', { class: 'help', id: `${id}-h` }, opts.help) : null,
  );
  input.addEventListener('input', () => {
    obj[key] = input.value;
    wrap.classList.remove('has-error');
    wrap.querySelector('.err-msg')?.remove();
    opts.onInput?.(input.value);
    ctx?.changed();
  });
  return wrap;
}

/** 字串清單（預約步驟、合作單位…），每列可上下移、刪除 */
export function textList(arr, { label, help, itemLabel, multiline, path, ctx, addLabel = '新增一項', placeholder }) {
  const wrap = h('div', { class: 'field', dataset: { path: path.join('.') } });
  const listErr = ctx.errorFor(path.join('.'));
  const draw = () => {
    fill(wrap, 
      h('span', { class: 'label' }, label),
      help ? h('p', { class: 'help' }, help) : null,
      listErr ? h('p', { class: 'err-msg' }, listErr) : null,
    );
    const list = h('div', { class: 'text-list' });
    arr.forEach((val, i) => {
      const p = [...path, i].join('.');
      const err = ctx.errorFor(p);
      const id = nextId();
      const input = multiline
        ? h('textarea', { id, rows: 3, 'aria-label': `${itemLabel} ${i + 1}`, placeholder })
        : h('input', { id, type: 'text', 'aria-label': `${itemLabel} ${i + 1}`, placeholder, autocomplete: 'off' });
      input.value = val;
      input.classList.add('input');
      const cell = h('div', { class: `grow${err ? ' has-error' : ''}`, dataset: { path: p } }, input, err ? h('p', { class: 'err-msg' }, err) : null);
      input.addEventListener('input', () => {
        arr[i] = input.value;
        cell.classList.remove('has-error');
        cell.querySelector('.err-msg')?.remove();
        ctx.changed();
      });
      list.append(
        h(
          'div',
          { class: 'text-row' },
          h('span', { class: 'num' }, i + 1),
          cell,
          h(
            'div',
            { class: 'tools' },
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': '往上移', disabled: i === 0, onclick: () => move(i, -1) }, icon('up')),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': '往下移', disabled: i === arr.length - 1, onclick: () => move(i, 1) }, icon('down')),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': `刪除${itemLabel} ${i + 1}`, onclick: () => remove(i) }, icon('trash')),
          ),
        ),
      );
    });
    wrap.append(
      list,
      h('button', { class: 'add-btn', type: 'button', onclick: add }, icon('plus'), addLabel),
    );
  };
  const move = (i, d) => {
    [arr[i], arr[i + d]] = [arr[i + d], arr[i]];
    ctx.changed();
    draw();
    wrap.querySelectorAll('.text-row')[i + d]?.querySelector(`button[aria-label="${d < 0 ? '往上移' : '往下移'}"]`)?.focus();
  };
  const remove = async (i) => {
    if (arr[i]?.trim() && !(await confirmDialog({ title: `刪除這一項？`, text: arr[i], ok: '刪除', danger: true }))) return;
    arr.splice(i, 1);
    ctx.changed();
    draw();
  };
  const add = () => {
    arr.push('');
    ctx.changed();
    draw();
    const inputs = wrap.querySelectorAll('.text-row .grow > *:first-child');
    inputs[inputs.length - 1]?.focus();
  };
  draw();
  return wrap;
}

/** 標籤輸入（適合對象）：輸入後按 Enter 或「加入」 */
export function chipsField(obj, key, { label, help, suggestions = [], path, ctx, optional }) {
  const p = [...path, key].join('.');
  const err = ctx.errorFor(p);
  const wrap = h('div', { class: `field${err ? ' has-error' : ''}`, dataset: { path: p } });
  const id = nextId();
  const draw = () => {
    const vals = obj[key] || [];
    const input = h('input', { id, type: 'text', placeholder: vals.length ? '再加一個…' : '輸入後按 Enter', autocomplete: 'off', enterkeyhint: 'done' });
    const addVal = (v) => {
      v = v.trim();
      if (!v) return;
      if (!vals.includes(v)) obj[key] = [...vals, v];
      ctx.changed();
      draw();
      wrap.querySelector('input')?.focus();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
        e.preventDefault();
        addVal(input.value);
      } else if (e.key === 'Backspace' && !input.value && vals.length) {
        obj[key] = vals.slice(0, -1);
        ctx.changed();
        draw();
        wrap.querySelector('input')?.focus();
      }
    });
    input.addEventListener('blur', () => input.value.trim() && addVal(input.value));
    const rest = suggestions.filter((s) => !vals.includes(s));
    fill(wrap, 
      h('label', { for: id }, label, optional ? h('span', { class: 'opt' }, '（選填）') : null),
      h(
        'div',
        { class: 'chips' },
        vals.map((v, i) =>
          h(
            'span',
            { class: 'chip' },
            v,
            h('button', {
              type: 'button',
              'aria-label': `移除 ${v}`,
              onclick: () => {
                obj[key] = vals.filter((_, j) => j !== i);
                ctx.changed();
                draw();
              },
            }, icon('x')),
          ),
        ),
        input,
      ),
      rest.length ? h('div', { class: 'suggest' }, h('span', { class: 'help' }, '常用：'), rest.map((s) => h('button', { type: 'button', onclick: () => addVal(s) }, `+ ${s}`))) : null,
      err ? h('p', { class: 'err-msg' }, err) : null,
      help ? h('p', { class: 'help' }, help) : null,
    );
  };
  draw();
  return wrap;
}

// ── 照片：瀏覽器端縮圖（長邊 2000px、JPEG 0.85）後上傳 ─────────
export async function resizeImage(file, maxEdge = 2000) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale);
    const hgt = Math.round(img.naturalHeight * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = hgt;
    const g = canvas.getContext('2d');
    g.fillStyle = '#ffffff'; // 透明背景改成白色
    g.fillRect(0, 0, w, hgt);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, w, hgt);
    for (const q of [0.85, 0.75, 0.65]) {
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
      if (blob && blob.size < 5.5 * 1024 * 1024) return blob;
    }
    throw new Error('too big');
  } catch (e) {
    if (e.message === 'too big') throw new ApiError(413, { error: '照片太大了，請換一張' });
    throw new ApiError(0, { error: '無法讀取這張照片，請改用 JPG 或 PNG 格式' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 開啟選擇照片，縮圖並上傳；回傳 { image, url } 或 null（取消） */
export function pickAndUpload(kind, hint = '') {
  return new Promise((resolve, reject) => {
    const input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/heic,image/*' });
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const note = h('div', { class: 'toast' }, h('span', { class: 'spinner' }), '照片處理中…');
      document.getElementById('toasts')?.append(note);
      try {
        const blob = await resizeImage(file);
        const res = await api('POST', `/api/upload?kind=${kind}&hint=${encodeURIComponent(hint)}`, blob, {
          raw: true,
          headers: { 'Content-Type': 'image/jpeg' },
        });
        resolve(res);
      } catch (e) {
        reject(e);
      } finally {
        note.remove();
      }
    });
    input.click();
  });
}

/** 由名稱產生網址代號；中文會被略過 */
export function slugify(s) {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

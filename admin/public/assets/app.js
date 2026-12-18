import { h, fill, icon, api, toast, confirmDialog } from './core.js';
import { SECTION_DEFS } from './sections.js';

const view = document.getElementById('view');
const nav = document.getElementById('nav');
const savebar = document.getElementById('savebar');
const saveBtn = document.getElementById('save-btn');
const discardBtn = document.getElementById('discard-btn');
const menuBtn = document.getElementById('menu-btn');
const backdrop = document.getElementById('nav-backdrop');

const NAV = [
  { hash: '#/', label: '首頁', icon: 'home' },
  { hash: '#/courses', label: '課程', icon: 'book' },
  { hash: '#/products', label: '主打商品', icon: 'gift' },
  { hash: '#/works', label: '作品牆', icon: 'frame' },
  { hash: '#/contact', label: '聯絡資訊', icon: 'phone' },
  { hash: '#/booking', label: '預約須知', icon: 'calendar' },
  { hash: '#/studio', label: '理念與合作', icon: 'moon' },
  { hash: '#/history', label: '修改紀錄', icon: 'clock' },
];

let me = null;
let dirty = false;
let editor = null; // 目前開啟的編輯頁
let pollTimer = null;

// ── 選單 ───────────────────────────────────────────────
function drawNav() {
  const current = location.hash || '#/';
  fill(nav, 
    h('div', { class: 'nav-head' }, h('span', { class: 'brand-name' }, '屋塔房後台', h('span', { class: 'brand-sub' }, 'ATTIC ART'))),
    ...NAV.map((n, i) => [
      i === 7 ? h('div', { class: 'nav-sep' }) : null,
      h('a', { href: n.hash, 'aria-current': current === n.hash ? 'page' : undefined, onclick: closeNav }, icon(n.icon, 'nav-icon'), n.label),
    ]).flat(),
    h('div', { class: 'nav-sep' }),
    h('button', { class: 'nav-link', type: 'button', onclick: logout }, icon('out', 'nav-icon'), '登出'),
    h(
      'div',
      { class: 'nav-foot' },
      me ? `登入帳號：${me.username}` : '',
      me?.mock ? h('div', { class: 'badge new' }, '本機測試模式（不會連到 GitHub）') : null,
    ),
  );
}
function openNav() {
  nav.classList.add('open');
  backdrop.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
  nav.querySelector('a')?.focus();
}
function closeNav() {
  nav.classList.remove('open');
  backdrop.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
}
menuBtn.addEventListener('click', () => (nav.classList.contains('open') ? closeNav() : openNav()));
backdrop.addEventListener('click', closeNav);
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeNav());

async function logout() {
  if (dirty && !(await leaveOk())) return;
  await api('POST', '/logout').catch(() => {});
  location.assign('/login');
}

// ── 未儲存提醒 ─────────────────────────────────────────
function setDirty(v) {
  dirty = v;
  savebar.classList.toggle('show', v);
}
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});
const leaveOk = () =>
  confirmDialog({
    title: '還有修改沒儲存',
    text: '離開這一頁的話，剛剛的修改會不見。',
    ok: '不儲存，離開',
    cancel: '留下來',
    danger: true,
  });

let currentHash = location.hash || '#/';
let ignoreHash = false;
window.addEventListener('hashchange', async () => {
  if (ignoreHash) {
    ignoreHash = false;
    return;
  }
  if (dirty) {
    if (!(await leaveOk())) {
      ignoreHash = true;
      location.hash = currentHash;
      return;
    }
    setDirty(false);
  }
  currentHash = location.hash || '#/';
  route();
});

// ── 路由 ───────────────────────────────────────────────
function route() {
  clearTimeout(pollTimer);
  document.getElementById('toasts').querySelectorAll('.toast:not(.ok)').forEach((t) => t.remove());
  editor = null;
  setDirty(false);
  drawNav();
  const hash = location.hash || '#/';
  const name = hash.replace(/^#\//, '');
  if (!name) showDashboard();
  else if (name === 'history') showHistory();
  else if (SECTION_DEFS[name]) showEditor(name);
  else location.replace('#/');
  window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
}

const loading = () => h('div', { class: 'loading' }, h('div', { class: 'spinner' }), h('p', {}, '載入中…'));
const pageHead = (eyebrow, title, intro) =>
  h('header', { class: 'page-head' }, h('div', { class: 'eyebrow' }, eyebrow), h('h1', {}, title), intro ? h('p', {}, intro) : null);
const loadError = (e, retry) =>
  h('div', { class: 'card' }, h('div', { class: 'error-banner' }, e.message), h('button', { class: 'btn', type: 'button', onclick: retry }, '重新載入'));

// ── 首頁 ───────────────────────────────────────────────
const STATE_TEXT = {
  live: ['已上線', '網站上看到的就是最新內容。'],
  pending: ['發布中（約 1–3 分鐘）', '最新的修改正在更新到網站上，完成後這裡會自動變成「已上線」。'],
  unknown: ['無法確認', '暫時無法確認網站版本。通常過幾分鐘就會恢復；也可以直接打開網站看看。'],
};

async function showDashboard() {
  fill(view, 
    pageHead('ATTIC ART', '後台首頁', '選擇要修改的區塊。改好按「儲存並發布」，網站大約 1–3 分鐘後更新。'),
  );
  const statusCard = h('section', { class: 'card status-card', 'aria-live': 'polite' }, loading());
  const recent = h('section', { class: 'card' }, loading());
  view.append(
    statusCard,
    h('h2', { class: 'visually-hidden' }, '編輯區塊'),
    h(
      'div',
      { class: 'section-grid' },
      NAV.slice(1, 7).map((n) =>
        h('a', { class: 'section-card', href: n.hash }, h('span', { class: 'ico' }, icon(n.icon)), h('span', {}, h('h3', {}, n.label), h('p', {}, SECTION_DEFS[n.hash.slice(2)].summary))),
      ),
    ),
    recent,
  );

  const drawStatus = async () => {
    clearTimeout(pollTimer);
    let s;
    try {
      s = await api('GET', '/api/status');
    } catch (e) {
      s = { state: 'unknown' };
    }
    if (!view.contains(statusCard)) return;
    const [label, help] = STATE_TEXT[s.state] || STATE_TEXT.unknown;
    const stale = s.state === 'pending' && s.latest?.minutesAgo >= 10;
    fill(statusCard, 
      h('div', { class: 'card-title' }, h('h2', {}, '網站發布狀態')),
      h(
        'div',
        { class: 'status-row' },
        h('span', { class: `pill ${s.state}` }, label),
        s.siteUrl ? h('a', { class: 'btn small', href: s.siteUrl, target: '_blank', rel: 'noopener noreferrer' }, '查看網站', icon('ext')) : null,
        h('button', { class: 'btn small ghost', type: 'button', onclick: drawStatus }, '重新檢查'),
      ),
      h('p', { class: 'status-meta' }, stale ? '已經超過 10 分鐘還沒上線，可能是網站更新失敗。舊的網站內容會繼續正常顯示；請聯絡網站管理員查看。' : help),
      s.latest ? h('p', { class: 'status-meta' }, `最後一次修改：${s.latest.title}（${s.latest.time}）`) : null,
    );
    if (s.state === 'pending') pollTimer = setTimeout(drawStatus, 15_000);
  };
  drawStatus();

  try {
    const { commits } = await api('GET', '/api/history');
    fill(recent, 
      h('div', { class: 'card-title' }, h('h2', {}, '最近的修改'), h('a', { href: '#/history', class: 'btn small ghost' }, '看全部')),
      commits.length
        ? h('ul', { class: 'history' }, commits.slice(0, 3).map((c) => h('li', {}, h('div', { class: 'h-title' }, c.title), h('div', { class: 'h-meta' }, c.time))))
        : h('p', { class: 'help' }, '還沒有修改紀錄'),
    );
  } catch (e) {
    fill(recent, h('p', { class: 'help' }, e.message));
  }
}

// ── 修改紀錄 ───────────────────────────────────────────
async function showHistory() {
  fill(view, 
    pageHead('HISTORY', '修改紀錄', '每次儲存都會留下一筆紀錄。改錯了可以還原到之前的版本——還原本身也是一筆新的修改，之後還能再改回來。'),
    loading(),
  );
  let commits;
  try {
    ({ commits } = await api('GET', '/api/history'));
  } catch (e) {
    view.lastChild.replaceWith(loadError(e, showHistory));
    return;
  }
  const restore = async (c, mode) => {
    const ok = await confirmDialog({
      title: mode === 'at' ? '還原成這個版本？' : '回到這次修改之前？',
      text:
        mode === 'at'
          ? `網站內容（課程、商品、作品、聯絡資訊等全部）會變回「${c.title}」剛存好時的樣子。\n\n在那之後的所有修改都會被取消。`
          : `網站內容（全部區塊）會變回「${c.title}」之前的樣子，等於取消這次和之後的所有修改。`,
      ok: '確定還原',
      danger: true,
    });
    if (!ok) return;
    try {
      const r = await api('POST', '/api/restore', { sha: c.sha, mode });
      toast(r.unchanged ? '內容已經是這個版本了，不需要還原' : '已還原！網站約 1–3 分鐘後更新', 'ok');
      showHistory();
    } catch (e) {
      toast(e.message, 'err', 6000);
    }
  };
  view.lastChild.replaceWith(
    commits.length
      ? h(
          'section',
          { class: 'card' },
          h(
            'ul',
            { class: 'history' },
            commits.map((c, i) =>
              h(
                'li',
                { class: i === 0 ? 'current' : '' },
                h('div', { class: 'h-title' }, c.title),
                h('div', { class: 'h-meta' }, c.time, ' · ', h('code', {}, c.short), c.viaAdmin ? '' : ' · 由網站管理員修改'),
                h(
                  'div',
                  { class: 'h-actions' },
                  i > 0 ? h('button', { class: 'btn small', type: 'button', onclick: () => restore(c, 'at') }, '還原成這個版本') : null,
                  c.hasParent ? h('button', { class: 'btn small ghost', type: 'button', onclick: () => restore(c, 'before') }, '回到這次修改之前') : null,
                ),
              ),
            ),
          ),
        )
      : h('p', { class: 'empty-note' }, '還沒有修改紀錄'),
  );
}

// ── 編輯頁共用流程 ─────────────────────────────────────
async function showEditor(name, { keepScroll = false } = {}) {
  const def = SECTION_DEFS[name];
  const y = window.scrollY;
  fill(view, pageHead(def.eyebrow, def.title, def.intro), loading());
  let res;
  try {
    res = await api('GET', `/api/content/${name}`);
  } catch (e) {
    view.lastChild.replaceWith(loadError(e, () => showEditor(name)));
    return;
  }
  const ed = {
    name,
    res,
    data: res.data,
    sha: res.sha,
    original: JSON.stringify(res.data),
    errors: new Map(),
    rootErrors: [],
    open: new WeakSet(),
    fresh: new WeakSet(),
  };
  const ctx = {
    ed,
    changed() {
      setDirty(JSON.stringify(ed.data) !== ed.original);
    },
    errorFor: (path) => ed.errors.get(path),
    hasErrorUnder: (prefix) => [...ed.errors.keys()].some((k) => k === prefix || k.startsWith(`${prefix}.`)),
    rerender() {
      const sy = window.scrollY;
      render();
      window.scrollTo(0, sy);
    },
  };
  const render = () => {
    fill(view, 
      pageHead(def.eyebrow, def.title, def.intro),
      ed.rootErrors.length ? h('div', { class: 'error-banner', role: 'alert' }, ed.rootErrors.map((m) => h('p', {}, m))) : null,
      def.render(ed, ctx),
    );
  };
  editor = { name, ed, ctx, render };
  render();
  if (keepScroll) window.scrollTo(0, y);
}

saveBtn.addEventListener('click', async () => {
  if (!editor) return;
  const { name, ed, ctx } = editor;
  saveBtn.disabled = discardBtn.disabled = true;
  fill(saveBtn, h('span', { class: 'spinner' }), '儲存中…');
  try {
    const r = await api('PUT', `/api/content/${name}`, { data: ed.data, sha: ed.sha });
    setDirty(false);
    toast(r.unchanged ? '內容沒有變動' : '已儲存！網站約 1–3 分鐘後更新', 'ok');
    await showEditor(name, { keepScroll: true });
  } catch (e) {
    if (e.status === 422 && e.body.errors) {
      ed.errors = new Map();
      ed.rootErrors = [];
      for (const er of e.body.errors) {
        if (!er.path?.length) ed.rootErrors.push(er.message);
        else if (!ed.errors.has(er.path.join('.'))) ed.errors.set(er.path.join('.'), er.message);
      }
      ctx.rerender();
      toast(e.message, 'err', 6000);
      const first = view.querySelector('.error-banner, .has-error');
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      first?.querySelector('input, textarea')?.focus({ preventScroll: true });
    } else if (e.status === 409) {
      const reload = await confirmDialog({
        title: '內容已被更新，請重新整理',
        text: '在你編輯的時候，這個區塊在別的地方（另一個分頁或裝置）被修改過了。為了不蓋掉那邊的修改，這次沒有儲存。\n\n請重新整理載入最新內容，再把修改做一次。',
        ok: '重新整理',
        cancel: '先留在這裡',
      });
      if (reload) {
        setDirty(false);
        showEditor(name);
      }
    } else {
      toast(e.message, 'err', 6000);
    }
  } finally {
    saveBtn.disabled = discardBtn.disabled = false;
    saveBtn.textContent = '儲存並發布';
  }
});

discardBtn.addEventListener('click', async () => {
  if (!editor) return;
  const ok = await confirmDialog({ title: '放棄這次的修改？', text: '會回到上次儲存的內容。', ok: '放棄修改', danger: true });
  if (!ok) return;
  setDirty(false);
  showEditor(editor.name);
});

// ── 啟動 ───────────────────────────────────────────────
(async () => {
  try {
    me = await api('GET', '/api/me');
  } catch {}
  route();
})();

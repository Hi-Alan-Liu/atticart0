// 各區塊的編輯畫面。每個 render(ed, ctx) 直接修改 ed.data，ctx.changed() 標記有修改。
import { h, fill, icon, field, textList, chipsField, confirmDialog, toast, pickAndUpload, slugify, nextId } from './core.js';

// ── 可展開的清單項目（課程、商品、作品共用） ─────────────────
function itemCard({ ctx, obj, path, list, index, thumbUrl, showThumb = true, head, body, badges = [], onDelete, deleteDisabled }) {
  const { ed } = ctx;
  const pathKey = path.join('.');
  const hasErr = ctx.hasErrorUnder(pathKey);
  if (hasErr) ed.open.add(obj);
  const card = h('div', { class: `item${hasErr ? ' has-error' : ''}` });
  const titleEl = h('span', { class: 't' });
  const subEl = h('span', { class: 's' });
  const refreshHead = () => {
    const [t, s] = head();
    fill(titleEl, t || '（未填名稱）', ...badges.map((b) => h('span', { class: `badge ${b.cls || ''}` }, b.text)));
    subEl.textContent = s || '';
  };
  refreshHead();
  const bodyId = nextId('b');
  const toggle = h(
    'button',
    { class: 'item-main', type: 'button', 'aria-expanded': 'false', 'aria-controls': bodyId },
    showThumb ? (thumbUrl ? h('img', { class: 'thumb', src: thumbUrl, alt: '', loading: 'lazy' }) : h('span', { class: 'thumb empty' }, icon('photo'))) : null,
    h('span', { class: 'txt' }, titleEl, subEl),
    icon('down', 'chev'),
  );
  const move = (d) => {
    const j = index + d;
    [list[index], list[j]] = [list[j], list[index]];
    // 錯誤標記以位置對應，移動後就不準了，先清掉
    ed.errors.clear();
    ctx.changed();
    ctx.rerender();
  };
  const tools = h(
    'div',
    { class: 'item-tools' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': '往上移', title: '往上移', disabled: index === 0, onclick: () => move(-1) }, icon('up')),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': '往下移', title: '往下移', disabled: index === list.length - 1, onclick: () => move(1) }, icon('down')),
  );
  const bodyEl = h('div', { class: 'item-body', id: bodyId, hidden: true });
  const open = (v) => {
    toggle.setAttribute('aria-expanded', String(v));
    card.classList.toggle('open', v);
    bodyEl.hidden = !v;
    if (v) {
      ed.open.add(obj);
      if (!bodyEl.childElementCount) {
        bodyEl.append(
          ...body(),
          h(
            'div',
            { class: 'item-actions' },
            h(
              'button',
              { class: 'btn danger small', type: 'button', disabled: !!deleteDisabled, title: deleteDisabled || undefined, onclick: onDelete },
              icon('trash'),
              '刪除',
            ),
            h('button', { class: 'btn small', type: 'button', onclick: () => open(false) }, '收合'),
          ),
        );
      }
    } else ed.open.delete(obj);
  };
  toggle.addEventListener('click', () => open(!card.classList.contains('open')));
  bodyEl.addEventListener('input', refreshHead);
  bodyEl.addEventListener('change', refreshHead);
  card.append(h('div', { class: 'item-head' }, toggle, tools), bodyEl);
  if (ed.open.has(obj)) open(true);
  return card;
}

const addButton = (label, onclick) => h('button', { class: 'add-btn', type: 'button', onclick }, icon('plus'), label);

function photoField({ url, label, help, path, ctx, onReplace }) {
  const p = path.join('.');
  const err = ctx.errorFor(p);
  return h(
    'div',
    { class: `field${err ? ' has-error' : ''}`, dataset: { path: p } },
    h('span', { class: 'label' }, label),
    h(
      'div',
      { class: 'photo-field' },
      url ? h('img', { src: url, alt: '目前的照片' }) : h('span', { class: 'thumb empty' }, icon('photo')),
      h(
        'div',
        { class: 'photo-side' },
        onReplace ? h('button', { class: 'btn small', type: 'button', onclick: onReplace }, icon('photo'), '更換照片') : null,
        help ? h('p', { class: 'help' }, help) : null,
      ),
    ),
    err ? h('p', { class: 'err-msg' }, err) : null,
  );
}

async function upload(kind, ctx) {
  try {
    const r = await pickAndUpload(kind);
    if (r) {
      ctx.ed.res.images = { ...(ctx.ed.res.images || {}), [r.image]: r.url };
      toast('照片已上傳，記得按「儲存並發布」', 'ok');
    }
    return r;
  } catch (e) {
    toast(e.message, 'err', 6000);
    return null;
  }
}

const ALT_HELP = '用一句話描述照片裡有什麼（例：白色木框中的星夜夜燈，亮著暖黃小燈）。看不到圖片的人（使用螢幕閱讀器）和 Google 搜尋都會讀這段文字，對 SEO 有幫助。';

// ── 課程 ───────────────────────────────────────────────
const idTouched = new WeakSet();
const TAGS = ['招牌', '人氣', '新課程', '限定', '熱賣'];
const AUDIENCE = ['零基礎可', '親子', '小一以上', '成人', '團體可'];
const FOCUS = [
  ['', '置中（預設）'],
  ['50% 25%', '偏上'],
  ['50% 75%', '偏下'],
  ['25% 50%', '偏左'],
  ['75% 50%', '偏右'],
];

function uniqueId(base, groups, self) {
  const taken = new Set(groups.flatMap((g) => g.items).filter((c) => c !== self).map((c) => c.id));
  let id = base;
  for (let n = 2; !id || taken.has(id); n++) id = `${base || 'course'}-${n}`;
  return id;
}

function renderCourses(ed, ctx) {
  const groups = ed.data;
  const works = ed.res.works || [];
  const workByImage = new Map(works.map((w) => [w.image, w]));
  const root = h('div', {});
  const tagList = nextId('tags');
  root.append(h('datalist', { id: tagList }, TAGS.map((t) => h('option', { value: t }))));

  groups.forEach((g, gi) => {
    const gPath = [gi];
    const settingsErr = ['title', 'en', 'groupNote'].some((k) => ctx.errorFor(`${gi}.${k}`));
    const settings = h(
      'details',
      { class: 'card group-settings', open: settingsErr || ed.fresh.has(g) },
      h('summary', { class: 'btn ghost small' }, '分類設定（名稱、說明、排序）'),
      field(g, 'title', { label: '分類名稱', help: '例：單堂體驗', path: gPath, ctx }),
      field(g, 'en', { label: '英文小標', help: '顯示在分類名稱旁的小字，例：Tasting', path: gPath, ctx }),
      field(g, 'groupNote', {
        label: '分類說明',
        optional: true,
        multiline: true,
        rows: 2,
        help: '顯示在分類標題下方。沒有填價格的課程，網站會顯示「價格請洽」，可以在這裡統一說明。',
        path: gPath,
        ctx,
      }),
      h(
        'div',
        { class: 'item-actions' },
        h(
          'div',
          { class: 'item-tools' },
          h('button', { class: 'btn small', type: 'button', disabled: gi === 0, onclick: () => moveGroup(gi, -1) }, icon('up'), '分類上移'),
          h('button', { class: 'btn small', type: 'button', disabled: gi === groups.length - 1, onclick: () => moveGroup(gi, 1) }, icon('down'), '分類下移'),
        ),
        h(
          'button',
          {
            class: 'btn danger small',
            type: 'button',
            disabled: g.items.length > 0 || groups.length === 1,
            title: g.items.length ? '分類裡還有課程，請先刪除或移走課程' : undefined,
            onclick: async () => {
              if (!(await confirmDialog({ title: `刪除分類「${g.title || '未命名'}」？`, ok: '刪除', danger: true }))) return;
              groups.splice(gi, 1);
              ed.errors.clear();
              ctx.changed();
              ctx.rerender();
            },
          },
          icon('trash'),
          '刪除分類',
        ),
      ),
      g.items.length ? h('p', { class: 'help' }, '分類裡還有課程時不能刪除。') : null,
    );

    const items = h('div', { class: 'items' });
    g.items.forEach((c, i) => {
      const p = [gi, 'items', i];
      const thumb = c.work ? workByImage.get(c.work)?.url : null;
      items.append(
        itemCard({
          ctx,
          obj: c,
          path: p,
          list: g.items,
          index: i,
          thumbUrl: thumb,
          head: () => [c.name, [c.price || '價格請洽', c.duration, c.tag].filter(Boolean).join(' · ')],
          badges: ed.fresh.has(c) ? [{ text: '新', cls: 'new' }] : [],
          body: () => courseBody(c, p, g),
          onDelete: async () => {
            if (!(await confirmDialog({ title: `刪除課程「${c.name || '未命名'}」？`, text: '儲存後，網站上就不會再顯示這堂課。', ok: '刪除', danger: true }))) return;
            g.items.splice(i, 1);
            ed.errors.clear();
            ctx.changed();
            ctx.rerender();
          },
        }),
      );
    });
    if (!g.items.length) items.append(h('p', { class: 'empty-note' }, '這個分類還沒有課程'));

    root.append(
      h(
        'section',
        { class: 'group' },
        h(
          'div',
          { class: 'group-head' },
          h('div', {}, h('h2', {}, g.title || '（未命名分類）', h('span', { class: 'en' }, g.en || '')), g.groupNote ? h('p', { class: 'note' }, g.groupNote) : null),
        ),
        settings,
        items,
        addButton(`在「${g.title || '這個分類'}」新增課程`, () => {
          const c = { id: uniqueId('', groups, null), name: '', note: '' };
          g.items.push(c);
          ed.fresh.add(c);
          ed.open.add(c);
          ctx.changed();
          ctx.rerender();
          setTimeout(() => document.querySelector('.item.open input')?.focus(), 50);
        }),
      ),
    );
  });

  root.append(
    h('div', { class: 'group' }, addButton('新增課程分類', () => {
      const g = { title: '', en: '', items: [] };
      groups.push(g);
      ed.fresh.add(g);
      ctx.changed();
      ctx.rerender();
    })),
  );

  function moveGroup(gi, d) {
    [groups[gi], groups[gi + d]] = [groups[gi + d], groups[gi]];
    ed.errors.clear();
    ctx.changed();
    ctx.rerender();
  }

  function courseBody(c, p, g) {
    const idField = field(c, 'id', {
      label: '網址代號（id）',
      help: '用在網址錨點，例如 #course-rhone。只能用小寫英文、數字與 -。',
      path: p,
      ctx,
      onInput: () => idTouched.add(c),
    });
    const isNew = ed.fresh.has(c);
    const idInput = idField.querySelector('input');
    const nameField = field(c, 'name', {
      label: '課程名稱',
      help: '例：梵谷《隆河星夜》夜燈繪畫',
      path: p,
      ctx,
      onInput: (v) => {
        // 新課程：網址代號跟著名稱自動產生（中文名稱會用 course-編號）
        if (isNew && !idTouched.has(c)) {
          c.id = uniqueId(slugify(v), groups, c);
          idInput.value = c.id;
        }
      },
    });

    // 成品照：從作品牆挑
    const workPath = [...p, 'work'].join('.');
    const workErr = ctx.errorFor(workPath);
    const radioName = nextId('work');
    const focusImg = h('img', { class: 'focus-preview', alt: '縮圖預覽', hidden: !c.work });
    const updatePreview = () => {
      const w = workByImage.get(c.work);
      focusImg.hidden = !w;
      if (w) {
        focusImg.src = w.url;
        focusImg.style.objectPosition = c.workFocus || '50% 50%';
      }
    };
    const pick = (value, img, caption) =>
      h(
        'label',
        { class: 'pick' },
        h('input', {
          type: 'radio',
          name: radioName,
          value,
          checked: (c.work || '') === value,
          onchange: () => {
            if (value) c.work = value;
            else delete c.work;
            ctx.changed();
            updatePreview();
          },
        }),
        img ? h('img', { src: img, alt: '', loading: 'lazy' }) : h('span', { class: 'none' }, '不放照片'),
        h('span', { class: 'cap' }, caption),
      );
    const workPicker = h(
      'div',
      { class: `field${workErr ? ' has-error' : ''}`, dataset: { path: workPath } },
      h('span', { class: 'label' }, '成品照', h('span', { class: 'opt' }, '（選填）')),
      h('div', { class: 'pick-grid', role: 'radiogroup', 'aria-label': '成品照' }, pick('', null, '不使用'), works.map((w) => pick(w.image, w.url, w.title))),
      workErr ? h('p', { class: 'err-msg' }, workErr) : null,
      h('p', { class: 'help' }, '從「作品牆」挑一張當課程縮圖。想用新照片，請先到「作品牆」新增作品並儲存。'),
    );

    // 縮圖焦點
    const focusSelect = h(
      'select',
      { id: nextId(), 'aria-label': '縮圖焦點' },
      FOCUS.map(([v, l]) => h('option', { value: v, selected: (c.workFocus || '') === v }, l)),
      !FOCUS.some(([v]) => v === (c.workFocus || '')) ? h('option', { value: c.workFocus, selected: true }, `自訂：${c.workFocus}`) : null,
    );
    focusSelect.addEventListener('change', () => {
      if (focusSelect.value) c.workFocus = focusSelect.value;
      else delete c.workFocus;
      focusInput.value = c.workFocus || '';
      ctx.changed();
      updatePreview();
    });
    const focusField = field(c, 'workFocus', {
      label: '自訂焦點',
      optional: true,
      placeholder: '50% 60%',
      help: '進階：左右% 上下%，例如 50% 65% 代表往下偏一點。',
      path: p,
      ctx,
      onInput: updatePreview,
    });
    const focusInput = focusField.querySelector('input');
    updatePreview();

    const moveSelect = h(
      'select',
      { id: nextId() },
      groups.map((gg, j) => h('option', { value: j, selected: gg === g }, gg.title || `分類 ${j + 1}`)),
    );
    moveSelect.addEventListener('change', () => {
      const to = groups[Number(moveSelect.value)];
      if (to === g) return;
      g.items.splice(g.items.indexOf(c), 1);
      to.items.push(c);
      ed.errors.clear();
      ctx.changed();
      ctx.rerender();
      toast(`已移到「${to.title || '分類'}」的最後面`);
    });

    const advErr = ['id', 'workFocus'].some((k) => ctx.errorFor([...p, k].join('.')));
    return [
      nameField,
      field(c, 'note', { label: '說明', help: '一句話介紹，顯示在課程名稱下方。例：零基礎也能帶走一幅完整作品', path: p, ctx }),
      h(
        'div',
        { class: 'row2' },
        field(c, 'price', { label: '價格', optional: true, placeholder: 'NT$1,200', help: '例 NT$1,200；留空 = 價格請洽', path: p, ctx }),
        field(c, 'unit', { label: '單位', optional: true, placeholder: '/ 人', help: '顯示在價格後面，例：/ 人', path: p, ctx }),
      ),
      h(
        'div',
        { class: 'row2' },
        field(c, 'duration', { label: '時長', optional: true, placeholder: '2 小時', help: '例：2 小時、3–3.5 小時', path: p, ctx }),
        field(c, 'tag', { label: '標籤', optional: true, list: tagList, placeholder: '招牌', help: '顯示在課程旁的小標，例：招牌、人氣（建議 2–3 個字）', path: p, ctx }),
      ),
      chipsField(c, 'audience', { label: '適合對象', optional: true, suggestions: AUDIENCE, help: '輸入後按 Enter 加入，可以加好幾個。', path: p, ctx }),
      field(c, 'slots', { label: '可預約時段', optional: true, placeholder: '週三至週日 13:30–20:30', path: p, ctx }),
      workPicker,
      h(
        'details',
        { class: 'advanced', open: advErr },
        h('summary', {}, '進階設定'),
        h('div', { class: 'field' }, h('label', { for: moveSelect.id }, '所屬分類'), moveSelect),
        h('div', { class: 'field' }, h('label', { for: focusSelect.id }, '縮圖焦點'), focusSelect, focusImg, h('p', { class: 'help' }, '縮圖被裁成小方塊時，要對準照片的哪個位置。')),
        focusField,
        idField,
        isNew ? null : h('p', { class: 'warn-box' }, '注意：改了網址代號，原本指向這堂課的連結（例如 #course-rhone）就會失效。沒有特別需要請不要改。'),
      ),
    ];
  }

  return root;
}

// ── 主打商品 ───────────────────────────────────────────
function renderProducts(ed, ctx) {
  const list = ed.data;
  const images = () => ed.res.images || {};
  const items = h('div', { class: 'items' });
  list.forEach((p, i) => {
    const path = [i];
    items.append(
      itemCard({
        ctx,
        obj: p,
        path,
        list,
        index: i,
        thumbUrl: images()[p.image],
        head: () => [p.name, [p.price, p.desc].filter(Boolean).join(' · ')],
        badges: ed.fresh.has(p) ? [{ text: '新', cls: 'new' }] : [],
        body: () => [
          photoField({
            url: images()[p.image],
            label: '商品照片',
            help: '建議用正方形或直式照片。換照片後，舊照片會在儲存時一併移除。',
            path: [...path, 'image'],
            ctx,
            onReplace: async () => {
              const r = await upload('products', ctx);
              if (!r) return;
              p.image = r.image;
              ctx.changed();
              ctx.rerender();
            },
          }),
          field(p, 'name', { label: '商品名稱', help: '例：梵谷星夜立體夜燈', path, ctx }),
          field(p, 'desc', { label: '簡短說明', help: '尺寸、特色或適合的場合，例：20 × 25 cm · Pinkoi 獨賣 · 接單製作', path, ctx }),
          field(p, 'price', { label: '價格', placeholder: 'NT$2,980', help: '例：NT$2,980', path, ctx }),
          field(p, 'href', {
            label: 'Pinkoi 商品網址',
            type: 'url',
            inputmode: 'url',
            placeholder: 'https://www.pinkoi.com/product/…',
            help: '貼上 Pinkoi 商品頁的網址即可，網站會自動加上追蹤參數（UTM）。',
            path,
            ctx,
          }),
          field(p, 'alt', { label: '照片描述', multiline: true, rows: 2, help: ALT_HELP, path, ctx }),
        ],
        onDelete: async () => {
          if (list.length === 1) return toast('至少要保留一個商品', 'err');
          if (!(await confirmDialog({ title: `刪除商品「${p.name || '未命名'}」？`, text: '商品照片也會在儲存時一起移除。', ok: '刪除', danger: true }))) return;
          list.splice(i, 1);
          ed.errors.clear();
          ctx.changed();
          ctx.rerender();
        },
      }),
    );
  });
  return h(
    'div',
    {},
    items,
    addButton('新增商品（先選照片）', async () => {
      const r = await upload('products', ctx);
      if (!r) return;
      const p = { name: '', desc: '', price: '', href: '', image: r.image, alt: '' };
      list.push(p);
      ed.fresh.add(p);
      ed.open.add(p);
      ctx.changed();
      ctx.rerender();
    }),
  );
}

// ── 作品牆 ─────────────────────────────────────────────
function renderWorks(ed, ctx) {
  const list = ed.data;
  const images = () => ed.res.images || {};
  const usedBy = ed.res.usedBy || {};
  const items = h('div', { class: 'items' });
  list.forEach((w, i) => {
    const path = [i];
    const used = usedBy[w.image];
    items.append(
      itemCard({
        ctx,
        obj: w,
        path,
        list,
        index: i,
        thumbUrl: images()[w.image],
        head: () => [w.title, w.medium],
        badges: [...(ed.fresh.has(w) ? [{ text: '新', cls: 'new' }] : []), ...(used ? [{ text: '課程縮圖' }] : [])],
        deleteDisabled: used ? `這張是課程「${used.join('、')}」的成品照` : null,
        body: () => [
          photoField({ url: images()[w.image], label: '照片', help: `檔名：${w.image}`, path: [...path, 'image'], ctx }),
          used ? h('p', { class: 'used-note' }, `這張照片是課程「${used.join('、')}」的成品照。要刪除的話，請先到「課程」把成品照換掉。`) : null,
          field(w, 'title', { label: '作品名稱', help: '例：梵谷星夜立體夜燈', path, ctx }),
          field(w, 'medium', { label: '類別／材質', help: '顯示在名稱下方的小字，例：燈畫課程作品、紙、LED、木框', path, ctx }),
          field(w, 'alt', { label: '照片描述', multiline: true, rows: 3, help: ALT_HELP, path, ctx }),
        ],
        onDelete: async () => {
          if (list.length === 1) return toast('作品牆至少要保留一件作品', 'err');
          if (!(await confirmDialog({ title: `刪除作品「${w.title || '未命名'}」？`, text: '照片也會在儲存時一起從網站移除。', ok: '刪除', danger: true }))) return;
          list.splice(i, 1);
          ed.errors.clear();
          ctx.changed();
          ctx.rerender();
        },
      }),
    );
  });
  return h(
    'div',
    {},
    h('p', { class: 'info-box' }, '網站上的作品會依照這裡的順序排列。照片會自動縮小到適合網頁的大小。'),
    items,
    addButton('新增作品（先選照片）', async () => {
      const r = await upload('works', ctx);
      if (!r) return;
      const w = { title: '', medium: '', image: r.image, alt: '' };
      list.push(w);
      ed.fresh.add(w);
      ed.open.add(w);
      ctx.changed();
      ctx.rerender();
    }),
  );
}

// ── 聯絡資訊 ───────────────────────────────────────────
function renderContact(ed, ctx) {
  const d = ed.data;
  const url = (key, label, help, placeholder) => field(d, key, { label, help, placeholder, type: 'url', inputmode: 'url', path: [], ctx });
  return h(
    'div',
    {},
    h(
      'section',
      { class: 'card' },
      h('div', { class: 'card-title' }, h('h2', {}, '基本資料')),
      field(d, 'company', { label: '公司名稱', help: '顯示在網站最下方', path: [], ctx }),
      field(d, 'address', { label: '地址', path: [], ctx }),
      url('mapUrl', 'Google 地圖連結', '在 Google 地圖按「分享」→「複製連結」後貼上'),
      field(d, 'phone', { label: '電話', type: 'tel', inputmode: 'tel', placeholder: '0973-277-157', help: '格式例：0973-277-157 或 07-1234567', path: [], ctx }),
      field(d, 'email', { label: 'Email', type: 'email', inputmode: 'email', path: [], ctx }),
    ),
    h(
      'section',
      { class: 'card' },
      h('div', { class: 'card-title' }, h('h2', {}, '社群與私訊連結')),
      url('facebook', 'Facebook 粉專網址', null, 'https://www.facebook.com/…'),
      url('instagram', 'Instagram 網址', null, 'https://www.instagram.com/…'),
      url('messenger', 'Messenger 私訊連結', '例：https://m.me/ATTICART0（預約按鈕會用到）'),
      url('igDirect', 'IG 私訊連結', '例：https://ig.me/m/atticart0（預約按鈕會用到）'),
      url('pinkoi', 'Pinkoi 商店網址', '網站會自動加上追蹤參數（UTM），貼乾淨的網址即可'),
    ),
  );
}

// ── 預約須知 ───────────────────────────────────────────
function renderBooking(ed, ctx) {
  const d = ed.data;
  d.steps ||= [];
  return h(
    'section',
    { class: 'card' },
    textList(d.steps, {
      label: '預約步驟',
      help: '依序顯示在課程菜單下方的「預約方式」。',
      itemLabel: '步驟',
      path: ['steps'],
      ctx,
      addLabel: '新增步驟',
    }),
    field(d, 'slotsNote', { label: '時段說明', optional: true, multiline: true, rows: 2, help: '例：珍珠系列可預約時段：週三至週日 13:30–20:30', path: [], ctx }),
  );
}

// ── 理念與合作 ─────────────────────────────────────────
function renderStudio(ed, ctx) {
  const d = ed.data;
  for (const k of ['philosophy', 'clients', 'spaceUses']) d[k] ||= [];
  return h(
    'div',
    {},
    h(
      'section',
      { class: 'card' },
      textList(d.philosophy, { label: '理念（關於我們）', help: '每一段是一個段落，依序浮現在「關於」區塊。', itemLabel: '段落', multiline: true, path: ['philosophy'], ctx, addLabel: '新增段落' }),
    ),
    h(
      'section',
      { class: 'card' },
      textList(d.clients, { label: '合作單位', help: '曾合作的企業、機關或學校。', itemLabel: '合作單位', path: ['clients'], ctx, addLabel: '新增合作單位' }),
    ),
    h(
      'section',
      { class: 'card' },
      textList(d.spaceUses, { label: '包場用途', help: '顯示在「空間包場」區塊。', itemLabel: '用途', path: ['spaceUses'], ctx, addLabel: '新增用途' }),
      field(d, 'spaceCapacityNote', { label: '包場人數說明', multiline: true, rows: 2, path: [], ctx }),
    ),
  );
}

export const SECTION_DEFS = {
  courses: {
    eyebrow: 'COURSES',
    title: '課程',
    intro: '點一下課程可以展開修改；用右邊的箭頭調整順序。',
    summary: '課程名稱、價格、時段與成品照',
    render: renderCourses,
  },
  products: {
    eyebrow: 'SHOP',
    title: '主打商品',
    intro: '首頁「月光小舖」的商品卡片，點了會連到 Pinkoi。',
    summary: '小舖商品、照片與 Pinkoi 連結',
    render: renderProducts,
  },
  works: {
    eyebrow: 'WORKS',
    title: '作品牆',
    intro: '首頁曬衣繩上的作品照片。',
    summary: '新增、排序作品照片與說明',
    render: renderWorks,
  },
  contact: {
    eyebrow: 'CONTACT',
    title: '聯絡資訊',
    intro: '電話、地址與社群連結，網站各處的聯絡按鈕都會用到。',
    summary: '電話、地址、Email、社群連結',
    render: renderContact,
  },
  booking: {
    eyebrow: 'BOOKING',
    title: '預約須知',
    intro: '課程菜單下方的預約步驟與時段說明。',
    summary: '預約步驟與時段說明',
    render: renderBooking,
  },
  studio: {
    eyebrow: 'ABOUT',
    title: '理念與合作',
    intro: '「關於」的理念段落、合作單位與空間包場資訊。',
    summary: '理念、合作單位、包場用途',
    render: renderStudio,
  },
};

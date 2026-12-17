// 內容資料：之後改由 CMS（Sanity）提供，欄位先照這裡的形狀設計。
// 價格與課程資訊整理自 site123 官網與 Pinkoi 商品頁（2026-12 查核）。

const utm = 'utm_source=atticart_site&utm_medium=referral&utm_campaign=moon_shop';
const pinkoi = (id: string) => `https://www.pinkoi.com/product/${id}?${utm}`;

export const contact = {
  company: '屋塔數位美術有限公司',
  address: '高雄市新興區仁愛一街82號',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=22.6297922,120.3073396',
  phone: '0973-277-157',
  phoneHref: 'tel:+886973277157',
  email: 'atticart0@gmail.com',
  facebook: 'https://www.facebook.com/ATTICART0',
  instagram: 'https://www.instagram.com/atticart0/',
  pinkoi: `https://www.pinkoi.com/store/atticart?${utm}`,
  messenger: 'https://m.me/ATTICART0',
  igDirect: 'https://ig.me/m/atticart0',
};

export const philosophy = [
  '我們將藝術化為一件最浪漫的事——讓人們在皎潔明亮的月光下畫畫。',
  '精心擺盤工具與材料，就好像親臨了一場美味的藝術饗宴。',
  '我們的角色是藝術引導，帶著你自由且輕鬆地勾勒出屬於自己的畫面。',
];

// 作品：照片取自工作室自己的舊官網（site123）與 Pinkoi 商品頁（2026-12），檔案在 src/assets/works/。
// image 為檔名；說明只寫來源頁面上寫明的內容。之後拿到原檔可直接同名替換。
export type Work = { title: string; medium: string; image: string; alt: string };
export const works: Work[] = [
  { title: '梵谷星夜立體夜燈', medium: '立體名畫系列 · 紙、LED、木框', image: 'starry-night-lamp.jpg', alt: '白色木框中的梵谷《星夜》立體夜燈，漩渦星空點著暖黃 LED 小燈，前方有立體的柏樹與小村莊' },
  { title: '隆河的星夜', medium: '燈畫課程作品', image: 'rhone-starry-night-lamp.jpg', alt: '白框燈畫：梵谷《隆河的星夜》，河面金黃倒影亮著小燈，右下角站著一對立體小人偶' },
  { title: '珍珠寶石月亮', medium: '珍珠系列繪畫課程', image: 'pearl-moon-painting.jpg', alt: '圓形白色月亮肌理畫，中間一道粉藍珍珠光澤的裂紋，靠在白紗前' },
  { title: '珍珠海洋美感', medium: '珍珠系列設計課程', image: 'pearl-ocean-design.jpg', alt: '方形海洋主題畫板，湖水藍與粉色漸層上斜放貝殼、珍珠與海星' },
  { title: '森林系小樹圈', medium: '碎葉 · 樹枝手作掛飾', image: 'forest-wreath.jpg', alt: '米白畫布上用柏葉、樹枝與乾燥小花圍成的花圈，中間木片手寫 Welcome' },
  { title: '春來福到', medium: '立體花藝春聯', image: 'spring-floral-couplet.jpg', alt: '紅邊菱形春聯，苔綠底上是金色立體「春」字，旁邊點綴金葉與乾燥花' },
  { title: '飛天彩虹獨角獸', medium: '流動公仔系列', image: 'rainbow-unicorn.jpg', alt: '白色獨角獸公仔，身上流動的彩虹色紋路，金色獨角與尾巴，背上一對白色翅膀' },
  { title: '絨毛兔兔花束', medium: '森林系畢業花束', image: 'bunny-bouquet.jpg', alt: '白色包裝紙中的森林系花束，中央一隻戴畢業帽的白色絨毛兔，周圍是雛菊與綠葉' },
  { title: '馬戲團聖誕樹', medium: '聖誕花藝課程', image: 'circus-christmas-tree.jpg', alt: '綴滿金色鈴鐺、紅果與木片層架的小聖誕樹，背景是紅色布幕' },
];

// 課程：只填業主已提供的事實。缺的資訊（價格、年齡、人數、時段…）列在 docs/owner-todo.md，拿到再補欄位。
export type Course = {
  /** 錨點：菜單上每堂課是 #course-<id>（小舖的課程連結指向 #course-rhone） */
  id: string;
  name: string;
  note: string;
  duration?: string;
  /** 沒填 = 價格請洽；由組標題下方的 groupNote 統一說明，不逐列重複 */
  price?: string;
  /** 計價單位：只在業主寫明時填（目前只有《隆河星夜》寫明一人價） */
  unit?: string;
  tag?: string;
  /** 適合對象標籤：只能放已知事實 */
  audience?: string[];
  /** 可預約時段：只能放已知事實 */
  slots?: string;
  /** 成品照：works 裡的檔名（src/assets/works/），菜單顯示縮圖 */
  work?: string;
  /** 縮圖裁切焦點（CSS object-position），預設置中 */
  workFocus?: string;
};

export type CourseGroup = {
  title: string;
  en: string;
  /** 組標題下方的一行說明 */
  groupNote?: string;
  items: Course[];
};

const pearlSlots = '週三至週日 13:30–20:30';

export const courseGroups: CourseGroup[] = [
  {
    title: '單堂體驗',
    en: 'Tasting',
    items: [
      { id: 'acrylic', name: '壓克力 / 油畫', note: '零基礎也能帶走一幅完整作品', price: 'NT$1,200', audience: ['零基礎可'] },
      { id: 'pearl-moon', name: '珍珠寶石月亮繪畫', note: '屋塔房獨家珍珠系列', duration: '2 小時', price: 'NT$1,680', tag: '招牌', slots: pearlSlots, work: 'pearl-moon-painting.jpg', workFocus: '50% 65%' },
      { id: 'pearl-ocean', name: '珍珠海洋美感設計', note: '屋塔房獨家珍珠系列', duration: '2 小時', price: 'NT$1,980', slots: pearlSlots, work: 'pearl-ocean-design.jpg' },
      // Pinkoi 上也有這堂課的頁面：pinkoi('JQVLdYUk')。是否列為報名管道，待業主確認（docs/owner-todo.md）。
      { id: 'rhone', name: '梵谷《隆河星夜》夜燈繪畫', note: '畫完點亮，帶回一盞星夜', duration: '3–3.5 小時', price: 'NT$2,980', unit: '/ 人', tag: '人氣', work: 'rhone-starry-night-lamp.jpg', workFocus: '50% 55%' },
    ],
  },
  {
    title: '常態課程',
    en: 'Regulars',
    groupNote: '費用與時段依班別安排，歡迎私訊或來電詢問',
    items: [
      { id: 'kids', name: '國小美術', note: '平面繪畫 · 立體捏塑 · 電腦繪圖', audience: ['小一以上'] },
      { id: 'adult', name: '成人繪畫', note: '水彩 · 素描 · 插畫，依程度安排' },
      { id: 'family', name: '親子單堂體驗', note: '大手牽小手，一起完成一件作品' },
    ],
  },
  {
    title: '數位課程',
    en: 'Digital',
    items: [
      { id: '3dsmax', name: '3DS MAX', note: '4 堂 × 2 小時 · 家教 NT$9,600', price: '團班 NT$4,800' },
      { id: 'zbrush', name: 'ZBrush', note: '4 堂 × 2 小時 · 家教 NT$12,000', price: '團班 NT$6,000' },
    ],
  },
];

// 預約須知：只寫已知事實（付款期限是否適用所有課程，待業主確認）
export const bookingNotes = {
  steps: ['選好課程與想上的日期', '私訊 Facebook／Instagram，或來電告訴我們', '請於上課前 3 天完成付款'],
  pearlSlots: `珍珠系列可預約時段：${pearlSlots}`,
};

// 主打商品：僅列入 2026-12 查核時仍在 Pinkoi 上架的商品。照片取自各商品的 Pinkoi 商品頁（src/assets/products/）。
export type Product = { name: string; desc: string; price: string; href: string; image: string; alt: string };
export const products: Product[] = [
  {
    name: '梵谷星夜立體夜燈',
    desc: '20 × 25 cm · Pinkoi 獨賣 · 接單製作',
    price: 'NT$2,980',
    href: pinkoi('2kfCHbce'),
    image: 'starry-night-lamp.jpg',
    alt: '白色木框中的梵谷《星夜》立體夜燈，星空與月亮亮著暖黃小燈',
  },
  // 《隆河星夜》夜燈繪畫課已移回課程菜單（courseGroups 的 id: 'rhone' → #course-rhone）。
  // 原 Pinkoi 課程頁 pinkoi('JQVLdYUk')、照片 rhone-lamp-class.jpg 保留，是否放回待業主確認。
  {
    name: '絨毛兔兔森林系花束',
    desc: '畢業 · 生日 · 送給重要的人',
    price: 'NT$1,980',
    href: pinkoi('KxtpFAg6'),
    image: 'bunny-bouquet.jpg',
    alt: '白色包裝的森林系花束，中央是戴畢業帽的絨毛兔',
  },
];

export const clients = [
  '漢神巨蛋', '京城建設', '晶英國際行館', 'VOLVO', '三商美邦人壽', '高雄市文化局',
  '國立科學工藝博物館', '駁二藝術特區', '文藻外語大學', '勞工局 R7', 'YS 青年職涯中心',
];

export const spaceUses = ['求婚包場', '寶寶週歲 · 抓周', '生日派對', '企業包場（最多 8 人）', '小型會議', '師資合作開課'];
// 只用既有事實：畫室包場上限 8 人；外派授課（老師帶材料到你的場地）。外派人數上限待業主確認。
export const spaceCapacityNote = '畫室包場最多 8 人；人數較多的團體，歡迎洽詢外派授課。';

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

export type Course = {
  name: string;
  note: string;
  duration?: string;
  price: string;
  tag?: string;
};

export const courseGroups: { title: string; en: string; items: Course[] }[] = [
  {
    title: '單堂體驗',
    en: 'Tasting',
    items: [
      { name: '壓克力 / 油畫', note: '零基礎也能帶走一幅完整作品', price: 'NT$1,200' },
      { name: '珍珠寶石月亮繪畫', note: '屋塔房獨家珍珠系列', duration: '2 小時', price: 'NT$1,680', tag: '招牌' },
      { name: '珍珠海洋美感設計', note: '屋塔房獨家珍珠系列', duration: '2 小時', price: 'NT$1,980' },
      { name: '梵谷《隆河星夜》夜燈繪畫', note: '畫完點亮，帶回一盞星夜', duration: '3–3.5 小時', price: 'NT$2,980', tag: '人氣' },
    ],
  },
  {
    title: '常態課程',
    en: 'Regulars',
    items: [
      { name: '國小美術', note: '平面繪畫 · 立體捏塑 · 電腦繪圖（小一以上）', price: '歡迎洽詢' },
      { name: '成人繪畫', note: '水彩 · 素描 · 插畫，依程度安排', price: '歡迎洽詢' },
      { name: '親子單堂體驗', note: '大手牽小手，一起完成一件作品', price: '歡迎洽詢' },
    ],
  },
  {
    title: '數位課程',
    en: 'Digital',
    items: [
      { name: '3DS MAX', note: '4 堂 × 2 小時 · 家教 NT$9,600', price: '團班 NT$4,800' },
      { name: 'ZBrush', note: '4 堂 × 2 小時 · 家教 NT$12,000', price: '團班 NT$6,000' },
    ],
  },
];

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
  {
    name: '《隆河星夜》夜燈繪畫課',
    desc: '想自己畫一盞？來屋塔房上課',
    price: 'NT$2,980 / 人',
    href: pinkoi('JQVLdYUk'),
    image: 'rhone-lamp-class.jpg',
    alt: '深色木框燈畫：梵谷《隆河的星夜》，河面金黃燈影與一對立體小人偶',
  },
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

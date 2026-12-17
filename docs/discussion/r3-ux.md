# 第 3 輪｜UX／前端＋內容策略：最終表態與實作規格

## 最終表態
- **A. 星芒：採用「按下時冒 3 顆」（動態設計師第 2 輪的版本）。**
  - 理由：hover 時冒出的裝飾，鍵盤和觸控使用者都看不到。按下時冒星芒是「操作被收到了」的回饋，桌機、手機都一樣，有實際用處。
  - 限制：
    - `aria-hidden`、`pointer-events:none`，用絕對定位，不造成版面位移，也**不延遲連結跳轉**。
    - reduced-motion 時關閉。
- **B. 7 天回訪精簡版：不做。** 只用 sessionStorage 判斷同一次瀏覽、直接跳過開場。多一種狀態就多一組測試，收益很小。
- **C. 《隆河星夜》：同意藝術總監，移回菜單。**
  - 小舖只放 2 件商品，加 1 條月牙 icon 的文字連結，連到菜單裡這堂課。
  - 小舖格線同時改成 2 欄置中，避免 3 欄空一格。
  - 我撤回「課程樣式卡」的提案：只要它還是卡片，就還是會被當成商品。
- **D. 「預約這堂」面板：這次做。**
  - 面板只用既有的 FB、IG、電話、Email 四個管道，訊息範本是我們寫的詢問句型，沒有承諾任何事實，所以不需要先問業主。
  - 業主要確認的只有一件事：主要接單的管道是哪一個。確認之前，FB 放第一位，與現況一致。
- **E. 斷點：**

  | 寬度 | 構圖 |
  |---|---|
  | ≥1101px | 左月右文 |
  | 768–1100px | 上文下月，標題置中，月牙約 90vw、左側出血 |
  | <768px | 手機版：上文下月，月牙約 110vw |

  另外，`max-height:500px and (orientation:landscape)`（手機橫放）時不 pin、不做推進，直接顯示靜態最終畫面。這個 hero 斷點跟作品區的 `wide`（768px）互相獨立。

---

## 實作規格

### 1. `src/data/site.ts`
**`contact` 新增**（目前寫死在 CourseMenu 裡）：
- `messenger: 'https://m.me/ATTICART0'`
- `igDirect: 'https://ig.me/m/atticart0'`

**`Course` 型別：**
```ts
export type Course = {
  id: string;            // 錨點與面板用：course-<id>
  name: string;
  note: string;
  duration?: string;
  price: string | null;  // null = 價格請洽（不再寫「歡迎洽詢」字串）
  unit?: string;         // 計價單位，只在已知時填
  tag?: string;
  audience?: string[];   // 適合對象：只能放既有事實
  slots?: string;        // 可預約時段：只能放既有事實
  work?: string;         // 對應 works[].image 的成品照
  workFocus?: string;    // 縮圖的 object-position，例如 '50% 45%'
};
```

**各課程的資料**（只用已知事實）：

| 課程 | id | 欄位 |
|---|---|---|
| 壓克力／油畫 | `acrylic-oil` | `audience:['零基礎可']`（來源是 note「零基礎也能…」） |
| 珍珠寶石月亮 | `pearl-moon` | `slots:'週三至週日 13:30–20:30'`、`work:'pearl-moon-painting.jpg'` |
| 珍珠海洋 | `pearl-ocean` | `slots` 同上、`work:'pearl-ocean-design.jpg'` |
| 隆河星夜 | `rhone-lamp` | `unit:'/ 人'`（來源是商品頁「NT$2,980 / 人」）、`work:'rhone-starry-night-lamp.jpg'` |
| 國小美術 | `kids-art` | `price:null`、`audience:['小一以上']`，note 裡的「（小一以上）」刪掉，改由標籤顯示 |
| 成人繪畫 | `adult` | `price:null` |
| 親子單堂 | `parent-child` | `price:null` |
| 3DS MAX | `3dsmax` | 不變 |
| ZBrush | `zbrush` | 不變 |

**其他資料：**
- `courseGroups` 新增選填的 `groupNote?: string`。常態課程填 `'費用與時段請直接詢問'`。
- `products`：刪掉《隆河星夜》夜燈繪畫課這一筆。Pinkoi 網址 `pinkoi('JQVLdYUk')` 保留在註解裡，等業主確認後再決定要不要放回去。`rhone-lamp-class.jpg` 不要刪。
- 新增 `shopCourseLink = { text: '想自己畫一盞？《隆河星夜》夜燈繪畫課在課程菜單', href: '#course-rhone-lamp' }`。
- 新增 `bookingNotes`：
  - `'選好課程與想上的日期'`
  - `'私訊 FB／IG、來電或寄信告訴我們'`
  - `'請於上課前 3 天完成付款'`
  - 珍珠時段另外一行：`'珍珠系列可預約時段：週三至週日 13:30–20:30'`

### 2. 課程菜單（CourseMenu.astro）
**版面**
- 桌機（≥901px）從 3 欄改成 **2 欄**：`grid-template-columns: 1.2fr 1fr`。左欄是單堂體驗；右欄上下疊常態課程和數位課程。這樣數位課程欄就不會空。
- 分隔線改成只在兩欄之間畫一條。
- ≤900px 維持單欄。

**每一列（li）**
- 設 `id="course-{id}"`，並加 `scroll-margin-top: 88px` 避開固定的導覽列。
- 結構是 grid：`[縮圖 72px] [內容]`。同一組裡只要有任一堂課有縮圖，整組都保留 72px 的縮圖欄，沒照片的那欄留白、不放占位圖。手機縮圖 64px。
- 縮圖：
  - `<button class="menu__thumb" aria-label="看「{name}」成品照">`，裡面用 `Picture`，來源是 works 的 glob。
  - `widths:[144,216]`、`sizes:"72px"`、`loading=lazy`。
  - 方形 `object-fit:cover`，`object-position` 用 workFocus，圓角 6px，外框 `box-shadow: 0 0 0 1px var(--gold-ink)`。
  - 點了打開共用的 `<dialog class="lightbox">`：圖片寬 720、圖說用 works 的 title＋medium，加一顆關閉鈕。開啟時呼叫 `lenis.stop()`，關閉時 `lenis.start()`，然後把焦點還給縮圖。
- 價格：
  - `price` 有值時照舊顯示，後面接 `unit`。
  - `price===null` 時不畫點線、不顯示價格，只在組標題下方顯示一次 groupNote。三列「歡迎洽詢」就此消失。
- 標籤：note 下方顯示 `audience` 和 `slots`。
  - 樣式是細金框膠囊：0.8rem、`color: var(--gold-ink)`。
  - 跟「招牌」「人氣」這類 tag 用不同樣式（tag 是實心香檳底，audience 是只有框線）。
- 預約連結：note 列最後加 `<a class="menu__book" href="#booking" data-course="{id}">預約這堂 <span aria-hidden="true">›</span></a>`。
  - 字級 0.94rem、gold-ink，`display:inline-flex; min-height:44px; align-items:center`。
  - 沒有 JS 時就是跳到預約卡；有 JS 時攔截點擊、打開面板。
  - 價格請洽的課程，連結文字改成「詢問這堂」。

**字級與對比（全站 token）**
- `--text-muted: #5a4f40`：在 ivory 上約 7.0:1、在白底上約 8.0:1（原本是 5.2:1）。
- `--text-soft: #6e6352`：導覽列連結和 hero lede 用，在 pearl 上約 5.4:1（原本是 4.7:1）。
- 字級：
  - `.menu__note`、`.lantern__body p`、`.space p`、`.booking p` 改成 **0.94rem（約 16px）**。
  - `.chips li` 改成 0.88rem；`.menu__tag` 改成 0.76rem。
  - `.legal` 維持原樣。

**預約卡（`<aside id="booking">`）**
- 用 `<ol>` 呈現 bookingNotes 的 3 個步驟，珍珠時段另起一行。
- 按鈕依序：FB 私訊（金色主鈕）、IG 私訊、撥打電話、寄 Email。後三顆是實心次要鈕，Email 是新加的既有管道。

**預約面板（`<dialog id="book-dialog" aria-labelledby="book-title">`，全站共用一個）**
- 呼叫 `showModal()`；Esc 或關閉鈕關掉；關閉後焦點回到觸發的連結；加上 `data-lenis-prevent`。
- 手機從底部滑出，桌機置中。
- 內容：
  - 標題：「預約：{name}」
  - 一行已知資訊：價格／unit、時長、時段（沒有的欄位就不顯示）
  - 唯讀的 `<textarea>`，放訊息範本：
    ```
    您好，我想預約「{name}」。
    希望日期／時段：
    人數：
    參加者年齡（兒童課程）：
    聯絡電話：
    ```
- 按鈕：
  - 「複製訊息」是金色主鈕。用 `navigator.clipboard.writeText`，失敗時退回 `textarea.select()`＋`execCommand('copy')`。成功後在 `aria-live="polite"` 區域顯示「已複製，貼到私訊即可」。
  - 次要鈕：FB 私訊、IG 私訊（新分頁開，連結上沒辦法帶入文字，所以要先複製）、Email（`mailto:` 帶 `subject=預約：{name}` 和 `body=` 範本，記得 encode）、撥打電話（`tel:`）。
- reduced-motion 時不做滑入動畫。

### 3. 小舖（MoonShop.astro）
- 卡片改成 2 張：`grid-template-columns: repeat(2, minmax(0, 340px)); justify-content:center`。≤860px 時單欄、`max-width:420px`。
- 格線下方、「逛 Pinkoi」按鈕上方放 `shopCourseLink`：
  - 小月牙 SVG icon（aria-hidden）＋文字＋「→」。
  - 樣式：gold-ink、1rem、`min-height:44px`，底線動態沿用頁尾連結。
- 「在 Pinkoi 查看」：0.82rem 改成 **0.94rem**，`color: var(--gold-ink)`，加外連 icon（aria-hidden）。sr-only 的「另開新視窗」保留。
- 空白：
  - `.courses` 的 padding-bottom 和 `.shop` 的 padding-top 都改成 `clamp(64px, 8vw, 112px)`。
  - `.shop` 的 padding-bottom 也一樣。
  - reveal 觸發點從 `top 88%` 改成 `top 95%`，位移從 24px 改成 16px。

### 4. 包場文案（SpaceDawn.astro，只用既有事實）
- 「場地租借」卡的 uses 列表下方加一行說明：「**畫室包場最多 8 人；人數較多的團體，歡迎洽詢外派授課。**」
- 「外派授課」本來就寫在企業合作卡的內文裡（老師可帶材料到你的場地）。這句只是引導，不承諾能容納多少人。
- 視覺（月牙、米白底、標籤統一）照藝術總監的規格。

### 5. 按鈕、觸控、可點性
- **次要鈕 `.btn--line`**（取代目前預設的白框）：
  - `background: var(--ivory)`；邊框 `box-shadow: inset 0 0 0 1.25px var(--gold-deep)`；左側 18px icon（aria-hidden）。
  - gold-deep 在白底上約 4.0:1，符合非文字元素 ≥3:1 的要求。
  - hover、active 照動態設計師的規格。
- **觸控目標**：
  - `.btn` 一律 `min-height:44px`。
  - `.nav__cta` 視覺尺寸不變，用 `::before { inset:-6px 0 }` 把點擊範圍擴到 ≥44px。
  - `.info a` 改成 `display:inline-block; padding-block:10px`；社群連結之間的 gap 從 16 改成 24px。
- **電話和地圖**：功能已經有了，只補辨識度。
  - 頁尾的地址前加地圖 icon，後面加 sr-only「（Google 地圖，另開新視窗）」。
  - 電話前加電話 icon。
  - 手機（`hover:none`）時，這兩個連結改成次要鈕的外觀。

### 6. 開場：略過鍵與 LCP
- **h1 第 0 幀就要可見**：
  - HeroMoon.astro 第 540 行的 `.js-motion .hero__copy > *` 不能再蓋到 `.hero__title`，要改成 `:not(.hero__title)`。
  - motion.ts 第 176 行的 fromTo 也要拿掉 `.hero__title`。
  - h1 的出場只能改 color 或 letter-spacing（照動態設計師的規格），**不能用 opacity、visibility、clip-path 遮住**。
- **模式判斷**：Base.astro 的 inline script 在畫面繪製前執行：
  ```js
  try { if (sessionStorage.getItem('atticart:intro') === '1') document.documentElement.dataset.intro = 'skip'; } catch (e) {}
  ```
  - 開場播完或略過時，寫入 `sessionStorage.setItem('atticart:intro','1')`（同樣包 try/catch）。
  - `data-intro="skip"` 時，motion.ts 直接 `tl.progress(1)`，CSS 也不隱藏任何東西。
  - JS 沒接手的保底計時從 4000 改成 **3000ms**。
- **略過鍵**：
  - `<button type="button" class="intro-skip">略過開場</button>`，放在 `<body>` 第一個可聚焦元素的位置。
  - 視覺：fixed 在右下角、第 0 秒就出現（小字）、`min-height:44px`、有焦點環。
  - 不加 aria-live。
  - `html:not(.js-motion)` 或 `[data-intro=skip]` 時設 `display:none`。
  - 觸發方式：點擊，或在開場期間按 Esc → `tl.progress(1)`。
  - 結束時：開場正常播完或被略過，都把按鈕移除。如果當時焦點在按鈕上，就把焦點移到 h1（`tabindex="-1"`、`focus({preventScroll:true})`，h1 不顯示 outline）。
  - 開場期間不鎖捲動；原本的「一捲動就加速」保留。

### 7. SEO 確認點（驗收）
- 只有一個 h1，文字「月亮上的屋塔房」不變；title、meta、canonical 不動。
- Lighthouse 手機版：LCP 元素是 h1，且 LCP < 2.5s；CLS < 0.1（星芒和面板都不能造成位移）。
- 沒有 JS 時整頁可以讀：菜單、預約卡、小舖都看得到；「預約這堂」退回成錨點連結。
- JSON-LD（SeoJsonLd.astro）：
  - `price===null` 的課程只輸出 `Course`，不包 `Offer`。
  - products 只剩 2 個 Product；隆河以 Course 身分出現在 catalog 裡，price 2980。
  - 不加 aggregateRating（Pinkoi 的 5.0 是商品評價）。
  - `priceRange` 不變。
  - 用 Schema Markup Validator 驗證不能有錯誤。
- 縮圖的 alt：「{works.alt}」。lightbox 和面板的文字不影響索引；正式站不能出現任何占位文字。

### 8. 給業主的待辦清單（最終版）
1. **每堂課的資訊**，格式：`課程名｜價格｜計價單位（每人／每組／每期）｜適合年齡｜一班人數上限｜可預約時段｜需要準備的東西`
2. **常態課與親子課**：起價或每期的價格與堂數；大班（5–6 歲）能不能上；親子課是「一大一小」的價格嗎
3. **兩人能不能同桌**；有沒有閨蜜或兩人方案
4. **付款**：付款方式（轉帳、現金、刷卡）；「上課前 3 天付款」是只限珍珠系列，還是所有課程都適用
5. **改期與退費規則**（幾天前可改期、退費比例）
6. **寒暑假班**：有沒有開、時間、對象
7. **預約管道**：主要希望客人用哪一個（FB／IG／電話／Email）；有沒有 LINE 官方帳號（請提供 ID）；如果要用預約日曆，請提供每週可排的時段
8. **Pinkoi 的《隆河星夜》課程**：在 Pinkoi 下單後怎麼約上課時間？要不要在網站上列為購買管道？
9. **外派授課**：人數上限，以及要收的車馬或材料費
10. **營業時間**（每週幾、幾點）；停車建議（附近停車場的名稱或步行分鐘數）
11. **老師簡介**：姓名或稱呼、經歷 2–3 行、照片 1 張
12. **教室實景照** 3–5 張（白牆、長桌、星形吊燈）；作品照原檔（小舖商品照色溫要統一）
13. **學員或家長心得與成品合照**：需要當事人授權可以公開
14. **顏料與材料安全說明**（是否無毒、怎麼清潔），尤其是兒童與親子課

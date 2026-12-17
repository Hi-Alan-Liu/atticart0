# 第 3 輪｜藝術總監：最終表態＋實作規格

## 最終表態
- **A 星芒**：採動態設計師的最新版。只在主 CTA 按下（pointerdown）時出 3 顆星，hover 只做光掃。理由：桌機和手機的觸發點一致；hover 版在游標滑過導覽列時會連續觸發，看起來很吵。
  - 視覺規格：logo 四芒形，5／7／9px，實色 `url(#foil)`，不加顆粒；從右上象限散出。
- **B 7 天精簡版**：不做。多一種狀態，視覺上的收益很小；同次瀏覽跳過＋略過鍵就夠了。
- **C《隆河星夜》**：接受 UX 的折衷，留在小舖、維持 3 欄，但視覺上要讓人一眼看出「這是課程、不是商品」：
  - 不做漂浮動畫，底色用 ivory；
  - 左上角放「繪畫課」小月牙徽章（gold-ink 字＋8px 月牙 icon）；
  - 主鈕用次要實心鈕「看課程與預約」，Pinkoi 改成 14px 文字連結；
  - 照片裁切方式比照菜單縮圖。
- **D 預約面板**：先問業主再做。我的紙卡規格（第 2 輪）先存檔，等業主確認接單管道。
- **E ≤1100px 上文下月**：同意。開口太窄會讓標題被擠壞，規格見下方。

---

## 1. Hero 新構圖（HeroMoon.astro）

### 1.1 座標系
- viewBox 維持 `0 0 1440 900`、`xMidYMid slice`。
- 月、月面金箔、屋全部收進同一個 `<g class="moonset">`，原點＝月牙外圓圓心，外半徑 R=400（單位都是本地座標）。
- 三種寬度只靠 CSS transform 擺放（SVG 元素上 CSS 的 px＝user unit）。**不要**另外再寫 transform 屬性，CSS 會蓋掉它。

```css
.moonset { transform: translate(560px, 490px); }                                    /* 桌機 >1100 */
@media (max-width: 1100px) { .moonset { transform: translate(700px, 600px) scale(.75); } }
@media (max-width: 600px)  { .moonset { transform: translate(690px, 576px) scale(.66); } }
```

各寬度的檢查：
- **手機（390×844）**：可見範圍是 x 512–928。月牙直徑 528，約 127% 寬，左側出血約 86。下尖角在 x≈925，剛好留在畫內。
- **中寬**：在 768×1024 直式平板上，可見範圍是 x 382–1058。月牙左緣有少量出血，這是刻意的。

### 1.2 月牙 path（本地座標）
外圓 R400；內圓 r360，圓心 (98.3, −68.9)，往 −35° 方向偏移 120。
- 開口軸 −35°（右上）；下尖角 27°，等同 logo 的 28°。
- 最厚處在 145°（左下），厚度 160，等於直徑 20%。

```svg
<!-- 月牙本體 -->
<path id="crescent" d="M-50.2 -397 A400 400 0 1 0 356 182.6 A360 360 0 1 1 -50.2 -397 Z"/>
<!-- 外緣金邊（只有外弧） -->
<path id="crescentRim" d="M-50.2 -397 A400 400 0 1 0 356 182.6"/>
<!-- 內緣紙邊 -->
<path id="crescentInner" d="M356 182.6 A360 360 0 1 1 -50.2 -397"/>
```

### 1.3 moonset 的圖層（由下到上）
1. **香檳暈染**：`<ellipse cx="40" cy="40" rx="520" ry="480" fill="url(#hmMoonHalo)">`。
   - 漸層是 radial，stops：0 `#efe2c2` / .85、0.5 `#f4ead2` / .5、1 `#fbf9f4` / 0。
   - 同時刪掉舊的 `.hero__glow`（中心在 720,560），以及 `.hero` 背景上的 radial（`50% 62%` 那層），只留 linear。
2. **月牙本體**：`fill: url(#hmMoonFace)`，`filter: url(#hmLift)`。
   - `hmMoonFace` 是 linearGradient，userSpaceOnUse，x1 −327.7 y1 229.4 → x2 98.3 y2 −68.9（從厚邊往內緣）。
   - stops：0 `#ffffff`、.75 `#fdfbf6`、1 `#f3ead6`。
3. **內緣紙邊**：`#crescentInner`，stroke `#e6d8b8`，寬 1.5，fill none。
4. **金邊**：`#crescentRim` 畫兩層，stroke-width 都是 7，round cap。
   - 第一層 stroke `url(#foil)`；
   - 第二層 stroke `url(#foilGrainTex)`（顆粒貼圖，見 §4）。
   - **不准**用 filter。
5. **月面金箔（logo 星芒原樣搬過來）**：
   ```
   <g class="moon__rim" transform="rotate(-25) scale(1.1905) translate(-433 -422)">{logoSparks}</g>
   ```
   - logo 的 C 環和新月牙的對應關係剛好是「旋轉 −25°、放大 400/336 倍」，所以 logo 星芒會分毫不差地落在月牙左緣與屋腳。部分碎箔會落在月面上，logo 本來就是這樣。
   - 每個形狀畫兩層，`url(#foil)`＋`url(#foilGrainTex)`；hollow 那顆用 stroke。
   - 舊的 `rim()` 刪掉。
   - **給動態**：開場 logo 的 C＋星芒要變成場景，只需要把同一組 transform 補間過去，FLIP 起來很乾淨。注意屋線稿**不旋轉**。
6. **屋子**：`translate(70 292) scale(1.15)`，屋底的地板 y≈290，嵌入 2。
   - 左牆腳最多會懸空 14，用既有的 `h-bush` 蓋住。
   - 該位置月厚約 104，相當於直徑 13%。
   - 屋子內部結構不變。

### 1.4 圓窗的全域座標（motion.ts 的 svgOrigin 要同步）

| 寬度 | 圓窗座標 |
|---|---|
| 桌機 | (623.1, 653.2) |
| ≤1100 | (747.3, 722.4) |
| ≤600 | (731.6, 683.7) |

公式：moonset translate + scale × 本地座標 (63.1, 163.2)。

### 1.5 標題區（HTML，h1 從第 0 幀就可見）
- **桌機 >1100**：
  - `.hero__copy { left:auto; right:clamp(48px,7vw,140px); width:min(38vw,540px); top:clamp(180px,27vh,280px); text-align:left }`。
  - h1 斷成兩行：`月亮上的<br class="br-wide">屋塔房`，字級 `clamp(3rem,5.2vw,4.8rem)`、行高 1.25。
  - 已驗算，在 1440×900 和 1200×1000 下都不會壓到月牙。
  - `.hero__cue` 移到右欄底部：`left:auto; right:同上; transform:none`，避免壓到月牙底緣（x=720 處的月緣 y≈857）。
- **≤1100**：置中，`top:clamp(88px,11vh,130px)`，單行，`.br-wide{display:none}`，字級 `clamp(2.6rem,6vw,4rem)`。
- **≤600**：沿用現行手機樣式，字級 `clamp(2.2rem,9vw,2.8rem)`。cue 置中放在底部，月牙底在 778px，不會衝突。

### 1.6 刪除
`moon__ref`、`moon__disc`、`hmMoonClip`、`hmShade`、`moon__groove(-shadow)`、`hmGold`、`.hero__logotype` 的自訂漸層（改成實色 `--gold-ink`）。

### 1.7 推進期間
`.hero.is-zooming .moonset [filter]{filter:none}`，同時關掉 hmLift。顆粒是貼圖，不用關。

## 2. 雲朵
- `cloud(x,y,w)` 改成 `h = w*0.13`，只留 2 顆凸包：`[x−w*.18, y−h*.8, w*.15]`、`[x+w*.10, y−h*1.25, w*.20]`。
- 清單如下。`n` 表示只在 ≤1100 顯示，`d` 表示只在 >1100 顯示：

| 雲 | 座標 | 寬 | 範圍 | 說明 | depth |
|---|---|---|---|---|---|
| A | (190, 300) | 140 | 全部 | 帶 back：(215, 285, 110) | .25 |
| B | (1250, 170) | 120 | d | — | .3 |
| C | (1030, 740) | 80 | d | 下尖角外側 | .45 |
| D | (560, 300) | 90 | n | — | .4 |
| E | (880, 330) | 70 | n | — | .35 |

- 星空避讓區：
  - 桌機標題矩形 `x 780–1360, y 180–560`；
  - 窄版再加 `x 500–940, y 60–260`；
  - 月亮避讓圓改成以 (560,490) 為圓心、r 430。

## 3. 包場區（SpaceDawn.astro）
- **太陽→金月牙**：刪掉 rays 和金球。
  - 改成 `<svg class="space__moon" viewBox="-440 -440 880 880">`，裡面放 `#crescent`，fill 用 `url(#foil)`＋`url(#foilGrainTex)` 兩層，並帶 §1.3 第 5 項的星芒群組。
  - 位置沿用原本太陽的錨點：`top:clamp(40px,6vw,96px); right:clamp(24px,8vw,160px); width:clamp(140px,16vw,220px)`。
  - 後方加暈染：`radial-gradient(circle, rgba(241,230,204,.7), transparent 70%)`。
- **底色**：
  - `--edge-fill: var(--ivory)`；
  - background 改成 `radial-gradient(55% 45% at 84% 6%, rgba(241,230,204,.7), transparent 70%), linear-gradient(180deg, var(--ivory) 0%, var(--champagne-light) 38%, var(--pearl) 100%)`；
  - `--blush` 停用。UX 要重驗 `--text-muted` 在 champagne-light 上的對比。
- **標籤統一**：`.chips li` 和 `.uses li` 改成同一種金框膠囊：
  - `padding:6px 14px; border-radius:999px; background:var(--white); box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--gold) 55%,transparent); font-size:.94rem`；
  - 只有 `.uses li::before` 保留 8px 四芒星（平滑 foil），用來區分「用途」和「客戶」。

## 4. 顆粒貼圖：產生方式
- **檔案**：`public/textures/foil-grain.webp`（256×256、可無縫拼接、透明底），目標 ≤10KB。這裡修正第 2 輪寫的 6KB：雜訊壓縮率差。
- **產生方式**：寫一支一次性腳本 `scripts/make-foil-grain.mjs`，用 Playwright Chromium 的 `page.setContent` 載入下面這段 SVG，再用 `locator('svg').screenshot({omitBackground:true})` 存成 PNG，接著用 sharp 轉成 `webp({quality:65, alphaQuality:80})`。產出的檔案要 commit 進 repo，不在建置時產生。

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">
 <filter id="g" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" stitchTiles="stitch" result="n"/>
  <feColorMatrix in="n" result="light" values="0 0 0 0 1  0 0 0 0 .96  0 0 0 0 .82  1.6 0 0 0 -.95"/>
  <feColorMatrix in="n" result="dark"  values="0 0 0 0 .48 0 0 0 0 .36  0 0 0 0 .11  -1.6 0 0 0 .62"/>
  <feMerge><feMergeNode in="dark"/><feMergeNode in="light"/></feMerge>
 </filter>
 <rect width="256" height="256" filter="url(#g)"/>
</svg>
```

- **驗收**：亮點覆蓋約 15–20%、暗點約 10%，alpha 上限約 .55。用 200% 和 `logo-original.png` 的碎箔並排比對，質感要接近。`stitchTiles` 必開，否則拼接處會出現接縫。
- **在 Base.astro defs 加入**：
  ```
  <pattern id="foilGrainTex" patternUnits="userSpaceOnUse" width="128" height="128"><image href={`${import.meta.env.BASE_URL}textures/foil-grain.webp`} width="128" height="128"/></pattern>
  ```
  256px 的圖用 128 顯示，Retina 上更細緻。
- **使用方式**：一律「同 d 畫兩層」，先 `url(#foil)`，再 `url(#foilGrainTex)`。
- **遷移**：把所有 `filter="url(#foilGrain)"` 換掉（HeroMoon、AboutTable、GoodnightFooter、SpaceDawn），換完後刪除 `#foilGrain` 濾鏡。
- **#foil 角度**：SVG 的 `#foil` 角度對齊 CSS 的 118°，改成 `x1=".06" y1=".27" x2=".94" y2=".73"`。

## 5. 頁尾月牙：和 hero 首尾呼應（GoodnightFooter.astro）
- **結構**：把舊的 mask 新月換成 hero 的縮小版，`<svg class="goodnight__moon" viewBox="-480 -480 960 960">`，依序放：
  - 小暈染（halo，r 460）；
  - `#crescent` 白紙月面（`hmMoonFace`＋paperLift）＋內緣紙邊；
  - 金邊兩層＋星芒群組，都和 §1.3 相同；
  - 屋剪影 `<use href="#atticHouse" transform="translate(70 292) scale(1.15)">`，白色，套 paperLift；
  - **只亮閣樓圓窗**：`circle (63.1,163.2) r24`，`url(#foil)`＋`url(#foilGrainTex)`；內層 r18 用 `#hmWindowLight`；外圍光暈 r52。
- **`#atticHouse`**：在 Base.astro defs 加一個 `<g id="atticHouse">`，用 `<g>` 而不是 `<symbol>`，避免負座標被裁切。內容只放 HeroMoon 屋子的 5 個 `.paper` 外形（主塔、尖頂、矮塔身、矮塔頂、煙囪），全部 fill white，不帶細節。
- **尺寸**：`width:clamp(140px,18vw,240px)`。
- **角度**：最終落定角度為 0（開口軸 −35°，和 hero 完全相同）。動態的「落定」可以從 −12° 轉回 0。
- 舊的 `sparks` 陣列、`crescentMask`、foilGrain 全部刪掉。

## 6. 全站金色規則

| 類型 | 做法 | 用在哪裡 |
|---|---|---|
| **A 顆粒金**（插畫物件、≥8px 的面） | `url(#foil)`＋`url(#foilGrainTex)` 兩層 | hero 月牙金邊、`.moon__rim` 星芒、圓窗金框、`.flag`、包場月牙、頁尾月牙金邊、窗、星芒、AboutTable 的 foil 圓／筆 |
| **B 平滑金**（介面元件、細線、<8px 的點） | CSS `var(--foil)`（118°），SVG `url(#foil)`，不加顆粒 | `.btn--gold`、導覽 CTA、`.foil-line`、菜單分隔線與點線、`.uses li::before`、頁尾城市窗格、星空 `.sparks`、按下時的星芒 |
| **C 文字金** | 實色 `--gold-ink` | eyebrow、小標、價格、連結、`.hero__logotype` |

- `.foil-text` 的漸層文字只限 ≥32px 的展示數字（`.about__num`）。
- **光澤**：全站只有一種，118°、`rgba(255,248,225,.55)` 白帶、600ms，只套在 B 類的金色表面。卡片、白框鈕都不掃光。
- **禁止**：在 hero 和任何會縮放、捲動補間的元素上使用即時 feTurbulence；新增第二支金色漸層；在介面元件上加顆粒。

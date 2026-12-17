# R3｜互動／動態設計師：最終表態＋實作規格

## 最終表態
- **A 小星芒**：採「主 CTA hover 時冒 1 顆，光掃結束時出現，每次進入只播一次；觸控在放開後播同一顆」。只有 1 顆、只有 CTA、只播一次，克制感夠；桌機與手機的語言一致，也不必另寫「按下 3 顆」這套。
- **B 7 天精簡版**：**做**。我撤回是怕多一套時間軸，但精簡版可以做成同一條 timeline `seek(1.6)` 後播剩下的 1.2s，沒有額外動畫。模式判斷照 UX 的規格。
- **C 《隆河星夜》**：支持藝術總監，移回菜單，小舖只留文字連結。小舖卡片有漂浮動畫和「紙卡抬起」，這是商品的互動語言，課程放在那裡就算換樣式，hover 一樣會說「這是商品」。
- **D 預約面板**：同意 UX，先問業主，這次不做，也不寫動態規格。
- **E ≤1100px 上文下月**：動畫沒有問題，因為所有座標都在執行時從 DOM 量，不寫死。開場本來就在月牙原位播。推進時文案改成往上淡出，鏡頭平移以垂直方向為主。gsap.matchMedia 多加一個條件 `stacked:(max-width:1100px)` 即可。

---

## 1. 開場

### 1.1 模式判斷（首繪前，`Base.astro` head inline，取代現有的 script）
```html
<script is:inline>
(function () {
  var d = document.documentElement, m = 'full', reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) m = 'skip';
  else try {
    if (sessionStorage.getItem('atticart:intro') === '1') m = 'skip';
    else { var t = +localStorage.getItem('atticart:introAt'); if (t && Date.now() - t < 6048e5) m = 'short'; }
  } catch (e) {}
  d.dataset.intro = m;
  if (!reduce) d.classList.add('js-motion');   /* skip 模式仍要 js-motion：捲動推進照跑，只是開場直接最終狀態 */
  setTimeout(function () { if (!window.__motionReady) d.classList.remove('js-motion'); }, 3000);
})();
</script>
```
- 開場一開始就寫入 `sessionStorage['atticart:intro']='1'`；播完或略過時寫入 `localStorage['atticart:introAt']=Date.now()`。所有讀寫都包在 try/catch。
- `skip` 模式下首繪 CSS 直接顯示最終畫面，避免閃一下：
```css
html[data-intro="skip"] .hero__logo, html[data-intro="skip"] .intro-skip { display: none; }
html[data-intro="skip"].js-motion .hero__scene .scene,
html[data-intro="skip"].js-motion .hero__scene .sparks,
html[data-intro="skip"].js-motion .hero__copy > *,
html[data-intro="skip"].js-motion .hero__cue { opacity: 1; }
```
- JS：`skip` 模式建好 timeline 後立刻 `tl.progress(1)`；`short` 模式 `tl.seek(1.6)` 後接著播。

### 1.2 h1 第 0 幀就可見
- `HeroMoon.astro` 的隱藏規則改成 `.js-motion .hero__copy > *:not(.hero__title)`，h1 一開始就是 opacity 1、在最終位置。
- 出場**只動顏色**：`color: var(--gold-ink) → var(--text)`，時段 2.2–2.7s，`power1.out`。不動字距和位移，以免 CLS（版面位移）或 LCP 重新計算；h1 只能是文字，不做成 SVG。

### 1.3 時間軸（full 模式約 2.8s；座標一律執行時量測）
前置：`.hero__logo` 用 `measure()` 把 logo 的 C 圓心對齊到月牙圓心（`.moon__ref`），初始縮放讓 C 的半徑等於 0.42R，旋轉 0（logo 開口 -10°）。所有壓紋線加 `vector-effect: non-scaling-stroke`，`stroke-width: 2.5`。

| 時間 (s) | 元素 | 屬性 | 緩動 |
|---|---|---|---|
| 0.10–1.00 | `.mark--ring` 壓紋線與陰影 | strokeDashoffset → 0 | power2.inOut |
| 0.20–1.00 | `.mark--house .groove`（各 0.5s，間隔 0.1） | strokeDashoffset → 0 | power2.inOut |
| 0.80–1.30 | `.mark__spark`（間隔 0.08） | scale 0→1、rotation -70→0；glint 0→.95→0（0.14s，yoyo） | back.out(2.6) |
| 0.90–1.40 | `.hero__logotype` | opacity 0→1、letterSpacing .95→.55em | power2.out |
| 1.60–1.85 | `.hero__logotype` | opacity →0、y +10 | power2.in |
| 1.20–2.00 | `.mark--ring` | scale → R/(0.42R)、**rotation -25°**（開口從 -10° 轉到 -35°），圓心固定（原地長大） | power2.inOut |
| 1.20–2.00 | `.mark--house` | x、y、scale 對齊 `.house__ref` 的底邊中點 | power2.inOut |
| 1.70–2.00 | 場景月牙 fill | opacity 0→1 | none |
| 1.80–2.40 | 月牙 mask 內圓 | `attr: r` 從 R 到 0.9R，同時圓心沿開口軸偏移 0→0.3R（厚度從外緣長出） | power2.out |
| 1.90–2.30 | `.mark__sparks` | opacity →0 | none |
| 2.10–2.40 | `.mark--ring` | opacity →0（交給月牙金邊） | none |
| 2.00–2.40 | `.mark--house` ↔ 場景 `.house` | 交叉淡入：opacity 1→0 ／ 0→1，不做放大 | none |
| 2.20–2.70 | `.h-spire`(2.20)、`.h-annex`(2.28)、`.h-bush`(2.30)、`.h-chimney`(2.35)、`.h-flag`(2.45) | 沿用現有的 from 值，各 0.4s | back.out(1.8)／flag 用 back.out(3) |
| 2.35–2.70 | `.h-balcony, .h-lantern, .h-vine` | opacity 0、y -8 → 0，間隔 0.06 | power2.out |
| 2.00–2.80 | `.cloud`、`.moon__rim`、場景 `.sparks` | opacity →1，間隔 0.1 | none |
| 2.40 起 | `.house .win` | 每 0.15s 加一次 `.lit` | — |
| 2.45 | `.hero__logo` | autoAlpha 0 | — |
| 2.20–2.70 | `.hero__title` | 顏色收斂（見 1.2） | power1.out |
| 2.20–2.70 | `.hero__eyebrow, .hero__lede` | opacity 0→1、y 12→0，間隔 0.1 | power2.out |
| 2.60–2.90 | `.hero__cue` | opacity →1 | none |
| 結束 | — | 移除 `.intro-skip`、寫入 localStorage | — |

- 原本的「一捲動就加速」保留：`wheel/touchmove/keydown` 觸發後 `tl.timeScale(4)`。
- 1.80–2.40 的 mask 動畫只發生在開場，捲動 scrub 期間**不改任何 path 或 attr**。

### 1.4 略過鍵（照 UX 規格）
```html
<button type="button" class="intro-skip">略過開場動畫</button> <!-- body 第一個可聚焦元素（在 skip-link 之後） -->
```
```css
.intro-skip { position: fixed; right: 16px; bottom: 16px; z-index: 50; min-height: 44px; padding: 0 16px;
  border: 0; border-radius: 999px; background: rgba(245,240,229,.9); color: var(--text-muted);
  font-size: .85rem; letter-spacing: .1em; box-shadow: inset 0 0 0 1px var(--hairline);
  opacity: 0; animation: skip-in .3s .6s forwards; }
.intro-skip:focus-visible { opacity: 1; animation: none; outline: 2px solid var(--gold-ink); outline-offset: 3px; }
@keyframes skip-in { to { opacity: 1; } }
```
JS：按下按鈕或 Esc → `tl.progress(1)` → `h1.setAttribute('tabindex','-1'); h1.focus({preventScroll:true})` → 移除按鈕。開場正常播完時也移除按鈕。不加 aria-live。

### 1.5 reduced-motion
`data-intro=skip`、不加 `js-motion`、不跑 Lenis、不 pin、不推進。hero 和 #about 正常堆疊。

---

## 2. heroScroll

- **ScrollTrigger**：`trigger:.hero, start:'top top', end:'+=110%', scrub:0.8, pin:true`。
- **結構**：`.scene` 外面包一層 `<g class="scene-cam">`。cam 負責平移，`.scene` 負責縮放。
- **座標**：圓窗中心從 `.h-window-round` 的 `getBBox()` 換算到 viewBox 座標（藝術總監估約在 (593,623)），不要寫死。`Z` 取桌機（≥768px）14、手機 8。
- **滑鼠**：`.scene` 在推進期間設 `pointer-events:none`。

| 進度 | 元素 | 屬性 | 緩動 |
|---|---|---|---|
| 0–0.15 | `.hero__copy` | 桌機：opacity→0、x +40、y -30（往右上離開）；stacked：y -60 | none |
| 0.02–0.10 | `.hero__cue` | opacity→0 | none |
| 0–0.35 | 場景 `.sparks` | y 視差，沿用 depth | none |
| 0.25–0.35 | 場景 `.sparks`、`.cloud` | autoAlpha→0（後面不必再算圖） | none |
| 0.10–0.70 | `.scene-cam` | x：0→(720-窗x) | **sine.out** |
| 0.10–0.70 | `.scene-cam` | y：0→(450-窗y) | **sine.in** |
| 0.10–0.95 | `.scene` | scale 1→Z，`svgOrigin` = 圓窗中心 | power2.inOut |
| 0.60–0.90（手機 0.55–0.85） | `.hero__warm` | opacity 0→1、scale .3→1.4 | power1.in |
| 0.88–1.00 | `#about [data-reveal]` | opacity 0→1、y 16→0 | none |
| 0.88–1.00 | `.hero` | autoAlpha 1→0（保留，讓 visibility:hidden 後下方內容可以點） | none |

- x、y 分別用 sine.out 和 sine.in，合起來的路徑會是一條弧線，這就是「沿月牙內弧滑向圓窗」，不需要 MotionPathPlugin。
- **圓窗內部的顏色**：玻璃 fill 改成 `#fff3d0`（需藝術總監確認），推進到底時滿畫面就是窗光的顏色，和暖光無縫接上。

**暖光**
```css
.hero__warm { background: radial-gradient(circle at 50% 50%, #fff3d0 0%, #f6ecd6 38%, var(--pearl) 72%);
  opacity: 0; transform: scale(.3); transform-origin: 50% 50%; pointer-events: none; z-index: 3; }
```
色票只用 #fff3d0 到 pearl 之間，不用橘色。

**效能**
- `onUpdate` 中，`progress > 0.05` 時給 `.hero` 加上 `.is-zooming`，回到 0.05 以下就移除。
- 推進時只做 transform 合成。月牙金邊和圓窗的顆粒改用藝術總監的 `<pattern>` 貼圖（WebP，256px，小於 6KB）。
```css
.hero.is-zooming .scene [filter] { filter: none; }   /* 關 foilGrain／paperLift／feDropShadow */
.hero.is-zooming .scene { will-change: transform; }
```
**#about 不能有兩套淡入**：`reveals()` 排除 #about 裡的元素，`gsap.utils.toArray('[data-reveal]').filter(el => !el.closest('#about'))`，改由 heroScroll 控制。

---

## 3. Hover／觸控系統（取代 global.css 的 .btn 區塊與各元件的 hover 規則）

```css
:root {
  --ease-lift: cubic-bezier(.2,.8,.2,1);
  --ease-pop: cubic-bezier(.34,1.56,.64,1);
  --sheen: linear-gradient(118deg, transparent 40%, rgba(255,248,225,.55) 50%, transparent 60%);
  --spark-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M5 0Q5.6 4.4 10 5Q5.6 5.6 5 10Q4.4 5.6 0 5Q4.4 4.4 5 0Z'/%3E%3C/svg%3E");
}

/* ── 基底：次鈕（原白框鈕）。修 bug：任何狀態都不再用 background 簡寫 ── */
.btn {
  position: relative; display: inline-flex; align-items: center; justify-content: center; gap: .5em;
  min-height: 44px; padding: .8em 1.7em; border: 0; border-radius: 999px;
  background-color: var(--ivory); color: var(--text);
  box-shadow: inset 0 0 0 1.25px var(--gold-deep), inset 0 1px 0 rgba(255,255,255,.9);
  font-size: .95rem; letter-spacing: .08em; line-height: 1.4; text-decoration: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform .28s var(--ease-lift), box-shadow .28s var(--ease-lift), background-color .28s, filter .2s;
}
.btn > svg { width: 1.1em; height: 1.1em; flex: none; }  /* icon 由 UX 放進 markup */

/* ── 主鈕：金箔（平滑，不加顆粒） ── */
.btn--gold {
  color: #3a2c10; font-weight: 600; text-shadow: 0 1px 0 rgba(255,240,200,.55);
  background-color: var(--gold); background-image: var(--foil);
  background-size: 180% 100%; background-position: 0% 50%;
  box-shadow: inset 0 0 0 1px rgba(154,118,40,.55), inset 0 1px 0 rgba(255,246,214,.75),
              inset 0 -1px 0 rgba(120,88,24,.25), 0 2px 4px rgba(120,88,24,.18), 0 8px 20px rgba(154,118,40,.18);
  isolation: isolate;
  transition: transform .28s var(--ease-lift), box-shadow .28s var(--ease-lift), background-position .8s var(--ease-lift), filter .2s;
}
/* 光掃：全站唯一一種光澤，只出現在金色表面；不用 overflow:hidden，星芒才能超出按鈕外 */
.btn--gold::after, .nav__cta::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; z-index: -1; pointer-events: none;
  background: var(--sheen) no-repeat; background-size: 300% 100%; background-position: 100% 0;
}
/* 星芒：只在主 CTA（.btn--primary = 導覽列「預約課程」＋預約卡的 FB 金鈕），6px 實色金 */
.btn--primary::before {
  content: ''; position: absolute; top: -4px; right: 14%; width: 6px; height: 6px; pointer-events: none;
  background: var(--gold); -webkit-mask: var(--spark-mask) center/contain no-repeat; mask: var(--spark-mask) center/contain no-repeat;
  transform: scale(0); opacity: 0;
}
@keyframes sheen { from { background-position: 100% 0; } to { background-position: 0% 0; } }
@keyframes spark { 0% { transform: scale(0) rotate(-45deg); opacity: 0; } 45% { transform: scale(1.25) rotate(0); opacity: 1; } 100% { transform: scale(0) rotate(30deg); opacity: 0; } }

/* ── 有游標的裝置 ── */
@media (hover: hover) {
  .btn:hover { transform: translateY(-1px); background-color: var(--white);
    box-shadow: inset 0 0 0 1.5px var(--gold-deep), var(--paper-shadow-sm); }
  .btn--gold:hover { background-color: var(--gold); background-position: 100% 50%;   /* 不碰 background-image → foil 保留 */
    box-shadow: inset 0 0 0 1px rgba(154,118,40,.7), inset 0 1px 0 rgba(255,246,214,.85),
                inset 0 -1px 0 rgba(120,88,24,.25), 0 4px 8px rgba(120,88,24,.2), 0 14px 28px rgba(154,118,40,.22); }
  .btn--gold:hover::after, .nav__cta:hover::after { animation: sheen .6s var(--ease-lift) both; }
  .btn--primary:hover::before { animation: spark .4s var(--ease-lift) .5s both; }  /* 每次進入只播一次 */
}
/* 鍵盤焦點：所有裝置都適用，視覺同 hover，加上外框 */
.btn:focus-visible { outline: 2px solid var(--gold-ink); outline-offset: 3px; transform: translateY(-1px); }
.btn--gold:focus-visible::after, .nav__cta:focus-visible::after { animation: sheen .6s var(--ease-lift) both; }

/* ── 觸控：按下時明顯變深＋縮小，放開時回彈；放開後由 JS 加 .is-released 播光掃與星芒 ── */
@media (hover: none) {
  .btn { transition: transform .22s var(--ease-pop), filter .2s, box-shadow .2s; }
  .btn:active { transform: scale(.96); filter: brightness(.92); transition-duration: .08s; }
  .btn--gold.is-released::after, .nav__cta.is-released::after { animation: sheen .6s var(--ease-lift) both; }
  .btn--primary.is-released::before { animation: spark .4s var(--ease-lift) .25s both; }
}
```
JS（motion.ts，只在 `(hover:none)` 下執行）：`.btn--gold, .nav__cta` 的 `pointerup` 事件加上 `.is-released`，700ms 後移除。導覽列 CTA 沿用現有的 foil 底，另外加 `class="btn--primary"`；它的觸控範圍用 `padding-block` 撐到 44px，或用 `::before` 以外的方式擴大點擊區。注意 `::before` 已經被星芒占用，不要再拿來撐點擊區。

```css
/* ── 導覽連結：1px 金底線從中間長出 ── */
.nav__links a { padding-block: 6px; color: var(--text-muted);
  background: linear-gradient(currentColor, currentColor) 50% 100% / 0 1px no-repeat;
  transition: background-size .28s var(--ease-lift), color .28s; }
.nav__links a:focus-visible { outline: 2px solid var(--gold-ink); outline-offset: 4px; }
@media (hover: hover) { .nav__links a:hover { color: var(--gold-ink); background-size: 100% 1px; } }
.nav__links a:focus-visible, .nav__links a[aria-current] { color: var(--gold-ink); background-size: 100% 1px; }

/* ── 頁尾連結：平時有淡金底線（看得出能點），hover 時深金線由左畫過 ── */
.info a { border-bottom: 0; color: var(--text); text-decoration: none;
  background: linear-gradient(var(--gold-ink), var(--gold-ink)) 0 100% / 0 1px no-repeat,
              linear-gradient(var(--hairline), var(--hairline)) 0 100% / 100% 1px no-repeat;
  transition: background-size .32s var(--ease-lift), color .28s; }
@media (hover: hover) { .info a:hover { color: var(--gold-ink); background-size: 100% 1px, 100% 1px; } }
.info a:focus-visible { color: var(--gold-ink); background-size: 100% 1px, 100% 1px; outline: 2px solid var(--gold-ink); outline-offset: 3px; }
@media (hover: none) { .info a:active { color: var(--gold-ink); background-size: 100% 1px, 100% 1px; } }

/* ── 商品卡：漂浮移到外層 li，a 負責「紙卡被拿起」；拿掉均勻外光暈 ── */
.lantern { animation: float var(--float-dur, 7s) ease-in-out var(--delay) infinite; }
.lantern a { animation: none; transition: transform .32s var(--ease-lift), box-shadow .32s var(--ease-lift);
  -webkit-tap-highlight-color: transparent; }
@keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(var(--float-amp, -8px)); } }
@media (max-width: 860px) { .lantern { --float-amp: -3px; --float-dur: 10s; } }
.shop.is-offscreen .lantern { animation-play-state: paused; }   /* IntersectionObserver 切換 */
@media (hover: hover) {
  .lantern a:hover { transform: translateY(-3px) rotate(-1.2deg);
    box-shadow: 0 2px 2px rgba(110,90,50,.08), 0 14px 24px rgba(110,90,50,.14), 0 32px 60px rgba(110,90,50,.14); }
  .lantern a:hover::before { opacity: .9; }
  .lantern a:hover .lantern__photo img { transform: scale(1.03); }
  .lantern a:hover .lantern__go { color: var(--gold-ink); }
}
.lantern a:focus-visible { outline: 2px solid var(--gold-ink); outline-offset: 4px; }
.lantern a:focus-visible::before { opacity: .9; }
@media (hover: none) {
  .lantern a { transition: transform .22s var(--ease-pop), box-shadow .2s; }
  .lantern a:active { transform: scale(.98); box-shadow: var(--paper-shadow-sm); transition-duration: .08s; }
}
/* 刪除：.lantern a:hover / :focus-visible 的 box-shadow 外光暈規則 */

/* ── 作品卡：pin 區不做 hover 位移；只在沒有 pin 時（reduced-motion 或窄版）才有 hover ── */
@media (hover: hover) {
  .works:not(.is-pinned) .work:hover { transform: rotate(0) translateY(-4px); }
  .works:not(.is-pinned) .work:hover figure { box-shadow: 0 1px 1px rgba(110,90,50,.08), 0 10px 22px rgba(110,90,50,.14), 0 28px 56px rgba(110,90,50,.14), 0 0 0 1px var(--hairline-soft); }
}
.works.is-pinned .work { transition: transform .6s var(--ease-lift); }
.works.is-pinned .work.is-settled { transform: rotate(0); }
.works.is-pinned .work.is-settled figure { box-shadow: 0 1px 1px rgba(110,90,50,.08), 0 12px 26px rgba(110,90,50,.15), 0 30px 60px rgba(110,90,50,.14); }

/* ── reduced-motion：保留顏色、底線、陰影；關掉位移、光掃、星芒、漂浮 ── */
@media (prefers-reduced-motion: reduce) {
  .btn:hover, .btn:focus-visible, .btn:active, .lantern a:hover, .lantern a:active { transform: none; }
  .btn--gold::after, .nav__cta::after, .btn--primary::before { display: none; }
  .lantern { animation: none; }
}
```

---

## 4. 其他動態
- **作品擺盪**（worksClothesline）：
  - 擺幅上限從 ±6° 改成 ±4°，`clamp(-4, 4, v / -350)`。
  - **停止落定（可做）**：在 `onUpdate` 裡，`|velocity| < 20` 時啟動 150ms 計時。計時到期時，取 `getBoundingClientRect` 中心最靠近 `innerWidth/2` 的 `.work` 加上 `.is-settled`，其他的移除。速度回升時，全部移除。這只是視覺效果，不移動焦點。
- **小舖漂浮**：如上方 CSS 所示，手機擺幅 3px、週期 10s；離開畫面時暫停（IntersectionObserver，rootMargin 200px）。
- **hero 閒置動畫**：
  - 雲朵 drift 的擺幅減半（-5px→6px）；
  - flag、smoke、twinkle 保留；
  - hero 進入 autoAlpha 0 之後，`.hero.is-gone *{animation-play-state:paused}`，在 heroScroll 的 `onLeave` 加上、`onEnterBack` 移除。
- **頁尾月亮落定**：改用新的月牙 path（同為 -35°），`from: { yPercent:-60, xPercent:25, rotation:-12, scale:1.2, opacity:0 }`，scrub 0.6。城市視差和窗燈都保留。
- **reveals()**：除了排除 #about，其餘維持 `top 88%`；藝術總監和 UX 要求的區段間距調整不屬於動態範圍。
- **驗收**：
  - 中階 Android 推進段 ≥50fps；
  - Lighthouse 手機 LCP < 2.5s，CLS 0；
  - 任何一格捲動截圖都看得到窗、光或文字其中一樣；
  - 鍵盤 Tab 第一站是略過鍵；
  - reduced-motion 全站沒有位移動畫。

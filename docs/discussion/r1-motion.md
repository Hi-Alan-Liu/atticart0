# R1｜互動／動態設計師提案

## 1. Hover 根因與統一語言「紙卡抬起＋金箔光掃」
**根因**（對照 `_hover-sheet.png`）
- 金鈕（FB 私訊、逛 Pinkoi、索取型錄）：`.btn:hover{background:var(--white)}`（0,2,0）權重高於 `.btn--gold`，簡寫把 `background-image:var(--foil)` 洗掉，`.btn--gold:hover` 只補回 `background-color`，所以變成平的芥末黃。
- 白框鈕：只是 0.7 白變成純白、邊框 gold 變成 gold-deep，背景本來就近白，看起來沒有差別。
- nav 連結：只換色 #7a6f5e→#9a7628，亮度差太小。
- 頁尾連結：底線換色，對比 OK，但沒有動感。
- 商品卡：金框＋均勻外光暈，加上 `float` 動畫本身占用了 `transform`，卡片沒辦法再做「抬起」。
- 作品卡：位在桌機橫移的 pin 區，游標不動、內容在動，hover 只會在偶然間觸發。

**統一參數**：時長 進場 280ms／離場 200ms，光掃 600ms；緩動一律 `--ease-lift: cubic-bezier(.2,.8,.2,1)`，回彈只留給觸控。品牌三元素依層級分配：**抬起**（所有可點物件）→**光掃**（只給金鈕）→**星芒**（只給主 CTA，一次 1 顆）。全部包在 `@media (hover:hover)` 裡，`:focus-visible` 套用同一組效果。

```css
.btn:hover{transform:translateY(-1px);background-color:#fff;border-color:var(--gold-deep);box-shadow:var(--paper-shadow-sm)} /* 不再用簡寫 */
.btn--gold{overflow:hidden;isolation:isolate}
.btn--gold::after{content:'';position:absolute;inset:-1px;z-index:-1;pointer-events:none;
  background:linear-gradient(105deg,transparent 35%,rgba(255,250,230,.75) 50%,transparent 65%);
  transform:translateX(-120%)}
.btn--gold:hover::after{transform:translateX(120%);transition:transform .6s var(--ease-lift)}
.btn--line:hover{background:var(--ivory);box-shadow:inset 0 0 0 .5px var(--gold-deep),var(--paper-shadow-sm)} /* 金邊視覺上變成 1.5px */
.nav__links a{background:linear-gradient(var(--gold),var(--gold)) 50% 100%/0 1px no-repeat;transition:background-size .28s var(--ease-lift),color .28s}
.nav__links a:hover{background-size:100% 1px;color:var(--gold-ink)}
.info a{background:linear-gradient(var(--gold-ink),var(--gold-ink)) 0 100%/0 1px no-repeat} .info a:hover{background-size:100% 1px}
```
- 白框鈕平常的狀態也要加強（主婦說「太淡像標籤」）：預設改成 ivory 底＋1px gold-deep 邊，hover 時再往上加一階。
- **商品卡**：把 float 動畫移到外層 `.lantern`，`a` 自己負責 hover：`translateY(-6px) rotate(-1.2deg)`＋陰影往下拉長（`0 24px 48px`），金框 opacity .45→.9，拿掉均勻外光暈，做出「紙卡被拿起」的感覺。旋轉幅度用 1.2°，比設計師說的 2° 收斂，避免文字糊掉。
- **作品卡**：桌機 pin 區**不做 hover 位移**，因為游標底下內容一直在跑，觸發了反而會抖。改成兩點：①pin 區捲動停下 150ms 後，最靠近視窗中心的那張自動「落定」（rotation→0＋陰影加深），用 scroll velocity≈0 判斷；②有 hover 的話只換游標＋顯示說明字，不動 transform。卡片如果之後要能點開燈箱，再加 `:focus-visible`。
- **課程菜單列**：不做整列 hover。它是閱讀用的資訊，不是連結，hover 會誤導成「可以點」。等之後每列有「預約此課」連結時，只讓點線轉成金色。
- **主 CTA（nav「預約課程」）**：光掃結束時右上角冒出 1 顆 6px 四角星芒（scale 0→1→0，400ms）。這是全站唯一的星芒，控制在不廉價的程度。

## 2. 觸控回饋 `@media (hover:none)`
- `:active`：鈕 `scale(.96)`＋金鈕底色加深（`filter:brightness(.92)`），放開後用 `cubic-bezier(.34,1.56,.64,1)` 在 220ms 內回彈，就是學生要的「Q 一下」。金鈕放開時順便播一次光掃（JS 在 `pointerup` 加 class，600ms 後移除）。
- 卡片 `:active`：`scale(.98)`＋陰影收緊，表現「按下紙卡」。
- 全站加 `-webkit-tap-highlight-color:transparent`，把回饋交給上面的樣式處理。
- 小舖漂浮：手機版振幅 8→3px、週期 7→10s；小舖區不在畫面內時暫停（`animation-play-state` 交給 IntersectionObserver 控制）。

## 3. 開場：6s → 2.8s，並且可以略過
新時間軸（秒）：0–1.0 C 月與尖塔屋同時畫線（並行，不再接力）；0.8–1.3 星芒；1.0–1.6 logotype；**1.6–2.6 變身**，C 沿弧線放大並旋轉到新月牙的 20–25° 角度，滑進月牙輪廓（配合藝術總監的 C 形構圖：logo 的 C 本來就是月牙，現在變成「同形放大」，比起 C 變滿月，觀眾更容易看懂）；2.2–2.8 屋子展開＋標題進場。變身段用 `power2.inOut`，中段速度放慢，讓「logo 變成場景」的那一刻能被看清楚。另外拿掉 3.8s 線條放大後變粗、變糊的問題：放大前就把描邊交給場景的月牙實體淡入，或改用 `vector-effect:non-scaling-stroke`。
- **略過**：右下角放一顆「略過 ›」文字鈕，0.6s 後出現；點了以後 `tl.progress(1)`。原本的捲動加速保留。
- **回訪**：`sessionStorage.introSeen` 有值時直接 `tl.progress(1)`；`localStorage` 7 天內看過的話播 1.2s 的精簡版（只做星芒閃一下＋窗燈亮起）。

## 4. scroll-01 全白空檔
**原因**：場景用 `power3.in` 放大到 30 倍，前段幾乎不動、後段一下子衝進白色牆面，所以白色是紙屋外牆被放大後的樣子，不是窗光；`.hero__warm`（純 pearl）從 0.86 開始蓋上去；#about 被 hero 疊住，要等 1.06 才露出，reveal 又還在淡入，於是出現大約 25% 捲動距離、只剩 10% 文字的空白畫面。
**修法**：①推進中心改成圓窗**內部**，把 scale 降到 14，緩動改 `power2.inOut`，讓圓窗的金框一直留在畫面裡、一路變大；②`.hero__warm` 改成從圓窗中心擴散的金色暖光：`radial-gradient(circle at 50% 45%, #fff3d0, #f6ecd6 40%, var(--pearl) 75%)`，0.7 開始；③hero 在 0.92 就開始 crossfade，#about 內容跟著淡入（在 heroScroll 裡直接設 opacity，不再依賴 reveal），並把 pin 長度從 140% 縮到 110%。目標是任何一格都要看得到窗、光或文字其中一樣。

## 5. 其他動態
- 作品擺盪：保留，上限從 ±6° 降到 ±4°，另加上述的停止落定。
- 頁尾月亮落定：保留，改成跟新 hero 一樣角度的月牙，首尾呼應；rotation 從 -28° 改成 -12°，看起來更穩。
- hero 雲朵 drift／旗子／煙：保留，雲朵配合藝術總監縮小後振幅減半。
- `prefers-reduced-motion`：開場直接顯示最終畫面（現在已經這樣做），hover 只保留顏色、底線和陰影，關掉位移、光掃和星芒；不 pin、不擺盪，hero 和 #about 正常堆疊。全域 0.01ms 規則保留。

## 6. 清單
- **必做**：金鈕 bug 與光掃；白框鈕、nav、頁尾連結的新 hover；商品卡改成抬起；觸控 `:active`；開場縮到 2.8s＋略過＋回訪跳過；修 scroll-01；reduced-motion 對應。
- **可做**：主 CTA 星芒；作品區停止落定；手機漂浮減量並在畫面外暫停；頁尾月牙呼應；回訪 1.2s 精簡版。
- **不做**：課程列 hover；作品卡在 pin 區做 hover 位移；全站游標特效、到處冒星星、視差加碼。

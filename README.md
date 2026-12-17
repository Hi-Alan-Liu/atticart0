# 月亮上的屋塔房 ATTIC ART 官網

「Drawing on the moon」——高雄手作畫室的官方網站原型。

線上預覽（GitHub Pages）：https://hi-alan-liu.github.io/atticart0/

## 開發

```bash
npm install
npm run dev      # http://localhost:4321/atticart0/
npm run build    # 輸出到 dist/
```

推送到 `main` 後由 `.github/workflows/deploy.yml` 自動部署到 GitHub Pages。

## 架構

- **Astro 5**：靜態輸出
- **GSAP + ScrollTrigger + Lenis**：開場與捲動動畫（`src/scripts/motion.ts`）
- 開啟「減少動態」或腳本未載入時，顯示完整的靜態畫面

| 段落 | 元件 | 動態 |
|---|---|---|
| 開場 | `HeroMoon.astro` | logo 線條畫出 → 月亮升起、屋塔房亮燈 → 捲動推進閣樓圓窗 |
| 關於 | `AboutTable.astro` | 「藝術餐桌」插畫，理念逐段浮現 |
| 作品 | `WorksClothesline.astro` | 桌機固定畫面橫向移動，捲動速度帶動畫框擺盪；手機改為左右滑 |
| 課程 | `CourseMenu.astro` | 菜單式課程與價格、私訊預約 |
| 小舖 | `MoonShop.astro` | 漂浮燈籠卡片，連到 Pinkoi 個別商品頁（含 UTM） |
| 包場 | `SpaceDawn.astro` | 天色由夜轉黎明 |
| 聯絡 | `GoodnightFooter.astro` | 月亮退回夜空、城市屋頂線 |

內容集中在 `src/data/site.ts`，之後可改接 CMS。

## 待工作室提供

- [ ] 作品高解析照片（目前作品區為 CSS 示意畫）
- [ ] Hero 手繪分層插畫 PSD（取代目前的 SVG 原型，沿用相同 class 即可接上動畫）
- [ ] Logo 向量檔
- [ ] 主打商品補拍照片（目前為插畫示意）
- [ ] 老師介紹、品牌故事與店名由來
- [ ] 確認課程價格與預約規則是否仍有效

## 改用自有網域時

把 `astro.config.mjs` 的 `site` 換成網域，`base` 改為 `'/'`。

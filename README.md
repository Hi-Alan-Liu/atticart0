# 月亮上的屋塔房 ATTIC ART 官網

「Drawing on the moon」——高雄手作畫室的官方網站原型。

- 正式站與後台：部署在 Railway（設定步驟見 [`docs/admin.md`](docs/admin.md)）
- 備援預覽（GitHub Pages）：https://hi-alan-liu.github.io/atticart0/

## 開發

```bash
npm install
npm run dev      # http://localhost:4321/atticart0/
npm run build    # 輸出到 dist/
```

推送到 `main` 後：
- Railway 前台服務依根目錄的 `railway.json` 自動 build，並用 `server.mjs` 提供靜態檔案。需要設定 `SITE_URL=https://<網域>`，base 會自動改成 `/`。
- `.github/workflows/deploy.yml` 同時部署一份到 GitHub Pages 當作備援，網址在 `/atticart0/` 子路徑下。

## 架構

- **Astro 5**：靜態輸出
- **GSAP + ScrollTrigger + Lenis**：開場與捲動動畫（`src/scripts/motion.ts`）
- 開啟「減少動態」或腳本未載入時，顯示完整的靜態畫面

| 段落 | 元件 | 動態 |
|---|---|---|
| 開場 | `HeroMoon.astro` | 真實 logo 壓印畫出、金箔星芒亮起 → 化為紙雕月亮與童話尖塔屋 → 捲動推進閣樓圓窗 |
| 關於 | `AboutTable.astro` | 「藝術餐桌」插畫，理念逐段浮現 |
| 作品 | `WorksClothesline.astro` | 真實作品照掛在金線上，桌機固定畫面橫向移動、捲動速度帶動畫框擺盪；手機改為左右滑 |
| 課程 | `CourseMenu.astro` | 菜單式課程與價格、私訊預約 |
| 小舖 | `MoonShop.astro` | 漂浮燈籠卡片，連到 Pinkoi 個別商品頁（含 UTM） |
| 包場 | `SpaceDawn.astro` | 天色由夜轉黎明 |
| 聯絡 | `GoodnightFooter.astro` | 月亮退回夜空、城市屋頂線 |

網站內容放在 `src/data/content/*.json`，由後台（`admin/`）編輯，再 commit 回 repo。`src/data/site.ts` 負責驗證格式：格式錯誤時 build 會失敗，線上會繼續顯示舊版網站。

## 視覺方向

白色紙雕 + 金箔，取自品牌 logo（原圖：`docs/brand/logo-original.png`）。色彩 token 在 `src/styles/global.css`；金箔與紙雕陰影的共用 SVG 濾鏡在 `src/layouts/Base.astro`。

## SEO

- `Base.astro`：canonical、Open Graph／Twitter 分享卡（`public/og-image.png`）、在地 geo 標籤
- `SeoJsonLd.astro`：LocalBusiness＋課程＋商品結構化資料，內容讀自 `src/data/content/`
- `@astrojs/sitemap` 自動產生 sitemap；`robots.txt` 由 `src/pages/robots.txt.ts` 依部署網址產生

## 待工作室確認／提供

- [ ] 作品照授權，以及是學員作品還是商品（目前取自舊官網與 Pinkoi，最大約 1080px；原檔同名替換 `src/assets/works/` 即可）
- [ ] 季節性作品（聖誕樹、春聯）是否保留
- [ ] Logo 向量檔
- [ ] 老師介紹、品牌故事與店名由來
- [ ] 確認課程價格與預約規則是否仍有效

## 改用自有網域時

在 Railway 前台服務綁定網域，再把環境變數 `SITE_URL` 改成該網域（canonical、sitemap、robots 會一起更新），後台的 `SITE_URL` 也要一併修改。

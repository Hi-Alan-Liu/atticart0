# ATTIC ART 後台（admin）

編輯 `src/data/content/*.json` 與作品／商品照片，存檔時透過 GitHub Git Data API 直接 commit 到 `main`（JSON + 照片同一個 commit），Railway 前台自動重新部署。無資料庫。

```bash
npm install
npm run hash-password   # 產生 ADMIN_PASSWORD_HASH
cp .env.example .env    # 填好後
npm run dev             # http://localhost:8787
npm test                # mock 模式端對端測試（不連 GitHub）
```

- `server.js` 入口；`src/config.js` 環境變數（缺少即停止）；`src/security.js` 登入 cookie／CSRF／限流／安全標頭；
  `src/validate.js` 與 `site.ts` 一致的驗證；`src/content.js` 讀取／存檔／還原／發布狀態；`src/repo/github.js` 真正的 GitHub、`src/repo/mock.js` 本機假 repo（`GITHUB_MOCK_DIR`）。
- `public/` 前端：原生 JS 模組，無 build。

完整設定（Railway、GitHub token、網域）與使用說明：[`docs/admin.md`](../docs/admin.md)。

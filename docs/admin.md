# 網站後台（admin）

月亮上的屋塔房官網的內容管理後台。工作室可以用手機或電腦修改課程、商品、作品照片、聯絡資訊等，不需要碰程式碼。

## 運作方式

- 網站本身（前台）是 Astro 靜態網站，所有可編輯內容放在 `src/data/content/*.json`，照片放在 `src/assets/works/`、`src/assets/products/`。
- 後台是另一個獨立的小服務（`admin/` 資料夾，Node + Hono），**沒有資料庫**。按下「儲存並發布」時，後台透過 GitHub API 把修改後的 JSON（以及新增／刪除的照片）**在同一個 commit** 推到 `main`。
- Railway 的前台服務偵測到 `main` 更新後自動重新 build、部署，約 **1–3 分鐘**後網站就會更新。
- build 時 `src/data/site.ts` 會再驗證一次資料；萬一格式有錯，build 會失敗，**舊版網站會繼續正常上線**，不會出現壞掉的頁面。後台存檔前也會做同樣的檢查，正常使用不會發生。
- 兩個人（或兩個分頁）同時改同一區塊時，後存的那一方會看到「內容已被更新，請重新整理」，不會互相覆蓋。（若只是有人推了程式碼、沒改到同一個區塊，後台會自動以最新版本重新存檔，不會跳出這個訊息。）
- GitHub Pages（`https://hi-alan-liu.github.io/atticart0/`）的自動部署仍然保留，當作備援。

## Railway 設定步驟

同一個 GitHub repo 建立兩個服務。

### 1. 前台服務（網站）

1. Railway → New Project → Deploy from GitHub repo → 選 `Hi-Alan-Liu/atticart0`。
2. Settings → Source → **Root Directory：`/`**（使用根目錄的 `railway.json`：`npm run build`、`node server.mjs`）。
3. Settings → Networking → Generate Domain（或設定自訂網域，見下方）。
4. Variables：
   - `SITE_URL` = 前台網址，例如 `https://atticart.up.railway.app`（不要加結尾斜線）

### 2. 後台服務（admin）

1. 在同一個 Project 裡 New → GitHub Repo → 再選一次 `Hi-Alan-Liu/atticart0`。
2. Settings → Source → **Root Directory：`/admin`**。
3. Settings → Config-as-code → **Railway Config File：`/admin/railway.json`**
   （Railway 的設定檔路徑不會跟著 Root Directory 走，要填從 repo 根目錄開始的完整路徑；沒填的話會誤用根目錄的前台設定。）
   這份設定只在 `admin/**` 有變動時才重新部署，所以後台存檔（只改 `src/data/content`、`src/assets`）不會讓後台自己重啟。
4. Settings → Networking → Generate Domain。
5. Variables（全部必填，缺少任何一個後台會拒絕啟動並在 Deploy Logs 說明缺什麼）：

| 變數 | 說明 |
|---|---|
| `ADMIN_USERNAME` | 登入帳號，例如 `atticart` |
| `ADMIN_PASSWORD_HASH` | 密碼雜湊，產生方式見下方 |
| `SESSION_SECRET` | 至少 32 字元的隨機字串，產生：`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `GITHUB_TOKEN` | GitHub fine-grained token，見下方 |
| `GITHUB_REPO` | `Hi-Alan-Liu/atticart0`（預設值，可不填） |
| `GITHUB_BRANCH` | `main`（預設值，可不填） |
| `SITE_URL` | **前台**網址（與前台服務的 `SITE_URL` 相同），用來檢查發布狀態與「查看網站」連結 |

`PORT` 由 Railway 自動提供。健康檢查路徑為 `/healthz`。

### 建立 GitHub token（最小權限）

1. GitHub → 右上頭像 → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token。
2. Token name：`atticart-admin`；Expiration：建議 1 年（記得在行事曆提醒自己更新）。
3. Resource owner：`Hi-Alan-Liu`；Repository access：**Only select repositories** → 只選 `atticart0`。
4. Permissions → Repository permissions → **Contents：Read and write**（Metadata：Read-only 會自動帶入）。其他全部維持 No access。
5. 產生後複製，貼到後台服務的 `GITHUB_TOKEN`。這個 token 只存在伺服器，不會送到瀏覽器。

token 過期或失效時，後台會顯示「GitHub 權杖無效或已過期」，照上面步驟重新產生並更新變數即可。
注意：如果之後替 `main` 開啟「必須透過 Pull Request 才能合併」的分支保護，後台將無法直接存檔。

### 產生 ADMIN_PASSWORD_HASH

在自己電腦的專案資料夾：

```bash
cd admin
npm install
npm run hash-password          # 互動輸入密碼（不會顯示在畫面上）
# 或：npm run hash-password -- '你的密碼'
```

會印出一行 `scrypt:32768:8:1:…:…`，整串貼到 `ADMIN_PASSWORD_HASH`。密碼至少 10 個字元。
更換密碼或 `SESSION_SECRET` 後，所有已登入的裝置都會被登出。

### 自訂網域

- 前台：在前台服務 Networking → Custom Domain 加上網域（例如 `atticart.tw`），依指示到網域商設定 CNAME；然後把兩個服務的 `SITE_URL` 都改成新網域。前台網址變動時也請參考 README「改用自有網域時」。
- 後台：建議用子網域，例如 `admin.atticart.tw`，加在後台服務的 Custom Domain。後台不會被搜尋引擎收錄（`noindex`、`robots.txt` 全部禁止）。

### 安全設計摘要

- 單一帳號；密碼以 scrypt 雜湊保存；登入失敗每個 IP 15 分鐘內最多 5 次，另外不分 IP 全部加起來 15 分鐘內最多 30 次（超過時登入暫停到時間到，Deploy Logs 會出現 `[login]` 警告；若被惡意灌爆導致自己也暫時登不進去，等 15 分鐘或重新部署後台即可）。
- 登入狀態為 HMAC 簽章的 cookie（HttpOnly、Secure、SameSite=Strict，12 小時，使用中自動延長）。
- 所有修改請求都檢查來源（Origin）防止跨站偽造。
- 伺服器端驗證所有欄位（規則同 `site.ts`）；檔案路徑一律由伺服器產生，只能寫入那 6 個 JSON 與兩個照片資料夾。
- 照片只接受 JPG／PNG／WebP（檢查檔頭並讀出寬高，壞檔不會被存進去讓網站 build 失敗）、上限 6MB；瀏覽器上傳前會先縮到長邊 2000px，並移除 EXIF（含 GPS）。
- 後台畫面中的照片經由後台伺服器轉送（需登入）。

### 本機開發與測試

```bash
cd admin
npm install
cp .env.example .env   # 填入帳號、密碼雜湊、SESSION_SECRET
# 不想連 GitHub：在 .env 設定 GITHUB_MOCK_DIR=<專案外的暫存資料夾>（不需要 GITHUB_TOKEN、SITE_URL）
npm run dev            # http://localhost:8787
npm test               # 用 mock 模式自動跑一遍主要流程（登入、存檔、衝突、上傳、刪除、還原…）
```

Mock 模式：第一次啟動時把 repo 的 `src/data/content` 與 `src/assets/{works,products}` **複製**到 `GITHUB_MOCK_DIR` 當作第一個 commit，之後的存檔、還原都只寫在那個資料夾（`worktree/` 子資料夾是目前內容，可以直接打開看），不會碰到專案檔案也不會連 GitHub。Mock 也模擬了前台的 `version.json`（存檔 40 秒後才算「已上線」）。Railway 上設定 `GITHUB_MOCK_DIR` 會拒絕啟動。

---

## 給工作室的使用說明

### 登入
打開後台網址，輸入帳號密碼。手機可以把後台「加入主畫面」，之後像 App 一樣打開。

### 修改內容
1. 首頁選要改的區塊：**課程、主打商品、作品牆、聯絡資訊、預約須知、理念與合作**。
2. 點一下項目就會展開，直接修改文字；每個欄位下方有灰色小字說明要填什麼。
3. 右邊的 ︿ ﹀ 箭頭可以調整順序。
4. 改好後按畫面最下方的 **「儲存並發布」**。有欄位填錯時會用紅字標出來，修正後再按一次。
5. 不想要剛剛的修改，按「放棄修改」。

小提醒：
- **新增作品／商品**：按「新增…（先選照片）」→ 選照片（手機可直接拍照）→ 填名稱與說明 → 儲存。照片會自動縮小，不用先處理。
- **照片描述**：用一句話寫照片裡有什麼，看不到圖片的人和 Google 都會讀它。
- **課程價格**留空，網站會顯示「價格請洽」。
- **課程成品照**是從作品牆挑的；想用新照片，先到作品牆新增並儲存。
- 被課程拿來當成品照的作品不能刪除，要先到課程把成品照換掉。

### 多久會上線？
儲存後約 **1–3 分鐘**。首頁的「網站發布狀態」會顯示：
- **發布中**：正在更新，畫面會自動刷新；
- **已上線**：網站上已經是最新內容；
- **無法確認**：暫時查不到，過幾分鐘再看，或直接打開網站確認。

超過 10 分鐘還是「發布中」，請聯絡網站管理員（舊的網站內容會繼續正常顯示）。

### 改錯了怎麼辦？
到 **修改紀錄**：
- **還原成這個版本**：整個網站內容回到那次儲存後的樣子；
- **回到這次修改之前**：取消那一次（以及之後）的修改。

還原會影響所有區塊，而且本身也會留下一筆紀錄，所以還原錯了也可以再還原回來。

### 出現「內容已被更新，請重新整理」
代表同一個區塊在別的分頁或裝置被改過了。按「重新整理」載入最新內容，再把修改做一次。

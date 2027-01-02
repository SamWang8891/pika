<div align="center">

<img src="/readme_image/Pika-full-logo.svg" width="300" alt="Pika Logo">

# Pika

<img src="https://img.shields.io/badge/Version-v5.2.1-green">

一個簡單的短網址器，將網址轉換為易於記憶的英文單字，使其容易記憶。.

也提供 [Chrome 擴充功能](#chrome-擴充功能-)，可直接縮短目前瀏覽的頁面。

[Link for English version](README.md)

</div>

---

> [!IMPORTANT]
> **v5 完全運行在 Cloudflare Workers + D1 上。** 一個 Hono worker 同時提供 React SPA、
> `/api/v4` API 以及短網址導向；資料庫使用 D1。自架版的
> FastAPI + nginx + Docker 架構止於
> [v4.0.0](https://github.com/SamWang8891/pika/releases)，該版本仍可在發行頁面下載。

> [!NOTE]
> **v5.1 新功能：Chrome 擴充功能。** 可從工具列彈出視窗縮短目前分頁，或在任何頁面、連結上按右鍵複製短網址，
> 並可連到任何你指定的 Pika 伺服器。詳見 [Chrome 擴充功能 🧩](#chrome-擴充功能-)。

---

## 目錄 📖

- [為什麼將專案命名成 "Pika" ❓](#為什麼將專案命名成-"pika"-?)
- [特點 ✨](#特點-)
- [截圖 📸](#截圖-)
- [用法 🚀](#用法-)
    - [部署 ⚙️](#部署-)
    - [導向行為 🔀](#導向行為-)
    - [隨機字串 🎲](#隨機字串-)
    - [管理員頁面 🛡](#管理員頁面-)
    - [重設管理員密碼 🔑](#重設管理員密碼-)
    - [速率限制 🕒](#速率限制-)
    - [客製化字典 📚](#客製化字典-)
    - [Chrome 擴充功能 🧩](#chrome-擴充功能-)
- [開發 🛠](#開發-)
    - [檔案結構 🗄](#檔案結構-)
    - [事前準備 ✅](#事前準備-)
    - [本機執行 🚧](#本機執行-)
    - [腳本存取 API 🤖](#腳本存取-api-)
- [鳴謝 🙏](#鳴謝-)
- [備註 📝](#備註-)
    - [使用的外部資源 💿](#使用的外部資源-)
    - [已知的bug 🐛](#已知的bug-)
    - [隱藏的功能 🙈](#隱藏的功能-)
- [問題 / Bugs? 🙋‍♀️](#問題--bugs-)

---

## 為什麼將專案命名成 "Pika" ❓

"Pika" 是兔鼠的英文。兔鼠以「小隻」、「移動速度快」以及「跳得高」聞名，故我將此專案命名成 "Pika" 以彰顯此專案的程式空間佔用小且跑得很快。

## 特點 ✨

覺得隨機產生的網址太難記住了嗎？這個專案提供了另一個解決辦法：

- 生成易於記憶的縮短網址，例如 [https://example.com/apple](https://google.com)。
- 縮短網址也可以自定義。
- 不想要英文單字？另一顆按鈕可改用短隨機字串（全小寫，4 個字元起）產生短網址。
- 由伺服器端以 HTTP `307` 導向，因此短網址在瀏覽器以及 `curl`、PowerShell 的 `irm` 等命令列工具中皆可使用。
- Apple 手機網頁應用程式功能——將其添加到主螢幕，以獲得全螢幕應用程式般的體驗。
- 支援淺色和深色模式。
- 自定義字典，客製化隨機生成的短網址。
- 運行在 Cloudflare 的免費方案上——不需要維護伺服器。
- Chrome 擴充功能：從工具列彈出視窗或右鍵選單直接縮短目前瀏覽的頁面，且可連到任何你指定的 Pika 伺服器。

---

## 截圖 📸

<div align="center">

<table>
    <thead>
        <tr>
            <th style="text-align: center;">淺色模式 ⚪</th>
            <th style="text-align: center;">深色模式 ⚫</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td align="center">
                <img src="readme_image/main-light.png" alt="Main Page Light Mode" width="600"/><br/>
                🏠⚪ 主頁面淺色模式
            </td>
            <td align="center">
                <img src="readme_image/main-dark.png" alt="Main Page Dark Mode" width="600"/><br/>
                🏠⚫ 主頁面深色模式
            </td>
        </tr>
        <tr>
            <td align="center">
                <img src="readme_image/main-qr-light.png" alt="Main Page Light Mode with QR Code" width="600"/><br/>
                🏠⚪🔗 主頁面 QR Code 淺色模式
            </td>
            <td align="center">
                <img src="readme_image/main-qr-dark.png" alt="Main Page Dark Mode with QR Code" width="600"/><br/>
                🏠⚫🔗 主頁面 QR Code 深色模式
            </td>
        </tr>
        <tr>
            <td align="center">
                <img src="readme_image/admin-light.png" alt="Admin Page 淺色模式" width="600"/><br/>
                🛡⚪ 管理員頁面淺色模式
            </td>
            <td align="center">
                <img src="readme_image/admin-dark.png" alt="Admin Page Dark Mode" width="600"/><br/>
                🛡⚫ 管理員頁面深色模式
            </td>
        </tr>
    </tbody>
</table>

</div>

---

## 用法 🚀

### 部署 ⚙️

需要一個 Cloudflare 帳號（免費方案即可）以及 [pnpm](https://pnpm.io)。

1. 安裝依賴並登入 Cloudflare：
   ```bash
   pnpm install
   pnpm wrangler login
   ```
2. 建立 D1 資料庫，並將其印出的 `database_id` 貼到 `wrangler.jsonc`：
   ```bash
   pnpm wrangler d1 create pika
   ```
3. 建立資料表並植入字典與管理員帳號：
   ```bash
   pnpm db:migrate
   ```
   植入的 `admin` 帳號**沒有可用的密碼**——在步驟 6 設定密碼之前，任何人都無法登入。
4. 設定密鑰（兩者都設定好之前，worker 對 `/api/v4/*` 一律回傳 `500`）：
   ```bash
   pnpm wrangler secret put SECRET_KEY    # 例如 openssl rand -hex 64
   pnpm wrangler secret put BEARER_TOKEN  # 例如 openssl rand -hex 16
   ```
5. 部署（`run` 不可省略——`pnpm deploy` 是 pnpm 的內建指令，不會執行這個 script）：
   ```bash
   pnpm run deploy
   ```
6. 使用 bearer token 設定管理員密碼（至少 8 個字元）：
   ```bash
   curl -X POST https://<你的 worker 網址>/api/v4/change_pass \
     -H "Authorization: Bearer <BEARER_TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"new_pass":"你的高強度密碼"}'
   ```
7. 大功告成！若想讓短網址使用自己的網域，可為 worker 加上
   [自訂網域](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)。

### 導向行為 🔀

短網址由 worker 解析，並回傳 HTTP `307 Temporary Redirect`，中間不會渲染任何頁面，因此短網址在任何 HTTP 客戶端皆可使用：

```bash
curl -L https://example.com/apple
```

```powershell
irm https://example.com/apple | iex
```

使用 `307` 而非 `301` 是刻意的設計。當短網址過期後，其關鍵字會被歸還至字典中，日後可能被指派給不同的網址；而 `301`
會被瀏覽器永久快取，導致訪客持續被導向至舊的目的地。

> ⚠️ 將短網址直接以管線傳入 shell 執行，等同執行該筆記錄當下所指向的任何內容，且任何具有管理員權限的人都能更改其指向。
> 請僅對自己掌控的連結這樣做。

### 隨機字串 🎲

不想要字典單字嗎？主頁上的 **Shorten with random string** 會請伺服器改配一組不透明的英數字串。伺服器端的配發方式：

- 字串**全為小寫**（`a-z0-9`），從 **4 個字元**開始（約 170 萬種組合）——手動輸入時不用猜大小寫。
- 直接以 INSERT 佔用該字串——資料庫的 `UNIQUE` 約束就是碰撞檢查，因此兩個同時的請求絕不會拿到同一組字串。
- 連續 **碰撞 10 次**後長度加一，再重試。
- 隨機字串模式每次都產生新的字串：同一個網址縮兩次會得到兩條不同的短網址（與字典模式不同，字典模式會沿用該網址原本的單字，若會比你選的期限更早過期則自動延長）。

透過 API 也可以——在 `create_record` 加上 `random_string: true`：

```bash
curl -X POST https://example.com/api/v4/create_record \
  -H 'content-type: application/json' \
  -d '{"url":"https://example.com/very-long-url","random_string":true,"expires_in":"7d"}'
```

### 管理員頁面 🛡

在 `https://example.com/admin` 訪問管理員面板。

使用者名稱是 `admin`；密碼在部署時（步驟 6）以 bearer token 呼叫 `/api/v4/change_pass` 設定。沒有預設密碼。

### 重設管理員密碼 🔑

忘記密碼了嗎？先清除密碼，再用 bearer token 設定新密碼（同部署步驟 6）。
密碼為空值時一律無法通過驗證，因此這段期間沒有人能登入：

```bash
pnpm wrangler d1 execute pika --remote --command "UPDATE login SET password='' WHERE username='admin'"
```

### 速率限制 🕒

管理員登入由 worker 本身限制速率：**每個 IP 每分鐘 5 次**（IPv6 以 /64 計算），超過的請求會收到 `429 Too Many Requests`
與 `Retry-After: 60`。這使用 Cloudflare 的
[Workers 速率限制 binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
（`wrangler.jsonc` 中的 `LOGIN_LIMITER`），不需額外設定。計數是近似值且依 Cloudflare 機房分開計算，
但已足以讓猜測密碼變得不切實際。

其他端點沒有速率限制。若你的伺服器公開且任何人都能縮短網址，可考慮在 `/api/v4/create_record` 加上
[Cloudflare WAF 速率限制規則](https://developers.cloudflare.com/waf/rate-limiting-rules/)。

### 客製化字典 📚

隨機關鍵字來自 `migrations/0002_seed_dictionary.sql` 的單字池。請在執行 `pnpm db:migrate` **之前**
編輯它。單字只能包含英數字元（`A-Za-z0-9`）。

**保留字：**
請避免使用以下單字：
`login`、`admin`、`logout`、`api`、`index`、`index.html`、`change_pass`。這些單字不論大小寫，永遠無法被當作關鍵字使用。


### Chrome 擴充功能 🧩

`chrome-extension/` 是一個 Manifest V3 擴充功能，功能與網頁版相同，並調整成適合工具列彈出視窗的大小：
以字典單字、自訂關鍵字或隨機字串縮短網址、設定有效期限、產生 QR Code，以及管理員頁面。此外它還會：

- 自動帶入目前瀏覽頁面的網址。
- 提供右鍵選單，不必開啟彈出視窗即可複製：在頁面上可選**複製短網址**或**複製原始網址**，
  在連結上可將該連結**複製為 Pika 短網址**。
- 可連到**任何** Pika 伺服器。在設定頁輸入伺服器位址後，Chrome 會詢問是否允許存取該網站，
  接著擴充功能會呼叫 `GET /api/v4/health`，確認對方確實是 Pika 後端才會儲存。

建構並載入 Chrome：

```bash
cd chrome-extension
pnpm install
pnpm build          # 輸出至 chrome-extension/dist
```

開啟 `chrome://extensions`，打開**開發人員模式**，點選**載入未封裝項目**，選擇 `chrome-extension/dist`。

若要發佈預先設定好你的伺服器的版本，請在建構前設定 `VITE_PIKA_DEFAULT_BACKEND`（參考
`chrome-extension/.env.example`）。該伺服器會在安裝時就取得網站存取權限，使用者不需再手動連線。
`pnpm zip` 會將 `dist/` 打包，供上架 Chrome Web Store 使用。

擴充功能的管理員登入使用伺服器原本的 session cookie，因此在同一個 Chrome 設定檔中與網頁版共用登入狀態。

網頁版在 `/privacy-policy` 提供隱私權政策、在 `/terms-of-use` 提供使用條款，頁尾有連結。上架時隱私權政策網址可填
`https://<你的網域>/privacy-policy`。內容描述的是官方 Pika 伺服器，自架者請修改 `src/client/pages/Privacy.tsx` 與 `Terms.tsx`。

---

## 開發 🛠

### 檔案結構 🗄

- `src/client`：React SPA（Vite、TypeScript）——頁面、元件、主題、API 客戶端。
- `src/server`：Hono worker——`/api/v4`、短網址導向、SPA 靜態資源。
- `src/shared`：前後端共用的型別與常數。
- `migrations`：D1 資料表結構與字典種子。
- `test`：API 測試，在 Workers 執行環境與本機 D1 上執行。
- `chrome-extension`：Chrome 擴充功能（獨立的 Vite + React 套件，共用 `src/shared` 與
  `src/client/style.css`）。詳見 [`chrome-extension/README.md`](chrome-extension/README.md)。

### 事前準備 ✅

1. Node.js >= 22.19
2. pnpm

### 本機執行 🚧

```bash
pnpm install
pnpm db:migrate:local   # 本機 D1，位於 .wrangler/
pnpm dev                # Vite 開發伺服器，含 worker 與本機 D1
```

本機密鑰放在 `.dev.vars`（可複製 `.dev.vars.example`）。`pnpm check` 會做型別檢查與建構，
`pnpm test` 會執行 API 測試，`pnpm preview` 會在本機以正式版建構執行。

Chrome 擴充功能是獨立的套件：在 `chrome-extension/` 內執行 `pnpm install` 與 `pnpm build`，
再將它連到 `pnpm dev` 印出的網址。詳見 [`chrome-extension/README.md`](chrome-extension/README.md)。

每個 pull request 都會執行 CI（`.github/workflows/ci.yml`）：分別對網頁版與擴充功能執行 `pnpm check`，
並以 `pnpm test` 測試 API。

### 腳本存取 API 🤖

需要驗證的 API 端點（`change_pass`、`delete_record`、`get_all_records`、`delete_all_records`）
可改用 `Authorization: Bearer <BEARER_TOKEN>` 標頭取代 session cookie，腳本不需登入。
Bearer token 在 `change_pass` 上也會跳過目前密碼的檢查；以 **session 登入**呼叫 `change_pass`
則必須附上正確的 `current_pass`。新密碼至少 8 個字元，且更改密碼會讓所有既有的登入失效。

`GET /api/v4/health` 不需驗證，用來表明伺服器身分，讓連到使用者自填位址的客戶端（例如 Chrome
擴充功能）確認對方確實是 Pika：

```json
{"message":"ok","data":{"service":"pika","version":"5.2.1","api":"v4","configured":true}}
```

在 `SECRET_KEY` 與 `BEARER_TOKEN` 都設定好之前，`configured` 會是 `false`；與 `/api/v4` 的其他端點不同，
`health` 在這種狀態下仍會正常回應，而不是回傳 `500`。

---

## 鳴謝 🙏

感謝 [@xinshoutw](https://github.com/xinshoutw) 在此專案提供幫助 😄。

感謝俍曄提供UI設計的協助 🎨。

---

## 備註 📝

### 使用的外部資源 💿

- [Google Fonts](https://fonts.google.com/icons) 的 SVG 檔案

### 已知的bug 🐛

- QR Code Styling: QR code styling 所產生的 QR Code 可能無法在所有裝置上顯示，尤其是全平台的Safari。

### 隱藏的功能 🙈

- 在首頁縮短網址的表單框框的下面中間有一個隱藏且隱形的按鈕，按下可直接重新導向到管理員頁面。

---

## 問題 / Bugs? 🙋‍♀️

遇到問題 / bugs？想要提出新點子？歡迎開新 Issues。

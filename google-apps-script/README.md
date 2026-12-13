# 星軌 ORBIT｜Google Sheets + Apps Script 雲端資料庫部署指南

本專案已內建 `Google Apps Script Web App` 雲端同步服務（[gasStorage.ts](../src/services/gasStorage.ts)），底層對應一份 Google 試算表的五個分頁：`Leads`、`Clients`、`Tweaks`、`Settings`、`Accounts`（自動儲存團隊帳號、雜湊密碼與啟用狀態，跨裝置即時同步）。

## 步驟一：建立 Google 試算表與 Apps Script

1. 前往 [Google Sheets](https://sheets.new) 建立一份新試算表，命名為例如 `星軌 ORBIT HQ CRM 資料庫`。
2. 點選上方選單「**擴充功能**」→「**Apps Script**」。
3. 將本資料夾中的 [Code.gs](./Code.gs) 完整程式碼複製，覆蓋貼入編輯器的 `Code.gs`，按下 `Ctrl + S` 儲存。
4. （選填）若想加上簡易存取保護，可將 `Code.gs` 上方的 `var API_TOKEN = ''` 改為自訂密碼字串（例如 `'orbit-2026-secret'`）。

## 步驟二：初始化四個分頁（選填但建議）

1. 在 Apps Script 上方函式下拉選單選擇 **`setupSheets`**，點選「**執行**」。
2. 首次執行會跳出 Google 權限審查視窗：點選「**審查權限**」→ 選擇您的 Google 帳號 → 點選左下角「**進階**」→「**前往（不安全）**」→「**允許**」。
3. 回到試算表即可看到系統已自動建立並凍結標題列的 4 個分頁：`Leads`、`Clients`、`Tweaks`、`Settings`。

## 步驟三：部署為網頁應用程式 (Web App)

1. 回到 Apps Script 編輯器，點選右上角「**部署**」→「**新增部署作業**」。
2. 點選左側齒輪圖示，類型選擇「**網頁應用程式**」。
3. 填寫設定：
   - **說明**：`Orbit HQ CRM API v1`
   - **執行身分**：`我 (Me)`
   - **誰可以存取**：**`所有人 (Anyone)`**（務必選「所有人」，否則手機與跨網域瀏覽器無法直接呼叫 API）
4. 點選「**部署**」，複製產生的「**網頁應用程式網址**」（結尾為 `/exec`）。

## 步驟四：在星軌 CRM 完成串接

### 方式 A：直接在手機／網頁介面貼上（最快）
1. 開啟星軌 CRM，切到最右側頁籤「**系統**」。
2. 找到「**Google Sheets 雲端同步**」卡片，貼上 `/exec` 網址（若有設 `API_TOKEN` 一併填入）。
3. 點選「**測試連線**」確認顯示試算表名稱與四個分頁。
4. 若為全新空白試算表，先點選「**上傳至雲端**」將初始資料寫入試算表；之後點擊「**啟用雲端同步**」，日後每次編輯都會自動防抖同步至 Google Sheets（本機仍保有 LocalStorage 快取）。

### 方式 B：部署正式網站時透過環境變數預設
在專案根目錄建立 `.env`（或於 Vercel / Cloudflare Pages 後台設定環境變數）：

```env
VITE_GAS_WEB_APP_URL=https://script.google.com/macros/s/你的部署ID/exec
VITE_GAS_API_TOKEN=你的自訂金鑰（若未設定可留空）
```

> **重要提醒**：之後若修改 `Code.gs` 程式碼，必須點選「**部署**」→「**管理部署作業**」→ 點擊編輯圖示 → 版本選「**建立新版本**」再部署，變更才會生效。

---

## 步驟五：串接 Glide「Trigger Webhook」自動匯入體驗版名單

在星軌推廣版表單送出動作加上 **Trigger Webhook**，即可自動寫入 `Leads` 分頁最上方：

- **未設定 `API_TOKEN` 時的 Webhook 網址**：
  ```text
  https://script.google.com/macros/s/你的部署ID/exec?action=glide_lead
  ```
- **有設定 `API_TOKEN` 時的 Webhook 網址**：
  ```text
  https://script.google.com/macros/s/你的部署ID/exec?action=glide_lead&token=你的API_TOKEN
  ```
- **Glide Webhook Value / Key 對應清單**（皆選填，支援 `params[key].value` 與扁平 JSON）：
  - `studioName`：場館或工作室名稱（留空則以聯絡人或「體驗版新名單」替代）
  - `contactName`：聯絡人姓名
  - `contactInfo`：聯絡方式（電話、LINE ID 或 Email）
  - `industry`：業態（`跆拳道道館`／`兒童運動場館`／`一對一工作室`，其餘自動歸類並保留於備註）
  - `note`：顧客填寫的需求或問題


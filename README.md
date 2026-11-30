# Control

30 分鐘一個「單位」的作業記錄器。資料存在本機 SQLite。

## 用法

- **類（必選）與任務（可選）兩層**：先選一個類（例如 技術、英語），再選或輸入一個任務（例如 AWS學習），按「開始」。輸入的新任務會自動記在這個類下。
- 30 分鐘到了，右下角跳通知，記一個單位。中途停止不記錄。
- 計時中可以按「暫停」，倒數會停住，按「繼續」接著倒數（右下角圖示的右鍵選單也可以）。暫停的時間不算進 30 分鐘。
- **每日統計**按類計算單位數，類底下列出做了哪些任務。每一行都有 −／＋，可以手動刪除或補上單位；也可以用「手動添加」給任何一天補記（今天或歷史頁）。
- **管理**頁可以改名、刪除類和任務。刪除只是從選單中隱藏，已記錄的單位保留；再建立同名的會找回來。
- 在**管理**頁拖動類或任務（左邊的 ⠿）可以調整順序。今天頁的類按鈕、任務選單和每日統計都按這個順序排列。
- **戒律**頁：自己寫給自己的規則清單，隨時點開提醒自己。按「編輯」新增、修改或刪除，按「完成」回到清單。拖動左邊的 ⠿ 可以調整順序。
- **獎勵**頁：每完成一個單位，餘額加 1。按「編輯」新增或修改獎勵和價格（以單位計），按「完成」回到兌換。兌換只扣餘額，已完成的單位記錄不受影響。兌換錯了可以在「兌換記錄」裡撤銷，單位會退回。

## 執行

**平常使用：雙擊桌面上的 Control**（或從開始功能表打開）。它是打包好的 `dist\Control-win32-x64\Control.exe`，通知和圖示都顯示 Control。

改了程式碼之後要更新它：在右下角圖示按右鍵「退出」，然後

```powershell
npm run package
```

再雙擊 Control。

**`npm start` 只用來開發**（會先 `npm run build` 打包介面）。 開發版的通知會顯示 Electron 的名稱和圖示（Electron 自己會建一個 `Electron.lnk`），這是正常的。

兩個版本用同一份資料（`%APPDATA%\focus-units\focus-units.db`），而且同時只能開一個：開發版還開著時雙擊 Control，只會叫出開發版的視窗。要用打包版，先把開發版「退出」。

## 測試

```powershell
npm test      # 單元測試：存儲、計時
npm run e2e   # 端到端測試：先打包介面，再真正啟動 App 跑完整流程
```

`npm run e2e` 以無頭模式（`CONTROL_HEADLESS=1`）啟動 App：不顯示視窗（畫面在記憶體裡渲染）、不跳通知、沒有系統匣圖示、不動開始功能表，資料放在臨時資料夾、測完刪掉。所以可以一邊跑一邊做別的事。
截圖存到 `%TEMP%\control-e2e\`。要測打包好的 exe：`$env:E2E_EXE='dist\Control-win32-x64\Control.exe'; npm run e2e`。

## 資料位置

`%APPDATA%\focus-units\focus-units.db`

## 開發用環境變數

- `FOCUS_UNIT_MINUTES`：單位長度（分鐘），例如 `0.1` = 6 秒，方便測彈窗。
- `FOCUS_DATA_DIR`：改用另一個資料目錄，避免弄髒真實資料。
- `CONTROL_HEADLESS=1`：無頭模式，桌面上什麼都不出現（見「測試」）。

## 結構

- `src/core/` — 純邏輯：`store.js`（SQLite）、`rewards.js`（獎勵與餘額）、`precepts.js`（戒律）、`timer.js`（計時）、`dates.js`、`iconStroke.js`（圖示筆畫）、`trayAnimation.js`（系統匣動畫節奏）
- `src/main/` — Electron 主進程：視窗、IPC、到點彈窗（`notify.js`）
- `src/renderer/` — 介面（React + Zustand，用 Vite 打包到 `build/renderer/`，主進程載入的是打包結果）
  - `main.jsx`、`App.jsx` — 入口、分頁
  - `features/<功能>/` — 每個功能的元件和它的 Zustand store（`timer`、`catalog` 類與任務、`today`、`days` 每日記錄與歷史、`manage`、`precepts`、`rewards`）
  - `shared/` — `api.js`（呼叫主進程、錯誤提示）、`refresh.js`（改動後重新載入）、`sortable.js`（拖動排序）等
- `tests/` — `node:test` 測試

## 關於右下角通知與圖示

Windows 的通知和工作列圖示都是從開始功能表捷徑（`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Control.lnk`）讀的。
`Control.exe` 啟動時會自動建立／更新它。開發模式用另一個 ID（`local.control.dev`），不會動到這個捷徑。

## 圖標

圖示的形狀和顏色定義在 `src/core/iconStroke.js`。改完後執行 `npm run icon`，會重新產生 `icon.svg`、`icon.png`、`icon.ico`，以及 `assets/tray/` 裡的系統匣圖片：計時時一筆畫出的動畫幀，和暫停時的圖示。

## 背景執行（系統匣）

- 關閉視窗不會退出，Control 會留在右下角系統匣繼續計時。
- 左鍵點圖示：打開視窗。滑鼠停在圖示上：顯示剩餘時間。右鍵：停止目前單位、退出。
- 再次啟動 Control 只會叫出原本的視窗，不會開第二個。
- Windows 11 預設把新圖示收在「^」裡。要固定顯示：設定 → 個人化 → 工作列 → 其他系統匣圖示 → 打開 Control。

## 一天的分界

一天從凌晨 2:00 開始：00:00–01:59 開始的單位算前一天。舊資料在第一次啟動新版時會自動重新歸日。

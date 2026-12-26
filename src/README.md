# Ownly 源碼模組

`src/*.js` 係唯一可改嘅源碼，按原 `app.js` 嘅編號 section 機械拆分，
次序見 `modules.txt`，合併結果同拆分前完全一致（除生成標頭外）。

## 規則（防漏，唔靠記憶）

1. 只改 `src/` 入面嘅模組。根目錄 `app.js` 同 `app.js.txt` 係自動生成，
   唔准手改，改咗都會俾檢查擋住。
2. 改完任何模組，喺項目根目錄跑一條指令打包＋語法檢查：

   ```
   python3 tools/build.py
   ```

3. 交付去 PC 或者 push GitHub 之前，必須檢查打包檔係咪最新：

   ```
   python3 tools/build.py --check
   ```

   唔最新會以非零 exit code 擋住。GitHub push 工具
   （`push_ownly.py`）已內置呢個檢查，唔最新會直接中止 push。
4. 交付形式不變：PC／GitHub 照舊 `index.html`、`style.css`、`app.js`
   （PC 用 `app.js.txt` 改名）。`src/` 同 `tools/` 會一併 push 上 GitHub
   做源碼備份，Pages 唔受影響。

## 模組清單

- `00-boot-sound.js` — IIFE 開頭、音效、BGM、title 清理
- `01-core-state.js` — 核心狀態與資料結構
- `02-utils-relationships.js` — 工具函式、關係系統、存檔、離線進度
- `03-personality.js` — 性格診斷邏輯
- `04-pixel-editor.js` — 像素繪圖器（工具、圖層、縮放、手機版面 fit）
- `05-height.js` — 身高校準與同框對比
- `06-creator.js` — 角色建立流程
- `07-guide-roster.js` — 開場引導、居民名單、跟隨卡
- `07b-parallel-worlds.js` — 平行島分組
- `08-shop.js` — 商店／背包
- `08b-buildings.js` — 建築系統、室內、素材匯入匯出
- `08c-saves-start.js` — 多存檔、開始頁、建築繪圖器、建築編輯模式
- `09-scene-render.js` — 小島場景繪製、地形渲染
- `10-resident-behaviour.js` — 居民自主行為、互動、地形編輯、UI 顯示
- `11-main-loop.js` — 啟動與主迴圈、IIFE 結尾

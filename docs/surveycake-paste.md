# SurveyCake 報修貼上

- 解析程式：`客服記錄系統.surveycake.js`（`window.SurveyCakePaste.parse(text)`，純函式，不碰資料庫）。
- 預覽頁：`surveycake-paste-preview.html`，只解析顯示，不寫入資料。
- 對象：凱擘車隊大管家線上報修表單（SurveyCake Y9X9V）後台「回覆」頁複製的一列。
- 欄位順序：填答時間、站所、聯絡人、電話、問題類型、車牌（`-` 代表沒填）、問題說明。
- 判斷規則：第一格是日期時間、第四格像電話，才當成 SurveyCake；否則回傳 null，交給原本的 LINE 解析。
- 帶入：管道 surveycake、公司凱擘（原始產品別由 V3.1 產生相容值，不另外帶）；站所、聯絡人、電話、問題類型、填答時間寫進描述。
- 2026-12-15 使用者測試預覽 OK，已接進正式「⚡ 快速新增」（客服記錄系統.form.js 的 parseQuickText / applyQuickResult）；認不出是 SurveyCake 就照原本 LINE 解析。

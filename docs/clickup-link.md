# 轉派工程師 → ClickUp 連結

- 檔案：`客服記錄系統.clickup.js`
- 規則：狀態為「轉派工程師」且 `project_name` 為 FMS 或 SWIFT 時，列表與案件詳細視窗顯示 ClickUp 按鈕。
- 動作：開新分頁到對應 ClickUp 清單，並把案件摘要（編號、公司、車牌、分類、描述）複製到剪貼簿。不寫入 ClickUp、不改資料庫。
- 其他專案（利澤焚化爐、榮福）沒有對應清單，不顯示按鈕。
- 預覽頁：`clickup-button-preview.html`（測試資料）。

# 知識庫（第一版，2026-12-22）

側欄「📚 知識庫」：依專案、產品、關鍵字查常見問題。每篇有症狀、先問客戶、排查步驟、什麼時候轉出、回覆範本（可複製）、待確認事項。
案件詳細視窗最下面會依案件的問題次分類（`classification_code`）帶出相關文章。

## 檔案
- `客服記錄系統.kb.js`：畫面和讀取程式。不含文章內容。
- `docs/sql/2026-12-22_kb_articles.sql`：建 `public.kb_articles`，RLS 只給 admin、cs 讀。還原用 `2026-12-22_kb_articles_rollback.sql`。

## 文章內容放哪裡
這個 repo 是公開的，文章內容（處理方式、報價、客戶流程）不放 GitHub，只放在 Supabase `kb_articles`。
第一版內容整理自已結案案件和官方 LINE 預設訊息，由 Claude 依宗悌確認後寫入。

## 欄位
`id`（KB-GPS-01）、`sort`、`project`、`product`、`title`、`codes`（V3.1 次分類代碼陣列）、`keywords`、`symptom`、`ask`、`steps`、`escalate`、`replies`（[{title,text,source}]）、`pending`（待確認）、`case_count`、`status`（草稿／使用中／停用）。

## 還原
- 前端：revert 加入知識庫的那個 commit（側欄、`view-kb`、`kb.js` 一起拿掉）。
- 資料表：先備份 `select * from public.kb_articles`，再跑 rollback SQL。

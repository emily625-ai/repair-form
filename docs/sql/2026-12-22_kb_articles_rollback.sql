-- 還原 2026-12-22_kb_articles.sql：刪掉知識庫文章表（文章內容會一起刪除，執行前先匯出備份）
-- 備份：select * from public.kb_articles;  → 結果存到 SQL_Backup/（不要 commit 到 GitHub）
drop policy if exists kb_articles_select_cs on public.kb_articles;
drop table if exists public.kb_articles;

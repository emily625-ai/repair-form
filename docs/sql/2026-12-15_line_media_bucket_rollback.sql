-- 還原 2026-12-15_line_media_bucket.sql
-- 注意：要先在 Supabase Storage 介面清空 line-media 裡的檔案，才能刪除 bucket（Supabase 不允許直接用 SQL 刪 storage.objects）。
drop policy if exists line_media_select_cs on storage.objects;
delete from storage.buckets where id = 'line-media';

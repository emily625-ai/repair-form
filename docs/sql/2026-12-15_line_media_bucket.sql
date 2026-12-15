-- LINE 圖片存放區（2026-12-15）
-- 私有 bucket：只有登入且角色為 admin / cs 的人看得到；後端 webhook 用 service_role 上傳（不受 RLS 限制）。
-- 路徑規則：line/<LINE message_id>.jpg（長邊縮到 1280px 的 JPEG）
-- 還原：2026-12-15_line_media_bucket_rollback.sql

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('line-media', 'line-media', false, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

drop policy if exists line_media_select_cs on storage.objects;
create policy line_media_select_cs on storage.objects
  for select to authenticated
  using (
    bucket_id = 'line-media'
    and (select ((auth.jwt() -> 'app_metadata') ->> 'role')) = any (array['admin','cs'])
  );

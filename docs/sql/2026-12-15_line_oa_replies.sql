-- 客服回覆（2026-12-15）
-- LINE 官方帳號 App／網頁版裡的回覆不會進 webhook。
-- 宗悌說「同步回覆」時，Claude 從她 Chrome 的 chat.line.biz 讀已回過的對話，寫進這兩張表。
-- line_oa_chats：網頁版的對話（真名、對應到 webhook 的 sender_id / group_id、最後同步時間）
-- line_oa_replies：客服回覆內容
-- 還原：2026-12-15_line_oa_replies_rollback.sql

create table if not exists public.line_oa_chats (
  oa_chat_id text primary key,
  chat_type text not null check (chat_type in ('user', 'group')),
  chat_name text,
  line_key text,                 -- 對應 line_messages：一對一 = sender_id，群組 = group_id
  last_synced_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists line_oa_chats_line_key_idx on public.line_oa_chats (line_key);

create table if not exists public.line_oa_replies (
  id uuid primary key default gen_random_uuid(),
  oa_chat_id text not null references public.line_oa_chats (oa_chat_id) on delete cascade,
  line_key text,
  reply_text text not null,
  replied_at timestamptz not null,
  reply_to_message_id uuid references public.line_messages (id) on delete set null,
  source text not null default 'chrome_sync',
  dedupe_key text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists line_oa_replies_line_key_idx on public.line_oa_replies (line_key, replied_at);

alter table public.line_oa_chats enable row level security;
alter table public.line_oa_replies enable row level security;

drop policy if exists line_oa_chats_select_cs on public.line_oa_chats;
create policy line_oa_chats_select_cs on public.line_oa_chats for select to authenticated
  using ((select ((auth.jwt() -> 'app_metadata') ->> 'role')) = any (array['admin','cs']));
drop policy if exists line_oa_chats_write_cs on public.line_oa_chats;
create policy line_oa_chats_write_cs on public.line_oa_chats for update to authenticated
  using ((select ((auth.jwt() -> 'app_metadata') ->> 'role')) = any (array['admin','cs']))
  with check ((select ((auth.jwt() -> 'app_metadata') ->> 'role')) = any (array['admin','cs']));

drop policy if exists line_oa_replies_select_cs on public.line_oa_replies;
create policy line_oa_replies_select_cs on public.line_oa_replies for select to authenticated
  using ((select ((auth.jwt() -> 'app_metadata') ->> 'role')) = any (array['admin','cs']));

grant select, update on public.line_oa_chats to authenticated;
grant select on public.line_oa_replies to authenticated;
revoke all on public.line_oa_chats from anon;
revoke all on public.line_oa_replies from anon;

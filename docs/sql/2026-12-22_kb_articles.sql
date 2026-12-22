-- 知識庫文章（2026-12-22）
-- 客服記錄系統側欄「📚 知識庫」讀這張表；案件詳細視窗依 classification_code 帶出相關文章。
-- 文章內容不放 GitHub（repo 是公開的），由 Claude 依宗悌確認後直接寫入 Supabase。
-- 第一版前端只讀；新增、修改文章先由 Claude 用 SQL 寫入，之後再決定要不要做編輯畫面。
-- 還原：2026-12-22_kb_articles_rollback.sql

create table if not exists public.kb_articles (
  id text primary key,                         -- 例：KB-GPS-01
  sort integer not null default 0,
  project text not null default 'FMS',
  product text,
  title text not null,
  codes text[] not null default '{}',          -- 對應 V3.1 classification_code，例：{V3-0006,V3-0001}
  keywords text[] not null default '{}',
  symptom text,
  ask jsonb not null default '[]'::jsonb,      -- 先問客戶（字串陣列）
  steps jsonb not null default '[]'::jsonb,    -- 排查步驟（字串陣列）
  escalate text,
  replies jsonb not null default '[]'::jsonb,  -- 回覆範本 [{title,text,source}]
  pending jsonb not null default '[]'::jsonb,  -- 待確認問題（字串陣列）
  case_count integer not null default 0,       -- 整理時的已結案件數
  status text not null default '草稿' check (status in ('草稿', '使用中', '停用')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists kb_articles_codes_idx on public.kb_articles using gin (codes);

alter table public.kb_articles enable row level security;

drop policy if exists kb_articles_select_cs on public.kb_articles;
create policy kb_articles_select_cs on public.kb_articles for select to authenticated
  using ((select ((auth.jwt() -> 'app_metadata') ->> 'role')) = any (array['admin','cs']));

revoke insert, update, delete, truncate on public.kb_articles from authenticated;
grant select on public.kb_articles to authenticated;
revoke all on public.kb_articles from anon;

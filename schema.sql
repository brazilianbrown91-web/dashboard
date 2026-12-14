-- لوحتي: كل مستخدم له عناصر داشبورد خاصة فيه (RLS)
create table if not exists public.widgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (char_length(type) between 1 and 40),
  title text not null default '' check (char_length(title) <= 120),
  config jsonb not null default '{}'::jsonb,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists widgets_user_idx on public.widgets (user_id, position);
alter table public.widgets enable row level security;
drop policy if exists widgets_own on public.widgets;
create policy widgets_own on public.widgets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.widgets from anon;
grant select, insert, update, delete on public.widgets to authenticated;

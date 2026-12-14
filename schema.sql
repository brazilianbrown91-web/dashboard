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

-- ملفات المستخدمين: اليوزر فريد
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_.]{3,20}$')
);
create unique index if not exists profiles_username_key on public.profiles (username);
alter table public.profiles enable row level security;
drop policy if exists profiles_own_read on public.profiles;
create policy profiles_own_read on public.profiles for select to authenticated using (id = (select auth.uid()));
revoke all on public.profiles from anon;
grant select on public.profiles to authenticated;

create or replace function public.on_user_created()
returns trigger language plpgsql security definer set search_path = public as $$
declare u text := lower(trim(coalesce(new.raw_user_meta_data->>'username', '')));
begin
  if u = '' then return new; end if;
  insert into profiles (id, username) values (new.id, u);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.on_user_created();

create or replace function public.username_taken(p_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where username = lower(trim(p_username)));
$$;
revoke all on function public.username_taken(text) from public;
grant execute on function public.username_taken(text) to anon, authenticated;
revoke all on function public.on_user_created() from public, anon, authenticated;

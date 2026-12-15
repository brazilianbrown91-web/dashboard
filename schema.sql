-- =====================================================================
--  Enterprise Dashboard — قاعدة البيانات (Supabase / Postgres)
--  نسخة واحدة = شركة واحدة (White-Label). كل شي يبدأ فاضي.
--  التشغيل: الصق الملف كامل في Supabase > SQL Editor (آمن يتشغل أكثر من مرة)
-- =====================================================================

-- ---------- تنظيف النسخة القديمة (لوحتي) ----------
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.on_user_created() cascade;
drop function if exists public.username_taken(text) cascade;
drop table if exists public.widgets cascade;
-- جدول profiles القديم (لوحتي) كان بأعمدة مختلفة
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles')
     and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'role') then
    drop table public.profiles cascade;
  end if;
end $$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- الجداول ----------
create table if not exists public.company_settings (
  id int primary key default 1 check (id = 1),
  name text not null default '',
  logo_url text,
  currency text not null default 'SAR' check (currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'Asia/Riyadh',
  tax_rate numeric(5,2) not null default 15 check (tax_rate between 0 and 100),
  updated_at timestamptz not null default now()
);
insert into public.company_settings (id) values (1) on conflict do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[a-z0-9_.]{3,30}$'),
  full_name text not null default '' check (char_length(full_name) <= 80),
  email text not null default '',
  role text not null default 'employee' check (role in ('admin','employee')),
  active boolean not null default true,
  must_change_password boolean not null default false,
  avatar_url text,
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_key on public.profiles (username);

-- لقطة من كلمة السر المؤقتة: نتأكد إن الموظف غيّرها فعلاً (ما ينقرأ من المتصفح)
create table if not exists private.temp_passwords (
  user_id uuid primary key references auth.users(id) on delete cascade,
  hash text not null
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  status text not null default 'active' check (status in ('active','on_hold','completed','archived')),
  start_date date, end_date date,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  status text not null default 'todo' check (status in ('todo','in_progress','review','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  due_date date,
  assignee_id uuid references public.profiles(id) on delete set null,
  attachments jsonb not null default '[]'::jsonb,   -- [{path,name,size}] في Storage: files
  position double precision not null default 0,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_project_idx on public.tasks (project_id);
create index if not exists tasks_assignee_idx on public.tasks (assignee_id);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  company text not null default '',
  email text not null default '',
  phone text not null default '',
  status text not null default 'lead' check (status in ('lead','active','inactive')),
  notes text not null default '',
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  title text not null default '',
  email text not null default '',
  phone text not null default '',
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists contacts_client_idx on public.contacts (client_id);

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  value numeric(14,2) not null default 0 check (value >= 0),
  stage text not null default 'new' check (stage in ('new','qualified','proposal','negotiation','won','lost')),
  expected_close date,
  owner_id uuid references public.profiles(id) on delete set null,
  notes text not null default '',
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null,
  client_id uuid references public.clients(id) on delete set null,
  issue_date date not null default current_date,
  due_date date,
  status text not null default 'draft' check (status in ('draft','sent','paid','overdue','cancelled')),
  items jsonb not null default '[]'::jsonb,         -- [{description, qty, price}]
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  subtotal numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  notes text not null default '',
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists invoices_number_key on public.invoices (number);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null default '' check (char_length(category) <= 60),
  vendor text not null default '',
  amount numeric(14,2) not null check (amount >= 0),
  date date not null default current_date,
  notes text not null default '',
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.revenues (
  id uuid primary key default gen_random_uuid(),
  source text not null check (char_length(source) between 1 and 120),
  amount numeric(14,2) not null check (amount >= 0),
  date date not null default current_date,
  notes text not null default '',
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_name text not null default '',
  action text not null,                -- insert | update | delete | login | ...
  entity text not null,
  record_id text,
  summary text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------- دوال الصلاحيات ----------
-- مستخدم فعّال، غيّر كلمة السر المؤقتة، ودخل بالمصادقة الثنائية (aal2)
create or replace function public.is_ok()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select auth.jwt()->>'aal'), '') = 'aal2'
     and exists (select 1 from profiles where id = auth.uid() and active and not must_change_password);
$$;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_ok() and exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_ok() from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_ok() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- هل النظام يحتاج تأسيس (ما فيه ولا مستخدم)؟ — تستخدمها شاشة الدخول
create or replace function public.needs_setup()
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where role = 'admin');
$$;
grant execute on function public.needs_setup() to anon, authenticated;

-- ---------- منع التسجيل العام ----------
-- أي مستخدم جديد لازم ينشأ من دالة السيرفر (تأسيس المدير أو إضافة موظف)
-- Supabase يحفظ app_metadata بعد إنشاء المستخدم، فالملف الشخصي ينشأ عند الإدراج أو التحديث
-- وفقط لو الحساب منشأ من الخادم. أي تسجيل عام بدون ملف شخصي ما يقدر يدخل (is_ok + الواجهة).
drop trigger if exists guard_signup on auth.users;
drop function if exists public.guard_signup();
create or replace function public.on_user_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
begin
  if coalesce(m->>'created_by_server','') <> 'true' then return new; end if;
  if exists (select 1 from profiles where id = new.id) then return new; end if;
  insert into profiles (id, username, full_name, email, role, must_change_password)
  values (new.id,
          lower(coalesce(m->>'username', split_part(new.email, '@', 1))),
          coalesce(m->>'full_name', ''),
          coalesce(new.email, ''),
          case when m->>'role' = 'admin' then 'admin' else 'employee' end,
          coalesce((m->>'must_change_password')::boolean, false));
  return new;
end $$;
drop trigger if exists on_user_created on auth.users;
create trigger on_user_created after insert or update of raw_app_meta_data on auth.users
  for each row execute function public.on_user_created();
revoke all on function public.on_user_created() from public, anon, authenticated;

-- ---------- دوال يناديها المستخدم ----------
-- بعد ما يغيّر الموظف كلمة السر المؤقتة: نتأكد إنها تغيّرت فعلاً
create or replace function public.complete_password_change()
returns boolean language plpgsql security definer set search_path = public, private as $$
declare cur text; old text;
begin
  select encrypted_password into cur from auth.users where id = auth.uid();
  select hash into old from private.temp_passwords where user_id = auth.uid();
  if old is not null and cur = old then
    raise exception 'غيّر كلمة السر المؤقتة أول';
  end if;
  update profiles set must_change_password = false where id = auth.uid();
  delete from private.temp_passwords where user_id = auth.uid();
  insert into audit_logs (actor_id, actor_name, action, entity, record_id, summary)
  select id, coalesce(nullif(full_name,''), username), 'update', 'profiles', id::text, 'غيّر كلمة السر'
  from profiles where id = auth.uid();
  return true;
end $$;
revoke all on function public.complete_password_change() from public, anon;
grant execute on function public.complete_password_change() to authenticated;

create or replace function public.update_my_profile(p_full_name text, p_avatar_url text)
returns void language sql security definer set search_path = public as $$
  update profiles set full_name = left(trim(coalesce(p_full_name, '')), 80), avatar_url = p_avatar_url
  where id = auth.uid() and public.is_ok();
$$;
revoke all on function public.update_my_profile(text, text) from public, anon;
grant execute on function public.update_my_profile(text, text) to authenticated;

-- ---------- سجل التدقيق التلقائي ----------
create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb; who text; label text;
begin
  r := to_jsonb(coalesce(new, old));
  select coalesce(nullif(full_name,''), username) into who from profiles where id = auth.uid();
  label := coalesce(r->>'title', r->>'name', r->>'number', r->>'source', r->>'category', r->>'vendor', '');
  if tg_op = 'UPDATE' and to_jsonb(new) - 'updated_at' = to_jsonb(old) - 'updated_at' then return new; end if;
  insert into audit_logs (actor_id, actor_name, action, entity, record_id, summary)
  values (auth.uid(), coalesce(who, 'النظام'), lower(tg_op), tg_table_name, r->>'id', left(label, 200));
  return coalesce(new, old);
end $$;
revoke all on function public.audit_row() from public, anon, authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$ begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['projects','tasks','clients','contacts','deals','invoices','expenses','revenues'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_all', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_ok()) with check (public.is_ok())', t || '_all', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop trigger if exists audit on public.%I', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- الشركة: الاسم والشعار يبانون في شاشة الدخول، والتعديل للأدمن بس
alter table public.company_settings enable row level security;
drop policy if exists company_read on public.company_settings;
create policy company_read on public.company_settings for select to anon, authenticated using (true);
drop policy if exists company_write on public.company_settings;
create policy company_write on public.company_settings for update to authenticated using (public.is_ok()) with check (public.is_ok());
grant select on public.company_settings to anon, authenticated;
grant update on public.company_settings to authenticated;
drop trigger if exists audit on public.company_settings;
create trigger audit after update on public.company_settings for each row execute function public.audit_row();

-- الملفات الشخصية: كل واحد يشوف نفسه دايماً (لخطوات أول دخول)، والفريق بعد الدخول الكامل
-- التعديل عن طريق الدوال فقط (عشان محد يرفع صلاحيته)
alter table public.profiles enable row level security;
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (id = (select auth.uid()) or public.is_ok());
revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;

-- سجل التدقيق: قراءة فقط، محد يعدّل أو يحذف
alter table public.audit_logs enable row level security;
drop policy if exists audit_read on public.audit_logs;
create policy audit_read on public.audit_logs for select to authenticated using (public.is_ok());
revoke all on public.audit_logs from anon;
revoke insert, update, delete on public.audit_logs from authenticated;
grant select on public.audit_logs to authenticated;

-- ---------- التخزين: مرفقات المهام (خاص) وشعار الشركة (عام) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 26214400), ('branding', 'branding', true, 2097152)
on conflict (id) do nothing;

drop policy if exists files_rw on storage.objects;
create policy files_rw on storage.objects for all to authenticated
  using (bucket_id = 'files' and public.is_ok()) with check (bucket_id = 'files' and public.is_ok());
drop policy if exists branding_write on storage.objects;
create policy branding_write on storage.objects for all to authenticated
  using (bucket_id = 'branding' and public.is_ok())
  with check (bucket_id = 'branding' and public.is_ok());

-- لقطة من كلمة السر المؤقتة (تناديها دالة السيرفر بمفتاح service_role فقط)
create or replace function public.snapshot_temp_password(p_user uuid)
returns void language sql security definer set search_path = public, private as $$
  insert into private.temp_passwords (user_id, hash)
  select id, encrypted_password from auth.users where id = p_user
  on conflict (user_id) do update set hash = excluded.hash;
$$;
revoke all on function public.snapshot_temp_password(uuid) from public, anon, authenticated;
grant execute on function public.snapshot_temp_password(uuid) to service_role;

-- ---------- فهارس للروابط بين الجداول (أداء) ----------
create index if not exists deals_client_idx on public.deals(client_id);
create index if not exists deals_owner_idx on public.deals(owner_id);
create index if not exists invoices_client_idx on public.invoices(client_id);
create index if not exists clients_created_by_idx on public.clients(created_by);
create index if not exists contacts_created_by_idx on public.contacts(created_by);
create index if not exists deals_created_by_idx on public.deals(created_by);
create index if not exists expenses_created_by_idx on public.expenses(created_by);
create index if not exists invoices_created_by_idx on public.invoices(created_by);
create index if not exists projects_created_by_idx on public.projects(created_by);
create index if not exists revenues_created_by_idx on public.revenues(created_by);
create index if not exists tasks_created_by_idx on public.tasks(created_by);

-- ============================================================================
-- CMwithRamal Student Portal — Supabase PostgreSQL Schema
-- Includes:
--   1. internal_students  (admin-issued username + password accounts)
--   2. external_students  (self-registered students verified via Text.lk SMS)
--   3. sms_verifications  (hashed OTP records with expiry & attempt limits)
--   4. verify_internal_student() RPC for secure bcrypt password checking
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Enrolled / Class Students (Credentials created & given by Admin only)
-- ----------------------------------------------------------------------------
create table if not exists public.internal_students (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  full_name text not null,
  batch text not null default '2026 A/L',
  institute text,
  phone text,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint internal_students_username_lower check (username = lower(trim(username)))
);

create index if not exists idx_internal_students_username
  on public.internal_students (username);

-- ----------------------------------------------------------------------------
-- 2. External / Guest Students (Minimal registration + SMS verification)
-- ----------------------------------------------------------------------------
create table if not exists public.external_students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null unique, -- Normalized Sri Lanka format: 947XXXXXXXX
  grade text not null,        -- e.g. 'Grade 12 (2027 A/L)', 'Grade 13 (2026 A/L)', 'Revision'
  phone_verified boolean not null default false,
  verified_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint external_students_phone_format check (phone ~ '^947[0-9]{8}$')
);

create index if not exists idx_external_students_phone
  on public.external_students (phone);

-- ----------------------------------------------------------------------------
-- 3. SMS OTP Verification Log (Text.lk verification codes)
-- ----------------------------------------------------------------------------
create table if not exists public.sms_verifications (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  full_name text,
  grade text,
  otp_hash text not null, -- SHA-256 hash of the 6-digit OTP
  purpose text not null default 'register' check (purpose in ('register', 'login')),
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_sms_verifications_phone_created
  on public.sms_verifications (phone, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. Updated-at Trigger Helper
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_internal_students_updated_at on public.internal_students;
create trigger trg_internal_students_updated_at
  before update on public.internal_students
  for each row execute function public.set_updated_at();

drop trigger if exists trg_external_students_updated_at on public.external_students;
create trigger trg_external_students_updated_at
  before update on public.external_students
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. RPC: Verify Internal Student Credentials (bcrypt check inside Postgres)
-- ----------------------------------------------------------------------------
create or replace function public.verify_internal_student(
  p_username text,
  p_password text
)
returns table (
  id uuid,
  username text,
  full_name text,
  batch text,
  institute text
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_student public.internal_students%rowtype;
begin
  select *
    into v_student
  from public.internal_students s
  where s.username = lower(trim(p_username))
    and s.is_active = true
  limit 1;

  if not found then
    return;
  end if;

  if v_student.password_hash = crypt(p_password, v_student.password_hash) then
    update public.internal_students
      set last_login_at = now()
      where public.internal_students.id = v_student.id;

    return query
      select
        v_student.id,
        v_student.username,
        v_student.full_name,
        v_student.batch,
        v_student.institute;
  end if;

  return;
end;
$$;

-- Restrict direct RPC execution to service_role only (called from Next.js API route)
revoke all on function public.verify_internal_student(text, text) from public;
grant execute on function public.verify_internal_student(text, text) to service_role;

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (Locked down; accessed via Next.js server service_role)
-- ----------------------------------------------------------------------------
alter table public.internal_students enable row level security;
alter table public.external_students enable row level security;
alter table public.sms_verifications enable row level security;

-- ============================================================================
-- 7. Admin Users (Super Admin + AWS IAM-style RBAC Permissions)
-- ============================================================================
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  full_name text not null,
  role text not null default 'admin' check (role in ('super_admin', 'admin')),
  permissions text[] not null default '{}',
  is_active boolean not null default true,
  created_by uuid references public.admin_users(id) on delete set null,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_users_username_lower check (username = lower(trim(username)))
);

create index if not exists idx_admin_users_username
  on public.admin_users (username);

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. Admin Activity Audit Log (CloudTrail-style tracking)
-- ============================================================================
create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.admin_users(id) on delete set null,
  actor_username text not null,
  actor_role text not null,
  action text not null,
  target_type text,
  target_id text,
  target_label text,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'success' check (status in ('success', 'denied')),
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_activity_created
  on public.admin_activity_logs (created_at desc);

create index if not exists idx_admin_activity_actor
  on public.admin_activity_logs (actor_id, created_at desc);

alter table public.admin_users enable row level security;
alter table public.admin_activity_logs enable row level security;

-- ============================================================================
-- 9. Admin & Student Management RPCs (service_role only)
-- ============================================================================
create or replace function public.verify_admin_user(
  p_username text,
  p_password text
)
returns table (
  id uuid,
  username text,
  full_name text,
  role text,
  permissions text[]
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_admin public.admin_users%rowtype;
begin
  select *
    into v_admin
  from public.admin_users a
  where a.username = lower(trim(p_username))
    and a.is_active = true
  limit 1;

  if not found then
    return;
  end if;

  if v_admin.password_hash = crypt(p_password, v_admin.password_hash) then
    update public.admin_users
      set last_login_at = now()
      where public.admin_users.id = v_admin.id;

    return query
      select
        v_admin.id,
        v_admin.username,
        v_admin.full_name,
        v_admin.role,
        v_admin.permissions;
  end if;

  return;
end;
$$;

create or replace function public.admin_create_admin_user(
  p_username text,
  p_password text,
  p_full_name text,
  p_role text default 'admin',
  p_permissions text[] default '{}',
  p_created_by uuid default null
)
returns table (
  id uuid,
  username text,
  full_name text,
  role text,
  permissions text[],
  is_active boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return query
    insert into public.admin_users (
      username,
      password_hash,
      full_name,
      role,
      permissions,
      created_by
    )
    values (
      lower(trim(p_username)),
      crypt(p_password, gen_salt('bf')),
      trim(p_full_name),
      p_role,
      coalesce(p_permissions, '{}'),
      p_created_by
    )
    returning
      public.admin_users.id,
      public.admin_users.username,
      public.admin_users.full_name,
      public.admin_users.role,
      public.admin_users.permissions,
      public.admin_users.is_active,
      public.admin_users.created_at;
end;
$$;

create or replace function public.admin_reset_admin_password(
  p_admin_id uuid,
  p_new_password text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  update public.admin_users
    set password_hash = crypt(p_new_password, gen_salt('bf'))
    where id = p_admin_id;
  return found;
end;
$$;

create or replace function public.admin_create_internal_student(
  p_username text,
  p_password text,
  p_full_name text,
  p_batch text default '2026 A/L',
  p_institute text default null,
  p_phone text default null
)
returns table (
  id uuid,
  username text,
  full_name text,
  batch text,
  institute text,
  phone text,
  is_active boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return query
    insert into public.internal_students (
      username,
      password_hash,
      full_name,
      batch,
      institute,
      phone
    )
    values (
      lower(trim(p_username)),
      crypt(p_password, gen_salt('bf')),
      trim(p_full_name),
      trim(p_batch),
      nullif(trim(coalesce(p_institute, '')), ''),
      nullif(trim(coalesce(p_phone, '')), '')
    )
    returning
      public.internal_students.id,
      public.internal_students.username,
      public.internal_students.full_name,
      public.internal_students.batch,
      public.internal_students.institute,
      public.internal_students.phone,
      public.internal_students.is_active,
      public.internal_students.created_at;
end;
$$;

create or replace function public.admin_reset_internal_student_password(
  p_student_id uuid,
  p_new_password text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  update public.internal_students
    set password_hash = crypt(p_new_password, gen_salt('bf'))
    where id = p_student_id;
  return found;
end;
$$;

revoke all on function public.verify_admin_user(text, text) from public;
grant execute on function public.verify_admin_user(text, text) to service_role;

revoke all on function public.admin_create_admin_user(text, text, text, text, text[], uuid) from public;
grant execute on function public.admin_create_admin_user(text, text, text, text, text[], uuid) to service_role;

revoke all on function public.admin_reset_admin_password(uuid, text) from public;
grant execute on function public.admin_reset_admin_password(uuid, text) to service_role;

revoke all on function public.admin_create_internal_student(text, text, text, text, text, text) from public;
grant execute on function public.admin_create_internal_student(text, text, text, text, text, text) to service_role;

revoke all on function public.admin_reset_internal_student_password(uuid, text) from public;
grant execute on function public.admin_reset_internal_student_password(uuid, text) to service_role;

-- ============================================================================
-- 10. Papers & Student Marks (Marks Entry, Analytics & Student Scorecards)
-- ============================================================================
create table if not exists public.papers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  batch text not null default '2026 A/L',
  max_marks numeric(6,2) not null default 100 check (max_marks > 0),
  paper_date date,
  created_by uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint papers_title_batch_unique unique (title, batch)
);

create index if not exists idx_papers_batch
  on public.papers (batch);

drop trigger if exists trg_papers_updated_at on public.papers;
create trigger trg_papers_updated_at
  before update on public.papers
  for each row execute function public.set_updated_at();

create table if not exists public.student_paper_marks (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid not null references public.papers(id) on delete cascade,
  student_id uuid not null references public.internal_students(id) on delete cascade,
  marks numeric(6,2) not null check (marks >= 0),
  remarks text,
  updated_by uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_paper_marks_unique unique (paper_id, student_id)
);

create index if not exists idx_student_paper_marks_paper
  on public.student_paper_marks (paper_id);

create index if not exists idx_student_paper_marks_student
  on public.student_paper_marks (student_id);

drop trigger if exists trg_student_paper_marks_updated_at on public.student_paper_marks;
create trigger trg_student_paper_marks_updated_at
  before update on public.student_paper_marks
  for each row execute function public.set_updated_at();

alter table public.papers enable row level security;
alter table public.student_paper_marks enable row level security;

-- ----------------------------------------------------------------------------
-- 11. Initial Seed Queries (Run manually in Supabase SQL Editor)
-- ----------------------------------------------------------------------------
-- 1) Create your Super Admin account (you can add more admins inside /admin):
-- insert into public.admin_users (username, password_hash, full_name, role, permissions)
-- values (
--   'ramal',
--   crypt('RamalSuper@2026!', gen_salt('bf')),
--   'Ramal Nishan',
--   'super_admin',
--   array['*']
-- );
--
-- 2) Example enrolled student seed:
-- insert into public.internal_students (username, password_hash, full_name, batch, institute)
-- values (
--   'cm2026_001',
--   crypt('Ramal@2026', gen_salt('bf')),
--   'Kasun Perera',
--   '2026 A/L',
--   'Rotary Hall · Nugegoda'
-- );

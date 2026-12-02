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

-- ----------------------------------------------------------------------------
-- 7. Example Admin Seed Query (Run manually to add an enrolled student)
-- ----------------------------------------------------------------------------
-- insert into public.internal_students (username, password_hash, full_name, batch, institute)
-- values (
--   'cm2026_001',
--   crypt('Ramal@2026', gen_salt('bf')),
--   'Kasun Perera',
--   '2026 A/L',
--   'Rotary Hall · Nugegoda'
-- );

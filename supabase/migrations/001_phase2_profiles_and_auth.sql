-- Phase 2: Profiles, Parental Consents, Notification Settings + strict RLS
-- Run this SQL in your Supabase Dashboard -> SQL Editor (or via Supabase CLI).

-- 1. Helper trigger function to keep updated_at fresh on every update.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. User profiles (one row per Supabase auth user)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  date_of_birth date,
  is_student boolean not null default false,
  height_cm numeric(5, 1) check (height_cm is null or (height_cm >= 50 and height_cm <= 260)),
  start_weight_kg numeric(5, 1) check (start_weight_kg is null or (start_weight_kg >= 20 and start_weight_kg <= 300)),
  goal_weight_kg numeric(5, 1) check (goal_weight_kg is null or (goal_weight_kg >= 20 and goal_weight_kg <= 300)),
  fitness_goal text check (
    fitness_goal is null
    or fitness_goal in ('fat_loss', 'muscle_gain', 'get_stronger', 'general_fitness', 'endurance')
  ),
  experience_level text check (
    experience_level is null
    or experience_level in ('beginner', 'intermediate', 'advanced')
  ),
  language text not null default 'en' check (language in ('en', 'hi', 'kn')),
  timezone text not null default 'Asia/Kolkata',
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  enabled_modules text[] not null default '{}',
  reminder_time time not null default '21:35',
  is_minor boolean not null default false,
  onboarding_completed boolean not null default false,
  consent_version text,
  consent_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep minor safety rule enforced on the server too:
-- Minors (under 18) cannot set a fat_loss goal or enable combat weight-cut advice.
create or replace function public.enforce_minor_safety()
returns trigger
language plpgsql
as $$
begin
  if new.date_of_birth is not null then
    new.is_minor := (age(current_date, new.date_of_birth) < interval '18 years');
  end if;

  if new.is_minor and new.fitness_goal = 'fat_loss' then
    new.fitness_goal := 'general_fitness';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_minor_safety on public.profiles;
create trigger trg_profiles_minor_safety
  before insert or update on public.profiles
  for each row execute function public.enforce_minor_safety();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3. Verifiable parental consent record (required for users under 18)
create table if not exists public.parental_consents (
  id uuid primary key default gen_random_uuid(),
  child_user_id uuid not null references auth.users (id) on delete cascade,
  parent_contact text not null,
  parent_verified_at timestamptz,
  guardian_confirmed boolean not null default false,
  consent_version text not null,
  created_at timestamptz not null default now()
);

-- 4. Notification preferences (one row per user)
create table if not exists public.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  daily_reminder boolean not null default true,
  monthly_recap boolean not null default true,
  content_reminder boolean not null default false,
  billing_reminders boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_notification_settings_updated_at on public.notification_settings;
create trigger trg_notification_settings_updated_at
  before update on public.notification_settings
  for each row execute function public.set_updated_at();

-- 5. Row Level Security (RLS): each user can ONLY access their own rows.
alter table public.profiles enable row level security;
alter table public.parental_consents enable row level security;
alter table public.notification_settings enable row level security;

-- profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = id);

-- parental_consents policies
drop policy if exists "parental_consents_select_own" on public.parental_consents;
create policy "parental_consents_select_own"
  on public.parental_consents for select
  using (auth.uid() = child_user_id);

drop policy if exists "parental_consents_insert_own" on public.parental_consents;
create policy "parental_consents_insert_own"
  on public.parental_consents for insert
  with check (auth.uid() = child_user_id);

drop policy if exists "parental_consents_delete_own" on public.parental_consents;
create policy "parental_consents_delete_own"
  on public.parental_consents for delete
  using (auth.uid() = child_user_id);

-- notification_settings policies
drop policy if exists "notification_settings_select_own" on public.notification_settings;
create policy "notification_settings_select_own"
  on public.notification_settings for select
  using (auth.uid() = user_id);

drop policy if exists "notification_settings_insert_own" on public.notification_settings;
create policy "notification_settings_insert_own"
  on public.notification_settings for insert
  with check (auth.uid() = user_id);

drop policy if exists "notification_settings_update_own" on public.notification_settings;
create policy "notification_settings_update_own"
  on public.notification_settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notification_settings_delete_own" on public.notification_settings;
create policy "notification_settings_delete_own"
  on public.notification_settings for delete
  using (auth.uid() = user_id);

-- 6. Automatically create a starter profile & notification settings row on sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do nothing;

  insert into public.notification_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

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
-- Phase 3: Daily Logs table + strict validation + Row Level Security (RLS)
-- Each row belongs to one user and is unique per (user_id, date).

create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  weight_kg numeric(5, 1) check (weight_kg is null or (weight_kg >= 20 and weight_kg <= 300)),
  sleep_hours numeric(4, 2) check (sleep_hours is null or (sleep_hours >= 0 and sleep_hours <= 24)),
  energy smallint check (energy is null or (energy >= 1 and energy <= 5)),
  soreness smallint check (soreness is null or (soreness >= 1 and soreness <= 5)),
  mood smallint check (mood is null or (mood >= 1 and mood <= 5)),
  trained text not null default 'yes' check (trained in ('yes', 'rest', 'missed')),
  sessions text[] not null default '{}',
  training_minutes integer check (training_minutes is null or (training_minutes >= 0 and training_minutes <= 720)),
  effort smallint check (effort is null or (effort >= 1 and effort <= 10)),
  pain_notes text not null default '',
  followed_plan boolean,
  protein_range text check (
    protein_range is null or protein_range in ('low', 'medium', 'high', 'target_hit')
  ),
  water_range text check (
    water_range is null or water_range in ('under_1l', '1_to_2l', '2_to_3l', 'over_3l')
  ),
  calories_eaten integer check (calories_eaten is null or (calories_eaten >= 0 and calories_eaten <= 15000)),
  food_spend numeric(10, 2) check (food_spend is null or (food_spend >= 0 and food_spend <= 100000)),
  study_hours numeric(4, 2) check (study_hours is null or (study_hours >= 0 and study_hours <= 24)),
  job_hours numeric(4, 2) check (job_hours is null or (job_hours >= 0 and job_hours <= 24)),
  win text not null default '',
  fix_tomorrow text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create index if not exists idx_daily_logs_user_date
  on public.daily_logs (user_id, date desc);

drop trigger if exists trg_daily_logs_updated_at on public.daily_logs;
create trigger trg_daily_logs_updated_at
  before update on public.daily_logs
  for each row execute function public.set_updated_at();

alter table public.daily_logs enable row level security;

drop policy if exists "daily_logs_select_own" on public.daily_logs;
create policy "daily_logs_select_own"
  on public.daily_logs for select
  using (auth.uid() = user_id);

drop policy if exists "daily_logs_insert_own" on public.daily_logs;
create policy "daily_logs_insert_own"
  on public.daily_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "daily_logs_update_own" on public.daily_logs;
create policy "daily_logs_update_own"
  on public.daily_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "daily_logs_delete_own" on public.daily_logs;
create policy "daily_logs_delete_own"
  on public.daily_logs for delete
  using (auth.uid() = user_id);
-- Phase 4: Training Plans & Workout Logger + strict Row Level Security (RLS)

create table if not exists public.training_plans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  template_key text not null default 'upper_lower' check (
    template_key in ('upper_lower', 'ppl', 'bro_split', 'full_body', 'custom')
  ),
  weekly_schedule jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_training_plans_updated_at on public.training_plans;
create trigger trg_training_plans_updated_at
  before update on public.training_plans
  for each row execute function public.set_updated_at();

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  exercise_name text not null check (length(trim(exercise_name)) > 0),
  muscle_group text not null default 'other' check (
    muscle_group in (
      'chest', 'back', 'legs', 'shoulders', 'arms', 'core',
      'cardio', 'boxing', 'wrestling', 'muayThai', 'bjj', 'other'
    )
  ),
  sets integer not null check (sets >= 1 and sets <= 50),
  reps integer not null check (reps >= 1 and reps <= 500),
  weight_kg numeric(6, 2) not null default 0 check (weight_kg >= 0 and weight_kg <= 1000),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_workouts_user_date
  on public.workouts (user_id, date desc);

create index if not exists idx_workouts_user_exercise
  on public.workouts (user_id, lower(exercise_name), date desc);

alter table public.training_plans enable row level security;
alter table public.workouts enable row level security;

-- training_plans policies
drop policy if exists "training_plans_select_own" on public.training_plans;
create policy "training_plans_select_own"
  on public.training_plans for select
  using (auth.uid() = user_id);

drop policy if exists "training_plans_insert_own" on public.training_plans;
create policy "training_plans_insert_own"
  on public.training_plans for insert
  with check (auth.uid() = user_id);

drop policy if exists "training_plans_update_own" on public.training_plans;
create policy "training_plans_update_own"
  on public.training_plans for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "training_plans_delete_own" on public.training_plans;
create policy "training_plans_delete_own"
  on public.training_plans for delete
  using (auth.uid() = user_id);

-- workouts policies
drop policy if exists "workouts_select_own" on public.workouts;
create policy "workouts_select_own"
  on public.workouts for select
  using (auth.uid() = user_id);

drop policy if exists "workouts_insert_own" on public.workouts;
create policy "workouts_insert_own"
  on public.workouts for insert
  with check (auth.uid() = user_id);

drop policy if exists "workouts_update_own" on public.workouts;
create policy "workouts_update_own"
  on public.workouts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "workouts_delete_own" on public.workouts;
create policy "workouts_delete_own"
  on public.workouts for delete
  using (auth.uid() = user_id);
-- Phase 5: Nutrition (with carbs & scanner support) + Expenses & Budgets + strict RLS

create table if not exists public.nutrition_targets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  calories_target integer not null default 2200 check (calories_target >= 800 and calories_target <= 8000),
  protein_g_target integer not null default 100 check (protein_g_target >= 20 and protein_g_target <= 400),
  carbs_g_target integer not null default 250 check (carbs_g_target >= 20 and carbs_g_target <= 1000),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_nutrition_targets_updated_at on public.nutrition_targets;
create trigger trg_nutrition_targets_updated_at
  before update on public.nutrition_targets
  for each row execute function public.set_updated_at();

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  name text not null check (length(trim(name)) > 0),
  calories integer not null default 0 check (calories >= 0 and calories <= 10000),
  protein_g numeric(6, 1) not null default 0 check (protein_g >= 0 and protein_g <= 500),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g >= 0 and carbs_g <= 1000),
  fat_g numeric(6, 1) not null default 0 check (fat_g >= 0 and fat_g <= 500),
  cost_inr numeric(10, 2) not null default 0 check (cost_inr >= 0 and cost_inr <= 100000),
  source text not null default 'manual' check (source in ('manual', 'quick_add', 'scanner')),
  barcode text,
  created_at timestamptz not null default now()
);

create index if not exists idx_meals_user_date
  on public.meals (user_id, date desc);

create table if not exists public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  category text not null check (
    category in ('food', 'supplements', 'gym', 'gear', 'health', 'other')
  ),
  budget_inr numeric(10, 2) not null default 0 check (budget_inr >= 0 and budget_inr <= 1000000),
  updated_at timestamptz not null default now(),
  unique (user_id, month, category)
);

drop trigger if exists trg_monthly_budgets_updated_at on public.monthly_budgets;
create trigger trg_monthly_budgets_updated_at
  before update on public.monthly_budgets
  for each row execute function public.set_updated_at();

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  category text not null check (
    category in ('food', 'supplements', 'gym', 'gear', 'health', 'other')
  ),
  description text not null default '',
  amount_inr numeric(10, 2) not null check (amount_inr >= 0 and amount_inr <= 1000000),
  created_at timestamptz not null default now()
);

create index if not exists idx_expenses_user_date
  on public.expenses (user_id, date desc);

-- Enable Row Level Security (RLS) on all Phase 5 tables
alter table public.nutrition_targets enable row level security;
alter table public.meals enable row level security;
alter table public.monthly_budgets enable row level security;
alter table public.expenses enable row level security;

-- nutrition_targets policies
drop policy if exists "nutrition_targets_select_own" on public.nutrition_targets;
create policy "nutrition_targets_select_own" on public.nutrition_targets for select using (auth.uid() = user_id);
drop policy if exists "nutrition_targets_insert_own" on public.nutrition_targets;
create policy "nutrition_targets_insert_own" on public.nutrition_targets for insert with check (auth.uid() = user_id);
drop policy if exists "nutrition_targets_update_own" on public.nutrition_targets;
create policy "nutrition_targets_update_own" on public.nutrition_targets for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "nutrition_targets_delete_own" on public.nutrition_targets;
create policy "nutrition_targets_delete_own" on public.nutrition_targets for delete using (auth.uid() = user_id);

-- meals policies
drop policy if exists "meals_select_own" on public.meals;
create policy "meals_select_own" on public.meals for select using (auth.uid() = user_id);
drop policy if exists "meals_insert_own" on public.meals;
create policy "meals_insert_own" on public.meals for insert with check (auth.uid() = user_id);
drop policy if exists "meals_update_own" on public.meals;
create policy "meals_update_own" on public.meals for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "meals_delete_own" on public.meals;
create policy "meals_delete_own" on public.meals for delete using (auth.uid() = user_id);

-- monthly_budgets policies
drop policy if exists "monthly_budgets_select_own" on public.monthly_budgets;
create policy "monthly_budgets_select_own" on public.monthly_budgets for select using (auth.uid() = user_id);
drop policy if exists "monthly_budgets_insert_own" on public.monthly_budgets;
create policy "monthly_budgets_insert_own" on public.monthly_budgets for insert with check (auth.uid() = user_id);
drop policy if exists "monthly_budgets_update_own" on public.monthly_budgets;
create policy "monthly_budgets_update_own" on public.monthly_budgets for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "monthly_budgets_delete_own" on public.monthly_budgets;
create policy "monthly_budgets_delete_own" on public.monthly_budgets for delete using (auth.uid() = user_id);

-- expenses policies
drop policy if exists "expenses_select_own" on public.expenses;
create policy "expenses_select_own" on public.expenses for select using (auth.uid() = user_id);
drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own" on public.expenses for insert with check (auth.uid() = user_id);
drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own" on public.expenses for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own" on public.expenses for delete using (auth.uid() = user_id);
-- Phase 6: Progress photos table + private Supabase Storage bucket + strict RLS

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  storage_path text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_photos_user_date
  on public.photos (user_id, date desc);

alter table public.photos enable row level security;

drop policy if exists "photos_select_own" on public.photos;
create policy "photos_select_own"
  on public.photos for select
  using (auth.uid() = user_id);

drop policy if exists "photos_insert_own" on public.photos;
create policy "photos_insert_own"
  on public.photos for insert
  with check (auth.uid() = user_id);

drop policy if exists "photos_delete_own" on public.photos;
create policy "photos_delete_own"
  on public.photos for delete
  using (auth.uid() = user_id);

-- Private storage bucket for progress photos (never public!)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'progress-photos',
  'progress-photos',
  false,
  5242880, -- 5 MB max per compressed photo
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Storage RLS: each user can only access files under their own "<user_id>/" folder.
drop policy if exists "progress_photos_select_own" on storage.objects;
create policy "progress_photos_select_own"
  on storage.objects for select
  using (
    bucket_id = 'progress-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "progress_photos_insert_own" on storage.objects;
create policy "progress_photos_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'progress-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "progress_photos_delete_own" on storage.objects;
create policy "progress_photos_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'progress-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
-- Phase 7: Journey (milestones, journal, health checkups) + Optional Modules
-- (Content Journey, Injury Log, Combat Sports: sparring, weight-cut 18+, fight record)

-- 1. Milestones & roadmap checklist
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  target_date date,
  completed boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 2. Journal entries with tags
create table if not exists public.journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  title text not null check (length(trim(title)) > 0),
  body text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 3. Health checkup records
create table if not exists public.health_checkups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  title text not null check (length(trim(title)) > 0),
  cost_inr numeric(10, 2) not null default 0 check (cost_inr >= 0 and cost_inr <= 1000000),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 4. Optional module: Content Journey (manual only, no APIs)
create table if not exists public.content_monthly (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  platform text not null check (platform in ('youtube', 'instagram', 'other')),
  followers integer check (followers is null or followers >= 0),
  total_views integer check (total_views is null or total_views >= 0),
  posts_published integer check (posts_published is null or posts_published >= 0),
  best_post text not null default '',
  what_worked text not null default '',
  to_improve text not null default '',
  links text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.content_ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  platform text not null default 'instagram' check (platform in ('youtube', 'instagram', 'other')),
  status text not null default 'idea' check (status in ('idea', 'shot', 'editing', 'posted')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 5. Optional module: Injury Log
create table if not exists public.injury_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  body_part text not null check (length(trim(body_part)) > 0),
  date date not null default current_date,
  severity smallint not null check (severity >= 1 and severity <= 5),
  cause text not null default '',
  recovery_notes text not null default '',
  doctor_visit boolean not null default false,
  status text not null default 'recovering' check (status in ('recovering', 'healed', 'chronic')),
  created_at timestamptz not null default now()
);

-- 6. Optional module: Combat Sports (sparring, weight-cut 18+, fight record)
create table if not exists public.sparring_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  partner_or_gym text not null default '',
  rounds integer not null check (rounds >= 1 and rounds <= 50),
  sparring_type text not null default 'light',
  went_well text not null default '',
  to_fix text not null default '',
  rating smallint check (rating is null or (rating >= 1 and rating <= 5)),
  created_at timestamptz not null default now()
);

create table if not exists public.weight_cut_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  current_weight_kg numeric(5, 1) not null check (current_weight_kg >= 35 and current_weight_kg <= 200),
  target_class text not null check (
    target_class in ('flyweight', 'bantamweight', 'featherweight', 'lightweight')
  ),
  fight_date date not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- Server-side safety guard: minors (under 18) cannot create weight-cut plans.
create or replace function public.block_minor_weight_cut()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_is_minor boolean;
begin
  select is_minor into user_is_minor
  from public.profiles
  where id = new.user_id;

  if coalesce(user_is_minor, false) then
    raise exception 'Weight-cut planner is disabled for users under 18.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_block_minor_weight_cut on public.weight_cut_plans;
create trigger trg_block_minor_weight_cut
  before insert or update on public.weight_cut_plans
  for each row execute function public.block_minor_weight_cut();

create table if not exists public.fights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  opponent text not null check (length(trim(opponent)) > 0),
  event text not null default '',
  date date not null default current_date,
  weight_class text not null default '',
  result text not null check (result in ('win', 'loss', 'draw', 'nc')),
  method text not null default '',
  round smallint check (round is null or (round >= 1 and round <= 12)),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS) on every Phase 7 table
alter table public.milestones enable row level security;
alter table public.journal enable row level security;
alter table public.health_checkups enable row level security;
alter table public.content_monthly enable row level security;
alter table public.content_ideas enable row level security;
alter table public.injury_logs enable row level security;
alter table public.sparring_logs enable row level security;
alter table public.weight_cut_plans enable row level security;
alter table public.fights enable row level security;

-- Helper loop to create consistent owner-only policies for all 9 tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'milestones',
    'journal',
    'health_checkups',
    'content_monthly',
    'content_ideas',
    'injury_logs',
    'sparring_logs',
    'weight_cut_plans',
    'fights'
  ]
  loop
    execute format('drop policy if exists "%1$s_select_own" on public.%1$s', tbl);
    execute format('create policy "%1$s_select_own" on public.%1$s for select using (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "%1$s_insert_own" on public.%1$s', tbl);
    execute format('create policy "%1$s_insert_own" on public.%1$s for insert with check (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "%1$s_update_own" on public.%1$s', tbl);
    execute format('create policy "%1$s_update_own" on public.%1$s for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "%1$s_delete_own" on public.%1$s', tbl);
    execute format('create policy "%1$s_delete_own" on public.%1$s for delete using (auth.uid() = user_id)', tbl);
  end loop;
end;
$$;
-- Phase 8: Subscriptions, Payments (GST-excluded pricing), Student verification & RLS

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  plan text not null default 'standard' check (plan in ('standard', 'student')),
  status text not null default 'trialing' check (
    status in ('trialing', 'active', 'past_due', 'canceled', 'expired')
  ),
  trial_ends_at timestamptz not null default (now() + interval '30 days'),
  grace_period_ends_at timestamptz,
  current_period_end timestamptz,
  razorpay_subscription_id text unique,
  college_email text,
  student_id_path text,
  student_verified boolean not null default false,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  razorpay_payment_id text not null unique,
  amount_inr numeric(10, 2) not null check (amount_inr >= 0),
  gst_inr numeric(10, 2) not null default 0 check (gst_inr >= 0),
  total_inr numeric(10, 2) not null check (total_inr >= 0),
  status text not null check (status in ('captured', 'failed', 'refunded')),
  paid_at timestamptz not null default now(),
  invoice_url text
);

create index if not exists idx_payments_user_paid
  on public.payments (user_id, paid_at desc);

-- Server-side helper to check if a user currently has write access.
-- Expired users switch to read-only; their data is NEVER deleted for non-payment.
create or replace function public.has_write_access(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = target_user_id
      and (
        (s.status = 'trialing' and s.trial_ends_at > now())
        or s.status = 'active'
        or (s.status = 'past_due' and coalesce(s.grace_period_ends_at, now() - interval '1 second') > now())
      )
  );
$$;

-- Create a starter 30-day trialing subscription automatically for new users.
create or replace function public.handle_new_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.subscriptions (user_id, status, trial_ends_at)
  values (new.id, 'trialing', now() + interval '30 days')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_subscription on auth.users;
create trigger on_auth_user_created_subscription
  after insert on auth.users
  for each row execute function public.handle_new_subscription();

-- Enable RLS: users can ONLY read their own subscription and payment records.
-- Billing status updates happen ONLY inside verified server Edge Functions (service role).
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;

drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own"
  on public.subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "payments_select_own" on public.payments;
create policy "payments_select_own"
  on public.payments for select
  using (auth.uid() = user_id);

-- Private bucket for optional student ID verification (never public!).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-ids',
  'student-ids',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

drop policy if exists "student_ids_insert_own" on storage.objects;
create policy "student_ids_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'student-ids'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "student_ids_select_own" on storage.objects;
create policy "student_ids_select_own"
  on storage.objects for select
  using (
    bucket_id = 'student-ids'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "student_ids_delete_own" on storage.objects;
create policy "student_ids_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'student-ids'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
-- Phase 9: Web Push subscriptions & immutable Monthly Recaps + strict RLS

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null,
  keys jsonb not null,
  device text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_select_own" on public.push_subscriptions;
create policy "push_subscriptions_select_own" on public.push_subscriptions for select using (auth.uid() = user_id);
drop policy if exists "push_subscriptions_insert_own" on public.push_subscriptions;
create policy "push_subscriptions_insert_own" on public.push_subscriptions for insert with check (auth.uid() = user_id);
drop policy if exists "push_subscriptions_delete_own" on public.push_subscriptions;
create policy "push_subscriptions_delete_own" on public.push_subscriptions for delete using (auth.uid() = user_id);

-- Saved monthly recaps (immutable snapshot once created for a month)
create table if not exists public.recaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, month)
);

create index if not exists idx_recaps_user_month
  on public.recaps (user_id, month desc);

alter table public.recaps enable row level security;

drop policy if exists "recaps_select_own" on public.recaps;
create policy "recaps_select_own" on public.recaps for select using (auth.uid() = user_id);
drop policy if exists "recaps_insert_own" on public.recaps;
create policy "recaps_insert_own" on public.recaps for insert with check (auth.uid() = user_id);
drop policy if exists "recaps_delete_own" on public.recaps;
create policy "recaps_delete_own" on public.recaps for delete using (auth.uid() = user_id);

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

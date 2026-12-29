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

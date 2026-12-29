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

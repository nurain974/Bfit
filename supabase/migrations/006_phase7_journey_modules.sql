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

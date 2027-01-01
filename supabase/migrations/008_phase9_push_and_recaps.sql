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

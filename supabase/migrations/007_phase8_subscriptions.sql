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

# Supabase Backend (Phase 2+)

## Contents
- `migrations/001_phase2_profiles_and_auth.sql` — Creates `profiles`, `parental_consents`, and `notification_settings` with strict Row Level Security (RLS), minor safety trigger, and auto-profile creation on sign-up.
- `migrations/002_phase3_daily_logs.sql` — Creates `daily_logs` with validation checks, unique `(user_id, date)`, index, and strict RLS.
- `migrations/003_phase4_training.sql` — Creates `training_plans` (default Upper/Lower 4-day split) and `workouts` with validation checks, indexes, and strict RLS.
- `migrations/004_phase5_nutrition_expenses.sql` — Creates `nutrition_targets`, `meals` (with carbs & scanner barcode support), `monthly_budgets`, and `expenses` with strict RLS.
- `migrations/005_phase6_photos.sql` — Creates `photos` table and private `progress-photos` Storage bucket (5 MB limit, folder-scoped RLS).
- `migrations/006_phase7_journey_modules.sql` — Creates Journey tables (`milestones`, `journal`, `health_checkups`) and optional module tables (`content_monthly`, `content_ideas`, `injury_logs`, `sparring_logs`, `weight_cut_plans` with minor block trigger, `fights`), all with strict RLS.
- `migrations/007_phase8_subscriptions.sql` — Creates `subscriptions`, `payments`, `has_write_access()`, and private `student-ids` Storage bucket with strict RLS.
- `functions/create-subscription/index.ts` — Server-side Razorpay test-mode subscription creator (30-day trial, computes student eligibility from DOB).
- `functions/razorpay-webhook/index.ts` — HMAC-SHA256 webhook signature verification, payment GST breakdown, and 7-day grace period handling.
- `migrations/008_phase9_push_and_recaps.sql` — Creates `push_subscriptions` and immutable `recaps` tables with strict RLS.
- `tests/rls_isolation_test.sql` — Transaction-safe test proving one user cannot read or update another user's rows.
- `functions/delete-account/index.ts` — Edge Function to safely delete the authenticated user and cascade-delete all their data.

## Quick setup steps
1. Create a free project at https://supabase.com.
2. Open **SQL Editor**, paste `migrations/001_phase2_profiles_and_auth.sql`, and click **Run**.
3. Open **Authentication → Providers**:
   - **Email**: enabled by default (choose confirmation link or password login).
   - **Phone**: configure an Indian DLT-registered SMS provider (e.g., MSG91 or Twilio) before turning on live SMS OTP. Enable rate limits so OTP abuse doesn't drain credits.
4. Copy **Project URL** and **anon public key** from **Settings → API** into:
   - local `.env.local` (copied from `.env.example`)
   - Vercel → **Project Settings → Environment Variables**
5. Deploy the account-deletion Edge Function (optional until launch):
   ```bash
   supabase functions deploy delete-account
   ```

# Bfit Launch & Setup Guide (All 10 Phases Complete)

This repository is a complete, multi-user **Fitness Journey Tracker** (React + Vite + TypeScript + Supabase + Recharts + Web Push PWA + Razorpay subscriptions) ready to deploy live for everyone on Vercel + Supabase.

## 1. Create Supabase Project & Run Migrations (in order)

Create a free project at https://supabase.com, open **SQL Editor**, and run these 8 files in order:
1. `supabase/migrations/001_phase2_profiles_and_auth.sql`
2. `supabase/migrations/002_phase3_daily_logs.sql`
3. `supabase/migrations/003_phase4_training.sql`
4. `supabase/migrations/004_phase5_nutrition_expenses.sql`
5. `supabase/migrations/005_phase6_photos.sql`
6. `supabase/migrations/006_phase7_journey_modules.sql`
7. `supabase/migrations/007_phase8_subscriptions.sql`
8. `supabase/migrations/008_phase9_push_and_recaps.sql`

Verify RLS isolation with `supabase/tests/rls_isolation_test.sql`.

## 2. Generate Web Push VAPID Keys (Phase 9)

```bash
npx web-push generate-vapid-keys
```
- Put the **Public Key** in `VITE_VAPID_PUBLIC_KEY` (frontend / Vercel).
- Keep the **Private Key** strictly on the server (Supabase Edge Function secrets).

## 3. Deploy Edge Functions & Razorpay Test Mode (Phases 2 & 8)

```bash
supabase functions deploy delete-account
supabase functions deploy create-subscription
supabase functions deploy razorpay-webhook
```

Set these **server-only** secrets in Supabase Dashboard → **Edge Functions → Secrets**:
- `RAZORPAY_KEY_ID` (test mode key)
- `RAZORPAY_KEY_SECRET` (test mode secret)
- `RAZORPAY_WEBHOOK_SECRET`
- `RAZORPAY_PLAN_STANDARD_ID` (₹199/month + GST plan)
- `RAZORPAY_PLAN_STUDENT_ID` (₹99/month + GST plan)
- `GST_RATE` (default `0.18` — confirm exact rate with a CA)

## 4. Connect GitHub to Vercel (Live public URL for everyone)

1. Open https://vercel.com/noor-6ad7/~/settings/git-integrations and connect **GitHub** (`nurain974/Bfit`).
2. Import **`nurain974/Bfit`** (Vercel reads `vercel.json` automatically).
3. Add these **Environment Variables** in Vercel → **Project Settings → Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_GST_RATE` (`0.18`)
   - `VITE_VAPID_PUBLIC_KEY`
4. Click **Deploy**. Every future push to `main` runs GitHub Actions CI (`.github/workflows/ci.yml`) and auto-deploys live!

## 5. Before public paid launch checklist

- [ ] Have native Hindi & Kannada speakers review the strings in `TRANSLATION_REVIEW.md`
- [ ] Review Privacy Policy, Terms, Refund Policy & minor parental consent flow (`/legal`) with an Indian lawyer
- [ ] Confirm GST registration, rate & invoice rules with a CA
- [ ] Set up Indian DLT SMS registration (MSG91 / Twilio) before enabling live phone OTP
- [ ] Switch Razorpay from test mode to live keys after business KYC

## 6. Local commands

```bash
npm install         # Install dependencies
npm run dev         # Start local dev server
npm run check:i18n  # Verify en.json, hi.json, kn.json match
npm run typecheck   # Run TypeScript checks
npm run build       # Build production bundle into dist/
npm run preview     # Preview production build
```

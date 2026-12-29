# Bfit Setup & Platform Guide (Vercel + GitHub Sync)

This repository is set up so that **any change** you make — locally, directly on GitHub, or from another AI app-builder website connected to GitHub — is automatically checked by GitHub Actions and deployed by Vercel.

## 1. Connect GitHub to Vercel (one-time, ~2 minutes)

1. Go to https://vercel.com and sign in with your GitHub account (`nurain974`).
2. Click **Add New... → Project**.
3. Select the **`nurain974/Bfit`** repository and click **Import**.
4. Vercel will automatically read [`vercel.json`](./vercel.json):
   - Framework Preset: `Vite`
   - Install Command: `npm install`
   - Build Command: `npm run build`
   - Output Directory: `dist`
5. Click **Deploy**.

After this one-time import:
- Every push to **`main`** automatically updates your live site.
- Every pull request or branch gets its own **preview URL** so you can test changes safely before merging.

> **Environment variables (for later phases):** When you add Supabase (Phase 2), Razorpay (Phase 8), or Web Push (Phase 9), copy the keys from `.env.example` into **Vercel → Project Settings → Environment Variables**. Never commit `.env.local` or secret keys to GitHub.

## 2. Working from other websites & tools

Because GitHub is the single source of truth:
- **Editing on GitHub web:** Every commit to `main` triggers GitHub Actions CI (`.github/workflows/ci.yml`) and Vercel deploy.
- **Using AI app builders (Lovable, Bolt, v0, Replit, Cursor, etc.):** Connect the tool to `nurain974/Bfit` (or push its commits to a branch and open a PR). CI automatically checks:
  1. `src/i18n/en.json`, `hi.json`, `kn.json` are valid JSON with matching keys
  2. TypeScript compiles cleanly (`npm run typecheck`)
  3. Production Vite build succeeds (`npm run build`)
- **Working locally:** Run `git pull origin main` before starting so you always have the latest changes made on GitHub or other platforms.

## 3. Local commands

```bash
npm install         # Install dependencies
npm run dev         # Start local dev server (http://localhost:5173)
npm run check:i18n  # Verify en.json, hi.json, kn.json match
npm run typecheck   # Run TypeScript checks
npm run build       # Build production bundle into dist/
npm run preview     # Preview the production build locally
```

## 4. Folder layout

- `src/components/` — Reusable UI components (`Layout`, `LanguageSwitcher`)
- `src/pages/` — App screens (Dashboard, Settings, and Phase 1 placeholders)
- `src/hooks/` — Custom React hooks (`useTheme`)
- `src/i18n/` — `en.json`, `hi.json`, `kn.json`, and i18next config
- `src/styles/` — Responsive CSS and light/dark theme tokens
- `src/db/` — Reserved for local IndexedDB/Dexie offline storage (Phase 10)
- `src/services/` — Reserved for Supabase, Razorpay & push services (Phases 2, 8, 9)
- `src/utils/` — Reserved for date, Intl & calculation helpers
- `supabase/` — Reserved for SQL migrations, RLS policies & Edge Functions (Phase 2+)
- `scripts/` — Helper checks (`check-i18n.mjs`)
- `.github/workflows/ci.yml` — Automated checks on every push and PR

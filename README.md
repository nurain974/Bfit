# Fitness Journey Tracker - App Build Guide

A responsive, installable web app (PWA) for **everyday gym-goers**, men and women, beginners to advanced, to record their daily routine and fitness journey: workouts, body weight, food, sleep and progress photos. It supports English, Hindi and Kannada, sends push notifications, and runs on a subscription: **first month free, then Rs. 199 per month (Rs. 99 per month for students under 20)**. Combat sports, content creation and injury tracking are optional modules that people switch on only if they want them.

**Creator:** Nurain, 22, Bengaluru (HSR Layout), CSE B.Tech first year
**First user:** Nurain (MMA and gym training, creates content). He is one example user, not the target audience.

---

## How to use this file

1. Read **Decisions so far** and **Things to know before you build**.
2. Copy everything inside the **Master Prompt** block.
3. Paste it into an AI coding tool such as Claude, Claude Code or Cursor.
4. Build in the order in **Build phases** so you understand each step.
5. Tick the **Acceptance checklist** before launch.

---

## Decisions so far

| Topic | Decision |
|---|---|
| Platform | Responsive web app, installable on phone (PWA) |
| Tech level | Comfortable with React |
| Audience | Normal gym-goers of any level, men and women. MMA is only an optional module |
| Users | Everyone, with accounts and private data per user |
| Login | Email or phone OTP |
| Languages | English, Hindi and Kannada, switchable any time. Draft translations are in the `i18n` folder and were reviewed by Claude; see `TRANSLATION_REVIEW.md`. Have a native speaker check the high-risk strings |
| Pricing | First month free, then Rs. 199 per month. Students under 20: Rs. 99 per month. Prices exclude GST (GST is added on top) |
| Trial payment | UPI mandate is set up at sign-up. First charge after 30 days |
| Under-18 users | Allowed with verifiable parental consent, parent sets up the payment, and extra safety limits apply |
| Student plan proof | College email or student ID is optional |
| Content tracking | No YouTube or Instagram API. Users type their content numbers and notes as text each month. This is an optional module |
| Extra logs | Sparring log, injury log, weight-cut planner and fight record, optional per user |
| Photos | Progress photos with before/after comparison |
| Notifications | Real push notifications: daily log reminder, monthly recap, monthly content update reminder |
| Monthly recap | On the third-last day of every month, plus on demand |

---

## Master Prompt (copy from here)

```text
You are a senior full-stack developer and a patient teacher. Build a responsive,
multi-user, subscription web app called "Fitness Journey Tracker" for everyday gym-goers,
men and women of any level (the name can be changed). Some users also train combat sports or create content,
so those features are optional modules. The creator
is a first-year CSE student comfortable with React, so add short comments that explain
the important parts.

## Tech stack
- Frontend: React + Vite, React Router, Tailwind CSS (or plain CSS), Recharts.
  JavaScript or TypeScript (prefer TypeScript if you can keep it readable).
- Backend: Supabase (Postgres, Auth, Storage, Edge Functions, scheduled jobs).
  Row Level Security so each user can only read and write their own rows.
- Auth: email (verification link or password) AND phone OTP. Include sign out,
  recovery, and "delete my account and all my data". For phone OTP use an SMS provider
  that supports Indian DLT registration (for example MSG91 or Twilio). Rate-limit OTP
  requests and add basic abuse protection because SMS costs money.
- Payments: Razorpay Subscriptions (UPI AutoPay, cards, netbanking where supported).
  Verify webhook signatures on the server. Never store card or UPI details.
- Local-first: cache data in IndexedDB (Dexie) for offline use and sync when online. If
  that is too large for one phase, start online-only and add offline later.
- PWA: manifest, service worker, installable, offline shell.
- i18n: react-i18next with English (en), Hindi (hi) and Kannada (kn).

## Responsive requirements (must follow)
- Mobile first. Works from 320 px phones to large desktops, no horizontal scrolling.
- Phones: bottom navigation. Desktop: left sidebar.
- Touch targets at least 44 px. Forms stack on small screens. Charts resize.
- Light and dark mode that follow the system, with a manual toggle.

## Languages
- All text lives in translation files (en.json, hi.json, kn.json). No hardcoded text.
- Language switcher in the header and in Settings, saved to the profile.
- Use Noto Sans Devanagari and Noto Sans Kannada fonts with proper fallbacks.
- Format dates, numbers and currency with the Intl API (INR).
- Layouts must not break with long Hindi or Kannada words.
- Use the supplied files i18n/en.json, i18n/hi.json and i18n/kn.json as the starting
  translations and keep the same keys. Add new strings to all three files together.
  Keep a TODO list of strings that still need a native speaker's check (see
  TRANSLATION_REVIEW.md). Do not claim the translations are final.

## Onboarding (first run)
1. Choose language.
2. Sign up with email or phone OTP.
3. Name, date of birth, height, weight, goal weight. Ask "Are you a student?".
4. Age rule: users under 18 are allowed only with verifiable parental consent (see
   Minors below). Show the parental consent screen from the i18n files.
5. Goals (fat loss, muscle gain, get stronger, general fitness, endurance) and experience
   level (beginner, intermediate, advanced). Offer a workout split template.
6. Optional modules to enable (see below).
7. Daily reminder time (default 9:35 PM) and time zone.
8. Ask for notification permission with a clear reason.
9. Privacy consent, terms and subscription terms.

## Subscription and billing
- Free trial: first 30 days free for every new account. The user sets up a UPI mandate
  (Razorpay UPI AutoPay) at sign-up. The first charge happens after the 30 days unless
  they cancel. Explain the Re. 1-type authorisation clearly before they pay. Only one
  trial per verified email / phone number / UPI ID.
- Student verification is optional: the user can add a college email or upload a student
  ID (private storage, reviewed manually or deleted after review). Users who verify get
  a "Verified student" badge. The Rs. 99 plan is granted from date of birth + the
  student checkbox, and support may ask for proof if an account looks suspicious.
- Plans: Standard Rs. 199 per month. Student plan Rs. 99 per month for users who are
  students and under 20 years old (computed from date of birth). When a user turns 20,
  move them to Standard at the next renewal and notify them in advance.
- Billing screen: current plan, trial end date, next charge date, invoices, change
  payment method, cancel any time.
- Subscription states: trialing, active, past_due, canceled, expired. Keep a 7-day grace
  period after a failed payment. After expiry, switch the account to read-only and
  always allow data export. Never delete user data because of non-payment.
- Show the price clearly before the trial ends and send reminders 3 days and 1 day
  before the first charge (push and email).
- Check access on the server (RLS / Edge Functions), not only in the UI.
- Prices EXCLUDE GST. Show "Rs. 199 + GST" and "Rs. 99 + GST", add GST at checkout
  (for example 18 percent would make Rs. 199 about Rs. 234.82 and Rs. 99 about Rs. 116.82;
  confirm the rate with a CA), and generate GST invoices. Keep the rate configurable.

## Core screens (everyone gets these)
1. Dashboard (Today): greeting, date, streak, today's planned workout, cards for weight,
   sleep, calories, protein, study hours, training minutes, weekly progress bars, and a
   "Log today" button.
2. Daily Log (fill in under 2 minutes): date, morning weight (kg), sleep hours, energy /
   soreness / mood (1-5), trained (Yes / Planned rest / Missed), sessions (Chest, Back, Legs,
   Shoulders, Arms, Core, Cardio, Run, Yoga, Sport, Other; Boxing, Wrestling, Muay Thai
   and BJJ appear only if the Combat sports module is on), minutes, effort 1-10, pain / headache /
   dizziness notes, followed meal plan, protein range, water range, calories eaten, food
   spend (Rs.), study hours, job hours, one win, one thing to fix tomorrow. Validate every
   number and allow editing or deleting past entries.
3. Training Plan: pick a template (Push / Pull / Legs, Upper / Lower, Chest + Triceps /
   Back + Biceps / Legs / Shoulders + Core, Full body, or custom) and edit the weekly
   schedule. Exercise library (name, muscle group). Workout logger (exercise, sets, reps,
   weight) that shows the previous session's numbers for progressive overload, a rest
   timer, personal records, and a reminder to take a lighter week every 6-8 weeks.
   Phases (for example Phase 1 / 2 / 3) are optional, and combat classes appear only if the
   Combat sports module is on.
4. Nutrition: editable calorie and protein targets, quick meal log with common Indian
   foods and costs, calories burned (estimate) versus eaten.
5. Progress: charts for weight trend, weekly training minutes, sleep, study, calories in
   versus out and spending. Personal records. Photo gallery with compressed thumbnails
   and a before/after slider.
6. Journey: milestone timeline, free-text journal with tags, health checkup records with
   dates and costs, and a roadmap checklist.
7. Expenses: monthly budget by category, spent versus budget progress bars.
8. Monthly Recap (see below).
9. Settings: profile, language, theme, notifications, billing, modules, export all data
   as JSON, import, delete account.

## Optional modules (users switch them on in Settings; hidden by default)
- Content Journey: for people who create content. No API connections. Once a month the
  user writes their own numbers and notes as plain text:
  platform (YouTube / Instagram / other), followers or subscribers, total views, posts
  published, best post and why, what worked, what to improve, and links. The user can
  also keep a simple idea / shot / editing / posted board and a free-text journal about
  their creator journey. Everything is manual and optional.
(Switches: sparring log, weight-cut planner and fight record belong to one "Combat sports"
  switch. Injury log and Content Journey are separate switches.)
- Sparring log: date, partner or gym, rounds, type, what went well, what to fix, rating.
- Injury log: body part, date, severity 1-5, cause, recovery notes, doctor visit, status,
  with a gentle warning to see a doctor for head impacts, dizziness, vomiting or vision
  problems.
- Weight-cut planner: current weight, target class (flyweight 56.7 kg, bantamweight
  61.2 kg, featherweight 65.8 kg, lightweight 70.3 kg), fight date and a gradual weekly
  target. Show a safety note and never suggest dehydration or extreme cuts. This module
  is DISABLED for users under 18.
- Fight record: opponent, event, date, weight class, result, method, round, notes, and a
  win-loss summary.

## Push notifications
- Web Push (VAPID) with a service worker push handler. Store subscriptions per device.
- Daily log reminder at the user's chosen local time.
- Monthly recap notification on the third-last day of the month.
- Monthly content update reminder (only if the Content Journey module is on), sent on
  the same day as the recap so the user can add their numbers before the recap is made.
- Trial and billing reminders.
- Let the user control every type. A scheduled server job (pg_cron or a Supabase
  scheduled Edge Function) checks each user's time zone, sends notifications and
  removes expired subscriptions.
- Tapping a notification opens the right screen (Daily Log, Recap or Billing).
- Show permission prompts, an in-app banner when notifications are blocked, and tell
  iPhone users to install the app to the home screen first.

## Monthly Recap (key feature)
- Third-last day of every month = last day of the month minus 2 (29 Dec in a 31-day
  month, 26 Feb in a 28-day month, 27 Feb in a leap year). Use the user's time zone.
- On that day: push notification plus a Dashboard banner. If missed, keep the banner
  until the month ends.
- "Generate recap now" works any time. Past recaps are saved and do not change.
- Recap content: days logged and longest streak, training sessions, training days and
  minutes, average sleep, weight start and end with change, average calories and
  protein, meal-plan adherence %, study and job hours, spending versus budget, best
  week, personal records, milestones, "one win" entries, repeated "fix tomorrow"
  themes, and a before/after photo pair. If modules are on, include the user's typed
  content numbers and notes, sparring rounds, injuries and fight results.
- Add simple automatic insights (for example "Sleep averaged 6.4 h on days you skipped
  training") and 2-3 suggested focus points for next month.
- Share as an image card and export as PDF.

## Data model (Postgres tables, all with user_id and RLS)
- profiles: id, name, date_of_birth, is_student, height_cm, start_weight_kg,
  goal_weight_kg, language, timezone, theme, enabled_modules[], reminder_time
- subscriptions: id, user_id, plan (standard / student), status, trial_ends_at,
  current_period_end, razorpay_subscription_id, canceled_at
- payments: id, user_id, razorpay_payment_id, amount_inr, status, paid_at, invoice_url
- daily_logs: id, user_id, date (unique per user), weight_kg, sleep_hours, energy,
  soreness, mood, trained, sessions[], training_minutes, effort, pain_notes,
  followed_plan, protein_range, water_range, calories_eaten, food_spend, study_hours,
  job_hours, win, fix_tomorrow
- workouts, meals, expenses, milestones, journal, photos, recaps
- content_monthly: id, user_id, month (YYYY-MM), platform, followers, total_views,
  posts_published, best_post, what_worked, to_improve, links, notes
- content_ideas: id, user_id, title, platform, status, dates, notes
- push_subscriptions: id, user_id, endpoint, keys, device, created_at
- notification_settings: user_id, daily_reminder, monthly_recap, content_reminder,
  billing_reminders
- sparring_logs, injury_logs, weight_cut_plans, fights

## Security and privacy
- Health and body data is sensitive. Collect only what is needed and get explicit
  consent. Follow the principles of India's Digital Personal Data Protection Act 2023.
- RLS on every table and tests that prove one user cannot read another's data.
- Validate inputs on client and server. Rate-limit auth, OTP and payment functions.
- Store photos in a private bucket with signed URLs and size limits.
- Include a privacy policy, terms, refund policy, data export and delete-my-account.
- Never log tokens, OTPs or personal data. Keep secrets in environment variables.
- Minors (under 18) are allowed with these rules:
  1. Verifiable parental consent before any data is stored: the parent verifies their
     own email or phone OTP, confirms they are an adult and the guardian, and accepts the
     consent form. Record who consented, when and which version.
  2. The parent sets up the UPI mandate and receives billing messages.
  3. No behavioural tracking, no ads, no public profiles, no leaderboards for minors.
  4. Disable the weight-cut planner and any calorie-deficit or fat-loss targets for
     minors. Show growth-friendly, general guidance only.
  5. Show the safety notes (chest pain or fainting, head injury for combat users, and
     "not a doctor") prominently.
  6. Let the parent view, export and delete the child's data.
  7. Check India's current data protection rules and timelines with a lawyer.

## Quality rules
- Folder structure: components, pages, hooks, db, i18n, services, utils, supabase.
- Small reusable components, empty states, loading states and error messages.
- Accessible: labels, contrast, keyboard friendly, screen-reader friendly.
- Seed demo data for first run with a "clear demo data" button.
- Write a README with setup steps, environment variables, how to create the Supabase
  project, how to generate VAPID keys, how to set up Razorpay in test mode, and how to
  deploy (Vercel or Netlify).

## Deliverables
1. Full project code and folder structure.
2. SQL migrations with RLS policies.
3. A step-by-step explanation of how each part works.
4. A list of what to build next.

Build in phases. Finish Phase 1 and wait for my confirmation before continuing.
```

---

## Build phases (recommended order)

| Phase | What to build | What you learn |
|---|---|---|
| 1 | Project setup, routing, responsive layout, theme toggle, i18n with English, Hindi, Kannada | React, CSS layout, translations |
| 2 | Supabase project, email and phone OTP login, profiles, RLS | Auth, databases, security |
| 3 | Daily Log form and database storage | Forms, validation, CRUD |
| 4 | Dashboard, Training Plan, workout logger | State, derived data |
| 5 | Nutrition and Expenses | Calculations, categories |
| 6 | Progress charts and photos | Data visualisation, file storage |
| 7 | Journey and optional modules (content, sparring, injury, weight cut, fights) | Feature flags |
| 8 | Subscriptions: Razorpay test mode, trial, plans, webhooks, read-only after expiry | Payments, server security |
| 9 | Push notifications and Monthly Recap | Service workers, scheduled jobs, date maths |
| 10 | Offline support, export/import, polish, legal pages, deploy | PWA, hosting |

## Acceptance checklist

- [ ] Works on a 360 px phone and a laptop without horizontal scrolling.
- [ ] Sign up and login work with email and with phone OTP. Account deletion works.
- [ ] One user can never see another user's data (RLS tested).
- [ ] English, Hindi and Kannada switch instantly with correct fonts and no broken layouts.
- [ ] A native Hindi speaker and a native Kannada speaker have checked the high-risk strings in TRANSLATION_REVIEW.md.
- [ ] Under-18 sign-up needs parental consent, the parent pays, and the weight-cut planner is hidden for minors.
- [ ] UPI mandate is created at sign-up and the first charge happens after 30 days; prices show "+ GST".
- [ ] Daily Log can be filled in under 2 minutes and edited later.
- [ ] Charts update after new entries.
- [ ] Optional modules appear only when enabled, and the Content Journey takes typed text only.
- [ ] Trial lasts 30 days, then Rs. 199 per month (Rs. 99 for students under 20), tested in Razorpay test mode.
- [ ] Failed payment, cancellation and expiry behave correctly, and data export always works.
- [ ] Daily reminder arrives at the chosen local time.
- [ ] Monthly recap fires on the third-last day (test 28, 29, 30 and 31 day months).
- [ ] Recap can be generated any time, saved, shared as an image and exported as PDF.
- [ ] Installs on the phone and opens offline.
- [ ] Privacy policy, terms and refund policy are published.

---

## Things to know before you build

- **Translations:** drafts are in the `i18n` folder and were reviewed by Claude (see `TRANSLATION_REVIEW.md`). Still have one Hindi and one Kannada speaker read the 8 high-risk strings (safety, parental consent and billing) before launch.
- **Phone OTP costs money and needs setup.** In India, SMS providers require DLT registration, and attackers can abuse OTP forms. Add rate limits.
- **Payments:** Razorpay needs a registered business and KYC before going live. UPI mandates follow RBI recurring-payment rules, including a pre-debit notification and a customer-authorised mandate. Test everything in Razorpay's test mode first.
- **GST and legal:** your prices exclude GST, so the final price is higher at checkout. Ask a CA about registration, the rate and invoices, and add refund and cancellation policies.
- **Student discount abuse:** college email or student ID is optional, so some people will claim the Rs. 99 plan without proof. Keep spot checks and clear terms.
- **Under-18 users:** you decided to allow them, so build parental consent, parent-paid billing and the extra safety limits (no weight-cut planner, no tracking) from the start. India's data protection law is strict about children's data, so get a lawyer to review the consent flow.
- **Health data:** the app is a tracker, not a doctor. Keep the head-injury warning and avoid extreme weight-cut advice.
- **Push on iPhone** only works after the user installs the app to the home screen (iOS 16.4 or newer).
- **Free hosting for testing:** Vercel or Netlify for the frontend, Supabase for the backend. Check their current free limits, especially photo storage.

## Final decisions

| Question | Your answer |
|---|---|
| Under-18 users | Allowed, with parental consent |
| Trial payment | UPI mandate at sign-up |
| GST | Prices exclude GST |
| Student verification | College email or student ID, optional |
| Hindi and Kannada review | Done by Claude, see TRANSLATION_REVIEW.md, with suggestions |

## What to do next

1. Create the project and drop `i18n/en.json`, `i18n/hi.json` and `i18n/kn.json` into the `src/i18n` folder.
2. Paste the Master Prompt into your AI coding tool and complete Phase 1.
3. Ask a Hindi speaker and a Kannada speaker to read the 8 high-risk strings.
4. Meet a CA and a lawyer before you take real payments or sign up minors.

## Ideas for later

- Weekly or monthly AI-written review using the Claude API (needs a backend to keep the key safe).
- Streaks, badges and leaderboards between friends.
- Coach or gym dashboards with read-only sharing.
- Annual plan with a discount.
- Optional YouTube and Instagram connections if you decide to add them later.

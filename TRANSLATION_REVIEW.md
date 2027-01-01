# Translation Review TODO

All translations in `src/i18n/en.json`, `src/i18n/hi.json`, and `src/i18n/kn.json` are **drafts** and are **not final**. Have native Hindi and Kannada speakers review them before public launch.

## High-risk strings to verify with native speakers (before launch)

- [ ] `safety.general` (medical / general workout warning — shown to all users)
- [ ] `safety.headInjury` (medical / head-impact warning — shown when Combat sports module is on)
- [ ] `safety.notDoctor` (medical disclaimer)
- [ ] `onboarding.parentConsentTitle` (minor consent)
- [ ] `onboarding.parentConsentBody` (minor consent & guardian payment)
- [ ] `billing.trial` (30-day free trial terms)
- [ ] `billing.standard` (pricing + GST disclosure)
- [ ] `billing.student` (student under-20 pricing + GST disclosure)
- [ ] `billing.setupMandate` (UPI AutoPay mandate explanation)

## New strings added in Phase 1 (draft — needs native review)

- [ ] `nav.more`
- [ ] `app.name`, `app.subtitle`
- [ ] `theme.label`, `theme.light`, `theme.dark`, `theme.system`, `theme.toggle`
- [ ] `sessions.chest`, `sessions.back`, `sessions.legs`, `sessions.shoulders`, `sessions.arms`, `sessions.core`, `sessions.cardio`, `sessions.yoga`, `sessions.sport`
- [ ] `modules.title`, `modules.description`, `modules.combatSports`, `modules.combatSportsDesc`, `modules.injuryLog`, `modules.injuryLogDesc`, `modules.contentJourney`, `modules.contentJourneyDesc`
- [ ] `phase1.badge`, `phase1.comingSoon`, `phase1.languageLabel`, `phase1.themeLabel`, `phase1.quickPreview`, `phase1.dashboardWelcome`, `phase1.nextPhase`

## New strings added in Phase 2 (draft — needs native review)

- [ ] `auth.password`, `auth.forgotPassword`, `auth.resetSent`, `auth.signupCheckEmail`, `auth.phoneHint`, `auth.verifyOtp`, `auth.otpSent`, `auth.otpCooldown`, `auth.emailTab`, `auth.phoneTab`, `auth.deleteConfirm`, `auth.setupNeededTitle`, `auth.setupNeededBody`
- [ ] `onboarding.title`, `onboarding.parentContactLabel`, `onboarding.guardianConfirm`, `onboarding.minorNote`, `onboarding.goalLabel`, `onboarding.levelLabel`, `onboarding.reminderLabel`, `onboarding.timezoneLabel`, `onboarding.privacyConsent`, `onboarding.completeButton`, `onboarding.saved`
- [ ] `goals.*`, `levels.*`, `account.*`

## New strings added in Phase 3 (draft — needs native review)

- [ ] `dailyLog.sessionsLabel`, `dailyLog.minutes`, `dailyLog.notSelected`, `dailyLog.historyTitle`, `dailyLog.noHistory`, `dailyLog.deleteConfirm`, `dailyLog.signInPrompt`, `dailyLog.validationError`
- [ ] `proteinRanges.*`, `waterRanges.*`

## New strings added in Phase 4 (draft — needs native review)

- [ ] `dashboard.greeting`, `dashboard.greetingDefault`, `dashboard.weeklyProgress`, `dashboard.daysLoggedWeek`, `dashboard.trainingMinutesWeek`, `dashboard.latestWeight`, `dashboard.latestSleep`, `dashboard.latestCalories`, `dashboard.latestProtein`, `dashboard.latestStudy`, `dashboard.latestTraining`
- [ ] `training.*`, `days.*`, `splits.*`

## New strings added in Phase 5 (draft — needs native review)

- [ ] `nutrition.*`, `scanner.*`, `expenses.*`, `budgetCategories.*`

## New strings added in Phase 6 (draft — needs native review)

- [ ] `progress.*`

## New strings added in Phase 7 (draft — needs native review)

- [ ] `journey.*`, `content.*`, `injury.*`, `combat.*`

## New strings added in Phase 8 (draft — needs native review)

- [ ] `billing.gstBreakdown`, `billing.mandateExplain`, `billing.parentPaysNote`, `billing.expiredNote`, `billing.studentVerifyTitle`, `billing.studentVerifyDesc`, `billing.statuses.*`

## New strings added in Phase 9 (draft — needs native review)

- [ ] `recap.*`, `notifSettings.*`

## New strings added in Phase 10 (draft — needs native review)

- [ ] `data.*`, `legal.*` (have a lawyer & CA review legal drafts before launch)

## Automated key check

Run `npm run check:i18n` locally (also runs automatically in GitHub Actions on every push) to make sure all three files parse cleanly and contain the exact same keys.

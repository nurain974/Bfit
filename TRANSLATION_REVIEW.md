# Translation Review TODO

All translations in `src/i18n/en.json`, `src/i18n/hi.json`, and `src/i18n/kn.json` are **drafts** and are **not final**. Have native Hindi and Kannada speakers review them before public launch.

## High-risk strings to verify with native speakers (before launch)

- [ ] `safety.headInjury` (medical / head-impact warning)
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
- [ ] `phase1.badge`, `phase1.comingSoon`, `phase1.languageLabel`, `phase1.themeLabel`, `phase1.quickPreview`, `phase1.dashboardWelcome`, `phase1.nextPhase`

## Automated key check

Run `npm run check:i18n` locally (also runs automatically in GitHub Actions on every push) to make sure all three files parse cleanly and contain the exact same keys.

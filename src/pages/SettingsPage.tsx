import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import type { UserProfile } from '../hooks/useAuth';
import type { EnabledModules, OptionalModuleKey } from '../hooks/useModules';
import type { ThemePreference } from '../hooks/useTheme';

interface SettingsPageProps {
  themePreference: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
  modules: EnabledModules;
  onToggleModule: (key: OptionalModuleKey) => void;
  authConfigured: boolean;
  userEmail: string | null;
  profile: UserProfile | null;
  onSignOut: () => Promise<void>;
  onDeleteAccount: () => Promise<{ error: Error | null }>;
}

const THEME_OPTIONS: ThemePreference[] = ['system', 'light', 'dark'];

const MODULE_OPTIONS: { key: OptionalModuleKey; titleKey: string; descKey: string }[] = [
  {
    key: 'combatSports',
    titleKey: 'modules.combatSports',
    descKey: 'modules.combatSportsDesc',
  },
  {
    key: 'injuryLog',
    titleKey: 'modules.injuryLog',
    descKey: 'modules.injuryLogDesc',
  },
  {
    key: 'contentJourney',
    titleKey: 'modules.contentJourney',
    descKey: 'modules.contentJourneyDesc',
  },
];

export function SettingsPage({
  themePreference,
  onChangeTheme,
  modules,
  onToggleModule,
  authConfigured,
  userEmail,
  profile,
  onSignOut,
  onDeleteAccount,
}: SettingsPageProps) {
  const { t } = useTranslation();
  const [accountError, setAccountError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!window.confirm(t('auth.deleteConfirm'))) return;
    setAccountError(null);
    setDeleting(true);
    const { error } = await onDeleteAccount();
    setDeleting(false);
    if (error) {
      setAccountError(error.message || t('common.error'));
    }
  };

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('nav.settings')}</h1>
          <p className="muted">{t('app.subtitle')}</p>
        </div>
      </div>

      <div className="card-stack">
        {/* Account & Auth */}
        <article className="card form-stack">
          <h2 className="card-title">{t('account.title')}</h2>
          {!userEmail ? (
            <>
              <p className="muted">
                {authConfigured ? t('account.signedOut') : t('auth.setupNeededBody')}
              </p>
              <div className="button-row">
                <Link to="/auth" className="button button--primary">
                  {t('auth.login')} / {t('auth.signup')}
                </Link>
                <Link to="/onboarding" className="button button--secondary">
                  {t('account.finishOnboarding')}
                </Link>
              </div>
            </>
          ) : (
            <>
              <p>
                {t('account.signedInAs')}: <strong>{userEmail}</strong>
              </p>
              {profile?.is_minor && <span className="pill">{t('account.minorBadge')}</span>}
              <div className="button-row">
                {!profile?.onboarding_completed && (
                  <Link to="/onboarding" className="button button--primary">
                    {t('account.finishOnboarding')}
                  </Link>
                )}
                <button type="button" className="button button--secondary" onClick={onSignOut}>
                  {t('auth.logout')}
                </button>
                <button
                  type="button"
                  className="button button--danger"
                  disabled={deleting}
                  onClick={handleDelete}
                >
                  {deleting ? t('common.loading') : t('auth.deleteAccount')}
                </button>
              </div>
              {accountError && <p className="form-error">{accountError}</p>}
            </>
          )}
        </article>

        <article className="card">
          <h2 className="card-title">{t('phase1.languageLabel')}</h2>
          <LanguageSwitcher />
        </article>

        <article className="card">
          <h2 className="card-title">{t('phase1.themeLabel')}</h2>
          <div className="segmented-control" role="radiogroup" aria-label={t('theme.label')}>
            {THEME_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={themePreference === option}
                className={
                  themePreference === option
                    ? 'segmented-control__btn segmented-control__btn--active'
                    : 'segmented-control__btn'
                }
                onClick={() => onChangeTheme(option)}
              >
                {t(`theme.${option}`)}
              </button>
            ))}
          </div>
        </article>

        <article className="card">
          <h2 className="card-title">{t('modules.title')}</h2>
          <p className="muted" style={{ marginBottom: 14 }}>
            {t('modules.description')}
          </p>
          <div className="module-list">
            {MODULE_OPTIONS.map(({ key, titleKey, descKey }) => {
              const checked = modules[key];
              return (
                <label key={key} className="module-row">
                  <span className="module-row__text">
                    <span className="module-row__title">{t(titleKey)}</span>
                    <span className="module-row__desc">{t(descKey)}</span>
                  </span>
                  <input
                    type="checkbox"
                    className="module-row__checkbox"
                    checked={checked}
                    onChange={() => onToggleModule(key)}
                  />
                </label>
              );
            })}
          </div>
        </article>

        <article className="card form-stack">
          <h2 className="card-title">{t('billing.title')}</h2>
          <ul className="simple-list">
            <li>{t('billing.trial')}</li>
            <li>{t('billing.standard')}</li>
            <li>{t('billing.student')}</li>
            <li>{t('billing.cancelAnytime')}</li>
          </ul>
          <div>
            <Link to="/billing" className="button button--primary">
              {t('billing.openBilling')}
            </Link>
          </div>
        </article>

        <article className="card card--warning">
          <div className="warning-stack">
            <p>{t('safety.general')}</p>
            {modules.combatSports && <p>{t('safety.headInjury')}</p>}
          </div>
        </article>
      </div>
    </section>
  );
}

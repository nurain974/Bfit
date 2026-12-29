import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import type { ThemePreference } from '../hooks/useTheme';

interface SettingsPageProps {
  themePreference: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
}

const THEME_OPTIONS: ThemePreference[] = ['system', 'light', 'dark'];

export function SettingsPage({ themePreference, onChangeTheme }: SettingsPageProps) {
  const { t } = useTranslation();

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('nav.settings')}</h1>
          <p className="muted">{t('phase1.badge')}</p>
        </div>
      </div>

      <div className="card-stack">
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
          <h2 className="card-title">{t('billing.title')}</h2>
          <ul className="simple-list">
            <li>{t('billing.trial')}</li>
            <li>{t('billing.standard')}</li>
            <li>{t('billing.student')}</li>
            <li>{t('billing.cancelAnytime')}</li>
          </ul>
        </article>

        <article className="card card--warning">
          <p>{t('safety.headInjury')}</p>
        </article>
      </div>
    </section>
  );
}

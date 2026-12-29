import { useTranslation } from 'react-i18next';
import { LANGUAGES, setAppLanguage, type SupportedLanguage } from '../i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
}

// Reusable language dropdown used in both the Header and Settings.
export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { i18n, t } = useTranslation();
  const currentLang = (i18n.language.slice(0, 2) || 'en') as SupportedLanguage;

  return (
    <label className={compact ? 'lang-switcher lang-switcher--compact' : 'lang-switcher'}>
      <span className={compact ? 'sr-only' : 'field-label'}>{t('phase1.languageLabel')}</span>
      <select
        className="select-control"
        value={currentLang}
        onChange={(event) => setAppLanguage(event.target.value as SupportedLanguage)}
        aria-label={t('phase1.languageLabel')}
      >
        {LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

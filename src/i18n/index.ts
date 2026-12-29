import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import hi from './hi.json';
import kn from './kn.json';

export type SupportedLanguage = 'en' | 'hi' | 'kn';

const LANGUAGE_STORAGE_KEY = 'bfit-language';

export const LANGUAGES: { code: SupportedLanguage; nativeLabel: string }[] = [
  { code: 'en', nativeLabel: 'English' },
  { code: 'hi', nativeLabel: 'हिन्दी' },
  { code: 'kn', nativeLabel: 'ಕನ್ನಡ' },
];

// Read saved language from localStorage (falls back to English).
function getInitialLanguage(): SupportedLanguage {
  const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (saved === 'en' || saved === 'hi' || saved === 'kn') {
    return saved;
  }
  return 'en';
}

// Keep the <html lang="..."> attribute in sync so fonts and screen readers match.
function applyDocumentLanguage(lang: SupportedLanguage) {
  document.documentElement.lang = lang;
}

const initialLanguage = getInitialLanguage();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    kn: { translation: kn },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false, // React already escapes values safely.
  },
});

applyDocumentLanguage(initialLanguage);

export function setAppLanguage(lang: SupportedLanguage) {
  void i18n.changeLanguage(lang);
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  applyDocumentLanguage(lang);
}

export default i18n;

import { useTranslation } from 'react-i18next';

interface SectionPlaceholderPageProps {
  titleKey: string;
}

export function SectionPlaceholderPage({ titleKey }: SectionPlaceholderPageProps) {
  const { t } = useTranslation();

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <span className="pill">{t('phase1.badge')}</span>
          <h1 className="page-title">{t(titleKey)}</h1>
        </div>
      </div>

      <article className="card">
        <p>{t('phase1.comingSoon')}</p>
      </article>
    </section>
  );
}

import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';

export function LegalPage() {
  const { t } = useTranslation();

  return (
    <section className="page page--narrow">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('legal.title')}</h1>
          <p className="muted">{t('app.name')} — {t('app.subtitle')}</p>
        </div>
      </div>

      <article className="card card--warning" role="note">
        <AlertTriangle size={20} aria-hidden="true" className="warning-icon" />
        <p>{t('legal.draftNotice')}</p>
      </article>

      <article className="card form-stack">
        <h2 className="card-title">{t('legal.privacyTitle')}</h2>
        <p>{t('legal.privacyBody')}</p>
      </article>

      <article className="card form-stack">
        <h2 className="card-title">{t('legal.termsTitle')}</h2>
        <p>{t('legal.termsBody')}</p>
      </article>

      <article className="card form-stack">
        <h2 className="card-title">{t('legal.refundTitle')}</h2>
        <p>{t('legal.refundBody')}</p>
      </article>
    </section>
  );
}

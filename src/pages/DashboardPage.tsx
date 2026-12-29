import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarCheck, Flame } from 'lucide-react';
import type { EnabledModules } from '../hooks/useModules';

interface DashboardPageProps {
  modules: EnabledModules;
}

export function DashboardPage({ modules }: DashboardPageProps) {
  const { t, i18n } = useTranslation();

  // Format today's date using the Intl API so it matches the active language.
  const locale = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'kn' ? 'kn-IN' : 'en-IN';
  const todayLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  // Everyday gym sessions shown by default; combat sessions only when enabled.
  const plannedSessions = [
    t('sessions.strength'),
    t('sessions.cardio'),
    t('sessions.core'),
    ...(modules.combatSports ? [t('sessions.boxing'), t('sessions.wrestling')] : []),
  ];

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <span className="pill">{t('phase1.badge')}</span>
          <h1 className="page-title">{t('nav.dashboard')}</h1>
          <p className="muted">{todayLabel}</p>
        </div>
        <Link to="/log" className="button button--primary">
          <CalendarCheck size={18} aria-hidden="true" />
          <span>{t('dashboard.logToday')}</span>
        </Link>
      </div>

      <div className="card-grid">
        <article className="card">
          <div className="card-icon">
            <Flame size={20} aria-hidden="true" />
          </div>
          <h2 className="card-title">{t('dashboard.streak', { count: 0 })}</h2>
          <p className="muted">{t('phase1.dashboardWelcome')}</p>
        </article>

        <article className="card">
          <h2 className="card-title">{t('dashboard.todaysPlan')}</h2>
          <p className="muted">{plannedSessions.join(' • ')}</p>
        </article>

        <article className="card">
          <h2 className="card-title">{t('billing.title')}</h2>
          <ul className="simple-list">
            <li>{t('billing.trial')}</li>
            <li>{t('billing.standard')}</li>
            <li>{t('billing.student')}</li>
          </ul>
        </article>
      </div>

      <article className="card card--info">
        <h2 className="card-title">{t('phase1.quickPreview')}</h2>
        <p>{t('phase1.nextPhase')}</p>
      </article>

      <article className="card card--warning" role="alert">
        <AlertTriangle size={20} aria-hidden="true" className="warning-icon" />
        <div className="warning-stack">
          <p>{t('safety.general')}</p>
          {modules.combatSports && <p>{t('safety.headInjury')}</p>}
        </div>
      </article>
    </section>
  );
}

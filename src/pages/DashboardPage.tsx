import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarCheck, Flame } from 'lucide-react';
import type { EnabledModules } from '../hooks/useModules';
import {
  computeLoggingStreak,
  fetchDailyLogs,
  type DailyLogEntry,
} from '../services/dailyLogs';

interface DashboardPageProps {
  modules: EnabledModules;
  userId: string | null;
  authConfigured: boolean;
}

export function DashboardPage({ modules, userId, authConfigured }: DashboardPageProps) {
  const { t, i18n } = useTranslation();
  const [logs, setLogs] = useState<DailyLogEntry[]>([]);

  useEffect(() => {
    if (!userId || !authConfigured) {
      setLogs([]);
      return;
    }
    void fetchDailyLogs(60).then(({ data }) => setLogs(data));
  }, [userId, authConfigured]);

  const streak = computeLoggingStreak(logs);
  const latest = logs[0] ?? null;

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
          <span className="pill">{t('app.subtitle')}</span>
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
          <h2 className="card-title">{t('dashboard.streak', { count: streak })}</h2>
          <p className="muted">
            {latest && latest.weight_kg !== null
              ? `${t('dailyLog.weight')}: ${latest.weight_kg} kg`
              : t('phase1.dashboardWelcome')}
          </p>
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

      {!userId && (
        <article className="card card--info form-stack">
          <p>{authConfigured ? t('account.signedOut') : t('auth.setupNeededBody')}</p>
          <div>
            <Link to="/auth" className="button button--primary">
              {t('auth.login')} / {t('auth.signup')}
            </Link>
          </div>
        </article>
      )}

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

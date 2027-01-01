import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarCheck, Flame } from 'lucide-react';
import type { EnabledModules } from '../hooks/useModules';
import {
  computeLoggingStreak,
  fetchDailyLogs,
  type DailyLogEntry,
} from '../services/dailyLogs';
import {
  fetchTrainingPlan,
  getTodayDayKey,
  SPLIT_TEMPLATES,
  type TrainingPlan,
} from '../services/training';
import { isRecapBannerWindow } from '../utils/recapMath';

interface DashboardPageProps {
  modules: EnabledModules;
  userId: string | null;
  userName: string | null;
  authConfigured: boolean;
}

const WEEKLY_MINUTES_GOAL = 180;

function getLast7DaysSet(): Set<string> {
  const result = new Set<string>();
  const cursor = new Date();
  for (let i = 0; i < 7; i += 1) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, '0');
    const day = String(cursor.getDate()).padStart(2, '0');
    result.add(`${year}-${month}-${day}`);
    cursor.setDate(cursor.getDate() - 1);
  }
  return result;
}

export function DashboardPage({
  modules,
  userId,
  userName,
  authConfigured,
}: DashboardPageProps) {
  const { t, i18n } = useTranslation();
  const [logs, setLogs] = useState<DailyLogEntry[]>([]);
  const [plan, setPlan] = useState<TrainingPlan>({
    template_key: 'upper_lower',
    weekly_schedule: SPLIT_TEMPLATES.upper_lower,
  });

  useEffect(() => {
    if (!userId || !authConfigured) {
      setLogs([]);
      setPlan({ template_key: 'upper_lower', weekly_schedule: SPLIT_TEMPLATES.upper_lower });
      return;
    }

    void fetchDailyLogs(60).then(({ data }) => setLogs(data));
    void fetchTrainingPlan().then(({ data }) => {
      if (data) setPlan(data);
    });
  }, [userId, authConfigured]);

  const streak = useMemo(() => computeLoggingStreak(logs), [logs]);
  const latest = logs[0] ?? null;

  const weeklyStats = useMemo(() => {
    const weekDates = getLast7DaysSet();
    const weekLogs = logs.filter((entry) => weekDates.has(entry.date));
    const daysLogged = weekLogs.length;
    const totalMinutes = weekLogs.reduce((sum, entry) => sum + (entry.training_minutes ?? 0), 0);
    return { daysLogged, totalMinutes };
  }, [logs]);

  const locale = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'kn' ? 'kn-IN' : 'en-IN';
  const todayLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const todayPlanText = plan.weekly_schedule[getTodayDayKey()] || t('dashboard.noDataYet');

  const daysPct = Math.min(100, Math.round((weeklyStats.daysLogged / 7) * 100));
  const minutesPct = Math.min(
    100,
    Math.round((weeklyStats.totalMinutes / WEEKLY_MINUTES_GOAL) * 100),
  );

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <span className="pill">{t('app.subtitle')}</span>
          <h1 className="page-title">
            {userName
              ? t('dashboard.greeting', { name: userName })
              : t('dashboard.greetingDefault')}
          </h1>
          <p className="muted">{todayLabel}</p>
        </div>
        <Link to="/log" className="button button--primary">
          <CalendarCheck size={18} aria-hidden="true" />
          <span>{t('dashboard.logToday')}</span>
        </Link>
      </div>

      {/* Monthly Recap banner on the third-last day through month end */}
      {isRecapBannerWindow() && (
        <article className="card card--info page-header">
          <strong>{t('recap.ready')}</strong>
          <Link to="/recap" className="button button--primary">
            {t('recap.generateNow')}
          </Link>
        </article>
      )}

      {/* Top highlight row: streak & today's planned workout */}
      <div className="card-grid">
        <article className="card">
          <div className="card-icon">
            <Flame size={20} aria-hidden="true" />
          </div>
          <h2 className="card-title">{t('dashboard.streak', { count: streak })}</h2>
          <p className="muted">{t(`splits.${plan.template_key}`)}</p>
        </article>

        <article className="card">
          <h2 className="card-title">{t('dashboard.todaysPlan')}</h2>
          <p className="metric-value">{todayPlanText}</p>
          <p className="muted" style={{ marginTop: 6 }}>
            <Link to="/training" style={{ textDecoration: 'underline' }}>
              {t('nav.training')}
            </Link>
          </p>
        </article>

        <article className="card">
          <h2 className="card-title">{t('dashboard.weeklyProgress')}</h2>
          <div className="progress-group">
            <div className="progress-label">
              <span>{t('dashboard.daysLoggedWeek')}</span>
              <strong>{weeklyStats.daysLogged} / 7</strong>
            </div>
            <div className="progress-track" role="progressbar" aria-valuenow={daysPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="progress-fill" style={{ width: `${daysPct}%` }} />
            </div>

            <div className="progress-label" style={{ marginTop: 10 }}>
              <span>{t('dashboard.trainingMinutesWeek')}</span>
              <strong>
                {weeklyStats.totalMinutes} / {WEEKLY_MINUTES_GOAL} min
              </strong>
            </div>
            <div className="progress-track" role="progressbar" aria-valuenow={minutesPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="progress-fill" style={{ width: `${minutesPct}%` }} />
            </div>
          </div>
        </article>
      </div>

      {/* 6 Core Metric Cards */}
      <div className="metrics-grid">
        <article className="card metric-card">
          <span className="muted">{t('dashboard.latestWeight')}</span>
          <strong className="metric-value">
            {latest?.weight_kg !== null && latest?.weight_kg !== undefined
              ? `${latest.weight_kg} kg`
              : t('dashboard.noDataYet')}
          </strong>
        </article>
        <article className="card metric-card">
          <span className="muted">{t('dashboard.latestSleep')}</span>
          <strong className="metric-value">
            {latest?.sleep_hours !== null && latest?.sleep_hours !== undefined
              ? `${latest.sleep_hours} h`
              : t('dashboard.noDataYet')}
          </strong>
        </article>
        <article className="card metric-card">
          <span className="muted">{t('dashboard.latestCalories')}</span>
          <strong className="metric-value">
            {latest?.calories_eaten !== null && latest?.calories_eaten !== undefined
              ? `${latest.calories_eaten} kcal`
              : t('dashboard.noDataYet')}
          </strong>
        </article>
        <article className="card metric-card">
          <span className="muted">{t('dashboard.latestProtein')}</span>
          <strong className="metric-value">
            {latest?.protein_range
              ? t(`proteinRanges.${latest.protein_range}`)
              : t('dashboard.noDataYet')}
          </strong>
        </article>
        <article className="card metric-card">
          <span className="muted">{t('dashboard.latestStudy')}</span>
          <strong className="metric-value">
            {latest?.study_hours !== null && latest?.study_hours !== undefined
              ? `${latest.study_hours} h`
              : t('dashboard.noDataYet')}
          </strong>
        </article>
        <article className="card metric-card">
          <span className="muted">{t('dashboard.latestTraining')}</span>
          <strong className="metric-value">
            {latest?.training_minutes !== null && latest?.training_minutes !== undefined
              ? `${latest.training_minutes} min`
              : t('dashboard.noDataYet')}
          </strong>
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

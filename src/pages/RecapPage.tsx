import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, FileDown, Sparkles } from 'lucide-react';
import type { EnabledModules } from '../hooks/useModules';
import { fetchDailyLogs } from '../services/dailyLogs';
import { getCurrentMonthKey } from '../services/expenses';
import {
  listRows,
  type ContentMonthlyEntry,
  type FightEntry,
  type InjuryLogEntry,
  type SparringLogEntry,
} from '../services/journey';
import { fetchSavedRecaps, saveRecapSnapshot, type SavedRecap } from '../services/recaps';
import { buildMonthlyRecapSnapshot, type RecapSnapshot } from '../utils/recapMath';

interface RecapPageProps {
  userId: string | null;
  authConfigured: boolean;
  modules: EnabledModules;
}

function downloadShareCard(snap: RecapSnapshot) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1080, 1080);

  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 0, 1080, 18);

  ctx.fillStyle = '#fb7185';
  ctx.font = 'bold 42px Inter, sans-serif';
  ctx.fillText('BFIT • MONTHLY RECAP', 72, 110);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 76px Inter, sans-serif';
  ctx.fillText(snap.month, 72, 200);

  const lines = [
    `Days logged: ${snap.daysLogged}`,
    `Longest streak: ${snap.longestStreak} days`,
    `Training days: ${snap.trainingDays} (${snap.trainingMinutes} min)`,
    `Average sleep: ${snap.avgSleep !== null ? `${snap.avgSleep} h` : '—'}`,
    `Weight change: ${snap.weightChange !== null ? `${snap.weightChange > 0 ? '+' : ''}${snap.weightChange} kg` : '—'}`,
    `Meal plan adherence: ${snap.mealPlanAdherencePct !== null ? `${snap.mealPlanAdherencePct}%` : '—'}`,
    `Study / Job: ${snap.studyHours} h / ${snap.jobHours} h`,
  ];

  ctx.font = '500 42px Inter, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 72, 320 + idx * 74);
  });

  if (snap.insights[0]) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'italic 30px Inter, sans-serif';
    ctx.fillText(snap.insights[0].slice(0, 56), 72, 920);
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '500 28px Inter, sans-serif';
  ctx.fillText('Tracked with Bfit — Fitness Journey Tracker', 72, 1010);

  const link = document.createElement('a');
  link.download = `bfit-recap-${snap.month}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function RecapPage({ userId, authConfigured, modules }: RecapPageProps) {
  const { t } = useTranslation();

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [savedRecaps, setSavedRecaps] = useState<SavedRecap[]>([]);
  const [activeSnapshot, setActiveSnapshot] = useState<RecapSnapshot | null>(null);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadRecaps = useCallback(async () => {
    if (!userId || !authConfigured) return;
    const rows = await fetchSavedRecaps();
    setSavedRecaps(rows);
    const matching = rows.find((r) => r.month === month);
    if (matching) setActiveSnapshot(matching.snapshot);
  }, [userId, authConfigured, month]);

  useEffect(() => {
    void loadRecaps();
  }, [loadRecaps]);

  const handleGenerate = async () => {
    if (!userId || !authConfigured) return;
    setErrorText(null);
    setMessage(null);
    setGenerating(true);

    const existing = savedRecaps.find((r) => r.month === month);
    if (existing) {
      setActiveSnapshot(existing.snapshot);
      setMessage(t('recap.alreadySaved'));
      setGenerating(false);
      return;
    }

    const [{ data: logs }, sparring, injuries, fights, content] = await Promise.all([
      fetchDailyLogs(120),
      modules.combatSports ? listRows<SparringLogEntry>('sparring_logs') : Promise.resolve([]),
      modules.injuryLog ? listRows<InjuryLogEntry>('injury_logs') : Promise.resolve([]),
      modules.combatSports ? listRows<FightEntry>('fights') : Promise.resolve([]),
      modules.contentJourney ? listRows<ContentMonthlyEntry>('content_monthly') : Promise.resolve([]),
    ]);

    const extras = {
      sparringRounds: modules.combatSports
        ? sparring.filter((s) => s.date.startsWith(month)).reduce((sum, s) => sum + s.rounds, 0)
        : undefined,
      injuriesCount: modules.injuryLog
        ? injuries.filter((i) => i.date.startsWith(month)).length
        : undefined,
      fightSummary:
        modules.combatSports && fights.filter((f) => f.date.startsWith(month)).length > 0
          ? fights
              .filter((f) => f.date.startsWith(month))
              .map((f) => `${f.result.toUpperCase()} vs ${f.opponent}`)
              .join(', ')
          : undefined,
      contentPosts: modules.contentJourney
        ? content
            .filter((c) => c.month === month)
            .reduce((sum, c) => sum + (c.posts_published ?? 0), 0)
        : undefined,
    };

    const snap = buildMonthlyRecapSnapshot(month, logs, extras);
    setActiveSnapshot(snap);

    const { data, error } = await saveRecapSnapshot(userId, month, snap);
    setGenerating(false);
    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }
    if (data) {
      setSavedRecaps((prev) => [data, ...prev]);
    }
  };

  return (
    <section className="page">
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">{t('recap.title')}</h1>
          <p className="muted">{t('app.subtitle')}</p>
        </div>
        <div className="button-row">
          <input
            type="month"
            className="text-input"
            style={{ width: 170 }}
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              const existing = savedRecaps.find((r) => r.month === e.target.value);
              setActiveSnapshot(existing?.snapshot ?? null);
              setMessage(null);
            }}
          />
          <button
            type="button"
            className="button button--primary"
            disabled={!authConfigured || !userId || generating}
            onClick={handleGenerate}
          >
            <Sparkles size={16} aria-hidden="true" />
            <span>{generating ? t('common.loading') : t('recap.generateNow')}</span>
          </button>
        </div>
      </div>

      {(!authConfigured || !userId) && (
        <article className="card card--info form-stack no-print">
          <p>{authConfigured ? t('dailyLog.signInPrompt') : t('auth.setupNeededBody')}</p>
          <div>
            <Link to="/auth" className="button button--primary">
              {t('auth.login')} / {t('auth.signup')}
            </Link>
          </div>
        </article>
      )}

      {errorText && <p className="form-error">{errorText}</p>}
      {message && <p className="muted">{message}</p>}

      {activeSnapshot && (
        <div className="card-stack print-area">
          <article className="card form-stack">
            <div className="page-header">
              <h2 className="card-title">
                {t('recap.title')} — {activeSnapshot.month}
              </h2>
              <div className="button-row no-print">
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => downloadShareCard(activeSnapshot)}
                >
                  <Download size={16} aria-hidden="true" />
                  <span>{t('recap.downloadCard')}</span>
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => window.print()}
                >
                  <FileDown size={16} aria-hidden="true" />
                  <span>{t('recap.exportPdf')}</span>
                </button>
              </div>
            </div>

            <div className="metrics-grid">
              <div className="metric-card">
                <span className="muted">{t('recap.daysLogged')}</span>
                <strong className="metric-value">{activeSnapshot.daysLogged}</strong>
              </div>
              <div className="metric-card">
                <span className="muted">{t('recap.longestStreak')}</span>
                <strong className="metric-value">{activeSnapshot.longestStreak}</strong>
              </div>
              <div className="metric-card">
                <span className="muted">{t('recap.trainingDays')}</span>
                <strong className="metric-value">
                  {activeSnapshot.trainingDays} ({activeSnapshot.trainingMinutes} min)
                </strong>
              </div>
              <div className="metric-card">
                <span className="muted">{t('recap.avgSleep')}</span>
                <strong className="metric-value">
                  {activeSnapshot.avgSleep !== null ? `${activeSnapshot.avgSleep} h` : '—'}
                </strong>
              </div>
              <div className="metric-card">
                <span className="muted">{t('recap.weightChange')}</span>
                <strong className="metric-value">
                  {activeSnapshot.weightChange !== null
                    ? `${activeSnapshot.weightChange > 0 ? '+' : ''}${activeSnapshot.weightChange} kg`
                    : '—'}
                </strong>
              </div>
              <div className="metric-card">
                <span className="muted">{t('recap.adherence')}</span>
                <strong className="metric-value">
                  {activeSnapshot.mealPlanAdherencePct !== null
                    ? `${activeSnapshot.mealPlanAdherencePct}%`
                    : '—'}
                </strong>
              </div>
            </div>
          </article>

          <div className="two-col-grid">
            <article className="card form-stack">
              <h3 className="card-title">{t('recap.insightsTitle')}</h3>
              <ul className="simple-list">
                {activeSnapshot.insights.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </article>
            <article className="card form-stack">
              <h3 className="card-title">{t('recap.focusTitle')}</h3>
              <ul className="simple-list">
                {activeSnapshot.focusPoints.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </article>
          </div>

          {(activeSnapshot.wins.length > 0 || activeSnapshot.topFixes.length > 0) && (
            <div className="two-col-grid">
              <article className="card form-stack">
                <h3 className="card-title">{t('recap.winsTitle')}</h3>
                <ul className="simple-list">
                  {activeSnapshot.wins.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </article>
              <article className="card form-stack">
                <h3 className="card-title">{t('recap.fixesTitle')}</h3>
                <ul className="simple-list">
                  {activeSnapshot.topFixes.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </article>
            </div>
          )}
        </div>
      )}

      {/* Saved past recaps */}
      {userId && authConfigured && (
        <article className="card form-stack no-print">
          <h2 className="card-title">{t('recap.savedTitle')}</h2>
          {savedRecaps.length === 0 ? (
            <p className="muted">{t('recap.empty')}</p>
          ) : (
            <div className="chip-grid">
              {savedRecaps.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={month === r.month ? 'chip chip--active' : 'chip'}
                  onClick={() => {
                    setMonth(r.month);
                    setActiveSnapshot(r.snapshot);
                  }}
                >
                  {r.month}
                </button>
              ))}
            </div>
          )}
        </article>
      )}
    </section>
  );
}

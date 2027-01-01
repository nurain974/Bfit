import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import {
  CombatSportsSection,
  ContentJourneySection,
  InjuryLogSection,
} from '../components/OptionalModulesSections';
import type { EnabledModules } from '../hooks/useModules';
import { getLocalTodayIso } from '../services/dailyLogs';
import {
  deleteRow,
  insertRow,
  listRows,
  updateRow,
  type ContentIdeaEntry,
  type ContentMonthlyEntry,
  type FightEntry,
  type HealthCheckupEntry,
  type InjuryLogEntry,
  type JournalEntry,
  type MilestoneEntry,
  type SparringLogEntry,
  type WeightCutPlanEntry,
} from '../services/journey';

interface JourneyPageProps {
  userId: string | null;
  authConfigured: boolean;
  isMinor: boolean;
  modules: EnabledModules;
}

export function JourneyPage({ userId, authConfigured, isMinor, modules }: JourneyPageProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'kn' ? 'kn-IN' : 'en-IN';
  const inr = useMemo(
    () => new Intl.NumberFormat(locale, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }),
    [locale],
  );

  const disabled = !authConfigured || !userId;

  const [milestones, setMilestones] = useState<MilestoneEntry[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [checkups, setCheckups] = useState<HealthCheckupEntry[]>([]);
  const [contentMonthly, setContentMonthly] = useState<ContentMonthlyEntry[]>([]);
  const [contentIdeas, setContentIdeas] = useState<ContentIdeaEntry[]>([]);
  const [injuries, setInjuries] = useState<InjuryLogEntry[]>([]);
  const [sparring, setSparring] = useState<SparringLogEntry[]>([]);
  const [weightCuts, setWeightCuts] = useState<WeightCutPlanEntry[]>([]);
  const [fights, setFights] = useState<FightEntry[]>([]);

  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');

  const [journalTitle, setJournalTitle] = useState('');
  const [journalBody, setJournalBody] = useState('');
  const [journalTags, setJournalTags] = useState('');

  const [checkupTitle, setCheckupTitle] = useState('');
  const [checkupDate, setCheckupDate] = useState(getLocalTodayIso());
  const [checkupCost, setCheckupCost] = useState('');

  const loadAll = useCallback(async () => {
    if (disabled) return;
    const [m, j, h, cm, ci, inj, sp, wc, f] = await Promise.all([
      listRows<MilestoneEntry>('milestones'),
      listRows<JournalEntry>('journal', 'date'),
      listRows<HealthCheckupEntry>('health_checkups', 'date'),
      modules.contentJourney ? listRows<ContentMonthlyEntry>('content_monthly', 'month') : Promise.resolve([]),
      modules.contentJourney ? listRows<ContentIdeaEntry>('content_ideas') : Promise.resolve([]),
      modules.injuryLog ? listRows<InjuryLogEntry>('injury_logs', 'date') : Promise.resolve([]),
      modules.combatSports ? listRows<SparringLogEntry>('sparring_logs', 'date') : Promise.resolve([]),
      modules.combatSports && !isMinor ? listRows<WeightCutPlanEntry>('weight_cut_plans') : Promise.resolve([]),
      modules.combatSports ? listRows<FightEntry>('fights', 'date') : Promise.resolve([]),
    ]);
    setMilestones(m);
    setJournal(j);
    setCheckups(h);
    setContentMonthly(cm);
    setContentIdeas(ci);
    setInjuries(inj);
    setSparring(sp);
    setWeightCuts(wc);
    setFights(f);
  }, [disabled, modules.contentJourney, modules.injuryLog, modules.combatSports, isMinor]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddMilestone = async (event: FormEvent) => {
    event.preventDefault();
    if (disabled || !milestoneTitle.trim()) return;
    await insertRow<MilestoneEntry>('milestones', {
      user_id: userId,
      title: milestoneTitle.trim(),
      target_date: milestoneDate || null,
      completed: false,
      notes: '',
    });
    setMilestoneTitle('');
    setMilestoneDate('');
    await loadAll();
  };

  const handleAddJournal = async (event: FormEvent) => {
    event.preventDefault();
    if (disabled || !journalTitle.trim()) return;
    const tags = journalTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await insertRow<JournalEntry>('journal', {
      user_id: userId,
      date: getLocalTodayIso(),
      title: journalTitle.trim(),
      body: journalBody.trim(),
      tags,
    });
    setJournalTitle('');
    setJournalBody('');
    setJournalTags('');
    await loadAll();
  };

  const handleAddCheckup = async (event: FormEvent) => {
    event.preventDefault();
    if (disabled || !checkupTitle.trim()) return;
    await insertRow<HealthCheckupEntry>('health_checkups', {
      user_id: userId,
      date: checkupDate,
      title: checkupTitle.trim(),
      cost_inr: Number(checkupCost) || 0,
      notes: '',
    });
    setCheckupTitle('');
    setCheckupCost('');
    await loadAll();
  };

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('journey.title')}</h1>
          <p className="muted">{t('app.subtitle')}</p>
        </div>
      </div>

      {disabled && (
        <article className="card card--info form-stack">
          <p>{authConfigured ? t('dailyLog.signInPrompt') : t('auth.setupNeededBody')}</p>
          <div>
            <Link to="/auth" className="button button--primary">
              {t('auth.login')} / {t('auth.signup')}
            </Link>
          </div>
        </article>
      )}

      {/* Milestones & Roadmap */}
      <article className="card form-stack">
        <h2 className="card-title">{t('journey.milestonesTitle')}</h2>
        <form className="inline-form" onSubmit={handleAddMilestone}>
          <input
            type="text"
            className="text-input"
            placeholder={t('journey.milestonePlaceholder')}
            required
            value={milestoneTitle}
            onChange={(e) => setMilestoneTitle(e.target.value)}
          />
          <input
            type="date"
            className="text-input"
            style={{ maxWidth: 180 }}
            value={milestoneDate}
            onChange={(e) => setMilestoneDate(e.target.value)}
          />
          <button type="submit" className="button button--primary" disabled={disabled}>
            {t('journey.addMilestone')}
          </button>
        </form>

        {milestones.length === 0 ? (
          <p className="muted">{t('journey.empty')}</p>
        ) : (
          <div className="history-list">
            {milestones.map((m) => (
              <div key={m.id} className="history-item">
                <label className="checkbox-row" style={{ flex: 1 }}>
                  <input
                    type="checkbox"
                    className="module-row__checkbox"
                    checked={m.completed}
                    onChange={() =>
                      void updateRow('milestones', m.id, { completed: !m.completed }).then(loadAll)
                    }
                  />
                  <span>
                    <strong style={{ textDecoration: m.completed ? 'line-through' : 'none' }}>
                      {m.title}
                    </strong>
                    {m.target_date && (
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {m.target_date}
                      </div>
                    )}
                  </span>
                </label>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => void deleteRow('milestones', m.id).then(loadAll)}
                  aria-label={t('common.delete')}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </article>

      <div className="two-col-grid">
        {/* Journal */}
        <article className="card form-stack">
          <h2 className="card-title">{t('journey.journalTitle')}</h2>
          <form className="form-stack" onSubmit={handleAddJournal}>
            <input
              type="text"
              className="text-input"
              placeholder={t('journey.journalTitleLabel')}
              required
              value={journalTitle}
              onChange={(e) => setJournalTitle(e.target.value)}
            />
            <textarea
              className="text-input"
              rows={3}
              placeholder={t('journey.journalBodyLabel')}
              value={journalBody}
              onChange={(e) => setJournalBody(e.target.value)}
            />
            <input
              type="text"
              className="text-input"
              placeholder={t('journey.journalTagsLabel')}
              value={journalTags}
              onChange={(e) => setJournalTags(e.target.value)}
            />
            <button type="submit" className="button button--primary" disabled={disabled}>
              {t('journey.addJournal')}
            </button>
          </form>

          {journal.map((j) => (
            <div key={j.id} className="history-item">
              <div className="history-item__body">
                <strong>{j.title}</strong>
                <span className="muted history-item__meta">
                  <span>{j.date}</span>
                  {j.tags.map((tag) => (
                    <span key={tag} className="pill">
                      #{tag}
                    </span>
                  ))}
                </span>
                {j.body && <p className="history-item__note">{j.body}</p>}
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => void deleteRow('journal', j.id).then(loadAll)}
                aria-label={t('common.delete')}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </article>

        {/* Health checkups */}
        <article className="card form-stack">
          <h2 className="card-title">{t('journey.checkupsTitle')}</h2>
          <form className="form-stack" onSubmit={handleAddCheckup}>
            <input
              type="text"
              className="text-input"
              placeholder={t('journey.checkupTitleLabel')}
              required
              value={checkupTitle}
              onChange={(e) => setCheckupTitle(e.target.value)}
            />
            <div className="form-grid">
              <input
                type="date"
                className="text-input"
                value={checkupDate}
                onChange={(e) => setCheckupDate(e.target.value)}
              />
              <input
                type="number"
                min={0}
                className="text-input"
                placeholder={t('journey.checkupCostLabel')}
                value={checkupCost}
                onChange={(e) => setCheckupCost(e.target.value)}
              />
            </div>
            <button type="submit" className="button button--primary" disabled={disabled}>
              {t('journey.addCheckup')}
            </button>
          </form>

          {checkups.map((c) => (
            <div key={c.id} className="history-item">
              <div className="history-item__body">
                <strong>{c.title}</strong>
                <span className="muted history-item__meta">
                  <span>{c.date}</span>
                  <span>{inr.format(c.cost_inr)}</span>
                </span>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => void deleteRow('health_checkups', c.id).then(loadAll)}
                aria-label={t('common.delete')}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </article>
      </div>

      {/* Optional modules — hidden unless turned on in Settings */}
      {modules.contentJourney && (
        <ContentJourneySection
          userId={userId}
          disabled={disabled}
          monthly={contentMonthly}
          ideas={contentIdeas}
          onRefresh={loadAll}
        />
      )}

      {modules.injuryLog && (
        <InjuryLogSection
          userId={userId}
          disabled={disabled}
          injuries={injuries}
          onRefresh={loadAll}
        />
      )}

      {modules.combatSports && (
        <CombatSportsSection
          userId={userId}
          disabled={disabled}
          isMinor={isMinor}
          sparring={sparring}
          weightCuts={weightCuts}
          fights={fights}
          onRefresh={loadAll}
        />
      )}
    </section>
  );
}

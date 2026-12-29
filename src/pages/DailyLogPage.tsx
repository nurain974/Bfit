import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import type { EnabledModules } from '../hooks/useModules';
import {
  deleteDailyLog,
  fetchDailyLogs,
  getLocalTodayIso,
  upsertDailyLog,
  type DailyLogEntry,
  type ProteinRange,
  type TrainedStatus,
  type WaterRange,
} from '../services/dailyLogs';

interface DailyLogPageProps {
  userId: string | null;
  authConfigured: boolean;
  modules: EnabledModules;
}

const GENERAL_SESSIONS = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
  'cardio',
  'run',
  'yoga',
  'sport',
  'strength',
  'other',
];

const COMBAT_SESSIONS = ['boxing', 'wrestling', 'muayThai', 'bjj'];
const RATING_VALUES = [1, 2, 3, 4, 5];
const PROTEIN_OPTIONS: ProteinRange[] = ['low', 'medium', 'high', 'target_hit'];
const WATER_OPTIONS: WaterRange[] = ['under_1l', '1_to_2l', '2_to_3l', 'over_3l'];

function parseOptionalNumber(raw: string): number | null {
  if (raw.trim() === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

function RatingPills({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (next: number) => void;
}) {
  return (
    <div className="form-field">
      <span className="field-label">{label}</span>
      <div className="rating-row" role="radiogroup" aria-label={label}>
        {RATING_VALUES.map((num) => (
          <button
            key={num}
            type="button"
            role="radio"
            aria-checked={value === num}
            className={
              value === num ? 'rating-pill rating-pill--active' : 'rating-pill'
            }
            onClick={() => onChange(num)}
          >
            {num}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DailyLogPage({ userId, authConfigured, modules }: DailyLogPageProps) {
  const { t, i18n } = useTranslation();

  const locale = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'kn' ? 'kn-IN' : 'en-IN';
  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }),
    [locale],
  );

  const sessionOptions = useMemo(
    () => (modules.combatSports ? [...GENERAL_SESSIONS, ...COMBAT_SESSIONS] : GENERAL_SESSIONS),
    [modules.combatSports],
  );

  const [history, setHistory] = useState<DailyLogEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [date, setDate] = useState(getLocalTodayIso());
  const [weightKg, setWeightKg] = useState('');
  const [sleepHours, setSleepHours] = useState('');
  const [energy, setEnergy] = useState<number | null>(3);
  const [soreness, setSoreness] = useState<number | null>(2);
  const [mood, setMood] = useState<number | null>(3);
  const [trained, setTrained] = useState<TrainedStatus>('yes');
  const [sessions, setSessions] = useState<string[]>([]);
  const [trainingMinutes, setTrainingMinutes] = useState('');
  const [effort, setEffort] = useState('');
  const [painNotes, setPainNotes] = useState('');
  const [followedPlan, setFollowedPlan] = useState<boolean | null>(null);
  const [proteinRange, setProteinRange] = useState<ProteinRange | ''>('');
  const [waterRange, setWaterRange] = useState<WaterRange | ''>('');
  const [caloriesEaten, setCaloriesEaten] = useState('');
  const [foodSpend, setFoodSpend] = useState('');
  const [studyHours, setStudyHours] = useState('');
  const [jobHours, setJobHours] = useState('');
  const [win, setWin] = useState('');
  const [fixTomorrow, setFixTomorrow] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [savedText, setSavedText] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    if (!userId || !authConfigured) return;
    setLoadingHistory(true);
    const { data, error } = await fetchDailyLogs(60);
    setLoadingHistory(false);
    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }
    setHistory(data);
  }, [userId, authConfigured, t]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const toggleSession = (sessionKey: string) => {
    setSessions((prev) =>
      prev.includes(sessionKey) ? prev.filter((item) => item !== sessionKey) : [...prev, sessionKey],
    );
  };

  const populateForm = (entry: DailyLogEntry) => {
    setDate(entry.date);
    setWeightKg(entry.weight_kg !== null ? String(entry.weight_kg) : '');
    setSleepHours(entry.sleep_hours !== null ? String(entry.sleep_hours) : '');
    setEnergy(entry.energy);
    setSoreness(entry.soreness);
    setMood(entry.mood);
    setTrained(entry.trained);
    setSessions(entry.sessions ?? []);
    setTrainingMinutes(entry.training_minutes !== null ? String(entry.training_minutes) : '');
    setEffort(entry.effort !== null ? String(entry.effort) : '');
    setPainNotes(entry.pain_notes ?? '');
    setFollowedPlan(entry.followed_plan);
    setProteinRange(entry.protein_range ?? '');
    setWaterRange(entry.water_range ?? '');
    setCaloriesEaten(entry.calories_eaten !== null ? String(entry.calories_eaten) : '');
    setFoodSpend(entry.food_spend !== null ? String(entry.food_spend) : '');
    setStudyHours(entry.study_hours !== null ? String(entry.study_hours) : '');
    setJobHours(entry.job_hours !== null ? String(entry.job_hours) : '');
    setWin(entry.win ?? '');
    setFixTomorrow(entry.fix_tomorrow ?? '');
    setSavedText(null);
    setErrorText(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorText(null);
    setSavedText(null);

    if (!userId || !authConfigured) {
      setErrorText(t('dailyLog.signInPrompt'));
      return;
    }

    const parsedWeight = parseOptionalNumber(weightKg);
    const parsedSleep = parseOptionalNumber(sleepHours);
    const parsedMinutes = parseOptionalNumber(trainingMinutes);
    const parsedEffort = parseOptionalNumber(effort);
    const parsedCalories = parseOptionalNumber(caloriesEaten);
    const parsedSpend = parseOptionalNumber(foodSpend);
    const parsedStudy = parseOptionalNumber(studyHours);
    const parsedJob = parseOptionalNumber(jobHours);

    const invalid =
      (parsedWeight !== null && (parsedWeight < 20 || parsedWeight > 300)) ||
      (parsedSleep !== null && (parsedSleep < 0 || parsedSleep > 24)) ||
      (parsedMinutes !== null && (parsedMinutes < 0 || parsedMinutes > 720)) ||
      (parsedEffort !== null && (parsedEffort < 1 || parsedEffort > 10)) ||
      (parsedCalories !== null && (parsedCalories < 0 || parsedCalories > 15000)) ||
      (parsedSpend !== null && (parsedSpend < 0 || parsedSpend > 100000)) ||
      (parsedStudy !== null && (parsedStudy < 0 || parsedStudy > 24)) ||
      (parsedJob !== null && (parsedJob < 0 || parsedJob > 24));

    if (invalid) {
      setErrorText(t('dailyLog.validationError'));
      return;
    }

    setSaving(true);
    const { error } = await upsertDailyLog(userId, {
      date,
      weight_kg: parsedWeight,
      sleep_hours: parsedSleep,
      energy,
      soreness,
      mood,
      trained,
      sessions: trained === 'yes' ? sessions : [],
      training_minutes: trained === 'yes' && parsedMinutes !== null ? Math.round(parsedMinutes) : null,
      effort: trained === 'yes' && parsedEffort !== null ? Math.round(parsedEffort) : null,
      pain_notes: painNotes.trim(),
      followed_plan: followedPlan,
      protein_range: proteinRange || null,
      water_range: waterRange || null,
      calories_eaten: parsedCalories !== null ? Math.round(parsedCalories) : null,
      food_spend: parsedSpend,
      study_hours: parsedStudy,
      job_hours: parsedJob,
      win: win.trim(),
      fix_tomorrow: fixTomorrow.trim(),
    });
    setSaving(false);

    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }

    setSavedText(t('dailyLog.saved'));
    await loadHistory();
  };

  const handleDelete = async (entry: DailyLogEntry) => {
    if (!window.confirm(t('dailyLog.deleteConfirm', { date: entry.date }))) return;
    setErrorText(null);
    const { error } = await deleteDailyLog(entry.id);
    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }
    setHistory((prev) => prev.filter((item) => item.id !== entry.id));
  };

  const formatDate = (isoDate: string) => {
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  };

  return (
    <section className="page page--narrow">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('dailyLog.title')}</h1>
          <p className="muted">{t('app.subtitle')}</p>
        </div>
      </div>

      {(!authConfigured || !userId) && (
        <article className="card card--info form-stack">
          <p>{authConfigured ? t('dailyLog.signInPrompt') : t('auth.setupNeededBody')}</p>
          <div>
            <Link to="/auth" className="button button--primary">
              {t('auth.login')} / {t('auth.signup')}
            </Link>
          </div>
        </article>
      )}

      <form className="card-stack" onSubmit={handleSubmit}>
        {/* Date, weight, sleep */}
        <article className="card form-stack">
          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('dailyLog.date')}</span>
              <input
                type="date"
                className="text-input"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('dailyLog.weight')}</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min={20}
                max={300}
                className="text-input"
                value={weightKg}
                onChange={(event) => setWeightKg(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('dailyLog.sleep')}</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.25"
                min={0}
                max={24}
                className="text-input"
                value={sleepHours}
                onChange={(event) => setSleepHours(event.target.value)}
              />
            </label>
          </div>

          <div className="form-grid">
            <RatingPills label={t('dailyLog.energy')} value={energy} onChange={setEnergy} />
            <RatingPills label={t('dailyLog.soreness')} value={soreness} onChange={setSoreness} />
            <RatingPills label={t('dailyLog.mood')} value={mood} onChange={setMood} />
          </div>
        </article>

        {/* Training */}
        <article className="card form-stack">
          <div className="form-field">
            <span className="field-label">{t('dailyLog.trained')}</span>
            <div className="segmented-control">
              {(['yes', 'rest', 'missed'] as TrainedStatus[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={
                    trained === status
                      ? 'segmented-control__btn segmented-control__btn--active'
                      : 'segmented-control__btn'
                  }
                  onClick={() => setTrained(status)}
                >
                  {status === 'yes'
                    ? t('dailyLog.trainedYes')
                    : status === 'rest'
                      ? t('dailyLog.trainedRest')
                      : t('dailyLog.trainedMissed')}
                </button>
              ))}
            </div>
          </div>

          {trained === 'yes' && (
            <>
              <div className="form-field">
                <span className="field-label">{t('dailyLog.sessionsLabel')}</span>
                <div className="chip-grid">
                  {sessionOptions.map((sessionKey) => {
                    const active = sessions.includes(sessionKey);
                    return (
                      <button
                        key={sessionKey}
                        type="button"
                        aria-pressed={active}
                        className={active ? 'chip chip--active' : 'chip'}
                        onClick={() => toggleSession(sessionKey)}
                      >
                        {t(`sessions.${sessionKey}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-grid">
                <label className="form-field">
                  <span className="field-label">{t('dailyLog.minutes')}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={720}
                    className="text-input"
                    value={trainingMinutes}
                    onChange={(event) => setTrainingMinutes(event.target.value)}
                  />
                </label>

                <label className="form-field">
                  <span className="field-label">{t('dailyLog.effort')}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10}
                    className="text-input"
                    value={effort}
                    onChange={(event) => setEffort(event.target.value)}
                  />
                </label>
              </div>
            </>
          )}

          <label className="form-field">
            <span className="field-label">{t('dailyLog.painNotes')}</span>
            <input
              type="text"
              className="text-input"
              value={painNotes}
              onChange={(event) => setPainNotes(event.target.value)}
            />
          </label>

          {painNotes.trim().length > 0 && (
            <div className="card card--warning" role="alert">
              <AlertTriangle size={20} aria-hidden="true" className="warning-icon" />
              <div className="warning-stack">
                <p>{t('safety.general')}</p>
                {modules.combatSports && <p>{t('safety.headInjury')}</p>}
              </div>
            </div>
          )}
        </article>

        {/* Nutrition & spend */}
        <article className="card form-stack">
          <div className="form-field">
            <span className="field-label">{t('dailyLog.followedPlan')}</span>
            <div className="segmented-control">
              <button
                type="button"
                className={
                  followedPlan === true
                    ? 'segmented-control__btn segmented-control__btn--active'
                    : 'segmented-control__btn'
                }
                onClick={() => setFollowedPlan(true)}
              >
                {t('common.yes')}
              </button>
              <button
                type="button"
                className={
                  followedPlan === false
                    ? 'segmented-control__btn segmented-control__btn--active'
                    : 'segmented-control__btn'
                }
                onClick={() => setFollowedPlan(false)}
              >
                {t('common.no')}
              </button>
            </div>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('dailyLog.protein')}</span>
              <select
                className="text-input"
                value={proteinRange}
                onChange={(event) => setProteinRange(event.target.value as ProteinRange | '')}
              >
                <option value="">{t('dailyLog.notSelected')}</option>
                {PROTEIN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {t(`proteinRanges.${opt}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="field-label">{t('dailyLog.water')}</span>
              <select
                className="text-input"
                value={waterRange}
                onChange={(event) => setWaterRange(event.target.value as WaterRange | '')}
              >
                <option value="">{t('dailyLog.notSelected')}</option>
                {WATER_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {t(`waterRanges.${opt}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="field-label">{t('dailyLog.calories')}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={15000}
                className="text-input"
                value={caloriesEaten}
                onChange={(event) => setCaloriesEaten(event.target.value)}
              />
            </label>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('dailyLog.foodSpend')}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={100000}
                step="1"
                className="text-input"
                value={foodSpend}
                onChange={(event) => setFoodSpend(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('dailyLog.studyHours')}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={24}
                step="0.5"
                className="text-input"
                value={studyHours}
                onChange={(event) => setStudyHours(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('dailyLog.jobHours')}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={24}
                step="0.5"
                className="text-input"
                value={jobHours}
                onChange={(event) => setJobHours(event.target.value)}
              />
            </label>
          </div>
        </article>

        {/* Reflection */}
        <article className="card form-stack">
          <label className="form-field">
            <span className="field-label">{t('dailyLog.win')}</span>
            <input
              type="text"
              className="text-input"
              value={win}
              onChange={(event) => setWin(event.target.value)}
            />
          </label>

          <label className="form-field">
            <span className="field-label">{t('dailyLog.fixTomorrow')}</span>
            <input
              type="text"
              className="text-input"
              value={fixTomorrow}
              onChange={(event) => setFixTomorrow(event.target.value)}
            />
          </label>

          {errorText && <p className="form-error">{errorText}</p>}
          {savedText && <p className="form-success">{savedText}</p>}

          <button
            type="submit"
            className="button button--primary"
            disabled={!authConfigured || !userId || saving}
          >
            {saving ? t('common.loading') : t('common.save')}
          </button>
        </article>
      </form>

      {/* Past entries */}
      {userId && authConfigured && (
        <section className="card form-stack">
          <h2 className="card-title">{t('dailyLog.historyTitle')}</h2>
          {loadingHistory ? (
            <p className="muted">{t('common.loading')}</p>
          ) : history.length === 0 ? (
            <p className="muted">{t('dailyLog.noHistory')}</p>
          ) : (
            <div className="history-list">
              {history.map((entry) => (
                <article key={entry.id} className="history-item">
                  <div className="history-item__body">
                    <strong>{formatDate(entry.date)}</strong>
                    <div className="muted history-item__meta">
                      {entry.weight_kg !== null && <span>{entry.weight_kg} kg</span>}
                      {entry.sleep_hours !== null && <span>{entry.sleep_hours} h</span>}
                      {entry.training_minutes !== null && <span>{entry.training_minutes} min</span>}
                      {entry.food_spend !== null && (
                        <span>{currencyFormatter.format(entry.food_spend)}</span>
                      )}
                    </div>
                    {entry.sessions.length > 0 && (
                      <div className="muted history-item__meta">
                        {entry.sessions.map((s) => t(`sessions.${s}`)).join(' • ')}
                      </div>
                    )}
                    {entry.win && <p className="history-item__note">{entry.win}</p>}
                  </div>

                  <div className="history-item__actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => populateForm(entry)}
                      aria-label={t('common.edit')}
                      title={t('common.edit')}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => handleDelete(entry)}
                      aria-label={t('common.delete')}
                      title={t('common.delete')}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </section>
  );
}

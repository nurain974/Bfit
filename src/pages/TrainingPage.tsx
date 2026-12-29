import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pause, Play, RotateCcw, Trash2, Trophy } from 'lucide-react';
import type { EnabledModules } from '../hooks/useModules';
import { getLocalTodayIso } from '../services/dailyLogs';
import {
  addWorkout,
  COMBAT_EXERCISES,
  computePersonalRecords,
  DAY_ORDER,
  deleteWorkout,
  EXERCISE_LIBRARY,
  fetchTrainingPlan,
  fetchWorkouts,
  findPreviousSession,
  saveTrainingPlan,
  SPLIT_TEMPLATES,
  type DayKey,
  type MuscleGroup,
  type SplitTemplateKey,
  type WeeklySchedule,
  type WorkoutEntry,
} from '../services/training';

interface TrainingPageProps {
  userId: string | null;
  authConfigured: boolean;
  modules: EnabledModules;
}

const TEMPLATE_OPTIONS: SplitTemplateKey[] = [
  'upper_lower',
  'ppl',
  'bro_split',
  'full_body',
  'custom',
];

const GENERAL_MUSCLES: MuscleGroup[] = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
  'cardio',
  'other',
];

const COMBAT_MUSCLES: MuscleGroup[] = ['boxing', 'wrestling', 'muayThai', 'bjj'];
const TIMER_PRESETS = [60, 90, 120, 180];

export function TrainingPage({ userId, authConfigured, modules }: TrainingPageProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'kn' ? 'kn-IN' : 'en-IN';

  // Training plan state (default: Upper / Lower 4 days)
  const [templateKey, setTemplateKey] = useState<SplitTemplateKey>('upper_lower');
  const [schedule, setSchedule] = useState<WeeklySchedule>(SPLIT_TEMPLATES.upper_lower);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planMessage, setPlanMessage] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  // Workouts state
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>([]);
  const [date, setDate] = useState(getLocalTodayIso());
  const [exerciseName, setExerciseName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('chest');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('10');
  const [weightKg, setWeightKg] = useState('0');
  const [notes, setNotes] = useState('');
  const [savingWorkout, setSavingWorkout] = useState(false);
  const [workoutMessage, setWorkoutMessage] = useState<string | null>(null);
  const [workoutError, setWorkoutError] = useState<string | null>(null);

  // Rest timer state
  const [timerPreset, setTimerPreset] = useState(90);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

  const library = useMemo(
    () => (modules.combatSports ? [...EXERCISE_LIBRARY, ...COMBAT_EXERCISES] : EXERCISE_LIBRARY),
    [modules.combatSports],
  );

  const muscleOptions = useMemo(
    () => (modules.combatSports ? [...GENERAL_MUSCLES, ...COMBAT_MUSCLES] : GENERAL_MUSCLES),
    [modules.combatSports],
  );

  const loadData = useCallback(async () => {
    if (!userId || !authConfigured) return;
    const [planRes, workoutsRes] = await Promise.all([fetchTrainingPlan(), fetchWorkouts(120)]);
    if (planRes.data) {
      setTemplateKey(planRes.data.template_key);
      setSchedule(planRes.data.weekly_schedule);
    }
    if (!workoutsRes.error) {
      setWorkouts(workoutsRes.data);
    }
  }, [userId, authConfigured]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  const previousSession = useMemo(
    () => findPreviousSession(workouts, exerciseName),
    [workouts, exerciseName],
  );

  const personalRecords = useMemo(() => computePersonalRecords(workouts), [workouts]);

  const handleSelectTemplate = (nextTemplate: SplitTemplateKey) => {
    setTemplateKey(nextTemplate);
    if (nextTemplate !== 'custom') {
      setSchedule(SPLIT_TEMPLATES[nextTemplate]);
    }
    setPlanMessage(null);
  };

  const handleDayChange = (day: DayKey, value: string) => {
    setTemplateKey('custom');
    setSchedule((prev) => ({ ...prev, [day]: value }));
    setPlanMessage(null);
  };

  const handleSavePlan = async () => {
    setPlanError(null);
    setPlanMessage(null);
    if (!userId || !authConfigured) {
      setPlanError(t('dailyLog.signInPrompt'));
      return;
    }
    setSavingPlan(true);
    const { error } = await saveTrainingPlan(userId, {
      template_key: templateKey,
      weekly_schedule: schedule,
    });
    setSavingPlan(false);
    if (error) {
      setPlanError(error.message || t('common.error'));
    } else {
      setPlanMessage(t('training.planSaved'));
    }
  };

  const handleLogWorkout = async (event: FormEvent) => {
    event.preventDefault();
    setWorkoutError(null);
    setWorkoutMessage(null);

    if (!userId || !authConfigured) {
      setWorkoutError(t('dailyLog.signInPrompt'));
      return;
    }

    const parsedSets = Number(sets);
    const parsedReps = Number(reps);
    const parsedWeight = Number(weightKg);

    if (
      !exerciseName.trim() ||
      parsedSets < 1 ||
      parsedReps < 1 ||
      parsedWeight < 0
    ) {
      setWorkoutError(t('dailyLog.validationError'));
      return;
    }

    setSavingWorkout(true);
    const { data, error } = await addWorkout(userId, {
      date,
      exercise_name: exerciseName.trim(),
      muscle_group: muscleGroup,
      sets: Math.round(parsedSets),
      reps: Math.round(parsedReps),
      weight_kg: parsedWeight,
      notes: notes.trim(),
    });
    setSavingWorkout(false);

    if (error || !data) {
      setWorkoutError(error?.message || t('common.error'));
      return;
    }

    setWorkouts((prev) => [data, ...prev]);
    setNotes('');
    setWorkoutMessage(t('training.workoutSaved'));
    setSecondsLeft(timerPreset);
    setTimerRunning(true);
  };

  const handleDeleteWorkout = async (entry: WorkoutEntry) => {
    if (!window.confirm(t('training.deleteConfirm', { exercise: entry.exercise_name }))) return;
    const { error } = await deleteWorkout(entry.id);
    if (!error) {
      setWorkouts((prev) => prev.filter((item) => item.id !== entry.id));
    }
  };

  const formatDate = (isoDate: string) => {
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(parsed);
  };

  const formatClock = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('training.title')}</h1>
          <p className="muted">{t(`splits.${templateKey}`)}</p>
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

      {/* Weekly Split Template & Schedule */}
      <article className="card form-stack">
        <div className="form-field">
          <span className="field-label">{t('training.templateLabel')}</span>
          <div className="segmented-control">
            {TEMPLATE_OPTIONS.map((key) => (
              <button
                key={key}
                type="button"
                className={
                  templateKey === key
                    ? 'segmented-control__btn segmented-control__btn--active'
                    : 'segmented-control__btn'
                }
                onClick={() => handleSelectTemplate(key)}
              >
                {t(`splits.${key}`)}
              </button>
            ))}
          </div>
        </div>

        <h2 className="card-title">{t('training.weeklySchedule')}</h2>
        <div className="schedule-grid">
          {DAY_ORDER.map((day) => (
            <label key={day} className="form-field">
              <span className="field-label">{t(`days.${day}`)}</span>
              <input
                type="text"
                className="text-input"
                value={schedule[day]}
                onChange={(event) => handleDayChange(day, event.target.value)}
              />
            </label>
          ))}
        </div>

        <p className="muted">{t('training.deloadReminder')}</p>

        {planError && <p className="form-error">{planError}</p>}
        {planMessage && <p className="form-success">{planMessage}</p>}

        <div>
          <button
            type="button"
            className="button button--primary"
            disabled={!authConfigured || !userId || savingPlan}
            onClick={handleSavePlan}
          >
            {savingPlan ? t('common.loading') : t('training.savePlan')}
          </button>
        </div>
      </article>

      {/* Workout Logger + Rest Timer */}
      <div className="two-col-grid">
        <form className="card form-stack" onSubmit={handleLogWorkout}>
          <h2 className="card-title">{t('training.loggerTitle')}</h2>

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
              <span className="field-label">{t('training.muscleGroupLabel')}</span>
              <select
                className="text-input"
                value={muscleGroup}
                onChange={(event) => setMuscleGroup(event.target.value as MuscleGroup)}
              >
                {muscleOptions.map((group) => (
                  <option key={group} value={group}>
                    {t(`sessions.${group}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="form-field">
            <span className="field-label">{t('training.exerciseLabel')}</span>
            <input
              type="text"
              className="text-input"
              placeholder={t('training.exercisePlaceholder')}
              required
              value={exerciseName}
              onChange={(event) => setExerciseName(event.target.value)}
            />
          </label>

          {previousSession && (
            <div className="card--inline-info">
              {t('training.previousSession', {
                sets: previousSession.sets,
                reps: previousSession.reps,
                weight: previousSession.weight_kg,
                date: formatDate(previousSession.date),
              })}
            </div>
          )}

          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('training.setsLabel')}</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                required
                className="text-input"
                value={sets}
                onChange={(event) => setSets(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('training.repsLabel')}</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={500}
                required
                className="text-input"
                value={reps}
                onChange={(event) => setReps(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('training.weightLabel')}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={1000}
                step="0.5"
                required
                className="text-input"
                value={weightKg}
                onChange={(event) => setWeightKg(event.target.value)}
              />
            </label>
          </div>

          <label className="form-field">
            <span className="field-label">{t('training.notesLabel')}</span>
            <input
              type="text"
              className="text-input"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>

          {workoutError && <p className="form-error">{workoutError}</p>}
          {workoutMessage && <p className="form-success">{workoutMessage}</p>}

          <button
            type="submit"
            className="button button--primary"
            disabled={!authConfigured || !userId || savingWorkout}
          >
            {savingWorkout ? t('common.loading') : t('training.logWorkout')}
          </button>
        </form>

        {/* Rest Timer + Exercise Library */}
        <div className="card-stack">
          <article className="card form-stack">
            <h2 className="card-title">{t('training.restTimerTitle')}</h2>
            <div className="timer-display" aria-live="polite">
              {formatClock(secondsLeft)}
            </div>
            {secondsLeft === 0 && <p className="form-success">{t('training.timerDone')}</p>}

            <div className="chip-grid">
              {TIMER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={timerPreset === preset ? 'chip chip--active' : 'chip'}
                  onClick={() => {
                    setTimerPreset(preset);
                    setSecondsLeft(preset);
                    setTimerRunning(false);
                  }}
                >
                  {preset}s
                </button>
              ))}
            </div>

            <div className="button-row">
              <button
                type="button"
                className="button button--primary"
                onClick={() => {
                  if (secondsLeft === 0) setSecondsLeft(timerPreset);
                  setTimerRunning((prev) => !prev);
                }}
              >
                {timerRunning ? <Pause size={16} /> : <Play size={16} />}
                <span>{timerRunning ? t('training.pauseTimer') : t('training.startTimer')}</span>
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(timerPreset);
                }}
              >
                <RotateCcw size={16} />
                <span>{t('training.resetTimer')}</span>
              </button>
            </div>
          </article>

          <article className="card form-stack">
            <h2 className="card-title">{t('training.libraryTitle')}</h2>
            <div className="chip-grid">
              {library.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  className="chip"
                  onClick={() => {
                    setExerciseName(item.name);
                    setMuscleGroup(item.muscleGroup);
                  }}
                >
                  {item.name}
                </button>
              ))}
            </div>
          </article>
        </div>
      </div>

      {/* Personal Records & Recent Workouts */}
      {userId && authConfigured && (
        <div className="two-col-grid">
          <article className="card form-stack">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Trophy size={18} aria-hidden="true" />
              <span>{t('training.prsTitle')}</span>
            </h2>
            {personalRecords.length === 0 ? (
              <p className="muted">{t('training.noWorkouts')}</p>
            ) : (
              <div className="history-list">
                {personalRecords.slice(0, 8).map((pr) => (
                  <div key={pr.id} className="history-item">
                    <div className="history-item__body">
                      <strong>{pr.exercise_name}</strong>
                      <span className="muted history-item__meta">
                        {pr.weight_kg} kg • {pr.sets} × {pr.reps} • {formatDate(pr.date)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="card form-stack">
            <h2 className="card-title">{t('training.recentWorkouts')}</h2>
            {workouts.length === 0 ? (
              <p className="muted">{t('training.noWorkouts')}</p>
            ) : (
              <div className="history-list">
                {workouts.slice(0, 12).map((entry) => (
                  <div key={entry.id} className="history-item">
                    <div className="history-item__body">
                      <strong>{entry.exercise_name}</strong>
                      <span className="muted history-item__meta">
                        {formatDate(entry.date)} • {entry.sets} × {entry.reps} @ {entry.weight_kg} kg
                      </span>
                      {entry.notes && <p className="history-item__note">{entry.notes}</p>}
                    </div>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => handleDeleteWorkout(entry)}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>
      )}
    </section>
  );
}

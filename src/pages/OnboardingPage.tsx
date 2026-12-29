import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import {
  calculateAge,
  type ExperienceLevel,
  type FitnessGoal,
  type OnboardingPayload,
} from '../hooks/useAuth';
import type { EnabledModules, OptionalModuleKey } from '../hooks/useModules';
import type { SupportedLanguage } from '../i18n';

interface OnboardingPageProps {
  isConfigured: boolean;
  isAuthenticated: boolean;
  modules: EnabledModules;
  onToggleModule: (key: OptionalModuleKey) => void;
  onSaveOnboarding: (payload: OnboardingPayload) => Promise<{ error: Error | null }>;
}

const GOALS: FitnessGoal[] = [
  'general_fitness',
  'muscle_gain',
  'get_stronger',
  'endurance',
  'fat_loss',
];

const LEVELS: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced'];

const MODULE_OPTIONS: { key: OptionalModuleKey; titleKey: string; descKey: string }[] = [
  { key: 'combatSports', titleKey: 'modules.combatSports', descKey: 'modules.combatSportsDesc' },
  { key: 'injuryLog', titleKey: 'modules.injuryLog', descKey: 'modules.injuryLogDesc' },
  {
    key: 'contentJourney',
    titleKey: 'modules.contentJourney',
    descKey: 'modules.contentJourneyDesc',
  },
];

export function OnboardingPage({
  isConfigured,
  isAuthenticated,
  modules,
  onToggleModule,
  onSaveOnboarding,
}: OnboardingPageProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const defaultTz = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
    [],
  );

  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [goalWeightKg, setGoalWeightKg] = useState('');
  const [isStudent, setIsStudent] = useState(false);
  const [parentContact, setParentContact] = useState('');
  const [guardianConfirmed, setGuardianConfirmed] = useState(false);
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>('general_fitness');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('beginner');
  const [reminderTime, setReminderTime] = useState('21:35');
  const [timezone, setTimezone] = useState(defaultTz);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [savedText, setSavedText] = useState<string | null>(null);

  const age = useMemo(() => calculateAge(dob), [dob]);
  const isMinor = age !== null && age < 18;

  // Hide fat_loss goal option for minors (under 18 safety rule).
  const availableGoals = isMinor ? GOALS.filter((g) => g !== 'fat_loss') : GOALS;
  const effectiveGoal: FitnessGoal =
    isMinor && fitnessGoal === 'fat_loss' ? 'general_fitness' : fitnessGoal;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorText(null);
    setSavedText(null);

    if (!privacyConsent) {
      setErrorText(t('onboarding.privacyConsent'));
      return;
    }

    if (isMinor && (!parentContact.trim() || !guardianConfirmed)) {
      setErrorText(t('onboarding.parentConsentTitle'));
      return;
    }

    const enabledModuleList = (Object.keys(modules) as OptionalModuleKey[]).filter(
      (key) => modules[key],
    );

    const payload: OnboardingPayload = {
      name,
      date_of_birth: dob,
      is_student: isStudent,
      height_cm: heightCm ? Number(heightCm) : null,
      start_weight_kg: weightKg ? Number(weightKg) : null,
      goal_weight_kg: !isMinor && goalWeightKg ? Number(goalWeightKg) : null,
      fitness_goal: effectiveGoal,
      experience_level: experienceLevel,
      language: (i18n.language.slice(0, 2) || 'en') as SupportedLanguage,
      timezone,
      enabled_modules: enabledModuleList,
      reminder_time: reminderTime,
      parent_contact: isMinor ? parentContact : undefined,
      guardian_confirmed: isMinor ? guardianConfirmed : undefined,
    };

    if (!isConfigured || !isAuthenticated) {
      setSavedText(t('auth.setupNeededTitle'));
      return;
    }

    setSubmitting(true);
    const { error } = await onSaveOnboarding(payload);
    setSubmitting(false);

    if (error) {
      setErrorText(error.message || t('common.error'));
      return;
    }

    setSavedText(t('onboarding.saved'));
    navigate('/', { replace: true });
  };

  return (
    <section className="page page--narrow">
      <div className="page-header">
        <div>
          <span className="pill">{t('app.subtitle')}</span>
          <h1 className="page-title">{t('onboarding.title')}</h1>
        </div>
        <LanguageSwitcher compact />
      </div>

      {(!isConfigured || !isAuthenticated) && (
        <article className="card card--warning" role="note">
          <AlertTriangle size={20} aria-hidden="true" className="warning-icon" />
          <div className="warning-stack">
            <strong>{t('auth.setupNeededTitle')}</strong>
            <p>{t('auth.setupNeededBody')}</p>
          </div>
        </article>
      )}

      <form className="card-stack" onSubmit={handleSubmit}>
        <article className="card form-stack">
          <label className="form-field">
            <span className="field-label">{t('onboarding.name')}</span>
            <input
              type="text"
              className="text-input"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>

          <label className="form-field">
            <span className="field-label">{t('onboarding.dob')}</span>
            <input
              type="date"
              className="text-input"
              required
              value={dob}
              onChange={(event) => setDob(event.target.value)}
            />
          </label>

          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('onboarding.height')}</span>
              <input
                type="number"
                className="text-input"
                min={50}
                max={260}
                step="0.1"
                value={heightCm}
                onChange={(event) => setHeightCm(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('onboarding.weight')}</span>
              <input
                type="number"
                className="text-input"
                min={20}
                max={300}
                step="0.1"
                value={weightKg}
                onChange={(event) => setWeightKg(event.target.value)}
              />
            </label>

            {!isMinor && (
              <label className="form-field">
                <span className="field-label">{t('onboarding.goalWeight')}</span>
                <input
                  type="number"
                  className="text-input"
                  min={20}
                  max={300}
                  step="0.1"
                  value={goalWeightKg}
                  onChange={(event) => setGoalWeightKg(event.target.value)}
                />
              </label>
            )}
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              className="module-row__checkbox"
              checked={isStudent}
              onChange={(event) => setIsStudent(event.target.checked)}
            />
            <span>{t('onboarding.studentQuestion')}</span>
          </label>
        </article>

        {/* Under-18 parental consent block */}
        {isMinor && (
          <article className="card card--warning form-stack" role="region" aria-label={t('onboarding.parentConsentTitle')}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <ShieldCheck size={22} aria-hidden="true" />
              <strong>{t('onboarding.parentConsentTitle')}</strong>
            </div>
            <p>{t('onboarding.parentConsentBody')}</p>
            <p>{t('onboarding.minorNote')}</p>

            <label className="form-field">
              <span className="field-label">{t('onboarding.parentContactLabel')}</span>
              <input
                type="text"
                className="text-input"
                required
                value={parentContact}
                onChange={(event) => setParentContact(event.target.value)}
              />
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                className="module-row__checkbox"
                checked={guardianConfirmed}
                onChange={(event) => setGuardianConfirmed(event.target.checked)}
              />
              <span>{t('onboarding.guardianConfirm')}</span>
            </label>
          </article>
        )}

        <article className="card form-stack">
          <div className="form-field">
            <span className="field-label">{t('onboarding.goalLabel')}</span>
            <div className="segmented-control">
              {availableGoals.map((goal) => (
                <button
                  key={goal}
                  type="button"
                  className={
                    effectiveGoal === goal
                      ? 'segmented-control__btn segmented-control__btn--active'
                      : 'segmented-control__btn'
                  }
                  onClick={() => setFitnessGoal(goal)}
                >
                  {t(`goals.${goal}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <span className="field-label">{t('onboarding.levelLabel')}</span>
            <div className="segmented-control">
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={
                    experienceLevel === level
                      ? 'segmented-control__btn segmented-control__btn--active'
                      : 'segmented-control__btn'
                  }
                  onClick={() => setExperienceLevel(level)}
                >
                  {t(`levels.${level}`)}
                </button>
              ))}
            </div>
          </div>
        </article>

        <article className="card">
          <h2 className="card-title">{t('modules.title')}</h2>
          <p className="muted" style={{ marginBottom: 14 }}>
            {t('modules.description')}
          </p>
          <div className="module-list">
            {MODULE_OPTIONS.map(({ key, titleKey, descKey }) => (
              <label key={key} className="module-row">
                <span className="module-row__text">
                  <span className="module-row__title">{t(titleKey)}</span>
                  <span className="module-row__desc">{t(descKey)}</span>
                </span>
                <input
                  type="checkbox"
                  className="module-row__checkbox"
                  checked={modules[key]}
                  onChange={() => onToggleModule(key)}
                />
              </label>
            ))}
          </div>
        </article>

        <article className="card form-stack">
          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('onboarding.reminderLabel')}</span>
              <input
                type="time"
                className="text-input"
                value={reminderTime}
                onChange={(event) => setReminderTime(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="field-label">{t('onboarding.timezoneLabel')}</span>
              <input
                type="text"
                className="text-input"
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
              />
            </label>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              className="module-row__checkbox"
              checked={privacyConsent}
              onChange={(event) => setPrivacyConsent(event.target.checked)}
            />
            <span>{t('onboarding.privacyConsent')}</span>
          </label>

          {errorText && <p className="form-error">{errorText}</p>}
          {savedText && <p className="form-success">{savedText}</p>}

          <button type="submit" className="button button--primary" disabled={submitting}>
            {submitting ? t('common.loading') : t('onboarding.completeButton')}
          </button>
        </article>
      </form>
    </section>
  );
}

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { getLocalTodayIso } from '../services/dailyLogs';
import { getCurrentMonthKey } from '../services/expenses';
import {
  computeWeeklyCutTarget,
  deleteRow,
  insertRow,
  updateRow,
  WEIGHT_CLASS_KG,
  type ContentIdeaEntry,
  type ContentIdeaStatus,
  type ContentMonthlyEntry,
  type ContentPlatform,
  type FightEntry,
  type FightResult,
  type InjuryLogEntry,
  type InjuryStatus,
  type SparringLogEntry,
  type WeightClassKey,
  type WeightCutPlanEntry,
} from '../services/journey';

interface ContentSectionProps {
  userId: string | null;
  disabled: boolean;
  monthly: ContentMonthlyEntry[];
  ideas: ContentIdeaEntry[];
  onRefresh: () => Promise<void>;
}

const PLATFORMS: ContentPlatform[] = ['youtube', 'instagram', 'other'];
const IDEA_STATUSES: ContentIdeaStatus[] = ['idea', 'shot', 'editing', 'posted'];

export function ContentJourneySection({
  userId,
  disabled,
  monthly,
  ideas,
  onRefresh,
}: ContentSectionProps) {
  const { t } = useTranslation();

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [platform, setPlatform] = useState<ContentPlatform>('instagram');
  const [followers, setFollowers] = useState('');
  const [views, setViews] = useState('');
  const [posts, setPosts] = useState('');
  const [bestPost, setBestPost] = useState('');
  const [whatWorked, setWhatWorked] = useState('');
  const [toImprove, setToImprove] = useState('');
  const [links, setLinks] = useState('');

  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaPlatform, setIdeaPlatform] = useState<ContentPlatform>('instagram');

  const handleSaveMonthly = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || disabled) return;
    await insertRow<ContentMonthlyEntry>('content_monthly', {
      user_id: userId,
      month,
      platform,
      followers: followers ? Number(followers) : null,
      total_views: views ? Number(views) : null,
      posts_published: posts ? Number(posts) : null,
      best_post: bestPost.trim(),
      what_worked: whatWorked.trim(),
      to_improve: toImprove.trim(),
      links: links.trim(),
      notes: '',
    });
    setBestPost('');
    setWhatWorked('');
    setToImprove('');
    setLinks('');
    await onRefresh();
  };

  const handleAddIdea = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || disabled || !ideaTitle.trim()) return;
    await insertRow<ContentIdeaEntry>('content_ideas', {
      user_id: userId,
      title: ideaTitle.trim(),
      platform: ideaPlatform,
      status: 'idea',
      notes: '',
    });
    setIdeaTitle('');
    await onRefresh();
  };

  return (
    <article className="card form-stack">
      <div>
        <h2 className="card-title">{t('content.title')}</h2>
        <p className="muted">{t('content.subtitle')}</p>
      </div>

      <form className="form-stack" onSubmit={handleSaveMonthly}>
        <h3 className="card-title">{t('content.monthlyTitle')}</h3>
        <div className="form-grid">
          <label className="form-field">
            <span className="field-label">{t('expenses.monthLabel')}</span>
            <input type="month" className="text-input" value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
          <label className="form-field">
            <span className="field-label">{t('content.platform')}</span>
            <select
              className="text-input"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as ContentPlatform)}
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span className="field-label">{t('content.followers')}</span>
            <input type="number" min={0} className="text-input" value={followers} onChange={(e) => setFollowers(e.target.value)} />
          </label>
          <label className="form-field">
            <span className="field-label">{t('content.views')}</span>
            <input type="number" min={0} className="text-input" value={views} onChange={(e) => setViews(e.target.value)} />
          </label>
          <label className="form-field">
            <span className="field-label">{t('content.posts')}</span>
            <input type="number" min={0} className="text-input" value={posts} onChange={(e) => setPosts(e.target.value)} />
          </label>
        </div>
        <div className="form-grid">
          <input type="text" className="text-input" placeholder={t('content.bestPost')} value={bestPost} onChange={(e) => setBestPost(e.target.value)} />
          <input type="text" className="text-input" placeholder={t('content.whatWorked')} value={whatWorked} onChange={(e) => setWhatWorked(e.target.value)} />
          <input type="text" className="text-input" placeholder={t('content.toImprove')} value={toImprove} onChange={(e) => setToImprove(e.target.value)} />
        </div>
        <input type="text" className="text-input" placeholder={t('content.links')} value={links} onChange={(e) => setLinks(e.target.value)} />
        <button type="submit" className="button button--primary" disabled={disabled}>
          {t('content.saveMonthly')}
        </button>
      </form>

      {monthly.length > 0 && (
        <div className="history-list">
          {monthly.map((m) => (
            <div key={m.id} className="history-item">
              <div className="history-item__body">
                <strong>
                  {m.month} • {m.platform}
                </strong>
                <span className="muted history-item__meta">
                  {m.followers !== null && <span>{t('content.followers')}: {m.followers}</span>}
                  {m.total_views !== null && <span>{t('content.views')}: {m.total_views}</span>}
                  {m.posts_published !== null && <span>{t('content.posts')}: {m.posts_published}</span>}
                </span>
                {m.best_post && <p className="history-item__note">{m.best_post}</p>}
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => void deleteRow('content_monthly', m.id).then(onRefresh)}
                aria-label={t('common.delete')}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="form-stack">
        <h3 className="card-title">{t('content.ideasTitle')}</h3>
        <form className="inline-form" onSubmit={handleAddIdea}>
          <input
            type="text"
            className="text-input"
            placeholder={t('content.ideaPlaceholder')}
            value={ideaTitle}
            onChange={(e) => setIdeaTitle(e.target.value)}
          />
          <select
            className="text-input"
            style={{ maxWidth: 160 }}
            value={ideaPlatform}
            onChange={(e) => setIdeaPlatform(e.target.value as ContentPlatform)}
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button type="submit" className="button button--secondary" disabled={disabled}>
            {t('content.addIdea')}
          </button>
        </form>

        <div className="history-list">
          {ideas.map((idea) => (
            <div key={idea.id} className="history-item">
              <div className="history-item__body">
                <strong>{idea.title}</strong>
                <span className="muted history-item__meta">{idea.platform}</span>
              </div>
              <div className="history-item__actions">
                <select
                  className="select-control"
                  value={idea.status}
                  onChange={(e) =>
                    void updateRow('content_ideas', idea.id, { status: e.target.value }).then(onRefresh)
                  }
                >
                  {IDEA_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t(`content.status.${st}`)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => void deleteRow('content_ideas', idea.id).then(onRefresh)}
                  aria-label={t('common.delete')}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

interface InjurySectionProps {
  userId: string | null;
  disabled: boolean;
  injuries: InjuryLogEntry[];
  onRefresh: () => Promise<void>;
}

export function InjuryLogSection({ userId, disabled, injuries, onRefresh }: InjurySectionProps) {
  const { t } = useTranslation();

  const [bodyPart, setBodyPart] = useState('');
  const [date, setDate] = useState(getLocalTodayIso());
  const [severity, setSeverity] = useState('2');
  const [cause, setCause] = useState('');
  const [recoveryNotes, setRecoveryNotes] = useState('');
  const [doctorVisit, setDoctorVisit] = useState(false);
  const [status, setStatus] = useState<InjuryStatus>('recovering');

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || disabled || !bodyPart.trim()) return;
    await insertRow<InjuryLogEntry>('injury_logs', {
      user_id: userId,
      body_part: bodyPart.trim(),
      date,
      severity: Number(severity),
      cause: cause.trim(),
      recovery_notes: recoveryNotes.trim(),
      doctor_visit: doctorVisit,
      status,
    });
    setBodyPart('');
    setCause('');
    setRecoveryNotes('');
    setDoctorVisit(false);
    await onRefresh();
  };

  return (
    <article className="card form-stack">
      <h2 className="card-title">{t('injury.title')}</h2>
      <div className="card card--warning" role="alert">
        <AlertTriangle size={20} className="warning-icon" />
        <p>{t('safety.headInjury')}</p>
      </div>

      <form className="form-stack" onSubmit={handleSave}>
        <div className="form-grid">
          <input type="text" className="text-input" placeholder={t('injury.bodyPart')} required value={bodyPart} onChange={(e) => setBodyPart(e.target.value)} />
          <input type="date" className="text-input" value={date} onChange={(e) => setDate(e.target.value)} />
          <input type="number" min={1} max={5} className="text-input" placeholder={t('injury.severity')} value={severity} onChange={(e) => setSeverity(e.target.value)} />
        </div>
        <div className="form-grid">
          <input type="text" className="text-input" placeholder={t('injury.cause')} value={cause} onChange={(e) => setCause(e.target.value)} />
          <input type="text" className="text-input" placeholder={t('injury.recoveryNotes')} value={recoveryNotes} onChange={(e) => setRecoveryNotes(e.target.value)} />
          <select className="text-input" value={status} onChange={(e) => setStatus(e.target.value as InjuryStatus)}>
            {(['recovering', 'healed', 'chronic'] as InjuryStatus[]).map((st) => (
              <option key={st} value={st}>
                {t(`injury.status.${st}`)}
              </option>
            ))}
          </select>
        </div>
        <label className="checkbox-row">
          <input type="checkbox" className="module-row__checkbox" checked={doctorVisit} onChange={(e) => setDoctorVisit(e.target.checked)} />
          <span>{t('injury.doctorVisit')}</span>
        </label>
        <button type="submit" className="button button--primary" disabled={disabled}>
          {t('injury.save')}
        </button>
      </form>

      <div className="history-list">
        {injuries.map((inj) => (
          <div key={inj.id} className="history-item">
            <div className="history-item__body">
              <strong>
                {inj.body_part} ({inj.severity}/5) — {t(`injury.status.${inj.status}`)}
              </strong>
              <span className="muted history-item__meta">
                <span>{inj.date}</span>
                {inj.cause && <span>{inj.cause}</span>}
              </span>
              {inj.recovery_notes && <p className="history-item__note">{inj.recovery_notes}</p>}
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => void deleteRow('injury_logs', inj.id).then(onRefresh)}
              aria-label={t('common.delete')}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
    </article>
  );
}

interface CombatSectionProps {
  userId: string | null;
  disabled: boolean;
  isMinor: boolean;
  sparring: SparringLogEntry[];
  weightCuts: WeightCutPlanEntry[];
  fights: FightEntry[];
  onRefresh: () => Promise<void>;
}

export function CombatSportsSection({
  userId,
  disabled,
  isMinor,
  sparring,
  weightCuts,
  fights,
  onRefresh,
}: CombatSectionProps) {
  const { t } = useTranslation();

  // Sparring
  const [sparringDate, setSparringDate] = useState(getLocalTodayIso());
  const [partner, setPartner] = useState('');
  const [rounds, setRounds] = useState('3');
  const [sparringType, setSparringType] = useState('light');
  const [wentWell, setWentWell] = useState('');
  const [toFix, setToFix] = useState('');

  // Weight-cut (18+ only)
  const [currentKg, setCurrentKg] = useState('');
  const [targetClass, setTargetClass] = useState<WeightClassKey>('featherweight');
  const [fightDate, setFightDate] = useState(getLocalTodayIso());

  // Fight record
  const [opponent, setOpponent] = useState('');
  const [eventName, setEventName] = useState('');
  const [fDate, setFDate] = useState(getLocalTodayIso());
  const [result, setResult] = useState<FightResult>('win');
  const [method, setMethod] = useState('');
  const [round, setRound] = useState('');

  const wins = fights.filter((f) => f.result === 'win').length;
  const losses = fights.filter((f) => f.result === 'loss').length;
  const draws = fights.filter((f) => f.result === 'draw').length;

  const handleSaveSparring = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || disabled) return;
    await insertRow<SparringLogEntry>('sparring_logs', {
      user_id: userId,
      date: sparringDate,
      partner_or_gym: partner.trim(),
      rounds: Number(rounds) || 1,
      sparring_type: sparringType.trim(),
      went_well: wentWell.trim(),
      to_fix: toFix.trim(),
      rating: null,
    });
    setPartner('');
    setWentWell('');
    setToFix('');
    await onRefresh();
  };

  const handleSaveWeightCut = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || disabled || isMinor || !currentKg) return;
    await insertRow<WeightCutPlanEntry>('weight_cut_plans', {
      user_id: userId,
      current_weight_kg: Number(currentKg),
      target_class: targetClass,
      fight_date: fightDate,
      notes: '',
    });
    await onRefresh();
  };

  const handleSaveFight = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || disabled || !opponent.trim()) return;
    await insertRow<FightEntry>('fights', {
      user_id: userId,
      opponent: opponent.trim(),
      event: eventName.trim(),
      date: fDate,
      weight_class: '',
      result,
      method: method.trim(),
      round: round ? Number(round) : null,
      notes: '',
    });
    setOpponent('');
    setEventName('');
    setMethod('');
    setRound('');
    await onRefresh();
  };

  return (
    <div className="card-stack">
      {/* Sparring log */}
      <article className="card form-stack">
        <h2 className="card-title">{t('combat.sparringTitle')}</h2>
        <form className="form-stack" onSubmit={handleSaveSparring}>
          <div className="form-grid">
            <input type="date" className="text-input" value={sparringDate} onChange={(e) => setSparringDate(e.target.value)} />
            <input type="text" className="text-input" placeholder={t('combat.partnerOrGym')} value={partner} onChange={(e) => setPartner(e.target.value)} />
            <input type="number" min={1} max={50} className="text-input" placeholder={t('combat.rounds')} value={rounds} onChange={(e) => setRounds(e.target.value)} />
          </div>
          <div className="form-grid">
            <input type="text" className="text-input" placeholder={t('combat.sparringType')} value={sparringType} onChange={(e) => setSparringType(e.target.value)} />
            <input type="text" className="text-input" placeholder={t('combat.wentWell')} value={wentWell} onChange={(e) => setWentWell(e.target.value)} />
            <input type="text" className="text-input" placeholder={t('combat.toFix')} value={toFix} onChange={(e) => setToFix(e.target.value)} />
          </div>
          <button type="submit" className="button button--primary" disabled={disabled}>
            {t('combat.saveSparring')}
          </button>
        </form>
        <div className="history-list">
          {sparring.map((s) => (
            <div key={s.id} className="history-item">
              <div className="history-item__body">
                <strong>
                  {s.date} • {s.rounds} {t('combat.rounds')} ({s.sparring_type})
                </strong>
                <span className="muted history-item__meta">{s.partner_or_gym}</span>
                {s.went_well && <p className="history-item__note">{s.went_well}</p>}
              </div>
              <button type="button" className="icon-button" onClick={() => void deleteRow('sparring_logs', s.id).then(onRefresh)} aria-label={t('common.delete')}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      </article>

      {/* Weight-cut planner (18+ ONLY) */}
      <article className="card form-stack">
        <h2 className="card-title">{t('combat.weightCutTitle')}</h2>
        {isMinor ? (
          <div className="card card--warning">
            <p>{t('combat.weightCutDisabled')}</p>
          </div>
        ) : (
          <>
            <p className="muted">{t('combat.weightCutSafety')}</p>
            <form className="form-grid" onSubmit={handleSaveWeightCut}>
              <input type="number" step="0.1" className="text-input" placeholder={t('combat.currentWeight')} required value={currentKg} onChange={(e) => setCurrentKg(e.target.value)} />
              <select className="text-input" value={targetClass} onChange={(e) => setTargetClass(e.target.value as WeightClassKey)}>
                {(Object.keys(WEIGHT_CLASS_KG) as WeightClassKey[]).map((key) => (
                  <option key={key} value={key}>
                    {t(`combat.classes.${key}`)}
                  </option>
                ))}
              </select>
              <input type="date" className="text-input" value={fightDate} onChange={(e) => setFightDate(e.target.value)} />
              <button type="submit" className="button button--primary" disabled={disabled}>
                {t('combat.savePlan')}
              </button>
            </form>
            {weightCuts.map((plan) => {
              const targetKg = WEIGHT_CLASS_KG[plan.target_class];
              const calc = computeWeeklyCutTarget(plan.current_weight_kg, targetKg, plan.fight_date);
              return (
                <div key={plan.id} className="history-item">
                  <div className="history-item__body">
                    <strong>{t(`combat.classes.${plan.target_class}`)} — {plan.fight_date}</strong>
                    <span className="muted">
                      {t('combat.weeklyTarget', {
                        diff: calc.diffKg,
                        weeks: calc.weeksLeft,
                        perWeek: calc.kgPerWeek,
                      })}
                    </span>
                  </div>
                  <button type="button" className="icon-button" onClick={() => void deleteRow('weight_cut_plans', plan.id).then(onRefresh)} aria-label={t('common.delete')}>
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </>
        )}
      </article>

      {/* Fight record */}
      <article className="card form-stack">
        <div className="page-header">
          <h2 className="card-title">{t('combat.fightsTitle')}</h2>
          <span className="pill">{t('combat.recordSummary', { wins, losses, draws })}</span>
        </div>
        <form className="form-stack" onSubmit={handleSaveFight}>
          <div className="form-grid">
            <input type="text" className="text-input" placeholder={t('combat.opponent')} required value={opponent} onChange={(e) => setOpponent(e.target.value)} />
            <input type="text" className="text-input" placeholder={t('combat.event')} value={eventName} onChange={(e) => setEventName(e.target.value)} />
            <input type="date" className="text-input" value={fDate} onChange={(e) => setFDate(e.target.value)} />
          </div>
          <div className="form-grid">
            <select className="text-input" value={result} onChange={(e) => setResult(e.target.value as FightResult)}>
              {(['win', 'loss', 'draw', 'nc'] as FightResult[]).map((res) => (
                <option key={res} value={res}>
                  {t(`combat.results.${res}`)}
                </option>
              ))}
            </select>
            <input type="text" className="text-input" placeholder={t('combat.method')} value={method} onChange={(e) => setMethod(e.target.value)} />
            <input type="number" min={1} max={12} className="text-input" placeholder={t('combat.round')} value={round} onChange={(e) => setRound(e.target.value)} />
          </div>
          <button type="submit" className="button button--primary" disabled={disabled}>
            {t('combat.saveFight')}
          </button>
        </form>
        <div className="history-list">
          {fights.map((f) => (
            <div key={f.id} className="history-item">
              <div className="history-item__body">
                <strong>
                  {t(`combat.results.${f.result}`)} vs {f.opponent}
                </strong>
                <span className="muted history-item__meta">
                  <span>{f.date}</span>
                  {f.event && <span>{f.event}</span>}
                  {f.method && <span>{f.method}</span>}
                  {f.round !== null && <span>R{f.round}</span>}
                </span>
              </div>
              <button type="button" className="icon-button" onClick={() => void deleteRow('fights', f.id).then(onRefresh)} aria-label={t('common.delete')}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}

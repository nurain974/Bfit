import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { FoodScanner } from '../components/FoodScanner';
import { fetchDailyLogs, getLocalTodayIso } from '../services/dailyLogs';
import {
  addMeal,
  COMMON_INDIAN_FOODS,
  DEFAULT_NUTRITION_TARGETS,
  deleteMeal,
  fetchMealsByDate,
  fetchNutritionTargets,
  saveNutritionTargets,
  sumMealTotals,
  type MealEntry,
  type NutritionTargets,
  type QuickFoodItem,
  type ScannedFoodResult,
} from '../services/nutrition';

interface NutritionPageProps {
  userId: string | null;
  authConfigured: boolean;
  isMinor: boolean;
}

export function NutritionPage({ userId, authConfigured, isMinor }: NutritionPageProps) {
  const { t, i18n } = useTranslation();

  const locale = i18n.language === 'hi' ? 'hi-IN' : i18n.language === 'kn' ? 'kn-IN' : 'en-IN';
  const inr = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }),
    [locale],
  );

  const [date, setDate] = useState(getLocalTodayIso());
  const [targets, setTargets] = useState<NutritionTargets>(DEFAULT_NUTRITION_TARGETS);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [trainingMinutes, setTrainingMinutes] = useState(0);

  const [mealName, setMealName] = useState('');
  const [calories, setCalories] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');
  const [costInr, setCostInr] = useState('');

  const [savingTargets, setSavingTargets] = useState(false);
  const [targetsMsg, setTargetsMsg] = useState<string | null>(null);
  const [savingMeal, setSavingMeal] = useState(false);
  const [mealMsg, setMealMsg] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!userId || !authConfigured) return;
    const [targetRes, mealsRes, logsRes] = await Promise.all([
      fetchNutritionTargets(),
      fetchMealsByDate(date),
      fetchDailyLogs(14),
    ]);
    if (targetRes.data) setTargets(targetRes.data);
    if (!mealsRes.error) setMeals(mealsRes.data);
    const todayLog = logsRes.data.find((entry) => entry.date === date);
    setTrainingMinutes(todayLog?.training_minutes ?? 0);
  }, [userId, authConfigured, date]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totals = useMemo(() => sumMealTotals(meals), [meals]);
  // Simple rough estimate: ~7 kcal burned per minute of workout logged.
  const estimatedBurned = Math.round(trainingMinutes * 7);

  const calPct = Math.min(100, Math.round((totals.calories / Math.max(1, targets.calories_target)) * 100));
  const carbsPct = Math.min(100, Math.round((totals.carbs_g / Math.max(1, targets.carbs_g_target)) * 100));
  const proteinPct = Math.min(100, Math.round((totals.protein_g / Math.max(1, targets.protein_g_target)) * 100));

  const handleSaveTargets = async (event: FormEvent) => {
    event.preventDefault();
    setErrorText(null);
    setTargetsMsg(null);
    if (!userId || !authConfigured) return;

    setSavingTargets(true);
    const { error } = await saveNutritionTargets(userId, targets);
    setSavingTargets(false);
    if (error) {
      setErrorText(error.message || t('common.error'));
    } else {
      setTargetsMsg(t('nutrition.targetsSaved'));
    }
  };

  const handleQuickAdd = async (item: QuickFoodItem) => {
    if (!userId || !authConfigured) return;
    setErrorText(null);
    setMealMsg(null);
    const { data, error } = await addMeal(userId, {
      date,
      name: item.name,
      calories: item.calories,
      protein_g: item.protein_g,
      carbs_g: item.carbs_g,
      fat_g: item.fat_g,
      cost_inr: item.cost_inr,
      source: 'quick_add',
      barcode: null,
    });
    if (error || !data) {
      setErrorText(error?.message || t('common.error'));
      return;
    }
    setMeals((prev) => [data, ...prev]);
    setMealMsg(t('nutrition.mealSaved'));
  };

  const handleAddScanned = async (item: ScannedFoodResult, multiplier: number) => {
    if (!userId || !authConfigured) return;
    setErrorText(null);
    setMealMsg(null);
    const { data, error } = await addMeal(userId, {
      date,
      name: item.brand ? `${item.name} (${item.brand})` : item.name,
      calories: Math.round(item.calories * multiplier),
      protein_g: Math.round(item.protein_g * multiplier * 10) / 10,
      carbs_g: Math.round(item.carbs_g * multiplier * 10) / 10,
      fat_g: Math.round(item.fat_g * multiplier * 10) / 10,
      cost_inr: 0,
      source: 'scanner',
      barcode: item.barcode ?? null,
    });
    if (error || !data) {
      setErrorText(error?.message || t('common.error'));
      return;
    }
    setMeals((prev) => [data, ...prev]);
    setMealMsg(t('nutrition.mealSaved'));
  };

  const handleManualAdd = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || !authConfigured || !mealName.trim()) return;
    setErrorText(null);
    setMealMsg(null);
    setSavingMeal(true);
    const { data, error } = await addMeal(userId, {
      date,
      name: mealName.trim(),
      calories: Math.max(0, Math.round(Number(calories) || 0)),
      protein_g: Math.max(0, Number(proteinG) || 0),
      carbs_g: Math.max(0, Number(carbsG) || 0),
      fat_g: Math.max(0, Number(fatG) || 0),
      cost_inr: Math.max(0, Number(costInr) || 0),
      source: 'manual',
      barcode: null,
    });
    setSavingMeal(false);
    if (error || !data) {
      setErrorText(error?.message || t('common.error'));
      return;
    }
    setMeals((prev) => [data, ...prev]);
    setMealName('');
    setCalories('');
    setProteinG('');
    setCarbsG('');
    setFatG('');
    setCostInr('');
    setMealMsg(t('nutrition.mealSaved'));
  };

  const handleDeleteMeal = async (meal: MealEntry) => {
    if (!window.confirm(t('nutrition.deleteConfirm', { name: meal.name }))) return;
    const { error } = await deleteMeal(meal.id);
    if (!error) {
      setMeals((prev) => prev.filter((item) => item.id !== meal.id));
    }
  };

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('nutrition.title')}</h1>
          <p className="muted">{t('app.subtitle')}</p>
        </div>
        <label className="form-field" style={{ maxWidth: 190 }}>
          <span className="field-label">{t('dailyLog.date')}</span>
          <input
            type="date"
            className="text-input"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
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

      {isMinor && (
        <article className="card card--warning" role="note">
          <p>{t('nutrition.minorNutritionNote')}</p>
        </article>
      )}

      {/* Daily Summary Cards */}
      <div className="metrics-grid">
        <article className="card metric-card">
          <span className="muted">{t('nutrition.summaryCalories')}</span>
          <strong className="metric-value">
            {totals.calories} / {targets.calories_target} kcal
          </strong>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${calPct}%` }} />
          </div>
        </article>

        <article className="card metric-card">
          <span className="muted">{t('nutrition.summaryCarbs')}</span>
          <strong className="metric-value">
            {totals.carbs_g} / {targets.carbs_g_target} g
          </strong>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${carbsPct}%` }} />
          </div>
        </article>

        <article className="card metric-card">
          <span className="muted">{t('nutrition.summaryProtein')}</span>
          <strong className="metric-value">
            {totals.protein_g} / {targets.protein_g_target} g
          </strong>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${proteinPct}%` }} />
          </div>
        </article>

        <article className="card metric-card">
          <span className="muted">{t('nutrition.summaryFat')}</span>
          <strong className="metric-value">{totals.fat_g} g</strong>
        </article>

        <article className="card metric-card">
          <span className="muted">{t('nutrition.summaryBurned')}</span>
          <strong className="metric-value">{estimatedBurned} kcal</strong>
        </article>

        <article className="card metric-card">
          <span className="muted">{t('nutrition.summarySpend')}</span>
          <strong className="metric-value">{inr.format(totals.cost_inr)}</strong>
        </article>
      </div>

      {/* Food & Carbs Scanner */}
      <FoodScanner disabled={!authConfigured || !userId} onAddFood={handleAddScanned} />

      {/* Common Indian Foods Quick Add */}
      <article className="card form-stack">
        <h2 className="card-title">{t('nutrition.quickFoodsTitle')}</h2>
        <div className="chip-grid">
          {COMMON_INDIAN_FOODS.map((food) => (
            <button
              key={food.name}
              type="button"
              className="chip"
              disabled={!authConfigured || !userId}
              onClick={() => handleQuickAdd(food)}
            >
              <Plus size={14} aria-hidden="true" style={{ marginRight: 4, verticalAlign: 'middle' }} />
              {food.name} • {food.carbs_g}g carbs • {inr.format(food.cost_inr)}
            </button>
          ))}
        </div>
      </article>

      <div className="two-col-grid">
        {/* Manual Meal Log */}
        <form className="card form-stack" onSubmit={handleManualAdd}>
          <h2 className="card-title">{t('nutrition.logMealTitle')}</h2>
          <label className="form-field">
            <span className="field-label">{t('nutrition.mealName')}</span>
            <input
              type="text"
              className="text-input"
              required
              value={mealName}
              onChange={(event) => setMealName(event.target.value)}
            />
          </label>
          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('nutrition.calories')}</span>
              <input
                type="number"
                min={0}
                className="text-input"
                value={calories}
                onChange={(event) => setCalories(event.target.value)}
              />
            </label>
            <label className="form-field">
              <span className="field-label">{t('nutrition.carbsG')}</span>
              <input
                type="number"
                min={0}
                step="0.1"
                className="text-input"
                value={carbsG}
                onChange={(event) => setCarbsG(event.target.value)}
              />
            </label>
            <label className="form-field">
              <span className="field-label">{t('nutrition.proteinG')}</span>
              <input
                type="number"
                min={0}
                step="0.1"
                className="text-input"
                value={proteinG}
                onChange={(event) => setProteinG(event.target.value)}
              />
            </label>
          </div>
          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('nutrition.fatG')}</span>
              <input
                type="number"
                min={0}
                step="0.1"
                className="text-input"
                value={fatG}
                onChange={(event) => setFatG(event.target.value)}
              />
            </label>
            <label className="form-field">
              <span className="field-label">{t('nutrition.costInr')}</span>
              <input
                type="number"
                min={0}
                step="1"
                className="text-input"
                value={costInr}
                onChange={(event) => setCostInr(event.target.value)}
              />
            </label>
          </div>

          {errorText && <p className="form-error">{errorText}</p>}
          {mealMsg && <p className="form-success">{mealMsg}</p>}

          <button
            type="submit"
            className="button button--primary"
            disabled={!authConfigured || !userId || savingMeal}
          >
            {savingMeal ? t('common.loading') : t('nutrition.addMeal')}
          </button>
        </form>

        {/* Daily Targets */}
        <form className="card form-stack" onSubmit={handleSaveTargets}>
          <h2 className="card-title">{t('nutrition.targetsTitle')}</h2>
          <div className="form-grid">
            <label className="form-field">
              <span className="field-label">{t('nutrition.caloriesTarget')}</span>
              <input
                type="number"
                min={800}
                max={8000}
                className="text-input"
                value={targets.calories_target}
                onChange={(event) =>
                  setTargets((prev) => ({
                    ...prev,
                    calories_target: Number(event.target.value) || 0,
                  }))
                }
              />
            </label>
            <label className="form-field">
              <span className="field-label">{t('nutrition.carbsTarget')}</span>
              <input
                type="number"
                min={20}
                max={1000}
                className="text-input"
                value={targets.carbs_g_target}
                onChange={(event) =>
                  setTargets((prev) => ({
                    ...prev,
                    carbs_g_target: Number(event.target.value) || 0,
                  }))
                }
              />
            </label>
            <label className="form-field">
              <span className="field-label">{t('nutrition.proteinTarget')}</span>
              <input
                type="number"
                min={20}
                max={400}
                className="text-input"
                value={targets.protein_g_target}
                onChange={(event) =>
                  setTargets((prev) => ({
                    ...prev,
                    protein_g_target: Number(event.target.value) || 0,
                  }))
                }
              />
            </label>
          </div>
          {targetsMsg && <p className="form-success">{targetsMsg}</p>}
          <button
            type="submit"
            className="button button--secondary"
            disabled={!authConfigured || !userId || savingTargets}
          >
            {savingTargets ? t('common.loading') : t('nutrition.saveTargets')}
          </button>
        </form>
      </div>

      {/* Logged meals list */}
      {userId && authConfigured && (
        <article className="card form-stack">
          <h2 className="card-title">{t('nutrition.todayMeals')}</h2>
          {meals.length === 0 ? (
            <p className="muted">{t('nutrition.noMeals')}</p>
          ) : (
            <div className="history-list">
              {meals.map((meal) => (
                <div key={meal.id} className="history-item">
                  <div className="history-item__body">
                    <strong>{meal.name}</strong>
                    <span className="muted history-item__meta">
                      <span>{meal.calories} kcal</span>
                      <span>
                        {t('nutrition.summaryCarbs')}: {meal.carbs_g} g
                      </span>
                      <span>
                        {t('nutrition.summaryProtein')}: {meal.protein_g} g
                      </span>
                      <span>
                        {t('nutrition.summaryFat')}: {meal.fat_g} g
                      </span>
                      {meal.cost_inr > 0 && <span>{inr.format(meal.cost_inr)}</span>}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => handleDeleteMeal(meal)}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
      )}
    </section>
  );
}

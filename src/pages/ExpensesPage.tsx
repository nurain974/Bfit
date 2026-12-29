import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { getLocalTodayIso } from '../services/dailyLogs';
import {
  addExpense,
  deleteExpense,
  EXPENSE_CATEGORIES,
  fetchBudgetsForMonth,
  fetchExpensesForMonth,
  getCurrentMonthKey,
  saveBudgetForMonth,
  type ExpenseCategory,
  type ExpenseEntry,
} from '../services/expenses';

interface ExpensesPageProps {
  userId: string | null;
  authConfigured: boolean;
}

type BudgetMap = Record<ExpenseCategory, number>;

const EMPTY_BUDGETS: BudgetMap = {
  food: 0,
  supplements: 0,
  gym: 0,
  gear: 0,
  health: 0,
  other: 0,
};

export function ExpensesPage({ userId, authConfigured }: ExpensesPageProps) {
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

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [budgets, setBudgets] = useState<BudgetMap>(EMPTY_BUDGETS);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);

  const [date, setDate] = useState(getLocalTodayIso());
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');

  const [savingBudgets, setSavingBudgets] = useState(false);
  const [budgetsMsg, setBudgetsMsg] = useState<string | null>(null);
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenseMsg, setExpenseMsg] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!userId || !authConfigured) return;
    const [budgetRes, expRes] = await Promise.all([
      fetchBudgetsForMonth(month),
      fetchExpensesForMonth(month),
    ]);
    if (!budgetRes.error) {
      const next = { ...EMPTY_BUDGETS };
      for (const b of budgetRes.data) {
        next[b.category] = b.budget_inr;
      }
      setBudgets(next);
    }
    if (!expRes.error) setExpenses(expRes.data);
  }, [userId, authConfigured, month]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const spentByCategory = useMemo(() => {
    const map: BudgetMap = { ...EMPTY_BUDGETS };
    for (const exp of expenses) {
      map[exp.category] += Number(exp.amount_inr || 0);
    }
    return map;
  }, [expenses]);

  const totalSpent = useMemo(
    () => expenses.reduce((sum, exp) => sum + exp.amount_inr, 0),
    [expenses],
  );
  const totalBudget = useMemo(
    () => EXPENSE_CATEGORIES.reduce((sum, cat) => sum + budgets[cat], 0),
    [budgets],
  );

  const handleSaveBudgets = async () => {
    if (!userId || !authConfigured) return;
    setErrorText(null);
    setBudgetsMsg(null);
    setSavingBudgets(true);
    const results = await Promise.all(
      EXPENSE_CATEGORIES.map((cat) => saveBudgetForMonth(userId, month, cat, budgets[cat])),
    );
    setSavingBudgets(false);
    const firstError = results.find((r) => r.error)?.error;
    if (firstError) {
      setErrorText(firstError.message || t('common.error'));
    } else {
      setBudgetsMsg(t('expenses.budgetsSaved'));
    }
  };

  const handleAddExpense = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId || !authConfigured) return;
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorText(t('dailyLog.validationError'));
      return;
    }

    setErrorText(null);
    setExpenseMsg(null);
    setSavingExpense(true);
    const { data, error } = await addExpense(userId, {
      date,
      category,
      description: description.trim(),
      amount_inr: parsedAmount,
    });
    setSavingExpense(false);

    if (error || !data) {
      setErrorText(error?.message || t('common.error'));
      return;
    }

    if (date.startsWith(month)) {
      setExpenses((prev) => [data, ...prev]);
    }
    setDescription('');
    setAmount('');
    setExpenseMsg(t('expenses.saved'));
  };

  const handleDelete = async (entry: ExpenseEntry) => {
    if (!window.confirm(t('expenses.deleteConfirm'))) return;
    const { error } = await deleteExpense(entry.id);
    if (!error) {
      setExpenses((prev) => prev.filter((item) => item.id !== entry.id));
    }
  };

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('expenses.title')}</h1>
          <p className="muted">
            {t('expenses.totalSpent')}: <strong>{inr.format(totalSpent)}</strong> /{' '}
            {inr.format(totalBudget)}
          </p>
        </div>
        <label className="form-field" style={{ maxWidth: 190 }}>
          <span className="field-label">{t('expenses.monthLabel')}</span>
          <input
            type="month"
            className="text-input"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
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

      <div className="two-col-grid">
        {/* Monthly Budgets */}
        <article className="card form-stack">
          <h2 className="card-title">{t('expenses.budgetTitle')}</h2>
          <div className="form-stack">
            {EXPENSE_CATEGORIES.map((cat) => {
              const spent = spentByCategory[cat];
              const budget = budgets[cat];
              const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
              return (
                <div key={cat} className="budget-row">
                  <div className="progress-label">
                    <span>{t(`budgetCategories.${cat}`)}</span>
                    <strong>
                      {inr.format(spent)} / {inr.format(budget)}
                    </strong>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <input
                    type="number"
                    min={0}
                    step="100"
                    className="text-input"
                    aria-label={t(`budgetCategories.${cat}`)}
                    value={budget || ''}
                    onChange={(event) =>
                      setBudgets((prev) => ({
                        ...prev,
                        [cat]: Math.max(0, Number(event.target.value) || 0),
                      }))
                    }
                  />
                </div>
              );
            })}
          </div>
          {budgetsMsg && <p className="form-success">{budgetsMsg}</p>}
          <button
            type="button"
            className="button button--secondary"
            disabled={!authConfigured || !userId || savingBudgets}
            onClick={handleSaveBudgets}
          >
            {savingBudgets ? t('common.loading') : t('expenses.saveBudgets')}
          </button>
        </article>

        {/* Add Expense */}
        <form className="card form-stack" onSubmit={handleAddExpense}>
          <h2 className="card-title">{t('expenses.addTitle')}</h2>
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
              <span className="field-label">{t('expenses.category')}</span>
              <select
                className="text-input"
                value={category}
                onChange={(event) => setCategory(event.target.value as ExpenseCategory)}
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`budgetCategories.${cat}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="form-field">
            <span className="field-label">{t('expenses.description')}</span>
            <input
              type="text"
              className="text-input"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label className="form-field">
            <span className="field-label">{t('expenses.amount')}</span>
            <input
              type="number"
              inputMode="decimal"
              min={1}
              step="1"
              required
              className="text-input"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          {errorText && <p className="form-error">{errorText}</p>}
          {expenseMsg && <p className="form-success">{expenseMsg}</p>}
          <button
            type="submit"
            className="button button--primary"
            disabled={!authConfigured || !userId || savingExpense}
          >
            {savingExpense ? t('common.loading') : t('expenses.addButton')}
          </button>
        </form>
      </div>

      {/* Expense List */}
      {userId && authConfigured && (
        <article className="card form-stack">
          <h2 className="card-title">{t('expenses.listTitle')}</h2>
          {expenses.length === 0 ? (
            <p className="muted">{t('expenses.empty')}</p>
          ) : (
            <div className="history-list">
              {expenses.map((exp) => (
                <div key={exp.id} className="history-item">
                  <div className="history-item__body">
                    <strong>
                      {exp.description || t(`budgetCategories.${exp.category}`)} —{' '}
                      {inr.format(exp.amount_inr)}
                    </strong>
                    <span className="muted history-item__meta">
                      <span>{exp.date}</span>
                      <span>{t(`budgetCategories.${exp.category}`)}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => handleDelete(exp)}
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

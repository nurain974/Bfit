import { supabase } from './supabase';

export type ExpenseCategory = 'food' | 'supplements' | 'gym' | 'gear' | 'health' | 'other';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'food',
  'supplements',
  'gym',
  'gear',
  'health',
  'other',
];

export interface MonthlyBudget {
  category: ExpenseCategory;
  budget_inr: number;
}

export interface ExpenseEntry {
  id: string;
  user_id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount_inr: number;
  created_at: string;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export async function fetchBudgetsForMonth(month: string): Promise<{
  data: MonthlyBudget[];
  error: Error | null;
}> {
  if (!supabase) return { data: [], error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase
    .from('monthly_budgets')
    .select('category, budget_inr')
    .eq('month', month);
  if (error) return { data: [], error };
  return {
    data: (data ?? []).map((row) => ({
      category: row.category as ExpenseCategory,
      budget_inr: Number(row.budget_inr || 0),
    })),
    error: null,
  };
}

export async function saveBudgetForMonth(
  userId: string,
  month: string,
  category: ExpenseCategory,
  budgetInr: number,
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from('monthly_budgets').upsert(
    {
      user_id: userId,
      month,
      category,
      budget_inr: budgetInr,
    },
    { onConflict: 'user_id,month,category' },
  );
  return { error: error ?? null };
}

export async function fetchExpensesForMonth(month: string): Promise<{
  data: ExpenseEntry[];
  error: Error | null;
}> {
  if (!supabase) return { data: [], error: new Error('Supabase is not configured.') };
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  const startDate = `${month}-01`;
  const lastDay = new Date(year, monthNum, 0).getDate();
  const endDate = `${month}-${String(lastDay).padStart(2, '0')}`;

  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) return { data: [], error };
  return {
    data: (data ?? []).map((row) => ({
      ...(row as ExpenseEntry),
      amount_inr: Number(row.amount_inr || 0),
    })),
    error: null,
  };
}

export async function addExpense(
  userId: string,
  entry: Omit<ExpenseEntry, 'id' | 'user_id' | 'created_at'>,
): Promise<{ data: ExpenseEntry | null; error: Error | null }> {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase
    .from('expenses')
    .insert({ user_id: userId, ...entry })
    .select()
    .single();
  if (error) return { data: null, error };
  return {
    data: { ...(data as ExpenseEntry), amount_inr: Number(data.amount_inr || 0) },
    error: null,
  };
}

export async function deleteExpense(id: string): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  return { error: error ?? null };
}

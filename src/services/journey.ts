import { supabase } from './supabase';

export interface MilestoneEntry {
  id: string;
  user_id: string;
  title: string;
  target_date: string | null;
  completed: boolean;
  notes: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  date: string;
  title: string;
  body: string;
  tags: string[];
}

export interface HealthCheckupEntry {
  id: string;
  user_id: string;
  date: string;
  title: string;
  cost_inr: number;
  notes: string;
}

export type ContentPlatform = 'youtube' | 'instagram' | 'other';
export type ContentIdeaStatus = 'idea' | 'shot' | 'editing' | 'posted';

export interface ContentMonthlyEntry {
  id: string;
  user_id: string;
  month: string;
  platform: ContentPlatform;
  followers: number | null;
  total_views: number | null;
  posts_published: number | null;
  best_post: string;
  what_worked: string;
  to_improve: string;
  links: string;
  notes: string;
}

export interface ContentIdeaEntry {
  id: string;
  user_id: string;
  title: string;
  platform: ContentPlatform;
  status: ContentIdeaStatus;
  notes: string;
}

export type InjuryStatus = 'recovering' | 'healed' | 'chronic';

export interface InjuryLogEntry {
  id: string;
  user_id: string;
  body_part: string;
  date: string;
  severity: number;
  cause: string;
  recovery_notes: string;
  doctor_visit: boolean;
  status: InjuryStatus;
}

export interface SparringLogEntry {
  id: string;
  user_id: string;
  date: string;
  partner_or_gym: string;
  rounds: number;
  sparring_type: string;
  went_well: string;
  to_fix: string;
  rating: number | null;
}

export type WeightClassKey = 'flyweight' | 'bantamweight' | 'featherweight' | 'lightweight';

export const WEIGHT_CLASS_KG: Record<WeightClassKey, number> = {
  flyweight: 56.7,
  bantamweight: 61.2,
  featherweight: 65.8,
  lightweight: 70.3,
};

export interface WeightCutPlanEntry {
  id: string;
  user_id: string;
  current_weight_kg: number;
  target_class: WeightClassKey;
  fight_date: string;
  notes: string;
}

export type FightResult = 'win' | 'loss' | 'draw' | 'nc';

export interface FightEntry {
  id: string;
  user_id: string;
  opponent: string;
  event: string;
  date: string;
  weight_class: string;
  result: FightResult;
  method: string;
  round: number | null;
  notes: string;
}

// Generic table helpers to keep Phase 7 concise and readable.
export async function listRows<T>(table: string, orderCol = 'created_at'): Promise<T[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .order(orderCol, { ascending: false });
  if (error) return [];
  return (data ?? []) as T[];
}

export async function insertRow<T>(
  table: string,
  payload: Record<string, unknown>,
): Promise<{ data: T | null; error: Error | null }> {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase.from(table).insert(payload).select().single();
  if (error) return { data: null, error };
  return { data: data as T, error: null };
}

export async function updateRow(
  table: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from(table).update(patch).eq('id', id);
  return { error: error ?? null };
}

export async function deleteRow(table: string, id: string): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from(table).delete().eq('id', id);
  return { error: error ?? null };
}

// Computes gradual weekly weight change needed to reach a fight weight class safely.
export function computeWeeklyCutTarget(currentKg: number, targetKg: number, fightDate: string) {
  const diff = Math.round((currentKg - targetKg) * 10) / 10;
  const now = new Date();
  const target = new Date(`${fightDate}T00:00:00`);
  const weeks = Math.max(0.5, (target.getTime() - now.getTime()) / (7 * 24 * 60 * 60 * 1000));
  const perWeek = Math.round((diff / weeks) * 100) / 100;
  return { diffKg: diff, weeksLeft: Math.round(weeks * 10) / 10, kgPerWeek: perWeek };
}

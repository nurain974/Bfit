import { supabase } from './supabase';

export type TrainedStatus = 'yes' | 'rest' | 'missed';
export type ProteinRange = 'low' | 'medium' | 'high' | 'target_hit';
export type WaterRange = 'under_1l' | '1_to_2l' | '2_to_3l' | 'over_3l';

export interface DailyLogEntry {
  id: string;
  user_id: string;
  date: string;
  weight_kg: number | null;
  sleep_hours: number | null;
  energy: number | null;
  soreness: number | null;
  mood: number | null;
  trained: TrainedStatus;
  sessions: string[];
  training_minutes: number | null;
  effort: number | null;
  pain_notes: string;
  followed_plan: boolean | null;
  protein_range: ProteinRange | null;
  water_range: WaterRange | null;
  calories_eaten: number | null;
  food_spend: number | null;
  study_hours: number | null;
  job_hours: number | null;
  win: string;
  fix_tomorrow: string;
}

export type DailyLogInput = Omit<DailyLogEntry, 'id' | 'user_id'>;

export function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function fetchDailyLogs(limit = 60): Promise<{
  data: DailyLogEntry[];
  error: Error | null;
}> {
  if (!supabase) {
    return { data: [], error: new Error('Supabase is not configured.') };
  }

  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .order('date', { ascending: false })
    .limit(limit);

  if (error) {
    return { data: [], error };
  }

  return { data: (data ?? []) as DailyLogEntry[], error: null };
}

export async function upsertDailyLog(
  userId: string,
  input: DailyLogInput,
): Promise<{ data: DailyLogEntry | null; error: Error | null }> {
  if (!supabase) {
    return { data: null, error: new Error('Supabase is not configured.') };
  }

  const { data, error } = await supabase
    .from('daily_logs')
    .upsert(
      {
        user_id: userId,
        ...input,
      },
      { onConflict: 'user_id,date' },
    )
    .select()
    .single();

  if (error) {
    return { data: null, error };
  }

  return { data: data as DailyLogEntry, error: null };
}

export async function deleteDailyLog(id: string): Promise<{ error: Error | null }> {
  if (!supabase) {
    return { error: new Error('Supabase is not configured.') };
  }

  const { error } = await supabase.from('daily_logs').delete().eq('id', id);
  return { error: error ?? null };
}

// Calculates consecutive logged days ending today (or yesterday if not logged yet today).
export function computeLoggingStreak(logs: DailyLogEntry[]): number {
  if (logs.length === 0) return 0;

  const dates = new Set(logs.map((entry) => entry.date));
  const cursor = new Date();
  const todayIso = getLocalTodayIso();

  if (!dates.has(todayIso)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (true) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, '0');
    const day = String(cursor.getDate()).padStart(2, '0');
    const key = `${year}-${month}-${day}`;
    if (!dates.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

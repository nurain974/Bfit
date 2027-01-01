import { supabase } from './supabase';
import type { RecapSnapshot } from '../utils/recapMath';

export interface SavedRecap {
  id: string;
  user_id: string;
  month: string;
  snapshot: RecapSnapshot;
  created_at: string;
}

export async function fetchSavedRecaps(): Promise<SavedRecap[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('recaps')
    .select('*')
    .order('month', { ascending: false });
  return (data ?? []) as SavedRecap[];
}

export async function saveRecapSnapshot(
  userId: string,
  month: string,
  snapshot: RecapSnapshot,
): Promise<{ data: SavedRecap | null; error: Error | null }> {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase
    .from('recaps')
    .insert({ user_id: userId, month, snapshot })
    .select()
    .single();
  if (error) return { data: null, error };
  return { data: data as SavedRecap, error: null };
}

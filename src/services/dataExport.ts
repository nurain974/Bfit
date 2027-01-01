import { supabase } from './supabase';

const EXPORT_TABLES = [
  'profiles',
  'daily_logs',
  'training_plans',
  'workouts',
  'nutrition_targets',
  'meals',
  'monthly_budgets',
  'expenses',
  'milestones',
  'journal',
  'health_checkups',
  'content_monthly',
  'content_ideas',
  'injury_logs',
  'sparring_logs',
  'weight_cut_plans',
  'fights',
  'recaps',
];

// Exports all of the signed-in user's own rows as a downloadable JSON file.
// Always allowed even when a subscription is expired (read-only mode).
export async function exportAllUserData(): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };

  const dump: Record<string, unknown> = {
    app: 'Bfit',
    exported_at: new Date().toISOString(),
    data: {},
  };

  const dataBucket: Record<string, unknown> = {};
  for (const table of EXPORT_TABLES) {
    const { data, error } = await supabase.from(table).select('*');
    if (!error && data) {
      dataBucket[table] = data;
    }
  }
  dump.data = dataBucket;

  const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bfit-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);

  return { error: null };
}

// Restores daily_logs from an exported Bfit JSON backup into the signed-in user's account.
export async function importUserData(
  userId: string,
  file: File,
): Promise<{ importedCount: number; error: Error | null }> {
  if (!supabase) return { importedCount: 0, error: new Error('Supabase is not configured.') };

  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as { data?: { daily_logs?: Record<string, unknown>[] } };
    const dailyLogs = parsed?.data?.daily_logs ?? [];
    if (!Array.isArray(dailyLogs) || dailyLogs.length === 0) {
      return { importedCount: 0, error: new Error('No daily_logs found in backup file.') };
    }

    const sanitized = dailyLogs.map((row) => {
      const { id: _id, created_at: _c, updated_at: _u, ...rest } = row;
      return { ...rest, user_id: userId };
    });

    const { error } = await supabase
      .from('daily_logs')
      .upsert(sanitized, { onConflict: 'user_id,date' });

    if (error) return { importedCount: 0, error };
    return { importedCount: sanitized.length, error: null };
  } catch {
    return { importedCount: 0, error: new Error('Invalid JSON backup file.') };
  }
}

import { supabase } from './supabase';

export type SplitTemplateKey = 'upper_lower' | 'ppl' | 'bro_split' | 'full_body' | 'custom';
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'cardio'
  | 'boxing'
  | 'wrestling'
  | 'muayThai'
  | 'bjj'
  | 'other';

export type WeeklySchedule = Record<DayKey, string>;

export interface TrainingPlan {
  template_key: SplitTemplateKey;
  weekly_schedule: WeeklySchedule;
}

export interface WorkoutEntry {
  id: string;
  user_id: string;
  date: string;
  exercise_name: string;
  muscle_group: MuscleGroup;
  sets: number;
  reps: number;
  weight_kg: number;
  notes: string;
  created_at: string;
}

export interface ExerciseLibraryItem {
  name: string;
  muscleGroup: MuscleGroup;
}

export const DAY_ORDER: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

// Pre-built starter schedules; Upper / Lower (4 days) is the default.
export const SPLIT_TEMPLATES: Record<Exclude<SplitTemplateKey, 'custom'>, WeeklySchedule> = {
  upper_lower: {
    mon: 'Upper body',
    tue: 'Lower body',
    wed: 'Rest / Walk',
    thu: 'Upper body',
    fri: 'Lower body',
    sat: 'Cardio / Core',
    sun: 'Rest',
  },
  ppl: {
    mon: 'Push (Chest, Shoulders, Triceps)',
    tue: 'Pull (Back, Biceps)',
    wed: 'Legs',
    thu: 'Push (Chest, Shoulders, Triceps)',
    fri: 'Pull (Back, Biceps)',
    sat: 'Legs',
    sun: 'Rest',
  },
  bro_split: {
    mon: 'Chest + Triceps',
    tue: 'Back + Biceps',
    wed: 'Rest / Walk',
    thu: 'Legs',
    fri: 'Shoulders + Core',
    sat: 'Cardio / Light work',
    sun: 'Rest',
  },
  full_body: {
    mon: 'Full body A',
    tue: 'Rest',
    wed: 'Full body B',
    thu: 'Rest',
    fri: 'Full body C',
    sat: 'Walk / Yoga',
    sun: 'Rest',
  },
};

export const EXERCISE_LIBRARY: ExerciseLibraryItem[] = [
  { name: 'Barbell Bench Press', muscleGroup: 'chest' },
  { name: 'Incline Dumbbell Press', muscleGroup: 'chest' },
  { name: 'Push-ups', muscleGroup: 'chest' },
  { name: 'Lat Pulldown', muscleGroup: 'back' },
  { name: 'Barbell Row', muscleGroup: 'back' },
  { name: 'Pull-ups', muscleGroup: 'back' },
  { name: 'Barbell Squat', muscleGroup: 'legs' },
  { name: 'Romanian Deadlift', muscleGroup: 'legs' },
  { name: 'Walking Lunges', muscleGroup: 'legs' },
  { name: 'Overhead Press', muscleGroup: 'shoulders' },
  { name: 'Lateral Raises', muscleGroup: 'shoulders' },
  { name: 'Dumbbell Bicep Curl', muscleGroup: 'arms' },
  { name: 'Tricep Rope Pushdown', muscleGroup: 'arms' },
  { name: 'Plank', muscleGroup: 'core' },
  { name: 'Hanging Knee Raise', muscleGroup: 'core' },
  { name: 'Treadmill / Brisk Walk', muscleGroup: 'cardio' },
];

export const COMBAT_EXERCISES: ExerciseLibraryItem[] = [
  { name: 'Shadow Boxing', muscleGroup: 'boxing' },
  { name: 'Heavy Bag Rounds', muscleGroup: 'boxing' },
  { name: 'Wrestling Takedown Drills', muscleGroup: 'wrestling' },
  { name: 'Muay Thai Pad Work', muscleGroup: 'muayThai' },
  { name: 'BJJ Positional Sparring', muscleGroup: 'bjj' },
];

export function getTodayDayKey(): DayKey {
  const jsDay = new Date().getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const map: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[jsDay];
}

export async function fetchTrainingPlan(): Promise<{
  data: TrainingPlan | null;
  error: Error | null;
}> {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase.from('training_plans').select('*').maybeSingle();
  if (error) return { data: null, error };
  if (!data) return { data: null, error: null };
  return {
    data: {
      template_key: data.template_key as SplitTemplateKey,
      weekly_schedule: {
        ...SPLIT_TEMPLATES.upper_lower,
        ...(data.weekly_schedule as Partial<WeeklySchedule>),
      },
    },
    error: null,
  };
}

export async function saveTrainingPlan(
  userId: string,
  plan: TrainingPlan,
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from('training_plans').upsert({
    user_id: userId,
    template_key: plan.template_key,
    weekly_schedule: plan.weekly_schedule,
  });
  return { error: error ?? null };
}

export async function fetchWorkouts(limit = 100): Promise<{
  data: WorkoutEntry[];
  error: Error | null;
}> {
  if (!supabase) return { data: [], error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase
    .from('workouts')
    .select('*')
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return { data: [], error };
  return { data: (data ?? []) as WorkoutEntry[], error: null };
}

export async function addWorkout(
  userId: string,
  entry: Omit<WorkoutEntry, 'id' | 'user_id' | 'created_at'>,
): Promise<{ data: WorkoutEntry | null; error: Error | null }> {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase
    .from('workouts')
    .insert({ user_id: userId, ...entry })
    .select()
    .single();
  if (error) return { data: null, error };
  return { data: data as WorkoutEntry, error: null };
}

export async function deleteWorkout(id: string): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from('workouts').delete().eq('id', id);
  return { error: error ?? null };
}

// Finds the most recent logged entry for a given exercise (progressive overload helper).
export function findPreviousSession(
  workouts: WorkoutEntry[],
  exerciseName: string,
): WorkoutEntry | null {
  const target = exerciseName.trim().toLowerCase();
  if (!target) return null;
  return workouts.find((w) => w.exercise_name.trim().toLowerCase() === target) ?? null;
}

// Computes personal records (heaviest weight lifted per exercise).
export function computePersonalRecords(workouts: WorkoutEntry[]): WorkoutEntry[] {
  const bestByExercise = new Map<string, WorkoutEntry>();
  for (const w of workouts) {
    const key = w.exercise_name.trim().toLowerCase();
    const existing = bestByExercise.get(key);
    if (!existing || w.weight_kg > existing.weight_kg) {
      bestByExercise.set(key, w);
    }
  }
  return [...bestByExercise.values()].sort((a, b) => b.weight_kg - a.weight_kg);
}

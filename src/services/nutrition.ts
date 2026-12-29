import { supabase } from './supabase';

export interface NutritionTargets {
  calories_target: number;
  protein_g_target: number;
  carbs_g_target: number;
}

export type MealSource = 'manual' | 'quick_add' | 'scanner';

export interface MealEntry {
  id: string;
  user_id: string;
  date: string;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  cost_inr: number;
  source: MealSource;
  barcode: string | null;
  created_at: string;
}

export interface QuickFoodItem {
  name: string;
  serving: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  cost_inr: number;
}

export interface ScannedFoodResult {
  name: string;
  brand?: string;
  barcode?: string;
  servingLabel: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export const DEFAULT_NUTRITION_TARGETS: NutritionTargets = {
  calories_target: 2200,
  protein_g_target: 100,
  carbs_g_target: 250,
};

// Common Indian everyday foods with approximate nutrition and typical cost (INR).
export const COMMON_INDIAN_FOODS: QuickFoodItem[] = [
  { name: '2 Whole Eggs (boiled)', serving: '2 eggs', calories: 145, protein_g: 12.6, carbs_g: 1.1, fat_g: 10, cost_inr: 16 },
  { name: 'Dal (1 bowl)', serving: '150 g', calories: 180, protein_g: 9, carbs_g: 27, fat_g: 4, cost_inr: 20 },
  { name: 'Cooked Rice (1 bowl)', serving: '150 g', calories: 195, protein_g: 4, carbs_g: 43, fat_g: 0.4, cost_inr: 15 },
  { name: '2 Chapati / Roti', serving: '2 rotis', calories: 200, protein_g: 6, carbs_g: 36, fat_g: 3.5, cost_inr: 15 },
  { name: 'Paneer (100 g)', serving: '100 g', calories: 265, protein_g: 18, carbs_g: 3.5, fat_g: 20, cost_inr: 45 },
  { name: 'Chicken Breast (100 g cooked)', serving: '100 g', calories: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, cost_inr: 40 },
  { name: '2 Idli + Sambar', serving: '2 idli', calories: 190, protein_g: 6, carbs_g: 36, fat_g: 2, cost_inr: 35 },
  { name: 'Plain Dosa', serving: '1 dosa', calories: 170, protein_g: 4, carbs_g: 30, fat_g: 4, cost_inr: 45 },
  { name: 'Poha (1 plate)', serving: '1 plate', calories: 250, protein_g: 5, carbs_g: 44, fat_g: 6, cost_inr: 30 },
  { name: 'Oats (50 g dry)', serving: '50 g', calories: 190, protein_g: 6.5, carbs_g: 33, fat_g: 3.5, cost_inr: 18 },
  { name: 'Banana (1 medium)', serving: '1 banana', calories: 105, protein_g: 1.3, carbs_g: 27, fat_g: 0.4, cost_inr: 8 },
  { name: 'Curd / Dahi (1 bowl)', serving: '150 g', calories: 95, protein_g: 5, carbs_g: 7, fat_g: 5, cost_inr: 18 },
  { name: 'Sprouts (1 bowl)', serving: '100 g', calories: 110, protein_g: 8, carbs_g: 19, fat_g: 0.5, cost_inr: 15 },
  { name: 'Whey Protein (1 scoop)', serving: '30 g', calories: 120, protein_g: 24, carbs_g: 2.5, fat_g: 1.5, cost_inr: 70 },
];

// Parses a numeric nutriment field safely from Open Food Facts JSON.
function num(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : 0;
}

interface OffProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  nutriments?: Record<string, unknown>;
}

function mapOffProduct(product: OffProduct): ScannedFoodResult | null {
  const name = product.product_name?.trim();
  if (!name) return null;
  const n = product.nutriments ?? {};
  return {
    name,
    brand: product.brands?.trim() || undefined,
    barcode: product.code || undefined,
    servingLabel: '100 g',
    calories: Math.round(num(n['energy-kcal_100g'] ?? n['energy-kcal'])),
    protein_g: num(n.proteins_100g ?? n.proteins),
    carbs_g: num(n.carbohydrates_100g ?? n.carbohydrates),
    fat_g: num(n.fat_100g ?? n.fat),
  };
}

// Free public barcode lookup via Open Food Facts (no API key required).
export async function lookupFoodByBarcode(barcode: string): Promise<{
  data: ScannedFoodResult | null;
  error: Error | null;
}> {
  const clean = barcode.replace(/\D/g, '');
  if (!clean) return { data: null, error: new Error('Invalid barcode.') };

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`,
    );
    if (!res.ok) return { data: null, error: new Error('Product lookup failed.') };
    const json = (await res.json()) as { status?: number; product?: OffProduct };
    if (json.status !== 1 || !json.product) {
      return { data: null, error: null };
    }
    return { data: mapOffProduct(json.product), error: null };
  } catch {
    return { data: null, error: new Error('Could not reach Open Food Facts.') };
  }
}

// Free public food search via Open Food Facts (no API key required).
export async function searchFoodsOnline(query: string): Promise<{
  data: ScannedFoodResult[];
  error: Error | null;
}> {
  const q = query.trim();
  if (!q) return { data: [], error: null };

  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      q,
    )}&search_simple=1&action=process&json=1&page_size=6&fields=code,product_name,brands,nutriments`;
    const res = await fetch(url);
    if (!res.ok) return { data: [], error: new Error('Search failed.') };
    const json = (await res.json()) as { products?: OffProduct[] };
    const results = (json.products ?? [])
      .map(mapOffProduct)
      .filter((item): item is ScannedFoodResult => item !== null);
    return { data: results, error: null };
  } catch {
    return { data: [], error: new Error('Could not reach Open Food Facts.') };
  }
}

export async function fetchNutritionTargets(): Promise<{
  data: NutritionTargets | null;
  error: Error | null;
}> {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase.from('nutrition_targets').select('*').maybeSingle();
  if (error) return { data: null, error };
  if (!data) return { data: null, error: null };
  return {
    data: {
      calories_target: data.calories_target,
      protein_g_target: data.protein_g_target,
      carbs_g_target: data.carbs_g_target,
    },
    error: null,
  };
}

export async function saveNutritionTargets(
  userId: string,
  targets: NutritionTargets,
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from('nutrition_targets').upsert({
    user_id: userId,
    ...targets,
  });
  return { error: error ?? null };
}

export async function fetchMealsByDate(date: string): Promise<{
  data: MealEntry[];
  error: Error | null;
}> {
  if (!supabase) return { data: [], error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase
    .from('meals')
    .select('*')
    .eq('date', date)
    .order('created_at', { ascending: false });
  if (error) return { data: [], error };
  return { data: (data ?? []) as MealEntry[], error: null };
}

export async function addMeal(
  userId: string,
  meal: Omit<MealEntry, 'id' | 'user_id' | 'created_at'>,
): Promise<{ data: MealEntry | null; error: Error | null }> {
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase
    .from('meals')
    .insert({ user_id: userId, ...meal })
    .select()
    .single();
  if (error) return { data: null, error };
  return { data: data as MealEntry, error: null };
}

export async function deleteMeal(id: string): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from('meals').delete().eq('id', id);
  return { error: error ?? null };
}

export function sumMealTotals(meals: MealEntry[]) {
  return meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + Number(meal.calories || 0),
      protein_g: Math.round((acc.protein_g + Number(meal.protein_g || 0)) * 10) / 10,
      carbs_g: Math.round((acc.carbs_g + Number(meal.carbs_g || 0)) * 10) / 10,
      fat_g: Math.round((acc.fat_g + Number(meal.fat_g || 0)) * 10) / 10,
      cost_inr: Math.round((acc.cost_inr + Number(meal.cost_inr || 0)) * 100) / 100,
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, cost_inr: 0 },
  );
}

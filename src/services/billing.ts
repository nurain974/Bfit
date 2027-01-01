import { calculateAge } from '../hooks/useAuth';
import { supabase } from './supabase';

export type SubscriptionPlan = 'standard' | 'student';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'expired';

export interface SubscriptionRecord {
  id: string;
  user_id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  trial_ends_at: string;
  grace_period_ends_at: string | null;
  current_period_end: string | null;
  razorpay_subscription_id: string | null;
  college_email: string | null;
  student_id_path: string | null;
  student_verified: boolean;
  canceled_at: string | null;
}

export interface PaymentRecord {
  id: string;
  razorpay_payment_id: string;
  amount_inr: number;
  gst_inr: number;
  total_inr: number;
  status: 'captured' | 'failed' | 'refunded';
  paid_at: string;
  invoice_url: string | null;
}

// Configurable GST rate (default 18% — confirm the exact rate with your CA before launch).
export const GST_RATE = Number(import.meta.env.VITE_GST_RATE ?? 0.18);
export const STANDARD_PRICE_INR = 199;
export const STUDENT_PRICE_INR = 99;

export function calculateGstBreakdown(baseInr: number) {
  const gstInr = Math.round(baseInr * GST_RATE * 100) / 100;
  const totalInr = Math.round((baseInr + gstInr) * 100) / 100;
  return { baseInr, gstInr, totalInr, gstPercent: Math.round(GST_RATE * 100) };
}

export function isEligibleForStudentPlan(dob: string | null, isStudent: boolean): boolean {
  if (!isStudent || !dob) return false;
  const age = calculateAge(dob);
  return age !== null && age < 20;
}

export function daysRemaining(isoDate: string | null): number {
  if (!isoDate) return 0;
  const ms = new Date(isoDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

export async function fetchSubscription(): Promise<SubscriptionRecord | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('subscriptions').select('*').maybeSingle();
  return (data as SubscriptionRecord) ?? null;
}

export async function fetchPayments(): Promise<PaymentRecord[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('payments')
    .select('*')
    .order('paid_at', { ascending: false });
  return (data ?? []) as PaymentRecord[];
}

export async function startRazorpayTrialMandate(): Promise<{
  shortUrl: string | null;
  error: Error | null;
}> {
  if (!supabase) return { shortUrl: null, error: new Error('Supabase is not configured.') };
  const { data, error } = await supabase.functions.invoke('create-subscription');
  if (error) return { shortUrl: null, error };
  return { shortUrl: (data as { short_url?: string })?.short_url ?? null, error: null };
}

export async function uploadStudentIdFile(
  userId: string,
  file: File,
): Promise<{ path: string | null; error: Error | null }> {
  if (!supabase) return { path: null, error: new Error('Supabase is not configured.') };
  const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
  const path = `${userId}/student-id-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from('student-ids')
    .upload(path, file, { upsert: true });
  if (error) return { path: null, error };
  return { path, error: null };
}

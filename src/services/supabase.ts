import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// True only when both public env vars are configured in .env.local / Vercel.
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Create a single shared Supabase client when configured; otherwise keep it null
// so the UI can still render cleanly with a setup notice instead of crashing.
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

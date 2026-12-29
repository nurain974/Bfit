import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import type { SupportedLanguage } from '../i18n';
import type { ThemePreference } from './useTheme';

export type FitnessGoal =
  | 'fat_loss'
  | 'muscle_gain'
  | 'get_stronger'
  | 'general_fitness'
  | 'endurance';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface UserProfile {
  id: string;
  name: string;
  date_of_birth: string | null;
  is_student: boolean;
  height_cm: number | null;
  start_weight_kg: number | null;
  goal_weight_kg: number | null;
  fitness_goal: FitnessGoal | null;
  experience_level: ExperienceLevel | null;
  language: SupportedLanguage;
  timezone: string;
  theme: ThemePreference;
  enabled_modules: string[];
  reminder_time: string;
  is_minor: boolean;
  onboarding_completed: boolean;
  consent_version: string | null;
  consent_accepted_at: string | null;
}

export interface OnboardingPayload {
  name: string;
  date_of_birth: string;
  is_student: boolean;
  height_cm: number | null;
  start_weight_kg: number | null;
  goal_weight_kg: number | null;
  fitness_goal: FitnessGoal;
  experience_level: ExperienceLevel;
  language: SupportedLanguage;
  timezone: string;
  enabled_modules: string[];
  reminder_time: string;
  parent_contact?: string;
  guardian_confirmed?: boolean;
}

const CONSENT_VERSION = '2026-12-v1';

// Helper to calculate age in full years from YYYY-MM-DD.
export function calculateAge(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age;
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      setProfile(data as UserProfile);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        void loadProfile(data.session.user.id);
      }
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signUpWithEmail = async (email: string, password: string) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    return supabase.auth.signUp({ email, password });
  };

  const signInWithEmail = async (email: string, password: string) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    return supabase.auth.signInWithPassword({ email, password });
  };

  const resetPassword = async (email: string) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    return supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth`,
    });
  };

  const sendPhoneOtp = async (phone: string) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    return supabase.auth.signInWithOtp({ phone });
  };

  const verifyPhoneOtp = async (phone: string, token: string) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    return supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
  };

  const saveOnboarding = async (payload: OnboardingPayload) => {
    if (!supabase || !user) return { error: new Error('You must be signed in.') };

    const age = calculateAge(payload.date_of_birth);
    const isMinor = age !== null && age < 18;
    const safeGoal: FitnessGoal =
      isMinor && payload.fitness_goal === 'fat_loss'
        ? 'general_fitness'
        : payload.fitness_goal;

    const nowIso = new Date().toISOString();

    const { error: profileError } = await supabase.from('profiles').upsert({
      id: user.id,
      name: payload.name.trim(),
      date_of_birth: payload.date_of_birth,
      is_student: payload.is_student,
      height_cm: payload.height_cm,
      start_weight_kg: payload.start_weight_kg,
      goal_weight_kg: isMinor ? null : payload.goal_weight_kg,
      fitness_goal: safeGoal,
      experience_level: payload.experience_level,
      language: payload.language,
      timezone: payload.timezone,
      enabled_modules: payload.enabled_modules,
      reminder_time: payload.reminder_time,
      is_minor: isMinor,
      onboarding_completed: true,
      consent_version: CONSENT_VERSION,
      consent_accepted_at: nowIso,
    });

    if (profileError) {
      return { error: profileError };
    }

    if (isMinor && payload.parent_contact && payload.guardian_confirmed) {
      const { error: consentError } = await supabase.from('parental_consents').insert({
        child_user_id: user.id,
        parent_contact: payload.parent_contact.trim(),
        guardian_confirmed: true,
        consent_version: CONSENT_VERSION,
      });
      if (consentError) {
        return { error: consentError };
      }
    }

    await loadProfile(user.id);
    return { error: null };
  };

  const deleteAccount = async () => {
    if (!supabase || !session) return { error: new Error('You must be signed in.') };
    const { error } = await supabase.functions.invoke('delete-account');
    if (error) return { error };
    await supabase.auth.signOut();
    return { error: null };
  };

  return {
    isConfigured: isSupabaseConfigured,
    session,
    user,
    profile,
    loading,
    signUpWithEmail,
    signInWithEmail,
    resetPassword,
    sendPhoneOtp,
    verifyPhoneOtp,
    signOut,
    saveOnboarding,
    deleteAccount,
    refreshProfile: () => (user ? loadProfile(user.id) : Promise.resolve()),
  };
}

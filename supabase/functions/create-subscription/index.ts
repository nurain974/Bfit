// Supabase Edge Function: create-subscription
// Server-side Razorpay Subscription creator (30-day free trial, UPI AutoPay ready).
// Computes plan eligibility strictly from profiles (DOB + is_student) — NEVER trusts the client.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function computeAge(dob: string | null): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const keyId = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
    const standardPlanId = Deno.env.get('RAZORPAY_PLAN_STANDARD_ID') ?? '';
    const studentPlanId = Deno.env.get('RAZORPAY_PLAN_STUDENT_ID') ?? '';

    if (!keyId || !keySecret || !standardPlanId || !studentPlanId) {
      return new Response(JSON.stringify({ error: 'Razorpay environment variables not set.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile } = await admin
      .from('profiles')
      .select('date_of_birth, is_student')
      .eq('id', user.id)
      .maybeSingle();

    const age = computeAge(profile?.date_of_birth ?? null);
    const isStudentEligible = Boolean(profile?.is_student) && age !== null && age < 20;
    const plan = isStudentEligible ? 'student' : 'standard';
    const planId = isStudentEligible ? studentPlanId : standardPlanId;

    // First charge starts after 30-day free trial.
    const trialEndsUnix = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;

    const rzpAuth = btoa(`${keyId}:${keySecret}`);
    const rzpRes = await fetch('https://api.razorpay.com/v1/subscriptions', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${rzpAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        plan_id: planId,
        total_count: 120,
        start_at: trialEndsUnix,
        notes: { user_id: user.id, plan },
      }),
    });

    const rzpData = await rzpRes.json();
    if (!rzpRes.ok) {
      return new Response(JSON.stringify({ error: 'Razorpay subscription creation failed' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await admin.from('subscriptions').upsert({
      user_id: user.id,
      plan,
      status: 'trialing',
      trial_ends_at: new Date(trialEndsUnix * 1000).toISOString(),
      razorpay_subscription_id: rzpData.id,
    });

    return new Response(
      JSON.stringify({
        subscription_id: rzpData.id,
        short_url: rzpData.short_url,
        plan,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Unexpected error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// Supabase Edge Function: razorpay-webhook
// Verifies X-Razorpay-Signature (HMAC-SHA256) on the server BEFORE updating subscription state.
// Never store card or UPI details and never log raw webhook secrets.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const GST_RATE = Number(Deno.env.get('GST_RATE') ?? '0.18');

async function verifySignature(body: string, signature: string, secret: string): Promise<boolean> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  const expectedHex = [...new Uint8Array(sigBuf)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return expectedHex.length === signature.length && expectedHex === signature;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? '';
  const signature = req.headers.get('X-Razorpay-Signature') ?? '';
  const rawBody = await req.text();

  if (!secret || !signature || !(await verifySignature(rawBody, signature, secret))) {
    return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const payload = JSON.parse(rawBody);
  const event: string = payload.event ?? '';
  const subEntity = payload.payload?.subscription?.entity;
  const payEntity = payload.payload?.payment?.entity;

  if (!subEntity?.id) {
    return new Response(JSON.stringify({ ok: true, ignored: true }), { status: 200 });
  }

  const rzpSubId: string = subEntity.id;
  const { data: subRow } = await admin
    .from('subscriptions')
    .select('user_id, plan')
    .eq('razorpay_subscription_id', rzpSubId)
    .maybeSingle();

  if (!subRow) {
    return new Response(JSON.stringify({ ok: true, unknown_subscription: true }), { status: 200 });
  }

  if (event === 'subscription.activated' || event === 'subscription.charged') {
    const periodEnd = subEntity.current_end
      ? new Date(subEntity.current_end * 1000).toISOString()
      : null;

    await admin
      .from('subscriptions')
      .update({
        status: 'active',
        current_period_end: periodEnd,
        grace_period_ends_at: null,
      })
      .eq('razorpay_subscription_id', rzpSubId);

    if (payEntity?.id) {
      const totalInr = Number(payEntity.amount ?? 0) / 100;
      const baseInr = Math.round((totalInr / (1 + GST_RATE)) * 100) / 100;
      const gstInr = Math.round((totalInr - baseInr) * 100) / 100;

      await admin.from('payments').upsert(
        {
          user_id: subRow.user_id,
          razorpay_payment_id: payEntity.id,
          amount_inr: baseInr,
          gst_inr: gstInr,
          total_inr: totalInr,
          status: 'captured',
          paid_at: new Date().toISOString(),
        },
        { onConflict: 'razorpay_payment_id' },
      );
    }
  } else if (event === 'subscription.pending' || event === 'subscription.halted') {
    // Give a 7-day grace period after a failed payment before switching to read-only.
    const graceEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await admin
      .from('subscriptions')
      .update({ status: 'past_due', grace_period_ends_at: graceEnd })
      .eq('razorpay_subscription_id', rzpSubId);
  } else if (event === 'subscription.cancelled') {
    await admin
      .from('subscriptions')
      .update({ status: 'canceled', canceled_at: new Date().toISOString() })
      .eq('razorpay_subscription_id', rzpSubId);
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});

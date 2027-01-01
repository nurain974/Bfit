import { supabase } from './supabase';

export interface NotificationSettings {
  daily_reminder: boolean;
  monthly_recap: boolean;
  content_reminder: boolean;
  billing_reminders: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  daily_reminder: true,
  monthly_recap: true,
  content_reminder: false,
  billing_reminders: true,
};

export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function isIosDevice(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  if (!supabase) return DEFAULT_NOTIFICATION_SETTINGS;
  const { data } = await supabase.from('notification_settings').select('*').maybeSingle();
  if (!data) return DEFAULT_NOTIFICATION_SETTINGS;
  return {
    daily_reminder: Boolean(data.daily_reminder),
    monthly_recap: Boolean(data.monthly_recap),
    content_reminder: Boolean(data.content_reminder),
    billing_reminders: Boolean(data.billing_reminders),
  };
}

export async function saveNotificationSettings(
  userId: string,
  settings: NotificationSettings,
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('Supabase is not configured.') };
  const { error } = await supabase.from('notification_settings').upsert({
    user_id: userId,
    ...settings,
  });
  return { error: error ?? null };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

export async function enableWebPush(userId: string): Promise<{ error: Error | null }> {
  if (!isPushSupported()) return { error: new Error('Push notifications are not supported on this device/browser.') };

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  if (!vapidPublicKey) {
    return { error: new Error('VITE_VAPID_PUBLIC_KEY is not configured yet.') };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { error: new Error('Notification permission was blocked or dismissed.') };
  }

  const reg = await registerServiceWorker();
  if (!reg) return { error: new Error('Could not register service worker.') };

  const subscription = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
  });

  if (!supabase) return { error: new Error('Supabase is not configured.') };

  const json = subscription.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: subscription.endpoint,
      keys: json.keys ?? {},
      device: navigator.userAgent.slice(0, 120),
    },
    { onConflict: 'user_id,endpoint' },
  );

  return { error: error ?? null };
}

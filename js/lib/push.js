/* ويب بوش حقيقي — بيتفعّل لما يبقى فيه سيرفر.
   الفلاج ده مقفول دلوقتي: مفيش سيرفر منشور، فالتطبيق بيكمل على التذكير المحلي. */
import { upcoming } from './notify.js?v=54';

export const PUSH = {
  enabled: false,          // ← بيتحوّل true يوم ما السيرفر يبقى شغال
  endpoint: '',            // مثال: 'https://siraj-push.example.workers.dev'
  publicKey: '',           // المفتاح العام VAPID (base64url) — مش سر
};

function urlB64ToBytes(base64) {
  const s = String(base64).replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function pushConfigured() {
  return Boolean(PUSH.enabled && PUSH.endpoint && PUSH.publicKey);
}

export function pushSupported() {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

async function ensureSubscription() {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlB64ToBytes(PUSH.publicKey),
    });
  }
  return sub;
}

/* بيبعت للسيرفر: اشتراك الجهاز + التذكيرات الجاهزة للأيام الجاية */
export async function syncPush(days = 7) {
  if (!pushConfigured() || !pushSupported()) return false;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    const sub = await ensureSubscription();
    const items = await upcoming(days);
    const res = await fetch(`${PUSH.endpoint.replace(/\/+$/, '')}/subscribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sub: sub.toJSON(), items }),
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

export async function unsubscribePush() {
  if (!pushSupported()) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return true;
    if (pushConfigured()) {
      await fetch(`${PUSH.endpoint.replace(/\/+$/, '')}/unsubscribe`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => {});
    }
    await sub.unsubscribe();
    return true;
  } catch (e) {
    return false;
  }
}

export function bootPush() {
  if (!pushConfigured()) return;
  syncPush().catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncPush().catch(() => {});
  });
}

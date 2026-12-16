/* ويب بوش: الكود كامل، بس مفيش سيرفر بيبعت.
   اتأكدنا ١٦ ديسمبر ٢٠٢٦ على المشروع نفسه:
   - جدول push_subscriptions مش موجود أصلًا (POST بيرجع 404 PGRST205)
   - الدالة siraj-push مش منشورة (functions/v1/siraj-push بيرجع 404 NOT_FOUND)
   فكل اشتراك كان بيتبعت في الفاضي، و«آية الصبح» مكانتوش بتيجي من السيرفر.
   والفلاج مقفول لحد ما يتعملوا: الجدول + الدالة + كرون كل ربع ساعة + أسرار VAPID
   (الخطوات في server/push/README.md). التذكيرات المحلية شغالة عادي من غير ده. */
export const PUSH = {
  enabled: false,
  supabaseUrl: 'https://eszjrjtitrmkbjjkdntg.supabase.co',
  anonKey: 'sb_publishable_Fliw91X0sveYlmgnVEzwzg_vUNqh_t9',
  table: 'push_subscriptions',
  publicKey: 'BOxf0fQqzDh0_8tKiZT9Qw_OFy04gk4BDqZ_8lpVxpjpQJW1ZBXiROz8d5HLtpJtoewqR0VHyxS84gj-QHuIXx0',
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
  return Boolean(PUSH.enabled && PUSH.supabaseUrl && PUSH.publicKey);
}

export function pushSupported() {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

function tz() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo'; }
  catch (e) { return 'Africa/Cairo'; }
}

function hm(at) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(at || ''));
  return { hour: m ? Number(m[1]) : 7, minute: m ? Number(m[2]) : 0 };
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

async function saveRow(sub, at, enabled) {
  const j = sub.toJSON();
  const { hour, minute } = hm(at);
  const body = {
    endpoint: j.endpoint,
    p256dh: (j.keys && j.keys.p256dh) || '',
    auth: (j.keys && j.keys.auth) || '',
    tz: tz(),
    hour,
    minute,
    enabled: Boolean(enabled),
    ua: String(navigator.userAgent || '').slice(0, 180),
  };
  const res = await fetch(`${PUSH.supabaseUrl}/rest/v1/${PUSH.table}`, {
    method: 'POST',
    headers: {
      apikey: PUSH.anonKey,
      'content-type': 'application/json',
      prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(body),
  });
  return res.ok;
}

/* بيسمح بالإشعارات ويشترك، وبيحفظ الاشتراك في السيرفر */
export async function enablePush(at) {
  if (!pushConfigured() || !pushSupported()) return false;
  if (typeof Notification === 'undefined') return false;
  let perm = Notification.permission;
  if (perm === 'default') perm = await Notification.requestPermission();
  if (perm !== 'granted') return false;
  try {
    const sub = await ensureSubscription();
    return await saveRow(sub, at, true);
  } catch (e) {
    return false;
  }
}

/* بيعيد الحفظ كل ما وقت الآية يتغير، وبيصلّح الاشتراك لو المتصفح جدّده */
export async function syncPush(at, enabled = true) {
  if (!pushConfigured() || !pushSupported()) return false;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && enabled) sub = await ensureSubscription();
    if (!sub) return false;
    return await saveRow(sub, at, enabled);
  } catch (e) {
    return false;
  }
}

/* بيقفل الآية اليومية من غير ما يلغي سماح المتصفح */
export async function disablePush() {
  if (!pushConfigured() || !pushSupported()) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return true;
    return await saveRow(sub, '07:00', false);
  } catch (e) {
    return false;
  }
}

export async function unsubscribePush() {
  if (!pushSupported()) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    return true;
  } catch (e) {
    return false;
  }
}

export function bootPush(at, enabled) {
  if (!pushConfigured()) return;
  if (enabled) syncPush(at, true).catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && enabled) syncPush(at, true).catch(() => {});
  });
}

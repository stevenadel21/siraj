/* التثبيت: التطبيق يتثبت على الشاشة، وساعتها الإشعارات بتطلع باسم SIRAJ وأيقونته
   مش باسم كروم. */
const KEY = 'siraj.install.dismissed';

export function isStandalone() {
  try {
    // جوانا في تطبيق أندرويد أصلاً: الجسر الأصلي موجود، فمفيش حاجة نثبتها
    return Boolean(window.SirajNative) ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      (document.referrer || '').startsWith('android-app://');
  } catch (e) {
    return false;
  }
}

export function canPrompt() {
  return Boolean(window.__installPrompt);
}

export function dismissed() {
  try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
}

export function dismiss() {
  try { localStorage.setItem(KEY, '1'); } catch (e) {}
}

/* بيرجع 'installed' أو 'accepted' أو 'dismissed' أو 'unavailable' */
export async function install() {
  if (isStandalone()) return 'installed';
  const p = window.__installPrompt;
  if (!p) return 'unavailable';
  try {
    p.prompt();
    const res = await p.userChoice;
    window.__installPrompt = null;
    return res && res.outcome === 'accepted' ? 'accepted' : 'dismissed';
  } catch (e) {
    window.__installPrompt = null;
    return 'unavailable';
  }
}

/* الكارت بيظهر بس لما يبقى فيه فايدة: مش مثبّت ولسه مازاغش */
export function shouldOffer() {
  return !isStandalone() && !dismissed();
}

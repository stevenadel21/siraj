/* ساعة الصلوات: بتصحّي الشاشة اللي فاتحة لما معاد الصلاة يتغيّر.
   مؤقّت واحد بس — بيتظبط على أول الدقيقة اللي جاية وبعدها كل دقيقة —
   وبيرجع دالة إلغاء، والراوتر بينداها أول ما الشاشة تتقفل.
   التكلفة: دقيقة واحدة بين كل نبضة، وشغل حقيقي بس لو الساعة اتغيّرت. */
import { currentHour, nextHour } from './state.js?v=351';

export function watchHour(cb) {
  let last = '';
  let first = null;
  let tick = null;
  let stop = false;
  const key = (n, x) => `${n ? n.id : '-'}|${x ? x.id : '-'}`;
  const emit = (force) => {
    if (stop) return;
    const n = currentHour();
    const x = nextHour();
    const k = key(n, x);
    if (!force && k === last) return;
    last = k;
    try { cb(n, x); } catch (e) { console.warn('clock', e); }
  };
  // أول نبضة على حدود الدقيقة، وبعدها كل دقيقة على نفس الإيقاع
  const align = () => {
    if (stop) return;
    const wait = 60000 - (Date.now() % 60000) + 90;
    first = setTimeout(() => {
      if (stop) return;
      emit(false);
      tick = setInterval(() => emit(false), 60000);
    }, wait);
  };
  const onVis = () => { if (document.visibilityState === 'visible') emit(true); };
  document.addEventListener('visibilitychange', onVis);
  emit(true);
  align();
  return () => {
    stop = true;
    if (first) clearTimeout(first);
    if (tick) clearInterval(tick);
    first = null; tick = null;
    document.removeEventListener('visibilitychange', onVis);
  };
}

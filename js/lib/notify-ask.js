/* السماح بالإشعارات: مكان واحد للطلب، وحالة ظاهرة على الرئيسية.
   أندرويد بيسحب صلاحية الإشعارات أول ما تتمسح بيانات التطبيق
   (clearApplicationUserData بيلغي كل الصلاحيات اللي أخدها التطبيق)،
   والتذكيرات بتفضل متجدولة على التليفون بس مفيش صلاحية تعرضها —
   فكان التطبيق بيسكت تمامًا من غير ما يقول حاجة.
   بقى: طلب واحد بعد الجولة أو أول فتحة، وشريط على الرئيسية طول ما هي مقفولة،
   وزرار بيفتح إعدادات النظام لو أندرويد مابقاش بيسأل تاني. */
import { store, persist } from './state.js?v=376';
import { inShell, nativePermission, askNative, openNativeSettings, syncNative } from './native.js?v=376';
import { icon } from './ui.js?v=376';

export function notifyAllowed() {
  return inShell() && nativePermission() === 'granted';
}

export function notifyOff() {
  return inShell() && nativePermission() !== 'granted';
}

/* بيسأل النظام، ولو الصلاحية اتفتحت بيجدول التذكيرات على طول.
   بيرجّع النتيجة للي طلب: granted أو default. */
export function askNow(onDone) {
  if (!inShell()) { if (onDone) onDone('unsupported'); return; }
  const before = nativePermission();
  try { askNative(); } catch (e) {}
  let tries = 0;
  const tick = () => {
    tries += 1;
    const now = nativePermission();
    if (now !== before) {
      if (now === 'granted') syncNative().catch(() => {});
      if (onDone) onDone(now);
      return;
    }
    if (tries < 20) setTimeout(tick, 400);
    else if (onDone) onDone(now);
  };
  setTimeout(tick, 400);
}

/* كلمة واحدة قبل طلب النظام، مرة واحدة بس. مابتتفتحش فوق شاشة الاسم
   ولا فوق الجولة، عشان مايبقاش في حاجتين على الشاشة في نفس الوقت. */
export function maybeAskNotify() {
  try {
    if (!inShell()) return false;
    if (nativePermission() === 'granted') {
      if (!store.data.notifyAsk) { store.data.notifyAsk = true; persist(); }
      return false;
    }
    if (store.data.notifyAsk) return false;
    if (document.querySelector('.nask-open')) return false;
    if (document.querySelector('.ob-wrap') || document.querySelector('.tour-wrap')) return false;
    const wrap = document.createElement('div');
    wrap.className = 'cfx nask-open';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:flex-end;background:rgba(0,0,0,.55)';
    wrap.innerHTML = `
      <div class="card" style="width:100%;margin:0;border-radius:22px 22px 0 0;padding:20px 18px 26px">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
          <span style="color:var(--gold)">${icon('bell')}</span>
          <b style="font-size:17px">التذكيرات</b>
        </div>
        <p class="small muted" id="na-line" style="line-height:1.9;margin:0 0 16px">عايزين نفكّرك بآية الصبح ولو لسه مقريتش.</p>
        <button class="btn btn-gold" id="na-yes" style="width:100%">تمام، فعّل التذكيرات</button>
        <button class="btn btn-ghost" id="na-no" style="width:100%;margin-top:10px">مش دلوقتي</button>
      </div>`;
    document.body.appendChild(wrap);
    const close = () => {
      store.data.notifyAsk = true;
      persist();
      wrap.remove();
    };
    wrap.querySelector('#na-no').onclick = close;
    wrap.querySelector('#na-yes').onclick = () => {
      askNow((perm) => {
        if (perm === 'granted') { close(); return; }
        wrap.querySelector('#na-line').textContent = 'الإشعارات مقفولة من إعدادات النظام. افتحها من هناك وارجع.';
        const yes = wrap.querySelector('#na-yes');
        yes.textContent = 'افتح إعدادات الإشعارات';
        yes.onclick = () => { openNativeSettings(); close(); };
      });
    };
    return true;
  } catch (e) {
    return false;
  }
}

/* الشريط اللي بيفضل على الرئيسية طول ما الإشعارات مقفولة */
export function homeNotifyRow() {
  if (!notifyOff()) return '';
  return `<section class="inst-row nrow-off" id="notify-off">
    <span class="ir-ic">${icon('bell')}</span>
    <span class="ir-t"><b>التذكيرات واقفة</b><span>صلاحية الإشعارات مقفولة — فعّلها وهترجع في وقتها.</span></span>
    <button class="ir-btn" id="notify-on">فعّل</button>
  </section>`;
}

export function wireHomeNotify(view, rerender) {
  const btn = view.querySelector('#notify-on');
  if (!btn) return;
  btn.onclick = () => askNow((perm) => {
    if (perm === 'granted') syncNative().catch(() => {});
    if (typeof rerender === 'function') rerender();
  });
}

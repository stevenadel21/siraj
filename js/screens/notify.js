import { icon, toast } from '../lib/ui.js?v=370';
import { store } from '../lib/state.js?v=370';
import { ar, esc } from '../lib/format.js?v=370';
import { cfg, setCfg, permission, ask, testNotify, fmtHM, readClock, supported } from '../lib/notify.js?v=370';
import { enablePush, syncPush, disablePush, pushConfigured, pushSupported } from '../lib/push.js?v=370';
import { inShell, nativePermission, askNative, testNative, syncNative, openNativeSettings, scheduleTest } from '../lib/native.js?v=370';
import { askNow } from '../lib/notify-ask.js?v=370';

/* التذكير في المتصفح مش مضمون: بيرتاح على periodicSync اللي مش موجود في كل
   المتصفحات (ومافيش خالص على iOS)، والنافذة بتخلي الإشعار يتأخر.
   فبنقول الحقيقة بدل ما نوعد بحاجة مش مضمونة. */
function remState(inApp) {
  if (inApp) return { ok: true, text: 'التذكير شغّال' };
  let periodic = false;
  try { periodic = 'periodicSync' in ServiceWorkerRegistration.prototype; } catch (e) { periodic = false; }
  let perm = 'default';
  try { perm = permission(); } catch (e) {}
  if (perm !== 'granted') return { ok: false, text: 'التذكير مش شغّال — لازم تسمح بالإشعارات الأول' };
  if (!periodic) return { ok: false, text: 'المتصفح ده مش بيدعم التذكير في الخلفية — افتح التطبيق وقت وردك' };
  return { ok: true, text: 'التذكير ممكن يتأخر على متصفحك' };
}

function parts(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || ''));
  const h = m ? Number(m[1]) : 7;
  const mi = m ? Number(m[2]) : 0;
  return { h, mi, h12: h % 12 === 0 ? 12 : h % 12, ap: h < 12 ? 'ص' : 'م' };
}

function compose(h12, mi, ap) {
  const h = ap === 'ص' ? (h12 === 12 ? 0 : h12) : (h12 === 12 ? 12 : h12 + 12);
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}

function timeField(kind, label, value, disabled) {
  const t = parts(value);
  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const mins = Array.from({ length: 12 }, (_, i) => i * 5);
  return `<div class="tfield ${disabled ? 'off' : ''}">
    <span class="tlab">${label}</span>
    <div class="tpick" data-k="${kind}" ${disabled ? 'data-off="1"' : ''}>
      <select data-part="h">${hours.map(h => `<option value="${h}" ${h === t.h12 ? 'selected' : ''}>${ar(h)}</option>`).join('')}</select>
      <span class="tcolon">:</span>
      <select data-part="m">${mins.map(m => `<option value="${m}" ${m === t.mi ? 'selected' : ''}>${ar(String(m).padStart(2, '0'))}</option>`).join('')}</select>
      <select data-part="ap"><option value="ص" ${t.ap === 'ص' ? 'selected' : ''}>ص</option><option value="م" ${t.ap === 'م' ? 'selected' : ''}>م</option></select>
    </div>
  </div>`;
}

export async function renderNotify(view) {
  const draw = () => {
    const c = cfg();
    const perm = permission();
    const r = readClock();

    const inApp = inShell();
    const nperm = inApp ? nativePermission() : null;
    const banner = inApp
      ? (nperm === 'granted'
        ? `<div class="ncard ok"><b>${icon('check')} التذكيرات متسجلة على التليفون</b>
             <p>هتوصل من التطبيق نفسه — مش من كروم.</p>
             <button class="btn btn-ghost btn-sm" id="test" style="margin-top:10px">${icon('play')} جرّب إشعار</button>
             <button class="btn btn-ghost btn-sm" id="test2" style="margin-top:8px">${icon('bell')} جرّب بعد دقيقتين — والمنبه شغال</button></div>`
        : `<div class="ncard"><b>لسه مسمحتش بالإشعارات</b>
             <p>سماح واحد من التطبيق، وبعدها التذكيرات توصلك في وقتها. ولو مسحت بيانات التطبيق قبل كده، الصلاحية بترجع مقفولة لوحدها.</p>
             <button class="btn btn-gold btn-sm" id="allow" style="margin-top:10px">${icon('check')} اسمح بالإشعارات</button>
             <button class="btn btn-ghost btn-sm" id="openset" style="margin-top:8px">${icon('settings')} افتح إعدادات الإشعارات</button></div>`)
      : !supported()
      ? `<div class="ncard"><b>المتصفح ده مابيدعمش الإشعارات</b>
           <p>التطبيق شغال عادي، بس الإشعارات محتاجة متصفح حديث على أندرويد أو الكمبيوتر.</p></div>`
      : perm === 'granted'
        ? `<div class="ncard ok"><b>${icon('check')} الإشعارات مسموحة</b>
             <p>هتوصل على التليفون زي أي تطبيق تاني.</p>
             <button class="btn btn-ghost btn-sm" id="test" style="margin-top:10px">${icon('play')} جرّب إشعار</button>
             <button class="btn btn-ghost btn-sm" id="test2" style="margin-top:8px">${icon('bell')} جرّب بعد دقيقتين — والمنبه شغال</button></div>`
        : perm === 'denied'
          ? `<div class="ncard warn"><b>الإشعارات مقفولة</b>
               <p>قفلتها من إعدادات المتصفح. افتح إعدادات الموقع في كروم، وخلي «الإشعارات» مسموحة، وبعدين ارجع هنا.</p></div>`
          : `<div class="ncard"><b>لسه مسمحتش بالإشعارات</b>
               <p>لازم تسمح بيها مرة واحدة علشان التذكيرات توصلك.</p>
               <button class="btn btn-gold btn-sm" id="allow" style="margin-top:10px">${icon('check')} اسمح بالإشعارات</button></div>`;

    view.innerHTML = `
      <div class="rtop" style="background:none">
        <button class="iconbtn" type="button" id="nback" aria-label="رجوع">${icon('chevronRight')}</button>
        <div class="ttl"><b>الإشعارات</b><span>تذكيرات على تليفونك</span></div>
        <span style="width:44px"></span>
      </div>

      ${banner}

      <div class="ncard ${remState(inApp).ok ? 'ok' : 'warn'}" id="rem-state" style="margin-top:10px">
        <b>${icon(remState(inApp).ok ? 'check' : 'bell')} ${esc(remState(inApp).text)}</b>
      </div>

      <div class="switch">
        <span class="lab"><b>آية الصبح</b><span>آية النهار مع مرجعها</span></span>
        <button class="tgl ${c.verse.on ? 'on' : ''}" data-t="verse" role="switch" aria-checked="${c.verse.on}"></button>
      </div>
      ${timeField('verse', 'وقت الآية', c.verse.at, !c.verse.on)}

      <div class="switch">
        <span class="lab"><b>تذكير الصلاة</b><span>الأجبية — صلاة الساعة اللي جاية</span></span>
        <button class="tgl ${c.prayer.on ? 'on' : ''}" data-t="prayer" role="switch" aria-checked="${c.prayer.on}"></button>
      </div>
      ${timeField('prayer', 'وقت التذكير', c.prayer.at, !c.prayer.on)}

      <div class="switch">
        <span class="lab"><b>تذكير القراية</b><span>قبل ما اليوم يخلص — بيوصل بس لو لسه مخلصتش قراية اليوم</span></span>
        <button class="tgl ${c.read.on ? 'on' : ''}" data-t="read" role="switch" aria-checked="${c.read.on}"></button>
      </div>
      ${timeField('read', 'وقت التذكير', c.read.at, !c.read.on)}

      <p class="small muted" style="margin:20px 2px 0;line-height:1.75">
        ${inApp
          ? 'التطبيق بيجدول التذكيرات على تليفونك نفسه، فبتوصلك في وقتها والتطبيق مقفول كمان — من غير سيرفر ومن غير إنترنت. وطول ما صلاحية الإشعارات مقفولة، شريط على الرئيسية بيقولك.'
          : 'الإشعار بييجي في وقته بالظبط والتطبيق مفتوح أو في الخلفية. ولو التطبيق مقفول، أندرويد بيصحّي التطبيق أقرب فرصة يسمح بيها، فممكن يتأخر شوية — ولو فات وقته مش هيوصلك متأخر.'}
      </p>

      <p class="tiny" style="margin:14px 2px 0;color:var(--dim)">مفيش حساب ومفيش رقم تليفون.${inApp ? ' التذكيرات بتتحسب على تليفونك.' : ' التذكيرات بتتحسب على جهازك؛ والتطبيق المثبّت على أندرويد هو اللي بيوصّلها والتطبيق مقفول.'}</p>
    `;

    // راجع من إعدادات النظام؟ نعيد الرسم بالحالة الحقيقية
    const onVis = () => { if (document.visibilityState === 'visible') draw(); };
    document.addEventListener('visibilitychange', onVis);
    const prevCleanup = window.__screenCleanup;
    window.__screenCleanup = () => {
      document.removeEventListener('visibilitychange', onVis);
      if (typeof prevCleanup === 'function') prevCleanup();
    };

    const nback = view.querySelector('#nback');
    if (nback) nback.onclick = () => window.__back('#/');

    const allow = view.querySelector('#allow');
    if (allow) allow.onclick = async () => {
      if (inApp) {
        // السماح بياخد وقت على شاشة النظام، فبنستنى النتيجة ونعيد الرسم لما تتغير
        askNow((perm) => {
          if (perm === 'granted') { toast('تمام، الإشعارات شغالة'); syncNative().then(draw).catch(draw); return; }
          // أندرويد مابقاش بيسأل (رفض مرتين)؟ نوديه على إعدادات النظام على طول
          openNativeSettings();
          draw();
        });
        return;
      }
      const p = await ask();
      if (p === 'granted') toast('تمام، الإشعارات شغالة');
      draw();
    };
    const openset = view.querySelector('#openset');
    if (openset) openset.onclick = () => { openNativeSettings(); toast('افتح الإشعارات من هناك وارجع'); };
    const test2 = view.querySelector('#test2');
    if (test2) test2.onclick = async () => {
      const r = await scheduleTest(2);
      if (!r || !r.ok) {
        const why = r && r.reason === 'no-bridge'
          ? 'النسخة المثبتة من التطبيق مابتعرفش تسجّل منبه — لازم نسخة جديدة'
          : r && r.reason === 'no-shell'
            ? 'الزرار ده بيشتغل جوّه التطبيق المثبّت على الأندرويد، مش في المتصفح'
            : 'مش قادر أجدول — اقفل التطبيق وافتحه وجرّب تاني';
        toast(why);
        return;
      }
      toast(`المنبه اتسجل الساعة ${fmtHM(String(r.h).padStart(2, '0') + ':' + String(r.mi).padStart(2, '0'))} — اقفل التطبيق واستنى`);
    };
    const test = view.querySelector('#test');
    if (test) test.onclick = async () => {
      if (inApp) {
        testNative('verse');
        toast('بعتناه — شوف الإشعار');
        return;
      }
      const ok = await testNotify();
      toast(ok ? 'بعتناه — شوف الإشعار' : 'المتصفح رفض الإشعار');
    };

    view.querySelectorAll('[data-t]').forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.t;
        const next = cfg();
        next[k].on = !next[k].on;
        setCfg(next);
        if (inApp) {
          if (next[k].on && nativePermission() !== 'granted') askNative();
          syncNative().then(draw);
          return;
        }
        if (k === 'verse' && pushConfigured() && pushSupported()) {
          const job = next.verse.on ? enablePush(next.verse.at) : disablePush();
          job.then(ok => {
            if (next.verse.on && !ok) toast('المتصفح مش سايب الإشعارات — اسمح بيها من إعداداته');
            draw();
          });
          return;
        }
        if (next[k].on && permission() === 'default') ask().then(() => draw());
        else draw();
      };
    });
    view.querySelectorAll('.tpick').forEach(box => {
      if (box.dataset.off) return;
      const k = box.dataset.k;
      const read = () => compose(
        Number(box.querySelector('[data-part="h"]').value),
        Number(box.querySelector('[data-part="m"]').value),
        box.querySelector('[data-part="ap"]').value
      );
      box.querySelectorAll('select').forEach(sel => {
        sel.onchange = () => {
          const v = read();
          const next = cfg();
          next[k].at = v;
          setCfg(next);
          if (inApp) syncNative().catch(() => {});
          else if (k === 'verse' && pushConfigured() && next.verse.on) syncPush(v, true).catch(() => {});
          toast(`هيوصل ${fmtHM(v)}`);
        };
      });
    });
  };

  draw();
}

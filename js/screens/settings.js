import { icon, toast, themeWipe, haptic, askSheet } from '../lib/ui.js?v=413';
import { esc, ar } from '../lib/format.js?v=413';
import { cacheStatus, precacheAll } from '../lib/offline.js?v=413';
import { store, persist, applyPrefs, resetAll, FONTS } from '../lib/state.js?v=413';
import { install, canPrompt, isStandalone } from '../lib/install.js?v=413';
import { isMemoryOnly, writeHealth } from '../lib/db.js?v=413';
import { startTour } from '../lib/tour.js?v=413';
import { pushName } from '../lib/stats.js?v=413';

/* رقم البناء من نفس الرقم اللي في وسوم السكربت — عشان يبان على الشاشة أي نسخة شغالة */
const BUILD = (() => {
  try {
    const el = [...document.querySelectorAll('script[src*="app.js"]')][0];
    const m = /v=(\d+)/.exec(el ? el.getAttribute('src') : '');
    return m ? 'v' + m[1] : '';
  } catch (e) { return ''; }
})();

export async function renderSettings(view) {
  const d = store.data;

  view.innerHTML = `
    <div class="rtop" style="background:none">
      <a class="iconbtn" href="#/" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="ttl"><b>الإعدادات</b><span>SIRAJ${BUILD ? ' · ' + BUILD : ''}</span></div>
      <span style="width:44px"></span>
    </div>

    <div class="field">
      <label>اسمك</label>
      <input id="name" value="${esc(d.name)}" maxlength="24" placeholder="صديقي">
    </div>

    <div class="field">
      <label>المظهر</label>
      <div class="sizes">
        <button data-theme="dark" class="${d.theme !== 'light' ? 'on' : ''}">${icon('moon')}</button>
        <button data-theme="light" class="${d.theme === 'light' ? 'on' : ''}">${icon('sun')}</button>
      </div>
    </div>

    <div class="field">
      <label>شكل خط القراية</label>
      <div class="fontpick">
        ${FONTS.map(f => `<button data-font="${f.id}" class="${(d.font || 'naskh') === f.id ? 'on' : ''}">
          <span class="fp-prev" style="font-family:${f.css}">في البدء كان الكلمة</span>
          <span class="fp-lab"><b>${f.label}</b><i>${f.sub}</i></span></button>`).join('')}
      </div>
      <p class="tiny muted" style="margin:9px 0 0">كل سطر فوق مكتوب بخطه. «نسخ» هو الافتراضي، واللي تختاره بيمشي على نص القراية في كل الشاشات.</p>
    </div>

    <div class="field">
      <label>حجم خط القراية</label>
      <div class="sizes">
        ${[0, 1, 2, 3, 4].map(i => `<button data-fs="${i}" class="${d.fs === i ? 'on' : ''}">${['ص', 'ص+', 'م', 'م+', 'ك'][i]}</button>`).join('')}
      </div>
    </div>

    <div class="switch">
      <span class="lab"><b>التشكيل في النص</b><span>شيله لو عايز تقرا أسرع</span></span>
      <button class="tgl ${d.tashkeel !== false ? 'on' : ''}" id="tash" role="switch" aria-checked="${d.tashkeel !== false}"></button>
    </div>

    <div class="switch">
      <span class="lab"><b>تأملاتي بدون اسم افتراضيًا</b><span>تقدر تغيرها في كل تأمل لوحده</span></span>
      <button class="tgl ${d.anon ? 'on' : ''}" id="anon" role="switch" aria-checked="${d.anon}"></button>
    </div>

    <div class="field" style="margin-top:18px">
      <label>إحصاءات مجهولة</label>
      <p class="tiny muted" style="margin:6px 0 0;line-height:1.7">
        بنعدّ فتحات التطبيق عشان نعرف بنستخدمه ولا لأ. مفيش حساب ومفيش رقم تليفون:
        اللي بيتبعت مفتاح عشوائي على الجهاز، نوع الجهاز، ونسخة التطبيق — والبلد بيتحدد من الطلب نفسه.
        واسمك مش بيتبعت إلا لو فعّلت الخيار التاني بنفسك.
      </p>
    </div>

    <div class="switch">
      <span class="lab"><b>عدّ الفتحات (مجهول)</b><span>مقفول = مفيش أي حاجة بتتبعت خالص</span></span>
      <button class="tgl ${d.statsOpen !== false ? 'on' : ''}" id="stats-open" role="switch" aria-checked="${d.statsOpen !== false}"></button>
    </div>

    <div class="switch">
      <span class="lab"><b>ابعت اسمي مع الإحصاءات</b><span>الاسم اللي كتبته، عشان أعرف مين بيستخدم التطبيق</span></span>
      <button class="tgl ${d.statsName === true ? 'on' : ''}" id="stats-name" role="switch" aria-checked="${d.statsName === true}"></button>
    </div>

    <a class="switch" href="#/backup" style="margin-top:4px">
      <span class="lab"><b>النسخة الاحتياطية</b><span>صدّر تقدمك في ملف، واستورده على أي تليفون</span></span>
      <span style="color:var(--dim)">${icon('chevronLeft')}</span>
    </a>

    <a class="switch" href="#/progress">
      <span class="lab"><b>علّم اللي قريته قبل كده</b><span>من تقدمي — «علّم على السريع»</span></span>
      <span style="color:var(--dim)">${icon('chevronLeft')}</span>
    </a>


    <a class="switch" href="#/notify" style="margin-top:4px">
      <span class="lab"><b>الإشعارات</b><span>آية الصبح، تذكير الصلاة، وتذكير القراية</span></span>
      <span style="color:var(--dim)">${icon('chevronLeft')}</span>
    </a>

    <a class="switch" href="#/plan" style="margin-top:4px">
      <span class="lab"><b>خطة القراية</b><span>السفرين، الأيام، ووقت القراية</span></span>
      <span style="color:var(--dim)">${icon('chevronLeft')}</span>
    </a>

    ${(isMemoryOnly() || writeHealth().failed) ? `<div class="ncard warn" id="storage-warn" style="margin-top:14px">
      <b>${icon('trash')} التخزين على الجهاز مش شغال</b>
      <p>${writeHealth().quota ? 'مساحة الجهاز خلصت، فآخر حاجات كتبتها اتحفظت مؤقتًا بس. امسح حاجات مش محتاجها أو صدّر نسخة من تحت.' : 'المتصفح رافض يخزّن، فتقدمك وتأملاتك بيفضلوا في الذاكرة بس — لو قفلت الصفحة بيروحوا. جرّب تفتح التطبيق في نافذة عادية (مش تصفح متخفي)، أو صدّر نسخة من تحت.'}</p>
    </div>` : ''}

    <div class="switch" id="offline-row" style="margin-top:4px;display:none">
      <span class="lab"><b>الكتاب كله على التليفون</b><span id="offline-sub">—</span></span>
    </div>
    <button class="btn btn-ghost" id="offline-dl" style="margin-top:10px;display:none">${icon('bookOpen')} نزّل الكتاب كله</button>

    <button class="btn btn-ghost" id="install" style="margin-top:14px;display:none">${icon('plus')} ثبّت SIRAJ على الشاشة</button>

    <button class="btn btn-ghost" id="reset" style="margin-top:14px;color:#D2725B">${icon('trash')} امسح كل البيانات</button>

    <p class="credit">
      النص الكتابي: ترجمة فان دايك ١٨٦٥ (arb-vd) من eBible.org — معلن ملك عام.<br>
      الأجبية: نصوص الصلوات القبطية الأرثوذكسية المتداولة.<br>
      الخطوط: Amiri و IBM Plex Sans Arabic — رخصة SIL OFL.<br>
      فيديوهات التفسير: قناة أبونا لوقا ماهر على يوتيوب.<br>
      تقدمك ودفترك على تليفونك، وبيتمسحوا بس لو مسحت بيانات الموقع أو شلت التطبيق أو غيّرت التليفون.<br>
      التأملات اللي بتنشرها بتظهر لكل اللي بيستخدموا التطبيق، وباسمك.
    </p>
  `;

  // الاسم بيتحفظ وهو بيكتب، مش بس لما يسيب الحقل
  let nameTimer = null;
  const saveName = (raw, announce) => {
    const v = String(raw || '').trim();
    // «صديقي» للنص اللي بيتعرض بس — مش بيتحفظ على إنه اسمه.
    // الحقل الفاضي معناه إنه مش عايز اسم، وبيتحفظ فاضي فعلًا.
    store.data.name = v;
    /* الاسم اللي بيكتبه هنا كان بيتحفظ من غير ما يتعلّم إنه كتبه،
       فالعدّاد ما كانش بيبعته. دلوقتي بيتعلّم وبينزل على طول. */
    if (v) store.data.nameSet = true;
    persist();
    if (v) { try { pushName(v); } catch (e) {} }
    if (announce) toast('اتحفظ');
  };
  const nameInput = view.querySelector('#name');
  nameInput.oninput = e => {
    clearTimeout(nameTimer);
    const val = e.target.value;
    nameTimer = setTimeout(() => saveName(val, false), 350);
  };
  nameInput.onchange = e => {
    clearTimeout(nameTimer);
    saveName(e.target.value, true);
  };

  view.querySelectorAll('[data-theme]').forEach(btn => {
    btn.onclick = () => {
      const next = btn.dataset.theme;
      themeWipe(() => {
        store.data.theme = next;
        persist(); applyPrefs();
        view.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('on', b === btn));
      });
    };
  });
  view.querySelectorAll('[data-fs]').forEach(btn => {
    btn.onclick = () => {
      store.data.fs = Number(btn.dataset.fs);
      persist(); applyPrefs();
      view.querySelectorAll('[data-fs]').forEach(b => b.classList.toggle('on', b === btn));
    };
  });
  const tash = view.querySelector('#tash');
  tash.onclick = () => {
    store.data.tashkeel = !(store.data.tashkeel !== false);
    persist();
    tash.classList.toggle('on', store.data.tashkeel !== false);
    tash.setAttribute('aria-checked', String(store.data.tashkeel !== false));
  };
  // الجولة اتشالت، فالزرار مش موجود

  const anon = view.querySelector('#anon');
  anon.onclick = () => {
    store.data.anon = !store.data.anon;
    persist();
    anon.classList.toggle('on', store.data.anon);
    anon.setAttribute('aria-checked', String(store.data.anon));
  };
  const statsOpen = view.querySelector('#stats-open');
  statsOpen.onclick = () => {
    store.data.statsOpen = !(store.data.statsOpen !== false);
    persist();
    statsOpen.classList.toggle('on', store.data.statsOpen !== false);
    statsOpen.setAttribute('aria-checked', String(store.data.statsOpen !== false));
    toast(store.data.statsOpen !== false ? 'بنعدّ الفتحات من غير اسم' : 'مفيش إحصاءات بتتبعت خلاص');
  };
  const statsName = view.querySelector('#stats-name');
  statsName.onclick = () => {
    store.data.statsName = store.data.statsName !== true;
    persist();
    statsName.classList.toggle('on', store.data.statsName === true);
    statsName.setAttribute('aria-checked', String(store.data.statsName === true));
    toast(store.data.statsName === true ? 'الاسم هيتبعت مع الإحصاءات' : 'الاسم مش هيتبعت');
  };

  view.querySelectorAll('[data-font]').forEach(btn => {
    btn.onclick = () => {
      store.data.font = btn.dataset.font;
      persist(); applyPrefs();
      view.querySelectorAll('[data-font]').forEach(b => b.classList.toggle('on', b === btn));
    };
  });

  const instBtn = view.querySelector('#install');
  if (!isStandalone()) {
    instBtn.style.display = 'flex';
    instBtn.onclick = async () => {
      const res = await install();
      if (res === 'accepted') { toast('اتثبت — افتحه من الشاشة'); instBtn.style.display = 'none'; }
      else if (res === 'installed') toast('التطبيق مثبّت خلاص');
      else if (res === 'unavailable') toast('من قائمة المتصفح: «تثبيت التطبيق»');
    };
  }

  view.querySelector('#reset').onclick = async () => {
    const sure = await askSheet({
      title: 'ده هيمسح كل حاجة',
      body: 'قرايتك ودفترك وتأملاتك هيروحوا من الجهاز، ومش هينفع ترجّعهم.',
      ok: 'امسح كل حاجة', cancel: 'خلاص لا', danger: true,
    });
    if (!sure) return;
    await resetAll();
    toast('اتمسح كله');
    location.hash = '#/';
  };

  // حالة الكتاب على التليفون: سطر هادي + زرار لو لسه مش منزّل كله
  const offlineRow = view.querySelector('#offline-row');
  const offlineSub = view.querySelector('#offline-sub');
  const offlineBtn = view.querySelector('#offline-dl');
  let offlinePoll = null;
  let offlineMsg = null;

  const paintOffline = async () => {
    const st = await cacheStatus();
    if (!offlineRow || !offlineSub) return st;
    if (st.cached >= st.total) {
      offlineRow.style.display = 'none';
      if (offlineBtn) { offlineBtn.style.display = 'none'; offlineBtn.disabled = false; }
      if (store.data.offlineWanted) { store.data.offlineWanted = false; persist(); }
      return st;
    }
    offlineRow.style.display = '';
    if (offlineBtn && !offlineBtn.disabled) {
      offlineBtn.style.display = '';
      offlineBtn.textContent = 'نزّل الكتاب كله';
    }
    offlineSub.textContent = store.data.offlineWanted
      ? `بيكمّل التنزيل — ${ar(st.cached)} من ${ar(st.total)} سفر`
      : `منزّل ${ar(st.cached)} من ${ar(st.total)} سفر — الباقي محتاج نت`;
    return st;
  };

  const startDownload = () => {
    // أول فتحة ممكن الـSW ميكونش مسك الصفحة لسه، فبنستنى الـready ونبعت تاني
    store.data.offlineWanted = true;
    persist();
    if (!precacheAll()) {
      const kick = () => { try { precacheAll(); } catch (e) {} };
      try { navigator.serviceWorker.ready.then(kick).catch(() => {}); } catch (e) {}
      setTimeout(kick, 1500);
      setTimeout(() => {
        if (offlineBtn && offlineBtn.textContent.trim() === 'بيتنزّل…' && !navigator.serviceWorker.controller) {
          toast('افتح التطبيق تاني وجرّب');
        }
      }, 6000);
    }
    if (offlineBtn) { offlineBtn.disabled = true; offlineBtn.textContent = 'بيتنزّل…'; }
    if (offlinePoll) clearInterval(offlinePoll);
    offlinePoll = setInterval(() => { paintOffline(); }, 1500);
    if (!offlineMsg) {
      offlineMsg = (e) => {
        const m = e.data || {};
        if (m.type === 'siraj-precache-progress' && offlineSub) {
          offlineSub.textContent = `بيتنزّل ${ar(m.done)} من ${ar(m.total)} سفر…`;
        }
        if (m.type === 'siraj-precache-done') {
          if (offlinePoll) { clearInterval(offlinePoll); offlinePoll = null; }
          if (offlineBtn) { offlineBtn.disabled = false; offlineBtn.textContent = 'اتنزّل كله ✓'; }
          toast('الكتاب بقى على التليفون');
          paintOffline();
        }
      };
      try { navigator.serviceWorker.addEventListener('message', offlineMsg); } catch (err) {}
    }
  };

  if (offlineBtn) offlineBtn.onclick = startDownload;
  // لو التنزيل اتقطع (قفل الصفحة أو النت وقع) بيكمّل لوحده لما يرجعلها
  paintOffline().then(st => {
    if (st && st.cached < st.total && store.data.offlineWanted) startDownload();
  });
}

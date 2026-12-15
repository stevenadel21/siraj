import { icon, toast } from '../lib/ui.js';
import { store } from '../lib/state.js';
import { cfg, setCfg, permission, ask, testNotify, fmtHM, readClock, supported } from '../lib/notify.js';

export async function renderNotify(view) {
  const draw = () => {
    const c = cfg();
    const perm = permission();
    const r = readClock();

    const banner = !supported()
      ? `<div class="ncard"><b>المتصفح ده مابيدعمش الإشعارات</b>
           <p>التطبيق شغال عادي، بس الإشعارات محتاجة متصفح حديث على أندرويد أو الكمبيوتر.</p></div>`
      : perm === 'granted'
        ? `<div class="ncard ok"><b>${icon('check')} الإشعارات مسموحة</b>
             <p>هتوصل على التليفون زي أي تطبيق تاني.</p>
             <button class="btn btn-ghost btn-sm" id="test" style="margin-top:10px">${icon('play')} جرّب إشعار</button></div>`
        : perm === 'denied'
          ? `<div class="ncard warn"><b>الإشعارات مقفولة</b>
               <p>قفلتها من إعدادات المتصفح. افتح إعدادات الموقع في كروم، وخلي «الإشعارات» مسموحة، وبعدين ارجع هنا.</p></div>`
          : `<div class="ncard"><b>لسه مسمحتش بالإشعارات</b>
               <p>لازم تسمح بيها مرة واحدة علشان التذكيرات توصلك.</p>
               <button class="btn btn-gold btn-sm" id="allow" style="margin-top:10px">${icon('check')} اسمح بالإشعارات</button></div>`;

    view.innerHTML = `
      <div class="rtop" style="background:none">
        <a class="iconbtn" href="#/settings" aria-label="رجوع">${icon('chevronRight')}</a>
        <div class="ttl"><b>الإشعارات</b><span>تذكيرات على تليفونك</span></div>
        <span style="width:44px"></span>
      </div>

      ${banner}

      <div class="switch">
        <span class="lab"><b>آية الصبح</b><span>آية النهار مع مرجعها</span></span>
        <button class="tgl ${c.verse.on ? 'on' : ''}" data-t="verse" role="switch" aria-checked="${c.verse.on}"></button>
      </div>
      <div class="field ntime" data-for="verse">
        <label>وقت الآية</label>
        <input type="time" id="at-verse" value="${c.verse.at}" ${c.verse.on ? '' : 'disabled'}>
      </div>

      <div class="switch">
        <span class="lab"><b>تذكير الصلاة</b><span>الأجبية — صلاة الساعة اللي جاية</span></span>
        <button class="tgl ${c.prayer.on ? 'on' : ''}" data-t="prayer" role="switch" aria-checked="${c.prayer.on}"></button>
      </div>
      <div class="field ntime" data-for="prayer">
        <label>وقت التذكير</label>
        <input type="time" id="at-prayer" value="${c.prayer.at}" ${c.prayer.on ? '' : 'disabled'}>
      </div>

      <div class="switch">
        <span class="lab"><b>تذكير القراية</b><span>بيوصل بس لو لسه مخلصتش قراية اليوم</span></span>
        <button class="tgl ${c.read.on ? 'on' : ''}" data-t="read" role="switch" aria-checked="${c.read.on}"></button>
      </div>
      <a class="switch" href="#/plan" style="margin-top:2px">
        <span class="lab"><b>وقته من خطتك</b><span>${r.label} — ${r.time}، بيتغير من «خطتي»</span></span>
        <span style="color:var(--dim)">${icon('chevronLeft')}</span>
      </a>

      <p class="small muted" style="margin:20px 2px 0;line-height:1.75">
        الإشعار بييجي في وقته بالظبط والتطبيق مفتوح أو في الخلفية. ولو التطبيق مقفول،
        أندرويد بيصحّي التطبيق أقرب فرصة يسمح بيها، فممكن يتأخر شوية — ولو فات وقته
        مش هيوصلك متأخر. سيب التطبيق مثبّت على الشاشة علشان يبقى أسرع.
      </p>

      <p class="tiny" style="margin:14px 2px 0;color:var(--dim)">مفيش سيرفر ومفيش حساب: كل التذكيرات بتتحسب على تليفونك.</p>
    `;

    if (perm === 'default') {
      const allow = view.querySelector('#allow');
      if (allow) allow.onclick = async () => {
        const p = await ask();
        if (p === 'granted') toast('تمام، الإشعارات شغالة');
        draw();
      };
    }
    const test = view.querySelector('#test');
    if (test) test.onclick = async () => {
      const ok = await testNotify();
      toast(ok ? 'بعتناه — شوف الإشعار' : 'المتصفح رفض الإشعار');
    };

    view.querySelectorAll('[data-t]').forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.t;
        const next = cfg();
        next[k].on = !next[k].on;
        setCfg(next);
        if (next[k].on && permission() === 'default') ask().then(() => draw());
        else draw();
      };
    });
    view.querySelectorAll('input[type="time"]').forEach(inp => {
      inp.onchange = () => {
        const k = inp.id.replace('at-', '');
        const next = cfg();
        if (!/^\d{1,2}:\d{2}$/.test(inp.value)) { toast('الوقت مش مفهوم'); return; }
        next[k].at = inp.value;
        setCfg(next);
        toast(`هيوصل ${fmtHM(inp.value)}`);
      };
    });
  };

  draw();
}

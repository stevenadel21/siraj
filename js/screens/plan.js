import { dailyLine } from '../lib/voice.js?v=320';
import { icon, toast, haptic } from '../lib/ui.js?v=320';
import { ar, esc, dateLong } from '../lib/format.js?v=320';
import { bookInfo, booksByTestament } from '../lib/bible.js?v=320';
import {
  store, PLAN_TIMES, WEEK_NAMES, planFor, planTime, planWeek, isPlanDay,
  enabledTestaments, setTestamentOn, toggleWeekDay, setAllWeek, setPlanTime,
  setPlanPos, planEstimate, isRead, bookProgress,
} from '../lib/state.js?v=320';

const tLabel = t => (t === 'ot' ? 'العهد القديم' : 'العهد الجديد');

function countRead(id) {
  const b = bookInfo(id);
  if (!b) return 0;
  let n = 0;
  for (let c = 1; c <= b.chapters; c++) if (isRead(id, c)) n++;
  return n;
}

export async function renderPlan(view, editT) {
  let edit = editT ? { t: editT === 'nt' ? 'nt' : 'ot', book: null } : null;

  const draw = () => {
    view.innerHTML = edit ? editHtml() : planHtml();
    wire();
  };

  function editHtml() {
    const t = edit.t;
    const cur = planFor(t);
    const list = booksByTestament(t === 'ot' ? 1 : 2);
    const head = `
      <div class="rtop" style="background:none">
        <button class="iconbtn" id="cancel" aria-label="رجوع">${icon('chevronRight')}</button>
        <div class="ttl"><b>${edit.book ? 'اختار الإصحاح' : 'اختار السفر'}</b>
          <span>${tLabel(t)} · بتقرا دلوقتي ${esc(cur.info.name)} ${ar(cur.ch)}</span></div>
        <span style="width:44px"></span>
      </div>`;
    if (!edit.book) {
      return head + `<div class="booklist">${list.map(b => `
        <button class="bookitem" data-book="${b.id}">
          <span class="spacer" style="text-align:right">
            <span class="nm" style="display:block">${esc(b.name)}</span>
            <span class="ct" style="display:block">${ar(b.chapters)} إصحاح${countRead(b.id) ? ` · قريت ${ar(countRead(b.id))}` : ''}</span>
          </span>
          ${b.id === cur.book ? '<span class="now"></span>' : ''}
          ${icon('chevronLeft')}
        </button>`).join('')}</div>`;
    }
    const b = bookInfo(edit.book);
    return head + `
      <div class="chgrid" style="margin-top:14px">
        ${Array.from({ length: b.chapters }, (_, i) => i + 1).map(c =>
          `<button class="chcell ${isRead(b.id, c) ? 'read' : ''}" data-ch="${c}">${c}</button>`).join('')}
      </div>
      <p class="tiny muted center" style="margin-top:16px">دوس على الإصحاح اللي تحب تبدأ منه</p>`;
  }

  function planHtml() {
    const en = enabledTestaments();
    const est = planEstimate();
    const time = planTime();
    const wk = planWeek();
    const today = new Date().getDay();
    const otOn = store.data.plan.otOn !== false;
    const ntOn = store.data.plan.ntOn !== false;

    const blocks = en.map(k => {
      const p = planFor(k);
      const pct = bookProgress(p.book);
      return `<div class="pedit">
        <div class="pe-top">
          <span class="ic">${icon(k === 'ot' ? 'agpeya' : 'cross')}</span>
          <span class="pe-txt"><b>${esc(p.info.name)}</b>
            <span>${tLabel(k)} · الأصحاح ${ar(p.ch)} من ${ar(p.info.chapters)}</span></span>
          <button class="pe-btn" data-edit="${k}">غيّر</button>
        </div>
        <div class="pe-bar"><i style="width:${Math.max(2, pct * 100).toFixed(1)}%"></i></div>
      </div>`;
    }).join('');

    return `
      <div class="rtop" style="background:none">
        <a class="iconbtn" href="#/" aria-label="رجوع">${icon('chevronRight')}</a>
        <div class="ttl"><b>خطتي</b><span>${isPlanDay() ? 'النهاردة يوم قراية' : 'النهاردة يوم راحة'}</span></div>
        <span style="width:44px"></span>
      </div>
      ${(() => { const l = dailyLine('plan', store.data.name); return l ? `<p class="name-line" style="text-align:center;margin:0 0 10px">${l}</p>` : ''; })()}

      <section class="card">
        <div class="card-head"><span class="card-title">اللي بتقراه</span>
          <span class="badge ghost">${ar(en.length)} إصحاح في اليوم</span></div>
        <div class="switch" style="margin-top:0">
          <span class="lab"><b>العهد القديم</b><span>${otOn ? `إصحاح كل يوم من ${esc(planFor('ot').info.name)}` : 'مش في خطتك'}</span></span>
          <button class="tgl ${otOn ? 'on' : ''}" data-tgl="ot" role="switch" aria-checked="${otOn}"></button>
        </div>
        <div class="switch">
          <span class="lab"><b>العهد الجديد</b><span>${ntOn ? `إصحاح كل يوم من ${esc(planFor('nt').info.name)}` : 'مش في خطتك'}</span></span>
          <button class="tgl ${ntOn ? 'on' : ''}" data-tgl="nt" role="switch" aria-checked="${ntOn}"></button>
        </div>
        <div class="divider"></div>
        ${blocks}
        <p class="tiny muted" style="margin:12px 0 0">«غيّر» بتخليك تختار سفر تاني، وتحدد تبدأ من أنهي إصحاح.</p>
      </section>

      <section class="card">
        <div class="card-head"><span class="card-title">إمتى تقرا</span>
          <span class="badge ghost">${time.label} · ${time.time}</span></div>
        <div class="wk">
          ${WEEK_NAMES.map((nm, i) => `<button data-day="${i}" class="${wk.includes(i) ? 'on' : ''} ${i === today ? 'today' : ''}">${nm}</button>`).join('')}
        </div>
        <button class="btn btn-ghost btn-sm" id="alldays" style="margin-top:10px">${icon('check')} كل أيام الأسبوع</button>
        <div class="divider"></div>
        <div class="times">
          ${PLAN_TIMES.map(x => `<button data-time="${x.id}" class="${x.id === time.id ? 'on' : ''}">${x.label}<i>${x.time}</i></button>`).join('')}
        </div>
        <p class="tiny muted" style="margin:12px 0 0">الوقت بيظهر على الرئيسية كمعادك، وبيبقى جاهز لتنبيه على التليفون في التحديث الجاي.</p>
      </section>

      <section class="card">
        <div class="card-head"><span class="card-title">على الخطة دي</span>
          <span class="badge ghost">${ar(est.total)} إصحاح فاضل</span></div>
        <div class="est">
          <div><b>${ar(est.readingDays)}</b><span>يوم قراية</span></div>
          <div><b>${ar(est.calendarDays)}</b><span>يوم بالتقويم</span></div>
        </div>
        <p class="small muted" style="margin:12px 0 0">يعني تخلص حوالي <b style="color:var(--gold)">${dateLong(est.finish)}</b> لو مشيت على ${ar(wk.length)} ${wk.length === 1 ? 'يوم' : 'أيام'} في الأسبوع.</p>
      </section>

      <a class="switch" href="#/backfill">
        <span class="lab"><b>قريت حاجات قبل كده؟</b><span>علّم السفر اللي خلصته، والتقدم يبدأ من الحقيقة</span></span>
        <span style="color:var(--dim)">${icon('chevronLeft')}</span>
      </a>
    `;
  }

  function wire() {
    const q = s => view.querySelector(s);
    const qa = s => [...view.querySelectorAll(s)];

    const cancel = q('#cancel');
    if (cancel) cancel.onclick = () => { edit = null; draw(); };

    qa('[data-book]').forEach(el => { el.onclick = () => { edit = { t: edit.t, book: el.dataset.book }; draw(); }; });
    qa('[data-ch]').forEach(el => {
      el.onclick = () => {
        setPlanPos(edit.t, edit.book, Number(el.dataset.ch));
        haptic(12);
        toast('الخطة اتظبطت');
        edit = null;
        draw();
      };
    });
    qa('[data-edit]').forEach(el => { el.onclick = () => { edit = { t: el.dataset.edit, book: null }; draw(); }; });
    qa('[data-tgl]').forEach(el => {
      el.onclick = () => {
        const t = el.dataset.tgl;
        const on = t === 'ot' ? store.data.plan.otOn !== false : store.data.plan.ntOn !== false;
        if (!setTestamentOn(t, !on)) { toast('لازم عهد واحد على الأقل'); return; }
        haptic(8);
        draw();
      };
    });
    qa('[data-day]').forEach(el => {
      el.onclick = () => {
        if (!toggleWeekDay(Number(el.dataset.day))) { toast('سيب يوم واحد على الأقل'); return; }
        haptic(8);
        draw();
      };
    });
    const all = q('#alldays');
    if (all) all.onclick = () => { setAllWeek(); haptic(8); draw(); };
    qa('[data-time]').forEach(el => {
      el.onclick = () => { setPlanTime(el.dataset.time); haptic(8); draw(); };
    });
  }

  draw();
}

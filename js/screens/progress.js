import { icon, crossFigure, templeFigure } from '../lib/ui.js?v=281';
import { ar, esc, daysAgoKey, dateLine } from '../lib/format.js?v=281';
import { store, streak, chaptersRead, prayedToday } from '../lib/state.js?v=281';
import { openBulk } from '../lib/bulk.js?v=281';
import { covenantSection } from '../lib/covenant.js?v=281';

export async function renderProgress(view) {
  const d = store.data;
  const st = streak();
  const read = chaptersRead();
  const prayed = prayedToday();


  // آخر سبع أيام صلاة من البيانات الحقيقية: يوم صلّى عليه علامة، ويوم لأ عليه فاضي
  const WEEK = ['الأحد','الاتنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const prayDays = [];
  for (let i = 6; i >= 0; i--) {
    const k = daysAgoKey(i);
    const hours = (d.prayed && d.prayed[k]) || [];
    const dt = new Date(); dt.setDate(dt.getDate() - i);
    prayDays.push({ i, k, n: hours.length, wd: WEEK[dt.getDay()], today: i === 0 });
  }
  const prayedCount = prayDays.filter(x => x.n > 0).length;

  const otPct = read.ot / 929;
  const ntPct = read.nt / 260;

  const cells = [];
  for (let i = 29; i >= 0; i--) {
    const k = daysAgoKey(i);
    const day = d.days[k];
    const on = !!(day && (day.ot || day.nt));
    cells.push(`<i class="${on ? 'on' : ''} ${i === 0 ? 'today' : ''}"></i>`);
  }

  view.innerHTML = `
    ${covenantSection()}


    <section class="bulk-card" style="margin-bottom:16px">
      <h3>علّم على السريع</h3>
      <p>سفر كامل، أو كام سفر مرة واحدة، أو من إصحاح لإصحاح — من غير ما تفتح كل إصحاح لوحده.</p>
      <div class="row">
        <button class="gold" id="bulk-books">${icon('check')} سفر أو أكتر</button>
        <button id="bulk-range">${icon('bookOpen')} من إصحاح لإصحاح</button>
      </div>
    </section>

    <section class="hero-figure">
      <div class="cap"><b>العهد الجديد — الصليب</b><span>${ar(Math.round(ntPct * 100))}‏٪</span></div>
      <div style="display:grid;place-items:center;padding:6px 0 2px">
        ${crossFigure(ntPct, 132)}
      </div>
      <div class="big">${ar(read.nt)} من ${ar(260)} إصحاح</div>
      <div class="sub">${ntPct > 0 ? 'الصليب بيتعبأ مع كل إصحاح تخلصه' : 'لسه مفيش إصحاح من العهد الجديد'}</div>
    </section>

    <section class="hero-figure" style="margin-top:16px">
      <div class="cap"><b>العهد القديم — الهيكل</b><span>${ar(Math.round(otPct * 100))}‏٪</span></div>
      <div style="display:grid;place-items:center;padding:6px 0 2px">
        ${templeFigure(otPct, 132)}
      </div>
      <div class="big">${ar(read.ot)} من ${ar(929)} إصحاح</div>
      <div class="sub">${otPct > 0 ? 'الهيكل بيتعبأ مع كل إصحاح تخلصه' : 'لسه مفيش إصحاح من العهد القديم'}</div>
    </section>


    <section class="card pray-days" style="margin-top:16px">
      <div class="card-head"><span class="card-title">أيام الصلاة · آخر ٧ أيام</span>
        <span class="badge">${ar(prayedCount)} من ${ar(7)}</span></div>
      <div class="pd-strip">
        ${prayDays.map(x => `<div class="pd-day${x.n ? ' on' : ''}${x.today ? ' today' : ''}">
          <span class="pd-w">${x.wd}</span>
          <span class="pd-m">${x.n ? icon('check') : '<i></i>'}</span>
          <span class="pd-n">${x.n ? ar(x.n) : '—'}</span>
        </div>`).join('')}
      </div>
      <p class="tiny muted" style="margin:12px 0 0">اليوم اللي صلّيت فيه ساعة واحدة على الأقل بيتعلّم بعلامة، واليوم اللي فاتك بيفضل فاضي.</p>
    </section>

    <div class="kpis">
      <div class="kpi"><b>${ar(st)}</b><span>أيام ورا بعض</span></div>
      <div class="kpi"><b>${ar(read.total)}</b><span>إصحاح قريته</span></div>
      <div class="kpi"><b>${ar(store.reflections.length)}</b><span>تأمل</span></div>
    </div>

    <section class="card" style="margin-top:16px">
      <div class="card-head"><span class="card-title">آخر ٣٠ يوم</span><span class="badge ghost">${ar(read.ot + read.nt)} إصحاح</span></div>
      <div class="cal">${cells.join('')}</div>
      <p class="tiny muted" style="margin:12px 0 0">اليوم اللي قريت فيه إصحاح واحد على الأقل بيتعلّم. مفيش عقاب لو غبت — الشجرة مبتذبلش.</p>
    </section>

    <div class="statbar">
      <div class="st">
        <div class="lab"><span>العهد القديم</span><b>${ar(read.ot)} / ${ar(929)}</b></div>
        <div class="track"><i style="width:${Math.max(2, (read.ot / 929) * 100).toFixed(1)}%"></i></div>
      </div>
      <div class="st">
        <div class="lab"><span>العهد الجديد</span><b>${ar(read.nt)} / ${ar(260)}</b></div>
        <div class="track"><i style="width:${Math.max(2, (read.nt / 260) * 100).toFixed(1)}%"></i></div>
      </div>
    </div>
  `;

  const bb = view.querySelector('#bulk-books');
  if (bb) bb.onclick = () => openBulk({ mode: 'books', onDone: () => renderProgress(view) });
  const br = view.querySelector('#bulk-range');
  if (br) br.onclick = () => openBulk({ mode: 'range', onDone: () => renderProgress(view) });
}

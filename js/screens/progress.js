import { icon, crossFigure, templeFigure } from '../lib/ui.js';
import { ar, esc, daysAgoKey, dateLine } from '../lib/format.js';
import { store, streak, chaptersRead, prayedToday, prayedPct, bookProgress, planFor } from '../lib/state.js';

export async function renderProgress(view) {
  const d = store.data;
  const st = streak();
  const read = chaptersRead();
  const prayed = prayedToday();

  const ot = planFor('ot'), nt = planFor('nt');
  const pairTotal = (ot.info?.chapters || 0) + (nt.info?.chapters || 0);
  const pairRead = Math.round((bookProgress(ot.book) * (ot.info?.chapters || 0)) + (bookProgress(nt.book) * (nt.info?.chapters || 0)));
  const pairPct = pairTotal ? pairRead / pairTotal : 0;

  const cells = [];
  for (let i = 29; i >= 0; i--) {
    const k = daysAgoKey(i);
    const day = d.days[k];
    const on = !!(day && (day.ot || day.nt));
    cells.push(`<i class="${on ? 'on' : ''} ${i === 0 ? 'today' : ''}"></i>`);
  }

  view.innerHTML = `
    <div class="pagehead">
      <h1>تقدمي</h1>
      <p>${dateLine()} · ${st > 0 ? `${ar(st)} يوم ورا بعض` : 'ابدأ النهاردة'}</p>
    </div>

    <section class="hero-figure">
      <div class="cap"><b>خطة الكتابين</b><span>${ar(Math.round(pairPct * 100))}٪</span></div>
      <div style="display:grid;place-items:center;padding:6px 0 2px">
        ${crossFigure(pairPct, 132)}
      </div>
      <div class="big">${esc(ot.info?.name || '')} + ${esc(nt.info?.name || '')}</div>
      <div class="sub">${ar(pairRead)} من ${ar(pairTotal)} إصحاح في الكتابين</div>
    </section>

    <section class="hero-figure" style="margin-top:16px">
      <div class="cap"><b>صلوات النهاردة</b><span>${ar(prayed.length)} / ${ar(7)}</span></div>
      <div style="display:grid;place-items:center;padding:6px 0 2px">
        ${templeFigure(prayedPct(), 132)}
      </div>
      <div class="big">${prayed.length ? 'الهيكل بيتعبأ' : 'الهيكل مستنيك'}</div>
      <div class="sub">${prayed.length ? `${ar(prayed.length)} ساعة صلّيتها النهاردة` : 'ابدأ بأي ساعة من الأجبية'}</div>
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
}

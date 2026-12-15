import { store, planFor, dayNumber, todayDone, streak, chaptersRead, prayedToday, prayedPct, nextHour, HOURS, saveVerse, findSave, isPlanDay, planTime, enabledTestaments } from '../lib/state.js';
import { icon, ringSvg, toast, haptic } from '../lib/ui.js';
import { ar, esc, greeting, dateLine } from '../lib/format.js';
import { verseOfDay } from '../lib/verse.js';
import { refName } from '../lib/bible.js';
import { shouldOffer, canPrompt, install, dismiss, isStandalone } from '../lib/install.js';


function installCard() {
  if (!shouldOffer()) return '';
  const ready = canPrompt();
  return `<section class="card inst" id="instcard">
    <button class="inst-x" id="inst-x" aria-label="إخفاء">${icon('close')}</button>
    <div class="inst-t">
      <b>ثبّت SIRAJ على شاشتك</b>
      <p>${ready
        ? 'هيفتح لوحده من غير شريط المتصفح، والإشعارات هتيجي باسمه هو، مش باسم كروم.'
        : 'لو الزرار مش ظاهر، افتح قائمة كروم (⋮) واختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'}</p>
    </div>
    ${ready ? `<button class="btn btn-gold btn-sm" id="inst-go">${icon('plus')} ثبّت التطبيق</button>` : ''}
  </section>`;
}

export async function renderHome(view) {
  const d = store.data;
  const ot = planFor('ot'), nt = planFor('nt');
  const done = todayDone();
  const v = await verseOfDay();
  const next = nextHour();
  const prayed = prayedToday();
  const read = chaptersRead();
  const st = streak();
  const en = enabledTestaments();
  const rest = !isPlanDay();
  const ptime = planTime();
  const passed = new Date().getHours() >= ptime.hour;

  const row = (t, p, isDone) => `
    <div class="plan-row ${isDone ? 'is-done' : ''}">
      <a class="pr-main" href="#/read/${p.book}/${p.ch}">
        <span class="ic">${icon(t === 'ot' ? 'agpeya' : 'cross')}</span>
        <span class="spacer" style="text-align:right">
          <span class="ttl" style="display:block">${esc(p.info.name)} ${ar(p.ch)}</span>
          <span class="meta" style="display:block">${t === 'ot' ? 'العهد القديم' : 'العهد الجديد'} (${ar(p.info.counts[p.ch - 1])} آية)</span>
        </span>
        <span class="done">${icon('check')}</span>
      </a>
      <a class="pr-swap" href="#/plan/${t}">بدّل</a>
    </div>`;

  const rows = en.map(t => row(t, t === 'ot' ? ot : nt, t === 'ot' ? done.ot : done.nt)).join('');

  let target = null;
  for (const t of en) {
    const isD = t === 'ot' ? done.ot : done.nt;
    if (!isD) { target = t === 'ot' ? ot : nt; break; }
  }
  if (!target) target = en.includes('ot') ? ot : nt;

  let hint = '';
  if (rest) hint = `<p class="hint">النهاردة مش من أيام القراية في خطتك — بس لو حابب، الاتنين مستنيينك.</p>`;
  else if (!done.both) hint = passed
    ? `<p class="hint gold">فات معادك النهاردة (${ptime.time}) — لسه مستنيك</p>`
    : `<p class="hint">معادك النهاردة ${ptime.time}</p>`;

  view.innerHTML = `
    <header class="appbar">
      <button class="iconbtn" id="go-settings" aria-label="الإعدادات">${icon('lamp')}</button>
      <div class="greet">
        <div class="hi">${greeting()} يا <span class="nm">${esc(d.name)}</span></div>
        <div class="sub"><span>${dateLine()}</span>${st > 0 ? `<span class="streak">· ${ar(st)} ${st === 1 ? 'يوم' : 'أيام'} ورا بعض</span>` : ''}</div>
      </div>
      <span style="width:44px"></span>
    </header>

    ${installCard()}

    <section class="card">
      <div class="card-head">
        <span class="card-title">قراءة اليوم</span>
        <div class="row" style="gap:8px">
          <a class="badge ghost" href="#/plan">خطتي</a>
          <span class="badge">${rest ? 'يوم راحة' : `يوم ${ar(dayNumber())}`}</span>
        </div>
      </div>
      ${rows}
      ${hint}
      <a class="btn btn-gold" href="#/read/${target.book}/${target.ch}" style="margin-top:14px">
        ${done.both ? 'اقرا تاني' : 'ابدأ القراءة'} ${icon('chevronLeft')}
      </a>
    </section>

    <section class="card vod">
      <div class="card-head">
        <span class="card-title">آية اليوم</span>
        <span class="badge ghost">من ${esc(v.book)}</span>
      </div>
      <p class="quote">«${esc(v.t)}»</p>
      <div class="ref">${esc(refName(v.b, v.c, v.v))}</div>
      <div class="tools">
        <button class="iconbtn" id="vod-share" aria-label="شارك الآية">${icon('share')}</button>
        <button class="iconbtn" id="vod-save" aria-label="احفظ الآية">${icon('bookmark')}</button>
        <span class="spacer"></span>
        <span class="tiny muted">${ar(v.v)} · ${esc(v.book)}</span>
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <div class="row">
          ${ringSvg(prayedPct())}
          <div>
            <div class="card-title" style="margin-bottom:2px">الأجبية</div>
            <div class="small muted">${next ? `${next.name} · ${next.time}` : ''}</div>
          </div>
        </div>
        <a class="badge" href="#/agpeya">صلّي</a>
      </div>
      <div class="hourchips">
        ${HOURS.map(h => `<a class="chip ${prayed.includes(h.id) ? 'prayed' : ''} ${next && next.id === h.id ? 'on' : ''}" href="#/agpeya/${h.id}">${h.name}</a>`).join('')}
      </div>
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

  view.querySelector('#go-settings').onclick = () => { location.hash = '#/settings'; };

  const instGo = view.querySelector('#inst-go');
  if (instGo) instGo.onclick = async () => {
    const res = await install();
    if (res === 'accepted') toast('اتثبت — افتحه من الشاشة');
    else if (res === 'installed') toast('التطبيق مثبّت خلاص');
    else { renderHome(view); }
  };
  const instX = view.querySelector('#inst-x');
  if (instX) instX.onclick = () => { dismiss(); const c = view.querySelector('#instcard'); if (c) c.remove(); };

  const saveBtn = view.querySelector('#vod-save');
  const id = `${v.b}.${v.c}.${v.v}`;
  if (findSave(id)) saveBtn.style.color = 'var(--gold)';
  saveBtn.onclick = async () => {
    if (findSave(id)) { toast('الآية محفوظة في دفترك'); return; }
    await saveVerse({ id, book: v.b, ch: v.c, v: v.v, text: v.t, color: 'g', note: '', source: 'daily' });
    haptic(10);
    toast('اتحفظت في الدفتر');
    saveBtn.style.color = 'var(--gold)';
  };
  view.querySelector('#vod-share').onclick = async () => {
    const text = `«${v.t}»\n${refName(v.b, v.c, v.v)} — SIRAJ`;
    if (navigator.share) {
      try { await navigator.share({ text }); } catch (e) { /* المستخدم قفل */ }
    } else {
      try { await navigator.clipboard.writeText(text); toast('اتنسخت'); }
      catch (e) { toast('مش قادر أنسخ'); }
    }
  };
}

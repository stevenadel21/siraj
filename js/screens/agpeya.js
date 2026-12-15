import { icon, ringSvg, toast, haptic } from '../lib/ui.js?v=164';
import { ar, esc, greeting, ya } from '../lib/format.js?v=164';
import { store, HOURS, prayedToday, markPrayed, nextHour, prayedPct, currentHour } from '../lib/state.js?v=164';

let data = null;
async function agpeyaData() {
  if (data) return data;
  const res = await fetch('data/agpeya.json', { cache: 'force-cache' });
  data = await res.json();
  return data;
}
export function hourMeta(id) {
  return HOURS.find(h => h.id === id) || HOURS[0];
}

export async function renderAgpeya(view) {
  const hours = await agpeyaData();
  const prayed = prayedToday();
  const next = nextHour();
  const pct = prayedPct();
  const now = currentHour();

  view.innerHTML = `
    <div class="pagehead">
      <h1>الأجبية</h1>
      <p>${(() => { const y = ya(store.data.name); return y ? `${greeting()} ${y} · ` : ''; })()}${now ? `صلاة النهاردة: ${now.name} · ${now.time}` : 'اختار صلاة من السبع'}</p>
    </div>

    <section class="card center" style="padding:20px 18px">
      <div class="row" style="justify-content:center;gap:16px">
        ${ringSvg(now && prayed.includes(now.id) ? 1 : 0, 62)}
        <div style="text-align:right">
          <div class="small muted">${now && prayed.includes(now.id) ? 'صلّيتها النهاردة ✓' : 'صلاة واحدة تكفي نهارك'}</div>
          <div style="font-size:17px;font-weight:700">${now ? now.name : ''}</div>
          <div class="tiny muted">${now ? now.time : ''}${prayed.length ? ` · صلّيت ${ar(prayed.length)} من ${ar(HOURS.length)} النهاردة` : ''}</div>
        </div>
      </div>
      <div class="hourchips" style="justify-content:center;margin-top:16px">
        ${HOURS.map(h => `<span class="chip ${prayed.includes(h.id) ? 'prayed' : ''}" style="cursor:default">${h.name}</span>`).join('')}
      </div>
    </section>

    <div class="booklist" style="margin-top:16px">
      ${HOURS.map(h => {
        const d = hours.find(x => x.id === h.id);
        const isNext = next && next.id === h.id;
        return `<a class="bookitem" href="#/agpeya/${h.id}" style="${isNext ? 'border-color:rgba(216,169,79,.35)' : ''}">
          <span class="ic" style="width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--gold-soft);color:var(--gold);flex:none">${icon('agpeya')}</span>
          <span class="spacer">
            <span class="nm" style="display:block">${esc(d ? d.full : h.name)}</span>
            <span class="ct" style="display:block">${h.time} · ${ar(d ? d.sections.length : 0)} جزء</span>
          </span>
          ${prayed.includes(h.id) ? `<span class="done" style="color:var(--gold);opacity:1">${icon('check')}</span>` : ''}
          ${icon('chevronLeft')}
        </a>`;
      }).join('')}
    </div>
    <p class="tiny center" style="color:var(--dim);margin-top:18px">نصوص الأجبية من الصلوات القبطية الأرثوذكسية المتداولة</p>
  `;
}

export async function renderHour(view, hourId) {
  const hours = await agpeyaData();
  const h = hours.find(x => x.id === hourId);
  const meta = hourMeta(hourId);
  if (!h) { view.innerHTML = `<div class="pagehead"><h1>الساعة مش موجودة</h1></div>`; return; }
  const prayed = prayedToday().includes(hourId);

  const sections = h.sections.map(s => {
    const title = s.title ? `<div class="section-title">${esc(s.title)}</div>` : '';
    const items = s.items.map(it => `<p class="prayer ${it.k === 'psalm' ? 'psalm' : ''}">${esc(it.t)}</p>`).join('');
    if (!s.title && s.items.length === 1) return `<p class="prayer lead">${esc(s.items[0].t)}</p>`;
    return title + items;
  }).join('');

  view.innerHTML = `
    <div class="rtop">
      <a class="iconbtn" href="#/agpeya" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="ttl"><b>${esc(h.name)}</b><span>${h.time} · الأجبية</span></div>
      <span style="width:44px"></span>
    </div>

    <div class="hour-hero">
      <div class="crosses">✧ ✝ ✧</div>
      <h1>${esc(h.full)}</h1>
      <div class="t">${meta.time}</div>
    </div>

    ${sections}

    <div class="endnote" style="margin-top:26px">
      ${prayed
        ? `<div class="t" style="color:var(--gold);font-weight:600">صلّيتها النهاردة ✓</div>
           <a class="btn btn-ghost btn-sm" href="#/agpeya">رجوع للأجبية</a>`
        : `<div class="t">خلصت الصلاة؟</div>
           <button class="btn btn-gold btn-sm" id="prayed">${icon('check')} صلّيتها</button>`}
    </div>
    <p class="tiny center" style="color:var(--dim);margin-top:18px">نص الصلاة من الأجبية القبطية</p>
  `;

  const btn = view.querySelector('#prayed');
  if (btn) btn.onclick = () => {
    markPrayed(hourId);
    haptic(14);
    toast('اتحسبت — الهيكل كبر');
    location.hash = '#/agpeya';
  };
}

import { dailyLine } from '../lib/voice.js?v=428';
import { icon, toast, emptyState, askSheet } from '../lib/ui.js?v=428';
import { ar, esc, dateLine, duration, withYa, ya } from '../lib/format.js?v=428';
import { store, removeSave, removeReflection, hideRemoteReflection, planFor, enabledTestaments } from '../lib/state.js?v=428';
import { deleteRemoteReflection } from '../lib/reflections.js?v=428';
import { bookInfo, refName } from '../lib/bible.js?v=428';
import { payloadOf, linkFor, fitsLink, shareCard } from '../lib/share.js?v=428';

const COLORS = { g: '#C89A3E', gr: '#4E7A57', b: '#3E6486', w: '#8A7A63' };


function openShare(refl) {
  const payload = payloadOf(refl, store.data.name);
  const link = linkFor(payload);
  const sheet = document.createElement('div');
  sheet.className = 'cfx';
  sheet.innerHTML = `<div class="cfx-box">
      <b>شارك التأمل</b>
      <p>${link ? 'صورة جاهزة تبعتاها، أو لينك بيفتح التأمل من غير ما حد يعمل حساب.' : 'التأمل طويل على لينك، فالصورة هي الطريقة.'}</p>
      <button class="btn btn-gold btn-sm" id="sh-img">${icon('share')} ابعت صورة</button>
      ${link ? `<button class="btn btn-ghost btn-sm" id="sh-link" style="margin-top:8px">${icon('bookOpen')} انسخ اللينك</button>` : ''}
      <button class="btn btn-ghost btn-sm" id="sh-no" style="margin-top:8px">إلغاء</button>
    </div>`;
  document.body.appendChild(sheet);
  const close = () => sheet.remove();
  sheet.querySelector('#sh-no').onclick = close;
  sheet.onclick = e => { if (e.target === sheet) close(); };
  sheet.querySelector('#sh-img').onclick = async () => {
    close();
    toast('بنجهّز الصورة…');
    const r = await shareCard(payload, store.data.theme);
    if (r === 'shared') toast('اتبعتت');
    else if (r === 'downloaded') toast('الصورة اتحفظت');
    else if (r === 'failed') toast('ماعرفتش أجهّز الصورة');
  };
  const lk = sheet.querySelector('#sh-link');
  if (lk) lk.onclick = async () => {
    close();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'تأمل من SIRAJ', url: link });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      toast('اللينك اتنسخ');
    } catch (e) {
      const ok = await askSheet({ title: 'لينك التأمل', body: link, ok: 'انسخ', cancel: 'خلاص لا' });
      if (ok) { try { await navigator.clipboard.writeText(link); toast('اللينك اتنسخ'); } catch (e2) {} }
    }
  };
}

export async function renderNotebook(view) {
  let tab = sessionStorage.getItem('siraj.nbtab') || 'verses';

  const draw = () => {
    const saves = store.saves;
    const refs = store.reflections;

    const versesHtml = saves.length ? saves.map(s => {
      const info = bookInfo(s.book);
      return `<div class="note-item" data-id="${esc(s.id)}" style="--art:url('../assets/scenes/books-art/${esc(s.book)}.webp')">
        <div class="top">
          <span style="width:10px;height:10px;border-radius:99px;background:${COLORS[s.color] || COLORS.g};flex:none"></span>
          <span class="ref">${esc(refName(s.book, s.ch, s.v))}</span>
          <span class="spacer"></span>
          <button class="iconbtn del" data-kind="save" data-id="${esc(s.id)}" style="width:34px;height:34px;border-radius:10px" aria-label="امسح">${icon('trash')}</button>
        </div>
        <div class="txt">«${esc(s.text)}»</div>
        ${s.note ? `<div class="mynote">${esc(s.note)}</div>` : ''}
        <div class="orn" aria-hidden="true"><i></i>✝<i></i></div>
        <div class="foot"><span>${esc(info ? info.name : '')}</span></div>
      </div>`;
    }).join('') : (() => {
      const pt = planFor(enabledTestaments()[0] || 'ot');
      const href = pt && pt.book ? `#/read/${pt.book}/${pt.ch}` : '#/bible';
      return emptyState('bookmark', withYa('الدفتر لسه فاضي', store.data.name), 'دوس على أي آية في القراية واحفظها هنا', { href, label: 'افتح القراية' });
    })();

    const refsHtml = refs.length ? refs.map(r => `<div class="note-item" data-id="${esc(r.id)}">
        <div class="top">
          <span class="ref">${esc(refName(r.book, r.ch, r.verse))}</span>
          <span class="badge ghost" style="font-size:10px">${r.kind === 'voice' ? 'صوت' : 'كتابة'}</span>
          ${r.anon ? '<span class="badge ghost" style="font-size:10px">بدون اسم</span>' : ''}
          <span class="spacer"></span>
          <button class="iconbtn shr" data-id="${esc(r.id)}" style="width:34px;height:34px;border-radius:10px" aria-label="شارك">${icon('share')}</button>
          <button class="iconbtn del" data-kind="ref" data-id="${esc(r.id)}" style="width:34px;height:34px;border-radius:10px" aria-label="امسح">${icon('trash')}</button>
        </div>
        ${r.text ? `<div class="txt" style="font-family:Plex,sans-serif;font-size:14px;line-height:1.8">${esc(r.text)}</div>` : ''}
        ${r.kind === 'voice' ? `<div class="audioslot" data-id="${esc(r.id)}"></div>` : ''}
        <div class="foot"><span>${esc(dateLine(new Date(r.at)))}</span>${r.dur ? `<span>· ${duration(r.dur)}</span>` : ''}</div>
      </div>`).join('') : emptyState('pen', withYa('مفيش تأملات لسه', store.data.name), 'من أي إصحاح اضغط «قل تأملك» وسجّل صوتك');

    view.innerHTML = `
      <div class="nb-top"><a class="hero-btn hero-home" href="#/" aria-label="الرئيسية">${icon('home')}</a></div>
      <div class="pagehead nb-head">
        <h1>مذكراتي</h1>
        <p>${ar(saves.length)} آية محفوظة · ${ar(refs.length)} تأمل</p>
        ${(() => { const l = dailyLine('notebook', store.data.name); return l ? `<p class="name-line">${esc(l)}</p>` : ''; })()}
      </div>
      <div class="tabs">
        <button data-t="verses" class="${tab === 'verses' ? 'on' : ''}">الآيات</button>
        <button data-t="refs" class="${tab === 'refs' ? 'on' : ''}">التأملات</button>
      </div>
      <div>${tab === 'verses' ? versesHtml : refsHtml}</div>
    `;

    view.querySelectorAll('.tabs button').forEach(b => {
      b.onclick = () => { tab = b.dataset.t; sessionStorage.setItem('siraj.nbtab', tab); draw(); };
    });

        view.querySelectorAll('.shr').forEach(b => {
      b.onclick = () => {
        const r = store.reflections.find(x => x.id === b.dataset.id);
        if (r) openShare(r);
      };
    });

view.querySelectorAll('.audioslot').forEach(slot => {
      const r = store.reflections.find(x => x.id === slot.dataset.id);
      if (!r || !r.audio) return;
      const url = URL.createObjectURL(r.audio);
      slot.innerHTML = `<div class="row" style="margin-top:10px">
        <button class="iconbtn" style="width:38px;height:38px;border-radius:11px">${icon('play')}</button>
        <div class="track" style="flex:1"><i style="width:0%"></i></div>
      </div>`;
      const btn = slot.querySelector('button'), bar = slot.querySelector('.track i');
      const audio = new Audio(url);
      audio.ontimeupdate = () => { if (audio.duration) bar.style.width = (audio.currentTime / audio.duration * 100) + '%'; };
      audio.onended = () => { btn.innerHTML = icon('play'); bar.style.width = '0%'; };
      btn.onclick = () => {
        if (audio.paused) { audio.play(); btn.innerHTML = icon('pause'); }
        else { audio.pause(); btn.innerHTML = icon('play'); }
      };
    });

    view.querySelectorAll('.del').forEach(btn => {
      btn.onclick = async () => {
        const { kind, id } = btn.dataset;
        const ok = kind === 'save'
          ? await askSheet({ title: 'تمسح الآية من الدفتر؟', body: 'الآية هتخرج من دفترك، ومش هترجع لوحدها.', ok: 'امسح', cancel: 'خلاص لا', danger: true })
          : await askSheet({ title: 'تمسح التأمل ده؟', body: 'التأمل هيتشال من دفترك ومن تأملات الإصحاح، ومش هينفع ترجّعه تاني.', ok: 'امسح', cancel: 'خلاص لا', danger: true });
        if (!ok) return;
        if (kind === 'save') await removeSave(id);
        else {
          const rec = await removeReflection(id);
          // نسخة السيرفر: بنحاول نمسحها، ولو رفضت بنخفيها من عرض تأملات الإصحاح
          if (rec && rec.remoteId) {
            hideRemoteReflection(rec.remoteId);
            deleteRemoteReflection(rec.remoteId).catch(() => {});
          }
        }
        toast('اتمسح');
        draw();
      };
    });
  };
  draw();
}

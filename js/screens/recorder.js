import { icon, toast, haptic } from '../lib/ui.js?v=371';
import { ar, esc, duration, withYa } from '../lib/format.js?v=371';
import { bookInfo, getChapter, refName } from '../lib/bible.js?v=371';
import { store, saveReflection, persist, setReflectionRemote } from '../lib/state.js?v=371';
import { publishReflection } from '../lib/reflections.js?v=371';

export async function renderRecorder(view, bookId, ch, verse = null) {
  const b = bookInfo(bookId);
  const verses = await getChapter(bookId, ch);
  const verseText = verses[0] || '';
  const anon = store.data.anon;

  view.innerHTML = `
    <div class="rtop" style="background:none">
      <button class="fschip" id="save-top" style="border:0;background:none;color:var(--gold);font-weight:700">حفظ</button>
      <div class="ttl"><b>تأمل جديد</b><span>${esc(refName(bookId, ch, verse))}</span></div>
      <a class="iconbtn" href="#/read/${bookId}/${ch}" aria-label="رجوع">${icon('close')}</a>
    </div>

    <div class="rec-hero">
      <h1>ما الذي لمسك في هذا الأصحاح؟</h1>
      <p class="q">${withYa('سجّل صوتك أو اكتبه', store.data.name)} — يفضل معاك بعد ما تقفل التطبيق</p>
    </div>

    <div class="seg">
      <button id="tab-voice" class="on">${icon('mic')} صوت</button>
      <button id="tab-text">${icon('pen')} كتابة</button>
    </div>

    <div id="pane-voice">
      <div class="micwrap">
        <button class="micbtn" id="micbtn" aria-label="ابدأ التسجيل">${icon('mic')}</button>
      </div>
      <div class="rec-timer" id="timer">دوس على المايك واتكلم</div>
      <div class="wave" id="wave">${Array.from({ length: 32 }, () => '<i style="height:4px"></i>').join('')}</div>
      <div id="take" style="display:none" class="rec-card">
        <div class="row">
          <button class="iconbtn" id="playtake" aria-label="اسمع التسجيل">${icon('play')}</button>
          <div class="spacer" style="text-align:right">
            <div class="small" id="takedur"></div>
            <div class="tiny muted">التسجيل جاهز — تقدر تسمعه قبل الحفظ</div>
          </div>
          <button class="iconbtn" id="deltake" aria-label="امسح التسجيل">${icon('trash')}</button>
        </div>
      </div>
    </div>

    <div id="pane-text" style="display:none">
      <div class="rec-card">
        <textarea id="reftxt" placeholder="اكتب اللي جواك هنا…">${''}</textarea>
      </div>
    </div>

    <div class="switch">
      <span class="lab"><b>يظهر للقراء بدون اسمك</b><span>تأملك بيتنشر مجهول — اسمك مش بيظهر لحد</span></span>
      <button class="tgl ${anon ? 'on' : ''}" id="anon" role="switch" aria-checked="${anon}" aria-label="إخفاء الاسم"></button>
    </div>

    <button class="btn btn-gold" id="save" style="margin-top:16px">${icon('check')} احفظ التأمل</button>
    <p class="tiny center muted" style="margin-top:14px">التأمل بيتحفظ على الموبايل بس في النسخة دي</p>
  `;

  let mode = 'voice';
  let anonState = anon;
  let mediaRecorder = null, stream = null, chunks = [], audioCtx = null, analyser = null, rafId = null;
  let startedAt = 0, timerId = null, recBlob = null, recDur = 0, audioUrl = null, audioEl = null;

  const wave = view.querySelector('#wave');
  const bars = [...wave.querySelectorAll('i')];
  const timerEl = view.querySelector('#timer');
  const micBtn = view.querySelector('#micbtn');
  const takeBox = view.querySelector('#take');

  const stopMeter = () => {
    if (rafId) cancelAnimationFrame(rafId), rafId = null;
    if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
    analyser = null;
    bars.forEach(bar => { bar.style.height = '4px'; });
  };
  const cleanup = () => {
    clearInterval(timerId);
    stopMeter();
    if (mediaRecorder && mediaRecorder.state === 'recording') { try { mediaRecorder.stop(); } catch (e) {} }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (audioEl) { audioEl.pause(); audioEl = null; }
  };
  window.__screenCleanup = cleanup;

  const setMode = (m) => {
    mode = m;
    view.querySelector('#tab-voice').classList.toggle('on', m === 'voice');
    view.querySelector('#tab-text').classList.toggle('on', m === 'text');
    view.querySelector('#pane-voice').style.display = m === 'voice' ? '' : 'none';
    view.querySelector('#pane-text').style.display = m === 'text' ? '' : 'none';
  };
  view.querySelector('#tab-voice').onclick = () => setMode('voice');
  view.querySelector('#tab-text').onclick = () => setMode('text');

  view.querySelector('#anon').onclick = (e) => {
    anonState = !anonState;
    e.currentTarget.classList.toggle('on', anonState);
    e.currentTarget.setAttribute('aria-checked', String(anonState));
    store.data.anon = anonState; persist(); haptic(6);
  };

  let asking = false;
  async function startRec() {
    if (asking) return;
    asking = true;
    timerEl.textContent = 'بنستأذن المايك…';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      asking = false;
      timerEl.textContent = 'دوس على المايك واتكلم';
      toast('مش قادر أوصل للمايك — لازم تسمح بالوصول');
      return;
    }
    // طلب الإذن ممكن يفضل معلّق (حد قفل الطلب من غير ما يجاوب)،
    // فبنحط سقف زمني بدل ما الشاشة تفضل على «بنستأذن» ومفيش أي حاجة بتحصل
    let lateDeny = false;
    const gum = navigator.mediaDevices.getUserMedia({ audio: true });
    gum.then(st => { if (lateDeny) st.getTracks().forEach(t => t.stop()); }).catch(() => {});
    try {
      stream = await Promise.race([
        gum,
        new Promise((_, rej) => setTimeout(() => { lateDeny = true; rej(new Error('mic-timeout')); }, 9000)),
      ]);
    } catch (err) {
      asking = false;
      timerEl.textContent = 'دوس على المايك واتكلم';
      toast('مش قادر أوصل للمايك — لازم تسمح بالوصول');
      return;
    }
    asking = false;
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
    mediaRecorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks = [];
    mediaRecorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mediaRecorder.onstop = () => {
      recBlob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' });
      recDur = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      audioUrl = URL.createObjectURL(recBlob);
      takeBox.style.display = 'block';
      view.querySelector('#takedur').textContent = `تسجيل ${duration(recDur)}`;
      micBtn.classList.remove('rec');
      stopMeter();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    };
    mediaRecorder.start();
    startedAt = Date.now();
    micBtn.classList.add('rec');
    haptic(10);
    timerEl.innerHTML = 'بيسجل… <b>٠:٠٠</b>';
    clearInterval(timerId);
    timerId = setInterval(() => {
      const s = Math.round((Date.now() - startedAt) / 1000);
      timerEl.innerHTML = `بيسجل… <b>${duration(s)}</b>`;
    }, 250);

    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      const loop = () => {
        if (!analyser) return;
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
        const rms = Math.sqrt(sum / buf.length);
        const h = Math.max(4, Math.min(56, rms * 240));
        bars.push(bars.shift());
        bars[bars.length - 1].style.height = h + 'px';
        rafId = requestAnimationFrame(loop);
      };
      loop();
    } catch (e) { /* الموجة مش أساسية */ }
  }

  function stopRec() {
    clearInterval(timerId);
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    micBtn.classList.remove('rec');
  }

  micBtn.onclick = () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') stopRec();
    else startRec();
  };

  view.querySelector('#playtake').onclick = () => {
    if (!audioUrl) return;
    if (!audioEl) { audioEl = new Audio(audioUrl); }
    if (audioEl.paused) { audioEl.play(); view.querySelector('#playtake').innerHTML = icon('pause'); }
    else { audioEl.pause(); view.querySelector('#playtake').innerHTML = icon('play'); }
    audioEl.onended = () => { view.querySelector('#playtake').innerHTML = icon('play'); };
  };
  view.querySelector('#deltake').onclick = () => {
    recBlob = null; recDur = 0; takeBox.style.display = 'none';
    if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = null; }
    if (audioEl) { audioEl.pause(); audioEl = null; }
    timerEl.textContent = 'دوس على المايك واتكلم';
    toast('اتمسح');
  };

  async function save() {
    const text = view.querySelector('#reftxt').value.trim();
    const kind = mode === 'text' ? 'text' : (recBlob ? 'voice' : 'text');
    if (kind === 'voice' && !recBlob) { toast('لسه مسجلتش حاجة'); return; }
    if (kind === 'text' && !text) { toast('اكتب حاجة الأول'); return; }
    const entry = {
      book: bookId, ch, verse: verse || null, kind, anon: anonState,
      text: text || '', dur: recDur || 0,
    };
    if (kind === 'voice' && recBlob) entry.audio = recBlob;
    const item = await saveReflection(entry);
    haptic(16);
    // بينشر على طول في تأملات الإصحاح، والدفتر بيحتفظ بنسخته
    // من غير اسم = بينشر «بدون اسم»؛ وممنوع أي اسم افتراضي يوصل للسيرفر
    const name = anonState ? null : (String(store.data.name || '').trim() || null);
    const pub = await publishReflection({
      book: bookId, chapter: ch,
      body: text,
      displayName: name,
      audioBlob: kind === 'voice' ? recBlob : null,
    }).catch(() => ({ ok: false }));
    // بنربط صف الدفتر بصف السيرفر عشان لو مسح التأمل يلاقي نسخته المنشورة
    if (item && pub && pub.id) await setReflectionRemote(item.id, pub.id, pub.audioUrl).catch(() => {});
    const who = (store.data.name || '').trim();
    const thanks = who ? `شكرًا يا ${who} على تأملك، ومستنيين منك تاني` : 'شكرًا على تأملك، ومستنيين منك تاني';
    toast(pub && pub.ok ? thanks : 'اتحفظ في دفترك — النشر ماحصلش');
    cleanup();
    window.__screenCleanup = null;
    location.hash = `#/read/${bookId}/${ch}`;
  }
  view.querySelector('#save').onclick = save;
  view.querySelector('#save-top').onclick = save;
}

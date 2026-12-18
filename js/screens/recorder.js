import { icon, toast, haptic, pickSheet } from '../lib/ui.js?v=425';
import { ar, esc, duration, withYa } from '../lib/format.js?v=425';
import { bookInfo, getChapter, refName } from '../lib/bible.js?v=425';
import { store, saveReflection, persist, setReflectionRemote } from '../lib/state.js?v=425';
import { publishPublic, publishGroup, createGroup, groupInfo, groupCodePretty } from '../lib/reflections.js?v=425';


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

  function addGroup(code, label) {
    const list = Array.isArray(store.data.groups) ? store.data.groups.slice() : [];
    if (!list.some(g => g.code === code)) list.push({ code, label: label || 'مجموعة' });
    store.data.groups = list;
    persist();
  }

  /* شيت بيعرض الكود: ده المفتاح، وبنقوله بالراحة من غير لف */
  function codeSheet(code) {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'ask-wrap';
      const scrim = document.createElement('div');
      scrim.className = 'ask-scrim';
      const sheet = document.createElement('div');
      sheet.className = 'ask-sheet';
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'true');
      const t = document.createElement('b');
      t.className = 'ask-t';
      t.textContent = 'كود المجموعة';
      const b = document.createElement('p');
      b.className = 'ask-b';
      b.textContent = 'الكود ده هو مفتاح المجموعة: اللي معاه الكود بس يقدر يقرا تأملاتها. ابعته للي معاك، ولو ضاع مفيش استرجاع.';
      const codeEl = document.createElement('div');
      codeEl.textContent = groupCodePretty(code);
      codeEl.dir = 'ltr';
      codeEl.style.cssText = 'font-size:15px;letter-spacing:.5px;text-align:center;padding:12px;border-radius:14px;border:1px solid rgba(213,182,135,.28);margin:4px 0 12px;word-break:break-all';
      const row = document.createElement('div');
      row.className = 'ask-row';
      const cp = document.createElement('button');
      cp.className = 'ask-ok';
      cp.textContent = 'انسخ الكود';
      const no = document.createElement('button');
      no.className = 'ask-no';
      no.textContent = 'تمام';
      row.appendChild(cp); row.appendChild(no);
      sheet.appendChild(t); sheet.appendChild(b); sheet.appendChild(codeEl); sheet.appendChild(row);
      wrap.appendChild(scrim); wrap.appendChild(sheet);
      document.body.appendChild(wrap);
      const close = () => { wrap.remove(); resolve(); };
      scrim.onclick = close;
      no.onclick = close;
      cp.onclick = async () => {
        try { await navigator.clipboard.writeText(groupCodePretty(code)); toast('اتنسخ'); } catch (e) { toast('انسخه بإيدك'); }
      };
    });
  }

  /* إدخال كود مجموعة موجودة */
  function codeInputSheet() {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'ask-wrap';
      const scrim = document.createElement('div');
      scrim.className = 'ask-scrim';
      const sheet = document.createElement('div');
      sheet.className = 'ask-sheet';
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'true');
      const t = document.createElement('b');
      t.className = 'ask-t';
      t.textContent = 'اكتب كود المجموعة';
      const b = document.createElement('p');
      b.className = 'ask-b';
      b.textContent = 'الكود هو المفتاح — من غيره مفيش حد يقدر يقرا تأملات المجموعة.';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.dir = 'ltr';
      inp.autocapitalize = 'off';
      inp.autocomplete = 'off';
      inp.spellcheck = false;
      inp.placeholder = 'XXXXX XXXXX XXXXX';
      inp.style.cssText = 'width:100%;box-sizing:border-box;font-size:15px;padding:12px;border-radius:14px;border:1px solid rgba(213,182,135,.28);background:transparent;color:inherit;text-align:center;margin:4px 0 12px';
      const row = document.createElement('div');
      row.className = 'ask-row';
      const ok = document.createElement('button');
      ok.className = 'ask-ok';
      ok.textContent = 'افتح';
      const no = document.createElement('button');
      no.className = 'ask-no';
      no.textContent = 'خلاص لا';
      row.appendChild(ok); row.appendChild(no);
      sheet.appendChild(t); sheet.appendChild(b); sheet.appendChild(inp); sheet.appendChild(row);
      wrap.appendChild(scrim); wrap.appendChild(sheet);
      document.body.appendChild(wrap);
      const close = v => { wrap.remove(); resolve(v); };
      scrim.onclick = () => close(null);
      no.onclick = () => close(null);
      ok.onclick = () => close(inp.value || null);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') close(inp.value || null); });
      setTimeout(() => { try { inp.focus(); } catch (e) {} }, 40);
    });
  }

  /* بعد الحفظ: التأمل يبان فين؟ خاص / عام / لمجموعة */
  async function publishFlow(item) {
    const text = String(item.text || '').trim();
    if (!text) return;
    const where = await pickSheet({
      title: 'تأملك ده يبان فين؟',
      body: '«خاص» بيفضل على جهازك لوحده. «عام» بيتحفظ في التطبيق وبيبان لأي حد بيستخدم سراج، باسمك أو «بدون اسم».',
      options: [
        { label: 'خاص — على جهازي بس', value: 'private' },
        { label: 'عام — لكل الناس', value: 'public' },
        { label: 'لمجموعة — بالكود', value: 'group' },
        { label: 'خلاص لا', value: null, cancel: true },
      ],
    });
    if (!where || where === 'private') return;
    const nm = anonState ? '' : String(store.data.name || '').trim();
    if (where === 'public') {
      const r = await publishPublic({ book: bookId, chapter: ch, body: text, displayName: nm });
      if (r.ok) {
        await setReflectionRemote(item.id, r.id, null);
        toast('اتنشر — أي حد بيستخدم سراج يقدر يقراه');
      } else toast('ماعرفتش أنشر دلوقتي');
      return;
    }
    const groups = Array.isArray(store.data.groups) ? store.data.groups : [];
    const opts = groups.map(g => ({ label: g.label || 'مجموعة', value: g.code }));
    opts.push({ label: 'مجموعة جديدة', value: '__new' });
    opts.push({ label: 'عندي كود', value: '__join' });
    opts.push({ label: 'خلاص لا', value: null, cancel: true });
    const pick = await pickSheet({ title: 'تنشر في أي مجموعة؟', options: opts });
    if (!pick) return;
    let code = pick;
    if (pick === '__new') {
      const g = await createGroup('مجموعتي');
      if (!g.ok) { toast('ماعرفتش أعمل المجموعة'); return; }
      code = g.code;
      addGroup(g.code, g.label);
      await codeSheet(g.code);
    } else if (pick === '__join') {
      const entered = await codeInputSheet();
      if (!entered) return;
      const info = await groupInfo(entered);
      if (!info) { toast('الكود مش مظبوط'); return; }
      code = info.code;
      addGroup(info.code, info.label);
    }
    const r = await publishGroup({ code, book: bookId, chapter: ch, body: text, displayName: nm });
    toast(r.ok ? 'اتنشر في المجموعة' : 'ماعرفتش أنشر دلوقتي');
  }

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
    // التأمل بيتحفظ على الجهاز وبس — مفيش أي حاجة بتطلع للسيرفر،
    // فمفيش حد تاني يقدر يشوفه، لا من قايمة ولا من غيرها
    const who = (store.data.name || '').trim();
    toast(who ? `اتحفظ في دفترك يا ${who}` : 'اتحفظ في دفترك');
    cleanup();
    window.__screenCleanup = null;
    await publishFlow(item);
    location.hash = `#/read/${bookId}/${ch}`;
  }
  view.querySelector('#save').onclick = save;
  view.querySelector('#save-top').onclick = save;
}

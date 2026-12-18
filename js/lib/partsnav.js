/* شريط تنقل داخلي لأي نص طويل (صلاة أو قداس): عناصر بأسماء الأجزاء الحقيقية،
   بيثبت فوق وأنت بتنزل، وبيتحدد لوحده مع القراية، والضغط بينقلك للجزء. */
export function mountPartsNav(view, items, opts = {}) {
  const list = (items || []).filter(x => x && x.label && x.id);
  if (list.length < 2) return null;
  const host = opts.host || view;
  const scroller = opts.scroller || null;   // لو المحتوى جوه حاوية بتمرر لوحدها
  const bar = document.createElement('div');
  bar.className = 'pnav';
  bar.setAttribute('role', 'navigation');
  bar.setAttribute('aria-label', opts.ariaLabel || 'أجزاء النص');
  const arrows = !!opts.arrows;
  bar.innerHTML = `<div class="pnav-in">${list.map((it, i) =>
    `<button class="pnav-chip${i === 0 ? ' on' : ''}" data-i="${i}">${it.label}</button>`).join('')}</div>`;
  if (arrows) {
    // سابق/تالي: تنقّل جزء جزء من غير ما تدور في الشريط
    const mk = (dir, label, glyph) => {
      const b = document.createElement('button');
      b.className = 'pnav-step pnav-' + dir;
      b.setAttribute('aria-label', label);
      b.innerHTML = glyph;
      return b;
    };
    const prev = mk('prev', 'الجزء السابق', '‹');
    const next = mk('next', 'الجزء التالي', '›');
    bar.insertBefore(prev, bar.firstChild);
    bar.appendChild(next);
    prev.onclick = () => chips[Math.max(0, cur - 1)].click();
    next.onclick = () => chips[Math.min(chips.length - 1, cur + 1)].click();
  }
  // لازم يتحط جوه الحاوية اللي بتطول مع المحتوى، مش جوه عنصر بارتفاعه هو
  if (opts.before && opts.before.parentNode) opts.before.parentNode.insertBefore(bar, opts.before);
  else host.appendChild(bar);

  const inner = bar.querySelector('.pnav-in');
  const chips = [...bar.querySelectorAll('.pnav-chip')];
  const secs = list.map(it => document.getElementById(it.id)).filter(Boolean);
  let cur = 0;
  let lock = 0;

  const setActive = (i, scroll = true) => {
    if (i === cur && !scroll) return;
    cur = i;
    chips.forEach((c, k) => c.classList.toggle('on', k === i));
    if (!scroll) return;
    const c = chips[i];
    if (!c) return;
    const target = c.offsetLeft - (inner.clientWidth - c.offsetWidth) / 2;
    try { inner.scrollTo({ left: target, behavior: 'smooth' }); } catch (e) { inner.scrollLeft = target; }
  };

  const pick = () => {
    if (Date.now() < lock) return;
    const top = bar.getBoundingClientRect().bottom + 12;
    let idx = 0;
    secs.forEach((el, i) => { if (el.getBoundingClientRect().top <= top) idx = i; });
    if (idx !== cur) setActive(idx);
  };

  /* الارتفاع اللي بيتشال فوق الجزء لازم يشمل كل الشرائط الثابتة فوق شريط الأجزاء،
     مش شريط الأجزاء لوحده: في الأجبية شريط عنوان الساعة ثابت فوقه بـ44px،
     وكان الجزء بيتوقف تحته فالسطر الأول من الكارت بيتخبّى ورا الشريط. */
  const stickyAbove = () => {
    let h = 0;
    let prev = bar.previousElementSibling;
    while (prev) {
      const cs = getComputedStyle(prev);
      if (cs.position === 'sticky' || cs.position === 'fixed') h += prev.getBoundingClientRect().height;
      prev = prev.previousElementSibling;
    }
    return h;
  };

  chips.forEach((c) => {
    c.onclick = () => {
      const i = Number(c.dataset.i);
      const el = secs[i];
      if (!el) return;
      lock = Date.now() + 700;      // مانخليش المراقب يرجّعنا لعنصر تاني وإحنا بنتحرك
      setActive(i);
      const off = bar.offsetHeight + stickyAbove() + 10;
      if (scroller) {
        const dy = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - off;
        try { scroller.scrollTo({ top: Math.max(0, dy), behavior: 'smooth' }); } catch (e) { scroller.scrollTop = Math.max(0, dy); }
      } else {
        const y = window.scrollY + el.getBoundingClientRect().top - off;
        try { window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); } catch (e) { window.scrollTo(0, Math.max(0, y)); }
      }
      // بعد ما التمرير يهدى، بنخلي التحديد يتبع المكان اللي وقفنا فيه فعلاً
      setTimeout(() => { lock = 0; pick(); }, 850);
    };
  });

  let raf = 0;
  const onScroll = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; pick(); });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  if (scroller) scroller.addEventListener('scroll', onScroll, { passive: true });
  setTimeout(pick, 60);

  return {
    el: bar,
    destroy() { window.removeEventListener('scroll', onScroll); if (scroller) scroller.removeEventListener('scroll', onScroll); },
  };
}

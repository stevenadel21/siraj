/* شريط تنقل داخلي لأي نص طويل (صلاة أو قداس): عناصر بأسماء الأجزاء الحقيقية،
   بيثبت فوق وأنت بتنزل، وبيتحدد لوحده مع القراية، والضغط بينقلك للجزء. */
export function mountPartsNav(view, items, opts = {}) {
  const list = (items || []).filter(x => x && x.label && x.id);
  if (list.length < 2) return null;
  const host = opts.host || view;
  const bar = document.createElement('div');
  bar.className = 'pnav';
  bar.setAttribute('role', 'navigation');
  bar.setAttribute('aria-label', opts.ariaLabel || 'أجزاء النص');
  bar.innerHTML = `<div class="pnav-in">${list.map((it, i) =>
    `<button class="pnav-chip${i === 0 ? ' on' : ''}" data-i="${i}">${it.label}</button>`).join('')}</div>`;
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

  chips.forEach((c) => {
    c.onclick = () => {
      const i = Number(c.dataset.i);
      const el = secs[i];
      if (!el) return;
      lock = Date.now() + 700;      // مانخليش المراقب يرجّعنا لعنصر تاني وإحنا بنتحرك
      setActive(i);
      const y = window.scrollY + el.getBoundingClientRect().top - bar.offsetHeight - 10;
      try { window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); } catch (e) { window.scrollTo(0, Math.max(0, y)); }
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
  setTimeout(pick, 60);

  return {
    el: bar,
    destroy() { window.removeEventListener('scroll', onScroll); },
  };
}

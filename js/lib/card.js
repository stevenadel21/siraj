/* كارت مشاركة الآية — بيت رسم على canvas بالخط نفسه بتاع القراية */
const ART = 'assets/scenes/steven-night-art.jpg';

function loadImg(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
}

function drawCover(g, im, W, H) {
  const s = Math.max(W / im.width, H / im.height);
  const w = im.width * s, h = im.height * s;
  g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
}

function wrap(g, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; }
    else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderCard(text, ref, kind) {
  const W = 1080, H = kind === 'story' ? 1920 : 1080;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  try {
    await document.fonts.load('700 64px "Noto Naskh Arabic"');
    await document.fonts.load('600 30px Plex');
  } catch (e) {}

  const im = await loadImg(ART).catch(() => null);
  g.fillStyle = '#1A1611';
  g.fillRect(0, 0, W, H);
  if (im) drawCover(g, im, W, H);

  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(12,10,8,.58)');
  grad.addColorStop(.42, 'rgba(12,10,8,.80)');
  grad.addColorStop(1, 'rgba(12,10,8,.92)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  const maxW = W - 200;
  const body = String(text || '').trim();
  let size = kind === 'story' ? 132 : 112;
  let lines = [];
  for (; size >= 30; size -= 2) {
    g.font = `700 ${size}px "Noto Naskh Arabic", serif`;
    lines = wrap(g, body, maxW);
    const lh = size * 1.62;
    if (lines.length * lh < H * 0.50) break;
  }
  const lh = size * 1.62;
  const blockH = lines.length * lh;
  const cy = H * (kind === 'story' ? 0.42 : 0.44);
  let y = cy - blockH / 2 + lh * 0.72;

  g.textAlign = 'center';
  g.direction = 'rtl';
  g.fillStyle = '#FBF3E2';
  g.shadowColor = 'rgba(0,0,0,.55)';
  g.shadowBlur = 22;
  g.shadowOffsetY = 4;
  for (const line of lines) {
    g.fillText(line, W / 2, y);
    y += lh;
  }
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;

  const after = cy + blockH / 2 + 64;
  g.strokeStyle = 'rgba(216,169,79,.85)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(W / 2 - 40, after);
  g.lineTo(W / 2 + 40, after);
  g.stroke();

  g.font = '600 34px Plex, Cairo, sans-serif';
  g.fillStyle = '#EDCC8C';
  // الإصحاح قبل الآية — كل جزء لوحده عشان الترتيب ما يتقلبش
  {
    const clean = String(ref || '').replace(/[\u200E\u200F\u2066-\u2069]/g, '').trim();
    const sp = clean.lastIndexOf(' ');
    const nm = sp > 0 ? clean.slice(0, sp) : '';
    const num = sp > 0 ? clean.slice(sp + 1) : clean;
    const y = after + 72;
    const parts = num.split(':');
    g.direction = 'ltr';
    g.textAlign = 'left';
    const wA = g.measureText(parts[0] || '').width;
    const wC = parts.length > 1 ? g.measureText(':').width : 0;
    const wB = parts.length > 1 ? g.measureText(parts[1] || '').width : 0;
    const numW = wA + wC + wB;
    const gapW = g.measureText(' ').width;
    const nameW = nm ? g.measureText(nm).width : 0;
    const total = numW + (nm ? gapW + nameW : 0);
    let x = W / 2 - total / 2;
    // من الشمال لليمين: الآية، النقطتين، الإصحاح — فالقراية بالعربي تطلع إصحاح:آية
    if (parts.length > 1) {
      g.fillText(parts[1] || '', x, y);
      x += wB;
      g.fillText(':', x, y);
      x += wC;
      g.fillText(parts[0] || '', x, y);
      x += wA;
    } else {
      g.fillText(parts[0] || '', x, y);
      x += wA;
    }
    if (nm) {
      g.direction = 'rtl';
      g.textAlign = 'right';
      g.fillText(nm, x + gapW + nameW, y);
      g.textAlign = 'center';
    }
  }

  g.letterSpacing = '0px';
  g.font = '700 30px "Noto Naskh Arabic", serif';
  g.fillStyle = 'rgba(251,243,226,.66)';
  g.fillText('تطبيق سيراج', W / 2, H - 66);

  return c;
}

export function cardFile(canvas, name) {
  return new Promise(res => {
    canvas.toBlob(b => res(new File([b], name, { type: 'image/png' })), 'image/png', 0.94);
  });
}

export async function shareVerseCard(text, ref, kind) {
  const canvas = await renderCard(text, ref, kind);
  const file = await cardFile(canvas, `siraj-${kind}.png`);
  const name = `siraj-${kind}.png`;
  // جوه التطبيق: WebView مبيعرفش لا Web Share ولا تنزيل blob، فبنمر على الجسر
  const N = window.SirajNative;
  if (N && typeof N.shareImage === 'function') {
    let dataUrl = '';
    try { dataUrl = canvas.toDataURL('image/png'); } catch (e) { dataUrl = ''; }
    if (dataUrl) {
      try { if (N.shareImage(dataUrl, name) === true) return 'shared'; } catch (e) {}
      try { if (N.saveImage(dataUrl, name)) return 'saved'; } catch (e) {}
    }
    return 'failed';
  }
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'SIRAJ' });
      return 'shared';
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancelled';
  }
  // WebView من غير جسر (نسخة قديمة من التطبيق): التنزيل مش هينفع، فمنقولش إنه اتنزّل
  if (/; wv\)/.test(navigator.userAgent)) return 'failed';
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

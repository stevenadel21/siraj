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
  // الإصحاح قبل الآية: الأرقام كـ run LTR وبعدها اسم السفر
  {
    const clean = String(ref || '').replace(/[\u200E\u200F\u2066-\u2069]/g, '').trim();
    const sp = clean.lastIndexOf(' ');
    const nm = sp > 0 ? clean.slice(0, sp) : '';
    const num = sp > 0 ? clean.slice(sp + 1) : clean;
    g.direction = 'ltr';
    g.fillText(nm ? num + ' ' + nm : num, W / 2, after + 72);
    g.direction = 'rtl';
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
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'SIRAJ' });
      return 'shared';
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancelled';
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = `siraj-${kind}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

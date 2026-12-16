/* مشاركة التأمل من غير حساب ومن غير سيرفر:
   - لينك شايل النص جواه في العنوان نفسه (base64url)
   - وكارت صورة بيترسم على الجهاز */
import { bookInfo } from './bible.js?v=197';

const MAX_LINK_TEXT = 700;

function b64url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unb64url(str) {
  const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function payloadOf(refl, name) {
  const b = bookInfo(refl.book);
  return {
    t: String(refl.text || '').slice(0, 2000),
    b: refl.book,
    c: Number(refl.ch) || 1,
    v: refl.verse ? Number(refl.verse) : 0,
    n: refl.anon ? '' : String(name || '').slice(0, 40),
    d: refl.at || new Date().toISOString(),
    bn: b ? b.name : '',
  };
}

export function encode(payload) {
  return b64url(new TextEncoder().encode(JSON.stringify(payload)));
}

export function decode(code) {
  try {
    const p = JSON.parse(new TextDecoder().decode(unb64url(code)));
    if (!p || typeof p !== 'object' || typeof p.t !== 'string') return null;
    return p;
  } catch (e) {
    return null;
  }
}

export function fitsLink(payload) {
  return payload.t.length <= MAX_LINK_TEXT;
}

export function linkFor(payload) {
  if (!fitsLink(payload)) return '';
  return `${location.origin}${location.pathname}#/r/${encode(payload)}`;
}

/* ---------- كارت الصورة ---------- */

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

async function ensureFonts() {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('400 46px Amiri'),
      document.fonts.load('600 30px "IBM Plex Sans Arabic"'),
      document.fonts.load('600 22px "IBM Plex Sans Arabic"'),
    ]);
    await document.fonts.ready;
  } catch (e) {}
}

export async function cardBlob(payload, theme = 'dark') {
  await ensureFonts();
  const W = 1080, H = 1350;
  const dark = theme !== 'light';
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  const paper = dark ? '#0A0E18' : '#FFFCF6';
  const ink = dark ? '#F4EEE1' : '#171310';
  const gold = dark ? '#D8A94F' : '#A97C24';
  const soft = dark ? 'rgba(216,169,79,.14)' : 'rgba(169,124,36,.12)';

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  const g = ctx.createRadialGradient(W * 0.5, -120, 40, W * 0.5, -120, 720);
  g.addColorStop(0, soft);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.6);

  const pad = 96;
  const maxW = W - pad * 2;

  ctx.fillStyle = gold;
  ctx.font = '600 26px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('من تأملاتي', W - pad, 150);

  ctx.fillStyle = ink;
  ctx.font = '400 46px Amiri, serif';
  const lines = wrap(ctx, payload.t, maxW);
  const lh = 74;
  const blockH = lines.length * lh;
  let y = Math.max(280, (H - blockH) / 2 - 40);
  for (const ln of lines) { ctx.fillText(ln, W - pad, y); y += lh; }

  const ref = `${payload.bn || ''} ${payload.c}${payload.v ? `:${payload.v}` : ''}`.trim();
  ctx.fillStyle = gold;
  ctx.font = '600 30px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(ref, W - pad, y + 46);

  if (payload.n) {
    ctx.fillStyle = dark ? 'rgba(244,238,225,.62)' : 'rgba(23,19,16,.6)';
    ctx.font = '600 26px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(`— ${payload.n}`, W - pad, y + 100);
  }

  ctx.strokeStyle = soft;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, H - 150);
  ctx.lineTo(W - pad, H - 150);
  ctx.stroke();

  ctx.fillStyle = gold;
  ctx.font = '600 34px "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SIRAJ', pad, H - 96);
  ctx.textAlign = 'right';
  ctx.fillStyle = dark ? 'rgba(244,238,225,.45)' : 'rgba(23,19,16,.45)';
  ctx.font = '600 22px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('قراءة وتأمل يومي', W - pad, H - 96);

  return new Promise(resolve => cv.toBlob(b => resolve(b), 'image/png'));
}

export async function shareCard(payload, theme) {
  const blob = await cardBlob(payload, theme);
  if (!blob) return 'failed';
  const file = new File([blob], 'siraj-reflection.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'تأمل من SIRAJ' });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'siraj-reflection.png';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

const AR_DIGITS = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
/* بيحوّل أي أرقام لاتينية جوه نص لأرقام عربية — للمراجع والأرقام اللي جاية من البيانات */
export function num(v) {
  return String(v == null ? '' : v).replace(/[0-9]/g, d => AR_DIGITS[+d]);
}

export function ar(n) {
  return String(n).replace(/[0-9]/g, d => AR_DIGITS[+d]);
}
const WEEK = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const MONTH = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const ORD = ['','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر'];
const ORD_TEEN = ['','الحادي','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع'];
const TENS = ['','','العشرون','الثلاثون','الأربعون','الخمسون','الستون','السبعون','الثمانون','التسعون'];
export function ordinal(n) {
  if (n >= 1 && n <= 10) return ORD[n];
  if (n > 10 && n < 20) return ORD_TEEN[n - 10] + ' عشر';
  if (n >= 20 && n < 100) {
    const t = Math.floor(n / 10), u = n % 10;
    return u === 0 ? TENS[t] : ORD_TEEN[u] + ' و' + TENS[t];
  }
  return ar(n);
}
export function dateLine(d = new Date()) {
  return `${WEEK[d.getDay()]} ${ar(d.getDate())} ${MONTH[d.getMonth()]}`;
}
export function dateLong(d = new Date()) {
  return `${dateLine(d)} ${ar(d.getFullYear())}`;
}
export function timeLine(d = new Date()) {
  let h = d.getHours(); const m = d.getMinutes();
  const suffix = h < 12 ? 'ص' : 'م';
  let hh = h % 12; if (hh === 0) hh = 12;
  return `${ar(hh)}:${ar(String(m).padStart(2, '0'))} ${suffix}`;
}
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function daysAgoKey(n, from = new Date()) {
  const d = new Date(from); d.setDate(d.getDate() - n); return dayKey(d);
}
export function duration(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${ar(m)}:${ar(String(s).padStart(2, '0'))}`;
}
export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h >= 4 && h < 12) return 'صباح الخير';
  if (h >= 12 && h < 17) return 'مساء الخير';
  if (h >= 17 && h < 22) return 'مساء الخير';
  return 'مساء الخير';
}
/* اسم القارئ: بننادي عليه باسمه الأول في الجُمل اللي بتحتاج اسم،
   ولو مفيش اسم الجملة بتفضل سليمة زي ما هي (من غير فراغات ولا «يا null»). */
export function personName(raw) {
  const n = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
  if (!n || /^(null|undefined|nan)$/i.test(n)) return '';
  return n.split(' ')[0];
}
export function ya(raw) {
  const n = personName(raw);
  return n ? `يا ${n}` : '';
}
export function withYa(sentence, raw) {
  const y = ya(raw);
  return y ? `${sentence} ${y}` : sentence;
}

export function noTashkeel(s) {
  return s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08E1\u08E3-\u08FF]/g, '');
}
export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

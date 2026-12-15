// علامة كل سفر: أول حرف من اسمه جوّه لونه بلون عيلته
// (العلامة دي للسفر، والشعلة بتاعة SIRAJ مكانها الشريط والسبلاش والأيقونة بس)
import { bookInfo } from './bible.js?v=155';

const FAMILY = {
  law:    ['GEN', 'EXO', 'LEV', 'NUM', 'DEU'],
  hist:   ['JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST'],
  wisdom: ['JOB', 'PSA', 'PRO', 'ECC', 'SNG'],
  major:  ['ISA', 'JER', 'LAM', 'EZK', 'DAN'],
  minor:  ['HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL'],
  gospel: ['MAT', 'MRK', 'LUK', 'JHN'],
  acts:   ['ACT'],
  paul:   ['ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB'],
  cath:   ['JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD'],
  rev:    ['REV'],
};

const COLOR = {
  law: '#C89A3E', hist: '#A9762F', wisdom: '#4E7A57', major: '#3E6486',
  minor: '#6E5A8C', gospel: '#B4543E', acts: '#4E7A7A', paul: '#7B4A66',
  cath: '#8A6A4A', rev: '#8C6A2F',
};

const OWNER = {};
for (const [fam, ids] of Object.entries(FAMILY)) ids.forEach(id => { OWNER[id] = fam; });

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

export function bookLetter(id) {
  const b = bookInfo(id);
  let n = String((b && b.name) || '').trim();
  n = n.replace(/^(إنجيل|انجيل|رسالة|سفر)\s+/, '');
  if (n.startsWith('ال')) n = n.slice(2);
  return n.charAt(0) || '•';
}

export function bookColor(id) {
  return COLOR[OWNER[id]] || COLOR.law;
}

export function bookMark(id) {
  const c = bookColor(id);
  return `<span class="bmark" style="color:${c};background:${hexA(c, 0.15)}">${bookLetter(id)}</span>`;
}

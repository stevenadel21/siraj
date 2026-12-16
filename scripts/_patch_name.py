import pathlib

# ---------- home.js ----------
h = pathlib.Path('js/screens/home.js'); t = h.read_text(encoding='utf-8')
if 'voice.js' not in t:
    t = t.replace("import { verseOfDay } from '../lib/verse.js", "import { dailyLine, homeNameSlot } from '../lib/voice.js?v=210';\nimport { verseOfDay } from '../lib/verse.js", 1)

old_prayer = """    <h2 class="td-h">صلاتك دلوقتي${(() => { const y = ya(store.data.name); return y ? ` ${y}` : ''; })()}</h2>"""
new_prayer = """    <h2 class="td-h">${nameSlot === 'prayer' ? esc(dailyLine('prayerCard', myName)) : 'صلاتك دلوقتي'}</h2>"""
assert old_prayer in t, 'prayer heading'
t = t.replace(old_prayer, new_prayer, 1)

old_v = """    <div class="h2-verse">
      <a class="h2-vbody" href="#/read/${v.b}/${v.c}">"""
new_v = """    <div class="h2-verse">
      ${nameSlot === 'verse' ? `<p class="h2-vhello">${esc(dailyLine('verseCard', myName))}</p>` : ''}
      <a class="h2-vbody" href="#/read/${v.b}/${v.c}">"""
assert old_v in t, 'verse card'
t = t.replace(old_v, new_v, 1)

# متغيرات الاسم في أول الدالة
old_head = """export async function renderHome(view) {
  const d = store.data;"""
new_head = """export async function renderHome(view) {
  const d = store.data;
  const myName = (d.name || '').trim();
  const nameSlot = myName ? homeNameSlot() : '';"""
assert old_head in t
t = t.replace(old_head, new_head, 1)
h.write_text(t, encoding='utf-8')
print('home ok')

# ---------- plan.js ----------
p = pathlib.Path('js/screens/plan.js'); s = p.read_text(encoding='utf-8')
if 'voice.js' not in s:
    s = s.replace("import { icon", "import { dailyLine } from '../lib/voice.js?v=210';\nimport { icon", 1)
old_plan = """        <div class="ttl"><b>خطتي</b><span>${isPlanDay() ? 'النهاردة يوم قراية' : 'النهاردة يوم راحة'}</span></div>"""
new_plan = """        <div class="ttl"><b>خطتي</b><span>${isPlanDay() ? 'النهاردة يوم قراية' : 'النهاردة يوم راحة'}</span></div>"""
assert old_plan in s, 'plan header'
s = s.replace(old_plan, new_plan, 1)
p.write_text(s, encoding='utf-8')
print('plan header found (no change yet)')

# ---------- notebook.js ----------
n = pathlib.Path('js/screens/notebook.js'); u = n.read_text(encoding='utf-8')
if 'voice.js' not in u:
    u = u.replace("import { icon, toast, emptyState } from '../lib/ui.js", "import { dailyLine } from '../lib/voice.js?v=210';\nimport { icon, toast, emptyState } from '../lib/ui.js", 1)
old_nb = """      <div class="pagehead">
        <h1>مذكراتي</h1>
        <p>${ar(saves.length)} آية محفوظة · ${ar(refs.length)} تأمل</p>
      </div>"""
new_nb = """      <div class="pagehead">
        <h1>مذكراتي</h1>
        <p>${ar(saves.length)} آية محفوظة · ${ar(refs.length)} تأمل</p>
        ${(() => { const l = dailyLine('notebook', store.data.name); return l ? `<p class="name-line">${esc(l)}</p>` : ''; })()}
      </div>"""
assert old_nb in u, 'notebook head'
u = u.replace(old_nb, new_nb, 1)
n.write_text(u, encoding='utf-8')
print('notebook ok')

# ---------- notify.js ----------
f = pathlib.Path('js/lib/notify.js'); v = f.read_text(encoding='utf-8')
if 'voice.js' not in v:
    v = v.replace("import { ar, dayKey, ya, withYa } from './format.js", "import { dailyLine } from './voice.js?v=210';\nimport { ar, dayKey, ya, withYa } from './format.js", 1)
old_vn = """    const who = (store.data.name || '').trim();
    const hello = when.getHours() < 12 ? 'صباح الخير' : 'مساء الخير';
    return {
      kind,
      title: who ? `${hello} يا ${who}` : hello,"""
new_vn = """    const who = (store.data.name || '').trim();
    const hello = when.getHours() < 12 ? 'صباح الخير' : 'مساء الخير';
    return {
      kind,
      title: who ? (dailyLine('verseNotify', who, when) || hello) : hello,"""
assert old_vn in v, 'verse notify'
v = v.replace(old_vn, new_vn, 1)

old_pn = """      title: withYa('تعالى نصلي شوية', who),"""
new_pn = """      title: who ? (dailyLine('prayerNotify', who, when) || withYa('تعالى نصلي شوية', who)) : 'تعالى نصلي شوية',"""
assert old_pn in v, 'prayer notify'
v = v.replace(old_pn, new_pn, 1)

old_rn = """    title: withYa('لسه فاضل قراية النهاردة', who),"""
new_rn = """    title: who ? (dailyLine('readReminder', who, when) || withYa('لسه فاضل قراية النهاردة', who)) : 'لسه فاضل قراية النهاردة',"""
assert old_rn in v, 'read notify'
v = v.replace(old_rn, new_rn, 1)
f.write_text(v, encoding='utf-8')
print('notify ok')

# ---------- CSS ----------
c = pathlib.Path('css/app.css'); w = c.read_text(encoding='utf-8')
if '.name-line' not in w:
    w += """
/* جملة الاسم اليومية */
.name-line{margin:6px 0 0;font-size:12.5px;font-weight:600;color:var(--gold)}
.h2-vhello{margin:0 0 7px;font-size:12.5px;font-weight:700;color:var(--gold-2)}
.rd-hello{margin:9px 0 0;font-size:12.5px;font-weight:600;color:var(--muted)}
"""
    c.write_text(w, encoding='utf-8')
print('css ok')

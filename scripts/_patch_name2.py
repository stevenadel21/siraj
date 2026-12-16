import pathlib

# ---------- plan.js: سطر الاسم تحت الهيدر ----------
p = pathlib.Path('js/screens/plan.js'); s = p.read_text(encoding='utf-8')
old = """        <span style="width:44px"></span>
      </div>

      <section class="card">"""
new = """        <span style="width:44px"></span>
      </div>
      ${(() => { const l = dailyLine('plan', store.data.name); return l ? `<p class="name-line" style="text-align:center;margin:0 0 10px">${l}</p>` : ''; })()}

      <section class="card">"""
assert old in s, 'plan anchor'
s = s.replace(old, new, 1)
p.write_text(s, encoding='utf-8')
print('plan ok')

# ---------- reading.js: سطر الاسم فوق النص ----------
r = pathlib.Path('js/screens/reading.js'); t = r.read_text(encoding='utf-8')
if 'voice.js' not in t:
    t = t.replace("import { icon", "import { dailyLine } from '../lib/voice.js?v=210';\nimport { icon", 1)
old2 = """    <div class="chapter-head">"""
assert old2 in t, 'chapter head'
# بعد عنوان الإصحاح والخط، بنحط جملة الاسم
old3 = """      <div class="rule"></div>"""
new3 = """      <div class="rule"></div>
      ${(() => { const l = dailyLine('chapter', store.data.name); return l ? `<p class="rd-hello">${esc(l)}</p>` : ''; })()}"""
if old3 in t:
    t = t.replace(old3, new3, 1)
    r.write_text(t, encoding='utf-8')
    print('reading ok')
else:
    print('reading anchor MISSING')

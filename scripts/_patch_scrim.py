import pathlib

# 1) ستريم أغمق + بلور خفيف ورا الشيت
c = pathlib.Path('css/app.css'); s = c.read_text(encoding='utf-8')
old = ".ob-wrap{position:fixed;inset:0;z-index:95;background:rgba(6,5,4,.6);display:flex;align-items:flex-end}"
new = (".ob-wrap{position:fixed;inset:0;z-index:95;background:rgba(6,5,4,.76);display:flex;align-items:flex-end;\n"
       "  backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}")
assert old in s
s = s.replace(old, new, 1)
if '.ob-q' not in s:
    s += """
/* سؤال الاسم فوق الخانة */
.ob-q{display:block;font-size:19px;font-weight:700;color:var(--text);text-align:center;margin:0 0 4px}
.ob-qs{display:block;font-size:12.5px;color:var(--muted);text-align:center;margin:0 0 6px}
"""
c.write_text(s, encoding='utf-8')
print('css ok')

# 2) سطر السؤال في خطوة الاسم
h = pathlib.Path('js/screens/home.js'); t = h.read_text(encoding='utf-8')
old2 = """          wrap.innerHTML = `<div class="ob-card ob-name">
            <input id="ob-name" class="ob-input" placeholder="اسمك" maxlength="24"
                   autocomplete="off" autocapitalize="words" enterkeyhint="done">
            <button class="btn btn-gold" id="ob-name-go">يلا بينا</button>
          </div>`;"""
new2 = """          wrap.innerHTML = `<div class="ob-card ob-name">
            <b class="ob-q">اسمك إيه؟</b>
            <span class="ob-qs">عشان نكلّمك باسمك في التطبيق</span>
            <input id="ob-name" class="ob-input" placeholder="اسمك" maxlength="24"
                   autocomplete="off" autocapitalize="words" enterkeyhint="done">
            <button class="btn btn-gold" id="ob-name-go">يلا بينا</button>
          </div>`;"""
assert old2 in t
t = t.replace(old2, new2, 1)
h.write_text(t, encoding='utf-8')
print('name step ok')

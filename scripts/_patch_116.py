import pathlib

# 1) علم إن الاسم اتسأل
st = pathlib.Path('js/lib/state.js'); s = st.read_text(encoding='utf-8')
if 'nameSet' not in s:
    s = s.replace("const DEFAULTS = {\n  name: 'ستيفن',", "const DEFAULTS = {\n  name: 'ستيفن',\n  nameSet: false,")
    st.write_text(s, encoding='utf-8')
print('nameSet default:', 'nameSet' in st.read_text(encoding='utf-8'))

# 2) أول فتحة: الاسم بس، وبعدها اختيار الأسفار (ينفع يتخطى)
h = pathlib.Path('js/screens/home.js'); t = h.read_text(encoding='utf-8')
old = "      let step = store.data.onboardStep === 2 ? 2 : 1;"
new = ("      // أول حاجة: الاسم وبس. اختيار الأسفار بقى خطوة تانية ينفع يتخطاها.\n"
       "      let step = store.data.nameSet ? (store.data.onboardStep === 2 ? 2 : 1) : 0;")
assert old in t
t = t.replace(old, new, 1)

old2 = "      const draw = () => {\n        const t = step === 1 ? 1 : 2;"
new2 = """      const draw = () => {
        if (step === 0) {
          wrap.innerHTML = `<div class="ob-card ob-name">
            <input id="ob-name" class="ob-input" placeholder="اسمك" maxlength="24"
                   autocomplete="off" autocapitalize="words" enterkeyhint="done">
            <button class="btn btn-gold" id="ob-name-go">يلا بينا</button>
          </div>`;
          const inp = wrap.querySelector('#ob-name');
          const go = () => {
            const v = String(inp.value || '').trim();
            if (v) store.data.name = v;
            store.data.nameSet = true;
            store.data.onboardStep = 1;
            persist();
            step = 1;
            draw();
          };
          wrap.querySelector('#ob-name-go').onclick = go;
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
          setTimeout(() => { try { inp.focus(); } catch (e) {} }, 150);
          return;
        }
        const t = step === 1 ? 1 : 2;"""
assert old2 in t
t = t.replace(old2, new2, 1)
h.write_text(t, encoding='utf-8')
print('home name step:', 'ob-name-go' in t)

# 3) شكرًا بعد النشر
r = pathlib.Path('js/screens/recorder.js'); u = r.read_text(encoding='utf-8')
old3 = "    toast(pub && pub.ok ? 'اتحفظ في دفترك واتنشر في تأملات الإصحاح' : 'اتحفظ في دفترك — النشر ماحصلش');"
new3 = ("    const who = (store.data.name || '').trim();\n"
        "    const thanks = who ? `شكرًا يا ${who} على تأملك، ومستنيين منك تاني` : 'شكرًا على تأملك، ومستنيين منك تاني';\n"
        "    toast(pub && pub.ok ? thanks : 'اتحفظ في دفترك — النشر ماحصلش');")
assert old3 in u
u = u.replace(old3, new3, 1)
r.write_text(u, encoding='utf-8')
print('thanks:', 'مستنيين منك تاني' in u)

# 4) زرار الرئيسية في كل شاشة
a = pathlib.Path('js/app.js'); v = a.read_text(encoding='utf-8')
if 'ensureHomeBtn' not in v:
    v = v.replace("  renderNav(active);", "  renderNav(active);\n  ensureHomeBtn(p);", 1)
    helper = """
/* زرار الرئيسية: في كل شاشة مش الرئيسية، جنب زرار الرجوع. */
function ensureHomeBtn(p) {
  document.querySelectorAll('.homebtn').forEach(x => x.remove());
  if (!p || p.length === 0) return;
  const bar = document.querySelector('#view .rtop') || document.querySelector('#view .rhead')
    || document.querySelector('#view .appbar');
  if (!bar) return;
  const a = document.createElement('a');
  a.className = 'iconbtn homebtn';
  a.href = '#/';
  a.setAttribute('aria-label', 'الرئيسية');
  a.title = 'الرئيسية';
  a.innerHTML = icon('home');
  a.addEventListener('click', e => { e.preventDefault(); window.__navTap = true; location.hash = '#/'; });
  bar.insertBefore(a, bar.firstChild);
}
"""
    v = v.replace("window.addEventListener('hashchange', route);", helper + "\nwindow.addEventListener('hashchange', route);", 1)
    a.write_text(v, encoding='utf-8')
print('home btn:', 'ensureHomeBtn' in a.read_text(encoding='utf-8'))

# 5) ستايل شاشة الاسم وزرار الرئيسية
c = pathlib.Path('css/app.css'); w = c.read_text(encoding='utf-8')
if '.ob-input' not in w:
    w += """
/* أول فتحة: خانة الاسم لوحدها */
.ob-name{padding:22px 18px 20px;display:grid;gap:14px}
.ob-input{width:100%;height:56px;border-radius:16px;background:var(--card-2);border:1px solid var(--line-2);
  color:var(--text);font-family:inherit;font-size:19px;font-weight:600;text-align:center;padding:0 16px}
.ob-input::placeholder{color:var(--dim);font-weight:500}
.ob-input:focus{outline:none;border-color:var(--gold)}
.ob-name .btn{width:100%;height:52px;font-size:16px}

/* زرار الرئيسية في الشريط العلوي */
.homebtn{flex:none;text-decoration:none}
.rhead .homebtn{width:46px;height:52px;border-radius:13px}
"""
    c.write_text(w, encoding='utf-8')
print('css:', '.ob-input' in c.read_text(encoding='utf-8'))

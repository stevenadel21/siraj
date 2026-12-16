#!/usr/bin/env python3
"""Stamp every relative JS import with ?v=NN so a deploy changes every module URL.
Pages serves static files with max-age=600; unversioned module URLs keep serving
the previous build for up to ten minutes. Run before every commit: python3 scripts/version.py NN
"""
import re, sys, pathlib
n = sys.argv[1]
root = pathlib.Path('.')
imp = re.compile(r"""(from\s*['"])(\.{1,2}/[^'"]+?\.js)(\?v=\d+)?(['"])""")
dyn = re.compile(r"""(import\(\s*['"])(\.{1,2}/[^'"]+?\.js)(\?v=\d+)?(['"])""")
# استيراد للمجرد (import './x.js') — من غيره الرقم بيفضل قديم والكاش بيخدم نسخة قديمة
side = re.compile(r"""(^\s*import\s*['"])(\.{1,2}/[^'"]+?\.js)(\?v=\d+)?(['"])""", re.M)
changed = 0
for p in root.glob('js/**/*.js'):
    s = p.read_text(encoding='utf-8'); o = s
    s = imp.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={n}{m.group(4)}", s)
    s = dyn.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={n}{m.group(4)}", s)
    s = side.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={n}{m.group(4)}", s)
    if s != o:
        p.write_text(s, encoding='utf-8'); changed += 1
idx = root / 'index.html'
s = idx.read_text(encoding='utf-8'); o = s
s = re.sub(r'(src="js/app\.js)(\?v=\d+)?(")', lambda m: f'{m.group(1)}?v={n}{m.group(3)}', s)
s = re.sub(r'(href="css/app\.css)(\?v=\d+)?(")', lambda m: f'{m.group(1)}?v={n}{m.group(3)}', s)
if s != o:
    idx.write_text(s, encoding='utf-8'); changed += 1
sw = root / 'sw.js'
w = sw.read_text(encoding='utf-8'); wo = w
w = re.sub(r"const VERSION = 'siraj-v\d+';", f"const VERSION = 'siraj-v{n}';", w)
if w != wo:
    sw.write_text(w, encoding='utf-8'); changed += 1
print(f"versioned {changed} files at v={n}")

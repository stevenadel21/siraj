import pathlib
r = pathlib.Path('js/screens/reading.js'); t = r.read_text(encoding='utf-8')
if 'voice.js' not in t:
    t = t.replace("import { icon", "import { dailyLine } from '../lib/voice.js?v=210';\nimport { icon", 1)
old = """        <button class="ce ce-t" type="button">التفسير</button>
      </div>
    </div>`;"""
new = """        <button class="ce ce-t" type="button">التفسير</button>
      </div>
      ${(() => { const l = dailyLine('chapter', store.data.name); return l ? `<p class="rd-hello">${esc(l)}</p>` : ''; })()}
    </div>`;"""
assert old in t, 'reading anchor'
t = t.replace(old, new, 1)
r.write_text(t, encoding='utf-8')
print('reading ok:', 'dailyLine' in t)

#!/usr/bin/env python3
"""Regenerate the fathers data list inside sw.js from data/fathers/*.json."""
import glob, os, re, pathlib
files = sorted(glob.glob('data/fathers/*.json'))
names = [f"data/fathers/{os.path.basename(f)}" for f in files]
block = "  " + ", ".join(f"'{n}'" for n in names) + ","
p = pathlib.Path('sw.js')
s = p.read_text(encoding='utf-8')
s2 = re.sub(r"(  'data/fathers/[^\n]*\n)", block + "\n", s, count=1)
p.write_text(s2, encoding='utf-8')
print(f"sw.js fathers list: {len(names)} files")

#!/bin/sh
# فحص سريع قبل أي نشر: صياغة كل ملفات JS، توحيد رقم النسخة، وكل ملفات js/ في SHELL.
# التشغيل: bash scripts/check-all.sh
cd "$(dirname "$0")/.." || exit 1
tmp=$(mktemp -d)
fail=0
files=$(find js -name '*.js' | sort)
total=0
bad=0
for f in $files; do
  total=$((total + 1))
  cp "$f" "$tmp/x.mjs"
  if ! out=$(node --check "$tmp/x.mjs" 2>&1); then
    bad=$((bad + 1)); fail=1
    printf '  ✗ %s\n' "$f"
    printf '%s\n' "$out" | head -3 | sed 's/^/      /'
  fi
done
if [ "$bad" -eq 0 ]; then printf '  ✓ صياغة %s ملف\n' "$total"; else printf '  ✗ صياغة: %s من %s فشلوا\n' "$bad" "$total"; fi

if out=$(node scripts/check-versions.js 2>&1); then
  printf '  ✓ النسخ وSHELL\n'
else
  printf '  ✗ النسخ وSHELL\n'; printf '%s\n' "$out" | sed 's/^/      /'; fail=1
fi

rm -rf "$tmp"
if [ "$fail" -eq 0 ]; then printf '\nالنتيجة: كل حاجة تمام\n'; else printf '\nالنتيجة: فيه مشكلة فوق\n'; fi
exit "$fail"

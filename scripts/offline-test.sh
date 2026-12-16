#!/bin/sh
# اختبار القراية من غير نت: بنقدم الشجرة محليًا، بنسخّن الـSW، وبعدين بنقفل السيرفر
set -e
PORT=8098
PROF=/tmp/off-prof
cd "$(dirname "$0")/.."
rm -rf "$PROF"
python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 &
SRV=$!
sleep 1
run() {
  google-chrome --headless=new --disable-gpu --no-sandbox --disable-dev-shm-usage \
    --user-data-dir="$PROF" --window-size=390,844 --virtual-time-budget=12000 \
    --dump-dom "$1" 2>/dev/null
}
echo "1) warm the service worker and the chapter"
run "http://127.0.0.1:$PORT/index.html#/read/PSA/23" > /tmp/off1.html || true
run "http://127.0.0.1:$PORT/index.html#/read/PSA/23" > /tmp/off2.html || true
echo "   online render chars: $(grep -c . /tmp/off2.html)"
echo "2) killing the server"
kill $SRV 2>/dev/null || true
sleep 1
echo "3) reload with no server at all"
run "http://127.0.0.1:$PORT/index.html#/read/PSA/23" > /tmp/off3.html || true
python3 - <<'PY'
import re
h=open('/tmp/off3.html',encoding='utf-8',errors='ignore').read()
txt=re.sub(r'<[^>]+>',' ',h)
txt=re.sub(r'\s+',' ',txt)
ok_verse = 'رَاعِيَّ' in txt or 'الرَّبُّ' in txt
ok_screen = 'حصلت مشكلة' not in txt
print('offline verse text present:', ok_verse)
print('offline error screen:', 'حصلت مشكلة' in txt)
print('offline view chars:', len(txt.strip()))
PY

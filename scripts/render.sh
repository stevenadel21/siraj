#!/bin/sh
# بيقدم الشجرة الحالية محليًا ويفتحها في كروم هيدلس، ويقول إذا الشاشة طلعت صح
# الاستخدام: sh scripts/render.sh "#/settings" [dark|light] [out.png]
set -e
ROUTE="${1:-#/}"
THEME="${2:-dark}"
OUT="${3:-/tmp/render.png}"
PORT=8099
cd "$(dirname "$0")/.."
python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 &
SRV=$!
sleep 1
trap 'kill $SRV 2>/dev/null || true' EXIT
rm -rf /tmp/chrome-prof
google-chrome --headless=new --disable-gpu --no-sandbox --disable-dev-shm-usage \
  --user-data-dir=/tmp/chrome-prof --window-size=390,844 --force-device-scale-factor=1 \
  --virtual-time-budget=9000 --screenshot="$OUT" --dump-dom \
  "http://127.0.0.1:$PORT/index.html?theme=$THEME$ROUTE" > /tmp/render-dom.html 2>/tmp/render-err.log || true
if grep -q "حصلت مشكلة" /tmp/render-dom.html; then
  echo "FAIL: error screen rendered"
  grep -o "حصلت مشكلة" /tmp/render-dom.html | head -1
  exit 1
fi
CHARS=$(python3 - <<'PY'
import re
h=open('/tmp/render-dom.html',encoding='utf-8',errors='ignore').read()
m=re.search(r'<div id="view"[^>]*>(.*?)</div>\s*<nav', h, re.S)
body=m.group(1) if m else h
txt=re.sub(r'<[^>]+>',' ',body)
print(len(re.sub(r'\s+',' ',txt).strip()))
PY
)
echo "OK: dom chars in view = $CHARS ; shot = $OUT"

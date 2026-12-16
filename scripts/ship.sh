#!/bin/sh
# بينشر الكوميت الحالي على main بعد ما تتأكد إنه بيترندر
set -e
TOK=$(tr -d '\n' < /tmp/ghtok149)
git push -q "https://stevenadel21:${TOK}@github.com/stevenadel21/siraj.git" HEAD:main
echo "shipped $(git rev-parse --short HEAD) to main"

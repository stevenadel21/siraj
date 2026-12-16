#!/bin/sh
# بيطلع لينك معاينة للكوميت الحالي من غير ما يوصل main.
# الاستخدام: sh scripts/preview.sh   (بعد git commit، قبل push)
set -e
SHA=$(git rev-parse HEAD)
TOK=$(tr -d '\n' < /tmp/ghtok149)
git push -q "https://stevenadel21:${TOK}@github.com/stevenadel21/siraj.git" HEAD:refs/heads/preview
echo "preview: https://cdn.jsdelivr.net/gh/stevenadel21/siraj@${SHA}/?v=0#/"
echo "sha: ${SHA}"

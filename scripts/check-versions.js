#!/usr/bin/env node
/* فحص النسخ: كل استيراد لازم يكون بنفس رقم النسخة اللي في index.html،
   وكل ملف .js في js/ لازم يكون في SHELL بتاع الـservice worker.
   رقمين مختلفين = وحدتين من نفس الملف = store فاضي وحالة متكررة.
   التشغيل: node scripts/check-versions.js  (بيرجع كود 1 لو فيه مشكلة) */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const problems = [];
const versions = new Map(); // رقم -> [ملفات]

function note(where, n) {
  if (!versions.has(n)) versions.set(n, []);
  versions.get(n).push(where);
}

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function rel(p) { return path.relative(root, p).split(path.sep).join('/'); }

// ١) كل js/ — الاستيرادات
const jsFiles = walk(path.join(root, 'js'));
for (const f of jsFiles) {
  if (!f.endsWith('.js')) continue;
  const src = fs.readFileSync(f, 'utf8');
  const re = /\?v=(\d+)/g;
  let m;
  let found = false;
  while ((m = re.exec(src))) { note(rel(f), m[1]); found = true; }
  if (!found && /from\s+['"]\.{1,2}\//.test(src)) {
    problems.push(`${rel(f)}: استيراد محلي من غير ?v=`);
  }
}

// ٢) index.html — css و app.js
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const m of idx.matchAll(/(?:src|href)="(?:js|css)\/[^"?]+\?v=(\d+)"/g)) note('index.html', m[1]);
for (const m of idx.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)"/g)) {
  problems.push(`index.html: ${m[1]} من غير ?v=`);
}

// ٣) sw.js — اسم الكاش
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const vm = /const VERSION = 'siraj-v(\d+)';/.exec(sw);
if (vm) note('sw.js', vm[1]);
else problems.push('sw.js: مفيش VERSION بالشكل المتوقع');

// ٤) رقم واحد بس
if (versions.size > 1) {
  const list = [...versions.keys()].sort((a, b) => a - b);
  problems.push(`فيه ${list.length} نسخ مختلفة: ${list.join(', ')}`);
  for (const n of list) {
    const where = versions.get(n);
    problems.push(`  v=${n} في ${where.length} موضع: ${where.slice(0, 6).join(', ')}${where.length > 6 ? ' …' : ''}`);
  }
}

// ٥) كل ملف .js في SHELL
const shellBlock = /const SHELL = \[([\s\S]*?)\];/.exec(sw);
if (!shellBlock) problems.push('sw.js: مفيش SHELL');
else {
  const shell = new Set([...shellBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]));
  const missing = jsFiles.map(rel).filter(f => f.endsWith('.js') && !shell.has(f));
  if (missing.length) problems.push(`ملفات مش في SHELL: ${missing.join(', ')}`);
}

if (problems.length) {
  console.error('✗ فحص النسخ فشل:');
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
const only = [...versions.keys()][0] || '?';
console.log(`✓ كل النسخ v=${only}، وكل ملفات js/ في SHELL`);

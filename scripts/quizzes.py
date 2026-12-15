#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""أسئلة نهاية الإصحاح: فحص الملفات وبناء الفهرس.

    python3 scripts/quizzes.py check    # يفحص كل ملفات data/quizzes
    python3 scripts/quizzes.py index    # يكتب data/quizzes/index.json
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QDIR = os.path.join(ROOT, "data", "quizzes")
BOOKS = os.path.join(ROOT, "data", "bible", "books.json")
PER_CHAPTER = 3
PER_QUESTION = 3


def load_books():
    with open(BOOKS, encoding="utf-8") as f:
        return {b["id"]: b for b in json.load(f)}


def quiz_files():
    if not os.path.isdir(QDIR):
        return []
    return sorted(f for f in os.listdir(QDIR) if f.endswith(".json") and f != "index.json")


def check_file(path, books):
    errs = []
    name = os.path.basename(path)
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except Exception as e:  # noqa: BLE001
        return ["%s: JSON غير صالح (%s)" % (name, e)], None

    bid = data.get("book")
    if bid not in books:
        return ["%s: معرّف سفر غير موجود في books.json: %r" % (name, bid)], None
    want = books[bid]["chapters"]
    chs = data.get("chapters")
    if not isinstance(chs, list):
        return ["%s: مفيش chapters" % name], None
    if len(chs) != want:
        errs.append("%s: عدد الإصحاحات %d والمفروض %d" % (name, len(chs), want))

    seen_q = {}
    for ci, ch in enumerate(chs, 1):
        # 3 أسئلة هي الأصل؛ إصحاح مالوش غير سؤالين حقيقيين ياخد 2 بدل حشو
        if not isinstance(ch, list) or not 2 <= len(ch) <= PER_CHAPTER:
            errs.append("%s %d: المفروض 2 أو 3 أسئلة" % (name, ci))
            continue
        for qi, item in enumerate(ch, 1):
            where = "%s %d س%d" % (name, ci, qi)
            q = item.get("q", "")
            if not isinstance(q, str) or len(q.strip()) < 12:
                errs.append("%s: السؤال قصير أو فاضي" % where)
            if q in seen_q:
                errs.append("%s: سؤال مكرر (شوف %s)" % (where, seen_q[q]))
            seen_q[q] = where
            opts = item.get("choices")
            if not isinstance(opts, list) or len(opts) != PER_QUESTION:
                errs.append("%s: المفروض %d اختيارات" % (where, PER_QUESTION))
                continue
            if any(not isinstance(o, str) or not o.strip() for o in opts):
                errs.append("%s: فيه اختيار فاضي" % where)
            if len(set(o.strip() for o in opts)) != len(opts):
                errs.append("%s: فيه اختيار مكرر" % where)
            c = item.get("correct")
            if not isinstance(c, int) or isinstance(c, bool) or not 0 <= c < PER_QUESTION:
                errs.append("%s: correct لازم يكون 0 أو 1 أو 2" % where)
    return errs, data


def cmd_check():
    books = load_books()
    files = quiz_files()
    if not files:
        print("مفيش ملفات أسئلة في data/quizzes")
        return 0
    bad = 0
    total_ch = total_q = 0
    for f in files:
        errs, data = check_file(os.path.join(QDIR, f), books)
        if errs:
            bad += 1
            for e in errs:
                print("✗", e)
        else:
            n = len(data["chapters"])
            q = sum(len(c) for c in data["chapters"])
            total_ch += n
            total_q += q
            print("✓ %s — %d إصحاح، %d سؤال" % (f, n, q))
    print("—" * 40)
    print("%d ملف، %d إصحاح، %d سؤال، %d ملف فيه مشاكل" % (len(files), total_ch, total_q, bad))
    return 1 if bad else 0


def cmd_index():
    books = load_books()
    out = []
    for f in quiz_files():
        errs, data = check_file(os.path.join(QDIR, f), books)
        if errs:
            print("✗ %s: مش هيتحط في الفهرس" % f, file=sys.stderr)
            continue
        bid = data["book"]
        out.append({
            "id": bid,
            "name": data.get("name") or books[bid]["name"],
            "testament": books[bid]["testament"],
            "chapters": len(data["chapters"]),
            "questions": sum(len(c) for c in data["chapters"]),
            "updated": data.get("updated"),
        })
    order = {b: i for i, b in enumerate(books)}
    out.sort(key=lambda b: order.get(b["id"], 999))
    doc = {"v": 1, "perChapter": PER_CHAPTER, "choices": PER_QUESTION, "books": out}
    with open(os.path.join(QDIR, "index.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("كتبت index.json — %d سفر، %d سؤال" % (len(out), sum(b["questions"] for b in out)))
    return 0


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check"
    sys.exit({"check": cmd_check, "index": cmd_index}.get(cmd, cmd_check)())

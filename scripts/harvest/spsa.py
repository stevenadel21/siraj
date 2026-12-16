"""حاصد أقوال الآباء من spsa.church: بينزّل، بينقّي، وبيطلّع مرشّح واحد لكل أصحاح.
مش بيكتب ولا بيترجم — الترجمة بيعملها اللي بيشغّل الأمر، والملف بيخرج للمراجعة.
الاستخدام: python3 scripts/harvest/spsa.py ACT 1 3
"""
import json, re, sys, urllib.request, urllib.error, os

BASE = 'https://spsa.church/assets/bible/fathers'
UA = {'User-Agent': 'siraj-harvest/1'}

# عناوين الأعمال اللي هي شرح على السفر نفسه — الباقي غالبًا ذكر عابر
# اسم السفر بالإنجليزي زي ما بيظهر في عناوين الأعمال
ENGLISH = {
    'genesis': 'genesis', 'exodus': 'exodus', 'leviticus': 'leviticus', 'numbers': 'numbers',
    'deuteronomy': 'deuteronomy', 'joshua': 'joshua', 'judges': 'judges', 'ruth': 'ruth',
    '1-samuel': 'samuel', '2-samuel': 'samuel', '1-kings': 'kings', '2-kings': 'kings',
    'psalms': 'psalm', 'proverbs': 'proverbs', 'ecclesiastes': 'ecclesiastes',
    'song-of-solomon': 'song of songs', 'isaiah': 'isaiah', 'jeremiah': 'jeremiah',
    'ezekiel': 'ezekiel', 'daniel': 'daniel', 'matthew': 'matthew', 'mark': 'mark',
    'luke': 'luke', 'john': 'john', 'acts': 'acts', 'romans': 'romans',
    '1-corinthians': 'corinthians', '2-corinthians': 'corinthians', 'galatians': 'galatians',
    'ephesians': 'ephesians', 'philippians': 'philippians', 'colossians': 'colossians',
    '1-thessalonians': 'thessalonians', '2-thessalonians': 'thessalonians',
    '1-timothy': 'timothy', '2-timothy': 'timothy', 'titus': 'titus', 'philemon': 'philemon',
    'hebrews': 'hebrews', 'james': 'james', '1-peter': 'peter', '2-peter': 'peter',
    '1-john': 'john', '2-john': 'john', '3-john': 'john', 'jude': 'jude', 'revelation': 'revelation',
}

def is_commentary(work: str, book_slug: str) -> bool:
    """العمل لازم يكون عن السفر نفسه: عنوانه فيه اسم السفر، أو «شرح/عظة/سلسلة» عليه.
    الأعمال على أسفار تانية بتتسقط حتى لو هي شرح، لأنها ذكر عابر للسفر ده."""
    w = (work or '').lower()
    name = ENGLISH.get(book_slug, book_slug.replace('-', ' '))
    if name in w:
        return True
    # «Homily on Romans 4» بيمسكها الشرط اللي فوق؛ الباقي لازم يذكر السفر صراحة
    return False

def author_from_url(url: str) -> str:
    m = re.search(r'/library/([a-z0-9\-]+)/', url or '')
    if not m:
        return ''
    slug = m.group(1)
    return slug.replace('-', ' ').title()

# بدايات بتدل إن النص مقطوع من نص أطول
MID_START = re.compile(r'^(and|but|for|so|therefore|since|yet|now|thus|hence|wherefore|because|if|then|also|moreover|however)\b[, ]', re.I)

def usable(text: str) -> tuple[bool, str]:
    t = (text or '').strip()
    if len(t) < 160:
        return False, 'too_short'
    if not t[:1].isupper():
        return False, 'mid_thought'
    if MID_START.match(t):
        return False, 'starts_with_connective'
    if t.count('[') != t.count(']'):
        return False, 'broken_bracket'
    return True, ''

def fetch(book_slug: str, chapter: int):
    url = f'{BASE}/{book_slug}/{chapter}.json'
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
            return json.load(r), url
    except urllib.error.HTTPError as e:
        return None, f'{url} -> HTTP {e.code}'
    except Exception as e:
        return None, f'{url} -> {type(e).__name__}'

def candidates(book_slug: str, chapter: int):
    data, src = fetch(book_slug, chapter)
    if data is None:
        return [], src
    authors = data.get('a', [])
    out = []
    for e in data.get('e', []):
        # الشكل: [v1, v2, v3, fatherIndex, dateAD, work, path, flag, text]
        try:
            v1, v2, ai, work, url, text = e[0], e[1], e[3], e[5], e[6], e[8]
        except Exception:
            continue
        father = authors[ai] if isinstance(ai, int) and 0 <= ai < len(authors) else ''
        ok, why = usable(text)
        out.append({
            'author': father or author_from_url(url),
            'work': work,
            'url': (url if str(url).startswith('http') else 'https://spsa.church' + str(url or '')),
            'verses': [v1, v2],
            'len': len(text or ''),
            'commentary': is_commentary(work, book_slug),
            'ok': ok,
            'why': why,
            'text': text,
        })
    # الأفضل: شرح على السفر، مش مقطوع، وأطول نص معقول
    good = [c for c in out if c['ok'] and c['commentary']]
    good.sort(key=lambda c: -c['len'])
    return good, src

if __name__ == '__main__':
    slug = sys.argv[1]
    a = int(sys.argv[2]); b = int(sys.argv[3]) if len(sys.argv) > 3 else a
    for ch in range(a, b + 1):
        good, src = candidates(slug, ch)
        print(f'== {slug} {ch}: {len(good)} usable commentary passages  ({src})')
        for c in good[:3]:
            print(f"   - {c['author']} | {c['work']} | v{c['verses'][0]}-{c['verses'][1]} | {c['len']} chars")

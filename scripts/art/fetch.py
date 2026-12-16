#!/usr/bin/env python3
"""Sourcing the 66 book images from Wikimedia Commons.

Rules this file encodes, learned the hard way:
  * Commons rate-limits a burst hard (66 quick queries earned a temporary block),
    so every request is spaced and a 429 is retried with backoff.
  * A licence is never assumed: it is read from the file's own extmetadata and
    only public domain / CC0 files are accepted. Anything else is recorded and skipped.
  * One category listing is cheaper than 66 searches: the plates are listed once
    and matched locally by title keywords.
"""
import json, os, re, subprocess, sys, time, urllib.parse

UA = 'SirajApp/1.0 (bible book art sourcing)'
API = 'https://commons.wikimedia.org/w/api.php'
CACHE = '/tmp/art'
os.makedirs(CACHE, exist_ok=True)

def get(params, tries=4):
    q = urllib.parse.urlencode(params)
    for i in range(tries):
        out = subprocess.run(['curl','-s','--max-time','30','-H',f'User-Agent: {UA}', f'{API}?{q}'],
                             capture_output=True, text=True).stdout
        if out.strip().startswith('{'):
            try: return json.loads(out)
            except Exception: pass
        time.sleep(3 * (i + 1))
    return {}

def category(title, limit=500):
    d = get({'action':'query','format':'json','list':'categorymembers','cmtitle':title,
             'cmlimit':str(limit),'cmtype':'file'})
    return [m['title'] for m in (d.get('query') or {}).get('categorymembers', [])]

def imageinfo(titles):
    out = {}
    for i in range(0, len(titles), 50):
        d = get({'action':'query','format':'json','titles':'|'.join(titles[i:i+50]),'prop':'imageinfo',
                 'iiprop':'url|extmetadata|size','iiurlwidth':'700'})
        for p in ((d.get('query') or {}).get('pages') or {}).values():
            ii = (p.get('imageinfo') or [{}])[0]; em = ii.get('extmetadata') or {}
            out[p.get('title')] = {'lic': (em.get('LicenseShortName') or {}).get('value',''),
                'artist': re.sub('<[^>]+>','',(em.get('Artist') or {}).get('value',''))[:60],
                'w': ii.get('width'), 'h': ii.get('height'),
                'thumb': ii.get('thumburl'), 'page': ii.get('descriptionurl')}
        time.sleep(2)
    return out

def is_pd(lic):
    l = (lic or '').lower()
    return ('public domain' in l) or l.startswith('pd') or ('cc0' in l)

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'list'
    if cmd == 'list':
        titles = category('Category:Bible illustrations by Gustave Doré')
        json.dump(titles, open(f'{CACHE}/titles.json','w'), ensure_ascii=False, indent=1)
        print('plates', len(titles))

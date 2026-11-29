import sys, json
sys.path.insert(0, r'E:/서브 브레인/NEW BRAIN/scripts/sermon')
from bible import verse, BOOKS
from content import PLACES
out = {}; bad = []
for k, (oid, ko, major, unsure, evs) in PLACES.items():
    for era, label, b, c, v, kw in evs:
        t = verse(b, c, v)
        key = f'{b}.{c}.{v}'
        out[key] = {'text': t, 'ref': f'{BOOKS[b]} {c}:{v}'}
        if kw not in t: bad.append((k, key, kw, t))
json.dump(out, open('verses.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)
print('verses', len(out), 'bad', len(bad))
for x in bad: print(x)

# 성경 지명(OpenBible 1,342곳)의 개역개정 한글 이름 찾기
# - 지명이 나오는 구절들(OpenBible verses)의 개역개정 본문에서 공통 낱말을 찾고,
#   영어 이름과 소리 뼈대(자음 꼴)가 비슷한지로 고른다. 확신이 낮으면 버린다.
# - 본문은 bible-cache(내 컴퓨터)에서만 읽고, 결과에는 이름·구절 위치만 남긴다(본문 문장은 내보내지 않음).
import sys, json, re, math, bisect
from collections import defaultdict, Counter
sys.path.insert(0, r'E:/서브 브레인/NEW BRAIN/scripts/sermon')
import bible

OSIS = ['Gen','Exod','Lev','Num','Deut','Josh','Judg','Ruth','1Sam','2Sam','1Kgs','2Kgs','1Chr','2Chr','Ezra','Neh','Esth','Job','Ps','Prov','Eccl','Song','Isa','Jer','Lam','Ezek','Dan','Hos','Joel','Amos','Obad','Jonah','Mic','Nah','Hab','Zeph','Hag','Zech','Mal',
        'Matt','Mark','Luke','John','Acts','Rom','1Cor','2Cor','Gal','Eph','Phil','Col','1Thess','2Thess','1Tim','2Tim','Titus','Phlm','Heb','Jas','1Pet','2Pet','1John','2John','3John','Jude','Rev']
CODES = list(bible.BOOKS.keys()); O2C = dict(zip(OSIS, CODES))
CH = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22]

# ── 성경 전체 낱말 색인 ──
TXT = {}
for b, n in zip(CODES, CH):
    for c in range(1, n + 1):
        for v, t in bible.chapter(b, c).items(): TXT[f'{b}.{c}.{v}'] = t
NV = len(TXT); print('verses', NV, flush=True)
HANGUL = re.compile(r'[가-힣]+')
TOK = {k: HANGUL.findall(t) for k, t in TXT.items()}
tokverses = defaultdict(set)
for k, ts in TOK.items():
    for t in ts: tokverses[t].add(k)
UT = sorted(tokverses)
_df = {}
def df(stem):
    if stem in _df: return _df[stem]
    i = bisect.bisect_left(UT, stem); s = set()
    while i < len(UT) and UT[i].startswith(stem):
        s |= tokverses[UT[i]]; i += 1
        if len(s) > 4000: break
    _df[stem] = len(s); return _df[stem]

PART = sorted(['에게서','으로부터','로부터','에서는','에서도','에게는','에게도','까지는','이라는','이라','에서','에게','으로','까지','부터','처럼','보다','하고','이나','이며','이요','이니',
               '과','와','은','는','이','가','을','를','에','의','로','도','만','께','와의','과의','에는','으로는','로는','이는','에도','이로','이란','란','요','이라고'], key=len, reverse=True)
def stems(tok):
    out = {tok}; cur = [tok]
    for _ in range(2):
        nxt = []
        for t in cur:
            for p in PART:
                if t.endswith(p) and len(t) > len(p): nxt.append(t[:-len(p)])
        out.update(nxt); cur = nxt
    return out

# ── 소리 뼈대(자음 꼴) ──
CHO = ['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h']
JUNG = ['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i']
JONG = ['','k','k','ks','n','nj','nh','t','l','lk','lm','lb','ls','lt','lp','lh','m','p','ps','s','ss','ng','j','ch','k','t','p','h']
def roman(s):
    o = []
    for ch in s:
        c = ord(ch) - 0xAC00
        if 0 <= c < 11172: o.append(CHO[c // 588] + JUNG[(c % 588) // 28] + JONG[c % 28])
    return ''.join(o)
CLS = {'b':'P','p':'P','f':'P','ph':'P','d':'T','t':'T','th':'T','g':'K','k':'K','c':'K','q':'K','x':'K','ch':'K','kh':'K','s':'S','z':'S','sh':'S','ts':'S',
       'l':'L','r':'L','m':'M','n':'N','h':'H','j':'J','y':'J','v':'W','w':'W'}
def skel(s, korean=False):
    s = s.lower(); out = []; i = 0
    while i < len(s):
        two = s[i:i+2]
        if two in ('ch','sh','th','ph','kh','ts') and two in CLS:
            k = CLS[two]; i += 2
        else:
            k = CLS.get(s[i]); i += 1
        if korean and k == 'J': k = None          # 한글 로마자 y는 모음 쪽
        if k == 'K' and korean and s[i-1:i+1] == 'ng': k = None
        if k and (not out or out[-1] != k): out.append(k)
    return ''.join(out)
def lev(a, b):
    if not a or not b: return max(len(a), len(b))
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, cb in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j-1] + 1, p + (ca != cb))
    return d[-1]
def sim(en, ko):
    a, b = skel(en), skel(roman(ko), True)
    return 1 - lev(a, b) / max(len(a), len(b), 1)

TYPEWORD = [('Mount ', '산'), ('Mountains of ', '산'), ('Hill of ', '산'), ('Valley of ', '골짜기'), ('Wilderness of ', '광야'), ('Desert of ', '광야'),
            ('Brook ', '시내'), ('Sea of ', '바다'), ('Pool of ', '못'), ('River ', '강'), (' River', '강'), (' Gate', '문'), ('Plain of ', '평지')]
def base_en(fid):
    e = re.sub(r' \d+$', '', fid)
    for w, _ in TYPEWORD: e = e.replace(w, '')
    return e.strip()

L = [json.loads(l) for l in open(r'E:/temp/claude-work/biblemap/raw/ancient.jsonl', encoding='utf8')]
res = {}; low = []
for r in L:
    fid = r['friendly_id']
    try: lon, lat = map(float, r['identifications'][0]['resolutions'][0]['lonlat'].split(','))
    except Exception: continue
    vs = []
    for v in r.get('verses', []):
        m = re.match(r'(\w+)\.(\d+)\.(\d+)', v['osis'])
        if m and m.group(1) in O2C:
            k = f'{O2C[m.group(1)]}.{int(m.group(2))}.{int(m.group(3))}'
            if k in TXT: vs.append(k)
    if not vs: continue
    en = base_en(fid)
    cand = Counter()
    for k in vs:
        seen = set(); toks = TOK[k]
        for ti, t in enumerate(toks):
            ss = stems(t)
            # 「○○라 하는」「○○이라 하는」 꼴: 이름 뒤 「라/이라」를 뗀 꼴도 후보
            if ti + 1 < len(toks) and toks[ti + 1].startswith('하'):
                for suf in ('이라', '라'):
                    if t.endswith(suf) and len(t) - len(suf) >= 2: ss = ss | {t[:-len(suf)]}
            for s_ in ss:
                if len(s_) >= 1 and s_ not in seen: seen.add(s_); cand[s_] += 1
    best = None
    for st, cnt in cand.items():
        cov = cnt / len(vs)
        if cov < 0.3: continue
        sm = sim(en, st)
        idf = math.log(NV / (1 + df(st)))
        score = cov + 1.4 * sm + idf / 9 - (0.3 if len(st) == 1 else 0)
        if not best or score > best[0]: best = (score, st, cov, sm, idf)
    # 끝에 조사가 붙은 꼴이면 조사를 뗀 꼴(두 글자 이상, 소리 비슷함 유지)을 고른다
    if best:
        changed = True
        while changed:
            changed = False
            st0 = best[1]
            for pp in PART:
                if pp != '도' and st0.endswith(pp) and len(st0) - len(pp) >= 2:
                    sh = st0[:-len(pp)]
                    if sh in cand and sim(en, sh) >= best[3] - 0.15:
                        c2 = cand[sh] / len(vs); best = (best[0], sh, c2, sim(en, sh), math.log(NV / (1 + df(sh)))); changed = True; break
    if not best: low.append((fid, 'nocand')); continue
    score, st, cov, sm, idf = best
    # 산·골짜기 같은 꼴 붙이기
    name = st
    for w, kw in TYPEWORD:
        if w in fid:
            hit = sum(1 for k in vs if re.search(re.escape(st) + r'[^.,;]{0,10}' + kw, TXT[k]))
            if hit >= max(1, len(vs) * 0.3): name = st + ' ' + kw
            break
    spec = df(st) <= max(3, 2.5 * len(vs))          # 이 낱말이 성경 다른 곳에는 거의 안 나옴
    ok = cov >= 0.8 and sm >= 0.6 and len(st) >= 2 and spec
    res[r['id']] = {'fid': fid, 'en': en, 'ko': name, 'lon': lon, 'lat': lat, 'n': len(vs), 'cov': round(cov, 2), 'sim': round(sm, 2), 'ok': ok,
                    'types': r.get('types', []), 'v': vs, 'df': df(st)}
    if not ok: low.append((fid, name, round(cov, 2), round(sm, 2)))
json.dump(res, open(r'E:/temp/claude-work/biblemap/names_all.json', 'w', encoding='utf8'), ensure_ascii=False)
oks = [x for x in res.values() if x['ok']]
print('places', len(res), 'ok', len(oks), 'low', len(low))

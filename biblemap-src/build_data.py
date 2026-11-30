# 성경의 땅 지도 v0 — 육각 칸 지형 데이터 만들기
# 입력: 공개 지형 타일(Terrarium, AWS), Natural Earth 10m(땅·호수·강, 공개), OpenBible 지명(CC-BY 4.0), content.py
# 출력: out/biblemap-data.js (두 지도 + 장소·사건·길)
import json, math, os, io, sys, urllib.request
import numpy as np
from PIL import Image
from shapely.geometry import shape, Point, box, LineString
from shapely.ops import unary_union
from shapely.prepared import prep
sys.path.insert(0, os.path.dirname(__file__))
from content import ERAS, PLACES, PATHS, REGIONS, REGION_MAXKM, REGION_ERA_NOTE

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw'); TILES = os.path.join(HERE, 'tiles'); OUT = os.path.join(HERE, 'out')
os.makedirs(TILES, exist_ok=True); os.makedirs(OUT, exist_ok=True)

MAPS = {
    'world':  dict(name='성경 세계', lon=(11.0, 50.0), lat=(26.5, 43.0), area=((7.0, 53.0), (23.0, 46.0)), s=0.11, z=7, mx=8, mz=8),
    'israel': dict(name='이스라엘 땅', lon=(34.15, 36.75), lat=(29.95, 33.55), area=((33.6, 37.4), (28.4, 35.2)), s=0.016, z=10, mx=10, mz=10),
}
# lon·lat: 처음 화면에 꽉 차게 보이는 곳(화면 크기의 기준, 가로 = 100 단위)
# area: 실제 지도로 그리는 곳(장소·이름·땅 나눔까지). 그 밖으로 mx·mz 단위만큼은 지형만 흐리게 그려 배경으로 스며들게 한다.
OLD_LAKES_SKIP = ('Nasser', 'Assad', 'Tharthar', 'Vandmtor', 'Blommestein', 'Vanderkloof')

# ── 지형 타일 ──
def tile_xy(lon, lat, z):
    n = 2 ** z; x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y
_tc = {}
def tile(z, x, y):
    k = (z, x, y)
    if k in _tc: return _tc[k]
    p = os.path.join(TILES, f'{z}_{x}_{y}.png')
    if not os.path.exists(p):
        u = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
        data = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'biblemap-build'}), timeout=60).read()
        open(p, 'wb').write(data)
    a = np.asarray(Image.open(p).convert('RGB'), dtype=np.float64)
    e = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    _tc[k] = e; return e
def elev(lon, lat, z):
    x, y = tile_xy(lon, lat, z); tx, ty = int(x), int(y)
    e = tile(z, tx, ty); px = min(255, int((x - tx) * 256)); py = min(255, int((y - ty) * 256))
    return float(e[py, px])

# ── Natural Earth ──
def load(name): return json.load(open(os.path.join(RAW, name + '.geojson'), encoding='utf8'))['features']
LAND = [shape(f['geometry']) for f in load('ne_10m_land')]
LAKES = [(f['properties'].get('name') or '', shape(f['geometry'])) for f in load('ne_10m_lakes')]
RIVERS = [(f['properties'].get('name') or '', f['properties'].get('scalerank') or 9, shape(f['geometry'])) for f in load('ne_10m_rivers_lake_centerlines')]

# ── 지명 좌표 ──
ANC = {}
for line in open(os.path.join(RAW, 'ancient.jsonl'), encoding='utf8'):
    r = json.loads(line)
    try: ANC[r['friendly_id']] = tuple(map(float, r['identifications'][0]['resolutions'][0]['lonlat'].split(',')))
    except Exception: pass
sys.path.insert(0, r'E:/서브 브레인/NEW BRAIN/scripts/sermon')
from bible import BOOKS
BOOK_ORDER = list(BOOKS.keys())
VERSES = json.load(open(os.path.join(HERE, 'verses.json'), encoding='utf8'))


def regions_for(key, cols, rows, center, cls, biome, river, hexkm, nb):
    """시대별 땅 나눔: 기준점에서 땅을 따라 넓혀 가며(강·바다는 건너지 않음) 가까운 쪽에 붙인다."""
    from collections import deque
    out = {}
    N = cols * rows
    land = [biome[i] >= 2 for i in range(N)]
    def nearest_land(lo, la):
        best, bd = -1, 1e18
        for i in range(N):
            if not land[i]: continue
            x, y = center(i % cols, i // cols); d = ((x - lo) * math.cos(math.radians(la))) ** 2 + (y - la) ** 2
            if d < bd: bd, best = d, i
        return best
    maxh = REGION_MAXKM[key] / hexkm
    for era, regs in REGIONS.get(key, {}).items():
        own = [-1] * N; dist = [1e9] * N; q = deque()
        boxes = [r[3] if len(r) > 3 else None for r in regs]
        for ri, r in enumerate(regs):
            name, color, pts = r[0], r[1], r[2]
            for lo, la in pts:
                i = nearest_land(lo, la)
                if i >= 0 and dist[i] > 0: own[i] = ri; dist[i] = 0; q.append(i)
        while q:
            i = q.popleft()
            if river[i] and dist[i] > 0: continue          # 강 칸에서는 더 넘어가지 않음
            for j in nb(i):
                if not land[j] or dist[j] <= dist[i] + 1 or dist[i] + 1 > maxh: continue
                if key == 'israel' and era == 3:
                    lo, la = center(j % cols, j // cols)
                    if la < 31.45 and lo > 35.55: continue  # 아르논 남쪽 요단 동편(모압)은 지파 땅이 아님
                    if la < 30.62 or lo > 36.3: continue    # 남쪽 끝 가데스바네아 선(민 34:4), 동쪽은 광야 바깥으로 넘지 않음
                bx = boxes[own[i]]
                if bx:
                    lo, la = center(j % cols, j // cols)
                    if not (bx[0] <= lo <= bx[1] and bx[2] <= la <= bx[3]): continue
                dist[j] = dist[i] + 1; own[j] = own[i]; q.append(j)
        cells = ''.join('.' if o < 0 else chr(97 + o) for o in own)
        centers = []
        for ri in range(len(regs)):
            idx = [i for i in range(N) if own[i] == ri]
            if not idx: centers.append(None); continue
            xs = [center(i % cols, i // cols) for i in idx]
            mx = sum(a for a, b in xs) / len(xs); my = sum(b for a, b in xs) / len(xs)
            k = min(idx, key=lambda i: (center(i % cols, i // cols)[0] - mx) ** 2 + (center(i % cols, i // cols)[1] - my) ** 2)
            c = center(k % cols, k // cols); centers.append([round(c[0], 4), round(c[1], 4)])
        out[era] = {'names': [r[0] for r in regs], 'colors': [r[1] for r in regs], 'cells': cells, 'centers': centers, 'note': REGION_ERA_NOTE.get(era, '')}
    return out

def build(key, M):
    lon0, lon1 = M['lon']; lat0, lat1 = M['lat']; s = M['s']; z = M['z']
    latc = (lat0 + lat1) / 2; kx = math.cos(math.radians(latc))
    W = math.sqrt(3) * s; H = 1.5 * s
    cc0 = int((lon1 - lon0) * kx / W) + 1; cr0 = int((lat1 - lat0) / H) + 1   # 처음 화면 칸 수
    U = 100 / (cc0 * W)
    (alon0, alon1), (alat0, alat1) = M['area']
    fc = int(math.ceil(M['mx'] / (W * U))); fr = int(math.ceil(M['mz'] / (H * U)))   # 흐린 바깥 칸 수
    aw = int(math.ceil((lon0 - alon0) * kx / W)); ae = int(math.ceil((alon1 - lon1) * kx / W))
    as_ = int(math.ceil((lat0 - alat0) / H)); an = int(math.ceil((alat1 - lat1) / H))
    mc = aw + fc; mr = as_ + fr; mr += mr % 2   # 처음 화면 왼쪽 아래 칸까지의 거리(줄 홀짝이 그대로이도록 짝수)
    cols = mc + cc0 + ae + fc; rows = mr + cr0 + an + fr
    kc = [fc, cols - fc - 1, mr - as_, rows - fr - 1]   # 실제 지도 칸 범위(열 처음·끝, 줄 처음·끝)
    elon0 = lon0 - mc * W / kx; elon1 = lon0 + (cols - mc) * W / kx; elat0 = lat0 - mr * H; elat1 = lat0 + (rows - mr) * H
    bb = box(elon0 - 1, elat0 - 1, elon1 + 1, elat1 + 1)
    land = prep(unary_union([g.intersection(bb) for g in LAND if g.intersects(bb)]))
    lakes = [(n, g) for n, g in LAKES if g.intersects(bb) and not any(k in n for k in OLD_LAKES_SKIP)]
    lakeU = prep(unary_union([g for n, g in lakes])) if lakes else None
    def center(c, r):
        x = (c - mc) * W + (W / 2 if r % 2 else 0); y = (r - mr) * H
        return lon0 + x / kx, lat0 + y
    core = [kc[0] <= (i % cols) <= kc[1] and kc[2] <= (i // cols) <= kc[3] for i in range(cols * rows)]
    N = cols * rows
    el = np.zeros(N); cls = np.zeros(N, dtype=np.int16)
    print(key, cols, 'x', rows, '=', N); sys.stdout.flush()
    offs = [(0, 0)] + [(math.cos(a) * s * .55 / kx, math.sin(a) * s * .55) for a in [i * math.pi / 3 for i in range(6)]]
    for r in range(rows):
        for c in range(cols):
            lo, la = center(c, r); i = r * cols + c
            es = [elev(lo + dx, la + dy, z) for dx, dy in offs]
            p = Point(lo, la)
            if lakeU and lakeU.contains(p): cls[i] = 1; el[i] = min(es)
            elif land.contains(p): cls[i] = 2; el[i] = 0.5 * np.mean(es) + 0.5 * max(es)
            else: cls[i] = 0; el[i] = min(0, np.mean(es))
    # 강: 지나가는 칸 표시(옛 지도에 없는 운하·작은 개울은 뺌)
    river = np.zeros(N, dtype=np.uint8); lines = []
    maxrank = 7 if key == 'world' else 9
    for n, rk, g in RIVERS:
        if not g.intersects(bb) or rk > maxrank: continue
        if 'Canal' in n or 'canal' in n: continue
        parts = list(g.geoms) if g.geom_type == 'MultiLineString' else [g]
        for ln in parts:
            core_pts = [(x, y) for x, y in ln.coords if alon0 - .3 <= x <= alon1 + .3 and alat0 - .3 <= y <= alat1 + .3]
            if len(core_pts) >= 2: lines.append({'n': n, 'p': [[round(x, 4), round(y, 4)] for x, y in core_pts]})
            pts = [(x, y) for x, y in ln.coords if elon0 <= x <= elon1 and elat0 <= y <= elat1]
            if len(pts) < 2: continue
            L = LineString(pts); steps = max(2, int(L.length / (s * .3)))
            for k in range(steps + 1):
                q = L.interpolate(k / steps, normalized=True)
                rr = int(round((q.y - lat0) / H)) + mr; cc = int(round(((q.x - lon0) * kx - (W / 2 if rr % 2 else 0)) / W)) + mc
                if 0 <= rr < rows and 0 <= cc < cols and cls[rr * cols + cc] == 2: river[rr * cols + cc] = 1
    # 땅 종류: 지중해에서 멀수록·남쪽일수록 메마름, 높을수록 비가 더, 큰 강 곁은 기름진 땅
    med = np.zeros(N, dtype=bool)
    for i in range(N):
        if cls[i] == 0:
            lo, la = center(i % cols, i // cols)
            med[i] = la > 30.6 and not (lo > 47 and la < 31)
    from collections import deque
    dist = np.full(N, 1e9); dq = deque()
    for i in np.where(med)[0]: dist[i] = 0; dq.append(i)
    def nb(i):
        r, c = divmod(i, cols); od = r % 2
        for dc, dr in ([(-1, 0), (1, 0), (0, -1), (0, 1), (1 if od else -1, -1), (1 if od else -1, 1)]):
            rr, cc = r + dr, c + dc
            if 0 <= rr < rows and 0 <= cc < cols: yield rr * cols + cc
    while dq:
        i = dq.popleft()
        for j in nb(i):
            if dist[j] > dist[i] + 1: dist[j] = dist[i] + 1; dq.append(j)
    hexkm = W * 111
    near_r = np.zeros(N, dtype=bool)
    for i in np.where(river == 1)[0]:
        near_r[i] = True
        for j in nb(i): near_r[j] = True
    biome = np.zeros(N, dtype=np.uint8)   # 0 바다 1 호수 2 모래사막 3 메마른 초원 4 푸른 땅 5 숲 6 바위산 7 눈 8 강가 밭
    for i in range(N):
        if cls[i] < 2: biome[i] = cls[i]; continue
        lo, la = center(i % cols, i // cols); e = el[i]
        rain = math.exp(-dist[i] * hexkm / 140) * 1.0
        rain *= min(1.0, max(0.05, (la - 30.2) / 1.7))
        # 비 그늘: 서쪽(바다 쪽) 70km 안에 이 칸보다 훨씬 높은 산줄기가 있으면 그 뒤는 메마름(유대 광야·사해·요단 골짜기)
        r0, c0 = divmod(i, cols); kmax = max(1, int(70 / hexkm)); mw = e
        for dc in range(1, kmax + 1):
            cc = c0 - dc
            if cc < 0: break
            j = r0 * cols + cc
            if cls[j] == 0: break
            mw = max(mw, el[j])
        rain *= math.exp(-max(0, mw - e - 150) / 650)
        dk = dist[i] * hexkm   # 바다에서 거리(km)
        rain += (max(0, la - 35.5) * 0.22 + max(0, e) / 2600 * (1 if mw - e < 300 else 0.3)) * math.exp(-dk / 130)
        rain *= math.exp(-max(0, dk - 110) / 90)   # 내륙 깊은 곳(아라비아 사막·아나톨리아 고원)은 메마름
        if e > 2900: b = 7
        elif e > 1900 and rain > .35: b = 6
        elif near_r[i] and rain < .45: b = 8
        elif rain < .18: b = 3 if (la > 36.5 and e > 600) else 2   # 아나톨리아 고원은 마른 초원
        elif rain < .38: b = 3
        elif rain > .82 and 150 < e < 1700: b = 5
        else: b = 4
        biome[i] = b
    # 장소
    places = []
    for k, (oid, ko, major, unsure, evs) in PLACES.items():
        lo, la = ANC[oid]
        if not (alon0 <= lo <= alon1 and alat0 <= la <= alat1): continue
        (ilo0, ilo1), (ila0, ila1) = MAPS['israel']['area']
        if key == 'world' and not major and (ilo0 <= lo <= ilo1 and ila0 <= la <= ila1): continue   # 이스라엘 땅 안의 작은 곳만 넓은 지도에서 뺌
        places.append(k)
    regions = regions_for(key, cols, rows, center, cls, [b if core[i] else 0 for i, b in enumerate(biome.tolist())], river.tolist(), hexkm, lambda i: list(nb(i)))
    return dict(regions=regions, name=M['name'], lon0=lon0, lat0=lat0, kx=round(kx, 6), s=s, cols=cols, rows=rows, c0=mc, r0=mr, cc=cc0, cr=cr0, kc=kc, box=[alon0, alon1, alat0, alat1],
                el=[int(round(x)) for x in el], b=biome.tolist(), river=river.tolist(), lines=lines, places=places)

data = {'maps': {}, 'eras': [{'id': a, 'name': b, 'desc': c} for a, b, c in ERAS], 'places': {}, 'paths': [], 'verses': VERSES}
for k, (oid, ko, major, unsure, evs) in PLACES.items():
    lo, la = ANC[oid]
    data['places'][k] = {'ko': ko, 'lon': lo, 'lat': la, 'unsure': unsure,
                         'ev': [{'era': e, 'label': l, 'v': f'{b}.{c}.{v}', 'o': BOOK_ORDER.index(b) * 1000000 + c * 1000 + v} for e, l, b, c, v, kw in evs]}
for pid, name, era, desc, color, stops in PATHS:
    data['paths'].append({'id': pid, 'name': name, 'era': era, 'desc': desc, 'color': color, 'stops': stops})
for k, M in MAPS.items():
    data['maps'][k] = build(k, M)
js = '// 자동 생성(biblemap build_data.py) — 손으로 고치지 않는다\n// 지명 좌표: OpenBible.info Bible Geocoding Data(CC-BY 4.0) · 지형: Mapzen/AWS Terrarium · 해안선·강: Natural Earth(공개)\nwindow.BIBLEMAP = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(OUT, 'biblemap-data.js'), 'w', encoding='utf8').write(js)
print('bytes', len(js.encode('utf8')))
for k in data['maps']:
    m = data['maps'][k]; from collections import Counter
    print(k, Counter(m['b']), 'places', len(m['places']), 'lines', len(m['lines']))

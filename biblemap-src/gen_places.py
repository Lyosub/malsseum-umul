# 자동으로 찾은 지명(derive_names.py 결과) 중 확인을 통과한 곳 → assets/biblemap-places.js
# 본문 문장은 넣지 않고 이름·좌표·구절 위치만 넣는다(본문은 대한성서공회 화면으로 연결).
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from content import PLACES
R = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'names_all.json'), encoding='utf8'))

# 눈으로 훑어 고친 것(11/29): 조사가 붙어 나온 이름
FIX = {'Cauda': '가우다', 'Chorazin': '고라신', 'Cun': '군', 'En-hakkore': '엔학고레', 'Gerasa': '거라사', 'Ham 1': '함', 'Ham 2': '함',
       'Hukkok': '훅곡', 'Manahath': '마나핫', 'Rimmon 3': '림몬', 'Laishah': '라이사', 'Madmen': '맛멘', 'Seneh': '세네', 'Tiberias': '디베랴',
       'Timnah 2': '딤나', 'Sychar': '수가', 'Ptolemais': '돌레마이'}
# 눈으로 훑어 뺀 것: 다른 이름을 잡았거나 이름 일부만 잡은 것
DROP = {'Abel-keramim', 'Ahlab', 'Beer-lahai-roi', 'Berothah', 'Beth-togarmah', 'Chephar-ammoni', 'Emek-keziz', 'En-gannim 2', 'Gedor 3',
        'Tamar 1', 'Valley of Jericho', 'Valley of Mizpeh'}
CUR = {v[0] for v in PLACES.values()}
LON0, LON1, LAT0, LAT1 = 7.0, 53.0, 23.0, 46.0   # 성경 세계 지도의 실제 지도 범위(build_data.py MAPS world area)
out = []
seen = set()
for v in R.values():
    fid = v['fid']
    if not v['ok'] or fid in DROP or fid in CUR: continue
    if not (LON0 <= v['lon'] <= LON1 and LAT0 <= v['lat'] <= LAT1): continue
    ko = FIX.get(fid, v['ko'])
    key = (ko, round(v['lon'], 2), round(v['lat'], 2))
    if key in seen: continue
    seen.add(key)
    out.append([ko, round(v['lon'], 4), round(v['lat'], 4), v['n'], v['v'][:14]])
out.sort(key=lambda x: x[0])
js = ('// 자동 생성(biblemap gen_places.py) — 손으로 고치지 않는다\n'
      '// 성경 지명 중 개역개정 이름을 자동으로 찾아 확인 규칙을 통과한 곳(이름·좌표·구절 위치만, 본문 없음)\n'
      '// 좌표 OpenBible.info Bible Geocoding Data(CC BY 4.0)\n'
      'window.BIBLEMAP_MORE = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'biblemap-places.js'), 'w', encoding='utf8').write(js)
print('places', len(out), 'bytes', len(js.encode('utf8')))

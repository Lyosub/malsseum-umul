# 성경의 땅 지도(bible-map.html) 데이터 만들기

화면은 `bible-map.html` + `assets/biblemap.js`, 데이터는 `assets/biblemap-data.js`(자동 생성, 손으로 고치지 않음).

## 장소·사건·길을 고칠 때
1. `content.py`를 고친다(장소 이름은 개역개정 표기, 사건마다 근거 구절과 「구절 안에 꼭 들어 있어야 할 말」).
2. `python fetch_verses.py` — 대한성서공회 개역개정 원문을 불러와 `verses.json`을 만들고, 말이 구절에 없으면 알려 준다
   (볼트 `scripts/sermon/bible.py`를 쓴다).
3. `python build_data.py` — 육각 칸 지형과 함께 `out/biblemap-data.js`를 만든다. 이것을 `assets/`로 복사.

## 재료(raw/ 폴더에 내려받기, 저장소에는 넣지 않음)
- OpenBible.info Bible Geocoding Data `ancient.jsonl`(CC BY 4.0) — github.com/openbibleinfo/Bible-Geocoding-Data
- Natural Earth 10m `ne_10m_land`·`ne_10m_lakes`·`ne_10m_rivers_lake_centerlines` geojson(공개) — github.com/nvkelso/natural-earth-vector
- 땅 높이: Mapzen Terrain Tiles(Terrarium, AWS 공개) — 실행할 때 `tiles/`에 받아 둠
- 필요한 파이썬 꾸러미: numpy, pillow, shapely

## 땅 종류를 정하는 방식(build_data.py)
지중해에서 거리, 남쪽일수록 메마름, 서쪽 산줄기 뒤 비 그늘(유대 광야·사해), 내륙 깊은 곳은 메마름, 큰 강 곁은 밭.
실제 강수량 자료가 아니라 어림이므로 전도사님 의견에 따라 손볼 수 있다.

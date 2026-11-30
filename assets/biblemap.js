// 성경의 땅(bible-map.html) — 육각 칸 3D 성경 지도 시험판(2026-11-29)
// 데이터: assets/biblemap-data.js (볼트 밖 E:/temp/claude-work/biblemap/build_data.py로 만듦)
// 성경 본문은 모두 개역개정 원문(대한성서공회)을 그대로 쓴다. 설명 한 줄은 그 구절을 요약한 것.
(function () {
  'use strict';
  var D = window.BIBLEMAP, T = window.THREE;
  if (!D || !T) { document.getElementById('loading').textContent = '지도를 불러오지 못했어요. 새로 고침해 주세요.'; return; }
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage'), labelsEl = $('labels');

  // ── 기본 장면 ──
  var renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  stage.appendChild(renderer.domElement);
  var scene = new T.Scene();
  var BG = 0x0e1a26;
  scene.background = new T.Color(BG);
  var camera = new T.PerspectiveCamera(38, 1, 0.3, 3000);
  scene.add(new T.HemisphereLight(0xe8efff, 0x4a3b26, 1.05));
  var sun = new T.DirectionalLight(0xfff0d8, 1.6); sun.position.set(-110, 95, 35); scene.add(sun);
  var world = new T.Group(); scene.add(world);

  var ERA = {}; D.eras.forEach(function (e) { ERA[e.id] = e; });
  var state = { map: 'israel', era: 0, path: null, sel: null, terr: true };
  var M = null;          // 지금 지도의 계산 값
  var dirty = true, animating = 0;

  // ── 색 ──
  var PAL = { 1: '#3f86c2', 2: '#dcc08a', 3: '#b9b06c', 4: '#7fa553', 5: '#4c7a3a', 6: '#8b8379', 7: '#eef1f4', 8: '#93b84b' };
  function hash(i) { var x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }

  // ── 지도 만들기 ──
  function clearWorld() {
    while (world.children.length) {
      var o = world.children.pop();
      o.traverse(function (c) { if (c.geometry) c.geometry.dispose(); if (c.material) { (Array.isArray(c.material) ? c.material : [c.material]).forEach(function (m) { m.dispose(); }); } });
    }
  }
  function buildMap(key) {
    clearWorld();
    var m = D.maps[key], s = m.s, W = Math.sqrt(3) * s, H = 1.5 * s;
    // 칸 배열 = 처음 화면(CC×CR칸, 왼쪽 아래가 C0열·R0줄) ⊂ 실제 지도(KC 범위) ⊂ 흐린 바깥 땅(전체).
    // 화면 크기는 처음 화면 가로를 100으로 잡는다.
    var CC = m.cc || m.cols, CR = m.cr || m.rows, C0 = m.c0 || 0, R0 = m.r0 || 0;
    var KC = m.kc || [C0, C0 + CC - 1, R0, R0 + CR - 1], FW = Math.max(1, KC[0]), FE = Math.max(1, m.cols - 1 - KC[1]), FS = Math.max(1, KC[2]), FN = Math.max(1, m.rows - 1 - KC[3]);
    var U = 100 / (CC * W), R = s * U, depth = CR * H * U;
    var HS = R * (key === 'world' ? 0.75 : 4.2) / 1000, BASE = -2.2 * R;
    var N = m.cols * m.rows;
    M = { key: key, m: m, W: W, H: H, U: U, R: R, depth: depth, HS: HS, top: new Float32Array(N), C0: C0, R0: R0, CC: CC, CR: CR,
      core: new Uint8Array(N), fade: new Float32Array(N) };
    function ubox(c0, c1, r0, r1) { return { x0: (c0 - C0) * W * U - 50, x1: ((c1 - C0) * W + W / 2) * U - 50, z0: depth / 2 - (r1 - R0) * H * U, z1: depth / 2 - (r0 - R0) * H * U }; }
    M.box = ubox(KC[0], KC[1], KC[2], KC[3]); M.gbox = ubox(0, m.cols - 1, 0, m.rows - 1);
    var geo = new T.CylinderGeometry(R * 0.99, R * 0.99, 1, 6, 1); geo.translate(0, 0.5, 0);
    var mat = new T.MeshStandardMaterial({ roughness: 0.92, metalness: 0, flatShading: true });
    var mesh = new T.InstancedMesh(geo, mat, N);
    var mtx = new T.Matrix4(), col = new T.Color(), tmp = new T.Color();
    var trees = [], peaks = [];
    for (var i = 0; i < N; i++) {
      var r = Math.floor(i / m.cols), c = i % m.cols, b = m.b[i], e = m.el[i];
      var x = ((c - C0) * W + (r % 2 ? W / 2 : 0)) * U - 50, z = depth / 2 - (r - R0) * H * U, top;
      // 바깥 땅: 지도 밖으로 멀어질수록 흐려져 배경으로 스며든다
      var fd = Math.max(c < KC[0] ? (KC[0] - c) / FW : c > KC[1] ? (c - KC[1]) / FE : 0, r < KC[2] ? (KC[2] - r) / FS : r > KC[3] ? (r - KC[3]) / FN : 0);
      // 바깥 끝은 칸마다 조금씩 들쭉날쭉하게 끝나 네모 테두리가 보이지 않게
      if (fd > 0) fd = Math.max(0.02, fd + (hash(i * 1.7 + 3) - 0.5) * 0.4);
      M.core[i] = fd === 0 ? 1 : 0; M.fade[i] = fd;
      if (b === 0) {
        top = -0.28 * R;
        var d = Math.min(1, Math.max(0, -e / 1800));
        col.set('#2f74ad').lerp(tmp.set('#163a63'), d);
      } else if (b === 1) {
        top = e > 0 ? 0.04 * R + e * HS - 0.15 * R : e * HS - 0.1 * R; col.set(PAL[1]);
      } else {
        top = e > 0 ? 0.06 * R + e * HS : e * HS;
        col.set(PAL[b] || PAL[4]);
        if (b !== 7) col.offsetHSL(0, 0, (hash(i) - 0.5) * 0.07 + Math.min(0.08, Math.max(0, e) / 30000));
        if (m.river[i] && b !== 8) col.lerp(tmp.set('#9cc25a'), 0.35);
        if (fd > 0.55) { /* 먼 바깥 땅은 나무·봉우리 없이 */ }
        else if (b === 5) trees.push([x, top, z, 3, i]);
        else if (b === 4 && hash(i * 3.1) < 0.18) trees.push([x, top, z, 1, i]);
        else if (b === 8 && hash(i * 5.7) < 0.12) trees.push([x, top, z, 1, i]);
        if ((b === 6 || b === 7) && fd <= 0.55) peaks.push([x, top, z, b, i]);
      }
      if (fd > 0) dimOut(col, fd);
      M.top[i] = top;
      if (fd >= 0.95) mtx.makeScale(0.0001, 0.0001, 0.0001); else mtx.makeScale(1, top - BASE, 1);
      mtx.setPosition(x, BASE, z);
      mesh.setMatrixAt(i, mtx); mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    world.add(mesh);
    M.mesh = mesh; M.baseCol = new Float32Array(mesh.instanceColor.array);
    // 숲(뾰족한 나무)
    if (trees.length) {
      var cnt = 0; trees.forEach(function (t) { cnt += t[3]; });
      var tg = new T.ConeGeometry(R * 0.26, R * 0.8, 6); tg.translate(0, R * 0.4, 0);
      var tm = new T.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
      var tmesh = new T.InstancedMesh(tg, tm, cnt), k = 0;
      trees.forEach(function (t) {
        for (var j = 0; j < t[3]; j++) {
          var a = hash(t[4] * 7 + j) * Math.PI * 2, rr = (t[3] > 1 ? 0.45 : 0.2) * R * (0.4 + hash(t[4] * 11 + j));
          var sc = 0.75 + hash(t[4] * 13 + j) * 0.5;
          mtx.makeScale(sc, sc, sc); mtx.setPosition(t[0] + Math.cos(a) * rr, t[1], t[2] + Math.sin(a) * rr);
          col.set('#2f5a2a').offsetHSL(0, 0, (hash(t[4] + j) - 0.5) * 0.08); if (M.fade[t[4]]) dimOut(col, M.fade[t[4]]);
          tmesh.setMatrixAt(k, mtx); tmesh.setColorAt(k, col); k++;
        }
      });
      world.add(tmesh);
    }
    // 바위산·눈 덮인 산(봉우리)
    if (peaks.length) {
      var pg = new T.ConeGeometry(R * 0.85, R * 1.3, 5); pg.translate(0, R * 0.65, 0);
      var pm = new T.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
      var pmesh = new T.InstancedMesh(pg, pm, peaks.length);
      peaks.forEach(function (p, j) {
        var sc = 0.7 + hash(p[4]) * 0.6;
        mtx.makeRotationY(hash(p[4] * 3) * 6.28); mtx.scale(new T.Vector3(sc, sc, sc)); mtx.setPosition(p[0], p[1], p[2]);
        col.set(p[3] === 7 ? '#f4f6f8' : '#7d766d'); if (M.fade[p[4]]) dimOut(col, M.fade[p[4]]);
        pmesh.setMatrixAt(j, mtx); pmesh.setColorAt(j, col);
      });
      world.add(pmesh);
    }
    // 강(얇은 띠)
    var rmat = new T.MeshBasicMaterial({ color: 0x5fb0ea, side: T.DoubleSide });
    m.lines.forEach(function (ln) {
      var pts = ln.p.map(function (p) { var v = ll2v(p[0], p[1]); v.y = topAtXZ(v.x, v.z) + R * 0.06; return v; });
      if (pts.length < 2) return;
      var w = R * (key === 'world' ? 0.32 : 0.45), pos = [];
      for (var j = 0; j < pts.length; j++) {
        var a = pts[Math.max(0, j - 1)], b2 = pts[Math.min(pts.length - 1, j + 1)];
        var dx = b2.x - a.x, dz = b2.z - a.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L * w / 2, nz = dx / L * w / 2;
        pos.push(pts[j].x + nx, pts[j].y, pts[j].z + nz, pts[j].x - nx, pts[j].y, pts[j].z - nz);
      }
      var idx = [];
      for (j = 0; j < pts.length - 1; j++) { var q = j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      world.add(new T.Mesh(g, rmat));
    });
    // 마을(장소 표시)
    M.markers = {};
    var hm = new T.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.8, flatShading: true });
    var rf = new T.MeshStandardMaterial({ color: 0xb5563a, roughness: 0.8, flatShading: true });
    m.places.forEach(function (pk) {
      var P = D.places[pk], v = ll2v(P.lon, P.lat), g = new T.Group(), y = topAtXZ(v.x, v.z);
      var hs = R * (key === 'world' ? 0.42 : 0.55);
      [[0, 0, 1], [0.55, 0.3, 0.75], [-0.5, 0.35, 0.8], [0.1, -0.55, 0.7]].forEach(function (h, j) {
        var bx = new T.Mesh(new T.BoxGeometry(hs * 0.55, hs * 0.5 * h[2], hs * 0.55), hm); bx.position.set(h[0] * hs, hs * 0.25 * h[2], h[1] * hs);
        var rof = new T.Mesh(new T.ConeGeometry(hs * 0.45, hs * 0.3, 4), rf); rof.rotation.y = Math.PI / 4; rof.position.set(h[0] * hs, hs * 0.5 * h[2] + hs * 0.15, h[1] * hs);
        g.add(bx); g.add(rof);
      });
      g.position.set(v.x, y, v.z); world.add(g);
      M.markers[pk] = { g: g, pos: new T.Vector3(v.x, y + hs * 0.9, v.z) };
    });
    // 길
    M.pathObj = null; drawPath();
    makeLabels();
    applyTerritory();
    buildMore();
    fitAll(true);
    dirty = true;
  }
  function dimOut(col, fd) {
    // 지도 경계 바로 밖도 지도와 구별되게 조금 흐리게, 바깥 끝은 배경색과 같게
    col.offsetHSL(0, -0.2 * Math.min(1, fd * 2), 0).lerp(dimBG, Math.min(1, 0.06 + 0.94 * Math.pow(fd, 1.3)));
  }
  var dimBG = new T.Color(BG);
  function ll2v(lon, lat) {
    var m = M.m;
    return new T.Vector3((lon - m.lon0) * m.kx * M.U - 50, 0, M.depth / 2 - (lat - m.lat0) * M.U);
  }
  function hexIndex(x, z) {
    var m = M.m, r = Math.round((M.depth / 2 - z) / (M.H * M.U)) + M.R0, best = -1, bd = 1e9;
    for (var dr = -1; dr <= 1; dr++) {
      var rr = r + dr; if (rr < 0 || rr >= m.rows) continue;
      var c = Math.round(((x + 50) / M.U - (rr % 2 ? M.W / 2 : 0)) / M.W) + M.C0;
      for (var dc = -1; dc <= 1; dc++) {
        var cc = c + dc; if (cc < 0 || cc >= m.cols) continue;
        var h = hexXZ(rr * m.cols + cc), d = (h[0] - x) * (h[0] - x) + (h[1] - z) * (h[1] - z);
        if (d < bd) { bd = d; best = rr * m.cols + cc; }
      }
    }
    return best;
  }
  function topAtXZ(x, z) { var i = hexIndex(x, z); return i < 0 ? 0 : Math.max(M.top[i], -0.28 * M.R); }

  // ── 사람의 길 ──
  function drawPath() {
    if (M.pathObj) { world.remove(M.pathObj); M.pathObj.traverse(function (c) { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); }); M.pathObj = null; }
    if (!state.path) return;
    var P = D.paths.filter(function (p) { return p.id === state.path; })[0]; if (!P) return;
    var stops = P.stops.filter(function (k) { return M.m.places.indexOf(k) >= 0 || inMap(D.places[k]); });
    if (stops.length < 2) return;
    var pts = [];
    for (var i = 0; i < stops.length; i++) {
      var a = D.places[stops[i]], va = ll2v(a.lon, a.lat); va.y = topAtXZ(va.x, va.z) + M.R * 1.1; pts.push(va);
      if (i < stops.length - 1) {
        var b = D.places[stops[i + 1]], vb = ll2v(b.lon, b.lat); vb.y = topAtXZ(vb.x, vb.z) + M.R * 1.1;
        var mid = va.clone().lerp(vb, 0.5); mid.y = Math.max(va.y, vb.y) + Math.min(M.R * 6, va.distanceTo(vb) * 0.18) + M.R * 0.4; pts.push(mid);
      }
    }
    var curve = new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
    var g = new T.Group();
    var tube = new T.Mesh(new T.TubeGeometry(curve, Math.max(60, pts.length * 24), M.R * (M.key === 'world' ? 0.22 : 0.13), 6, false), new T.MeshBasicMaterial({ color: new T.Color(P.color) }));
    g.add(tube);
    var walker = new T.Mesh(new T.SphereGeometry(M.R * 0.42, 16, 12), new T.MeshBasicMaterial({ color: 0xffffff }));
    g.add(walker);
    var glow = new T.Mesh(new T.SphereGeometry(M.R * 0.8, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(P.color), transparent: true, opacity: 0.35 }));
    g.add(glow);
    var div = 400, lens = curve.getLengths(div), total = lens[div];
    M.pathStopU = stops.map(function (k, i) { var t = (i * 2) / (pts.length - 1); return lens[Math.round(t * div)] / total; });
    M.pathStops = stops;
    M.pathObj = g; M.pathCurve = curve; M.walker = [walker, glow]; M.pathT0 = performance.now(); M.walkTo = null;
    world.add(g);
  }
  function inMap(P) { var m = M.m, bx = m.box || [m.lon0, m.lon0 + M.CC * M.W / m.kx, m.lat0, m.lat0 + M.CR * M.H]; return P.lon >= bx[0] && P.lon <= bx[1] && P.lat >= bx[2] && P.lat <= bx[3]; }


  // ── 시대별 땅 나눔(대략적인 경계) ──
  var rlabels = [];
  function hexXZ(i) { var m = M.m, r = Math.floor(i / m.cols), c = i % m.cols; return [((c - M.C0) * M.W + (r % 2 ? M.W / 2 : 0)) * M.U - 50, M.depth / 2 - (r - M.R0) * M.H * M.U]; }
  function nbIdx(i) {
    var m = M.m, r = Math.floor(i / m.cols), c = i % m.cols, od = r % 2, out = [];
    [[-1, 0], [1, 0], [od ? 0 : -1, -1], [od ? 1 : 0, -1], [od ? 0 : -1, 1], [od ? 1 : 0, 1]].forEach(function (d) {
      var rr = r + d[1], cc = c + d[0]; if (rr >= 0 && rr < m.rows && cc >= 0 && cc < m.cols) out.push(rr * m.cols + cc);
    });
    return out;
  }
  function curRegions() { return state.terr !== false && state.era && M.m.regions ? M.m.regions[String(state.era)] : null; }
  function applyTerritory() {
    if (!M || !M.mesh) return;
    var R = curRegions(), arr = M.mesh.instanceColor.array, base = M.baseCol, N = M.m.cols * M.m.rows, col = new T.Color(), rc = new T.Color(), gray = new T.Color('#7d7a72');
    var cache = {};
    for (var i = 0; i < N; i++) {
      col.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
      if (R && M.m.b[i] >= 2 && M.core[i]) {
        var ch = R.cells.charCodeAt(i);
        if (ch !== 46) { var k = ch - 97; if (!cache[k]) cache[k] = new T.Color(R.colors[k]); col.lerp(cache[k], 0.42); }
        else col.lerp(gray, 0.38);
      }
      arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b;
    }
    M.mesh.instanceColor.needsUpdate = true;
    if (M.border) { world.remove(M.border); M.border.geometry.dispose(); M.border.material.dispose(); M.border = null; }
    rlabels.forEach(function (L) { L.el.remove(); }); rlabels = [];
    if (R) {
      var pos = [], ap = M.R * Math.sqrt(3) / 2;
      for (i = 0; i < N; i++) {
        if (M.m.b[i] < 2 || R.cells.charCodeAt(i) === 46) continue;
        var a = hexXZ(i);
        nbIdx(i).forEach(function (j) {
          if (j < i && M.m.b[j] >= 2 && R.cells.charCodeAt(j) !== 46) return;   // 둘 다 칠해진 칸이면 한 번만
          if (R.cells.charCodeAt(j) === R.cells.charCodeAt(i)) return;
          var b = hexXZ(j), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
          var mx = a[0] + ux * ap, mz = a[1] + uz * ap, px = -uz * M.R / 2, pz = ux * M.R / 2;
          var y = Math.max(M.top[i], M.top[j] || 0) + M.R * 0.05;
          pos.push(mx + px, y, mz + pz, mx - px, y, mz - pz);
        });
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      M.border = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.75 }));
      world.add(M.border);
      R.names.forEach(function (name, k) {
        var c = R.centers[k]; if (!c) return;
        var el = document.createElement('div'); el.className = 'rlab'; el.textContent = name; labelsEl.appendChild(el);
        var v = ll2v(c[0], c[1]); v.y = topAtXZ(v.x, v.z) + M.R;
        rlabels.push({ el: el, pos: v, w: 0, h: 0 });
      });
    }
    dirty = true;
  }


  // ── 성경의 다른 지명(자동으로 찾은 개역개정 이름, 본문 없이 구절 위치만) ──
  var BOOK_CODES = ['gen','exo','lev','num','deu','jos','jdg','rut','1sa','2sa','1ki','2ki','1ch','2ch','ezr','neh','est','job','psa','pro','ecc','sng','isa','jer','lam','ezk','dan','hos','jol','amo','oba','jnh','mic','nam','hab','zep','hag','zec','mal',
    'mat','mrk','luk','jhn','act','rom','1co','2co','gal','eph','php','col','1th','2th','1ti','2ti','tit','phm','heb','jas','1pe','2pe','1jn','2jn','3jn','jud','rev'];
  var mlabels = [];
  function loadMore() {
    var sc = document.createElement('script'); sc.src = 'assets/biblemap-places.js?v=2';
    sc.onload = function () { D.more = (window.BIBLEMAP_MORE || []).map(function (a, i) { return { i: i, ko: a[0], lon: a[1], lat: a[2], n: a[3], refs: a[4] }; }); buildMore(); };
    document.body.appendChild(sc);
  }
  function moreInMap(it, key) {
    var inIsr = inIsraelBox(it);
    return key === 'israel' ? inIsr : !inIsr;
  }
  function buildMore() {
    if (!D.more || !M) return;
    if (M.moreMesh) { world.remove(M.moreMesh); M.moreMesh.geometry.dispose(); M.moreMesh.material.dispose(); M.moreMesh = null; }
    mlabels.forEach(function (L) { L.el.remove(); }); mlabels = [];
    var list = D.more.filter(function (it) { return moreInMap(it, M.key) && inMap(it); });
    if (!list.length) return;
    var g = new T.CylinderGeometry(M.R * 0.16, M.R * 0.2, M.R * 0.32, 6); g.translate(0, M.R * 0.16, 0);
    var mesh = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0xe9dcbf, roughness: 0.8, flatShading: true }), list.length), mtx = new T.Matrix4();
    list.forEach(function (it, j) {
      var v = ll2v(it.lon, it.lat), y = topAtXZ(v.x, v.z);
      mtx.makeTranslation(v.x, y, v.z); mesh.setMatrixAt(j, mtx);
      var el = document.createElement('div'); el.className = 'lab mini'; el.innerHTML = '<i></i><span></span>'; el.querySelector('span').textContent = it.ko;
      el.addEventListener('click', function (e) { e.stopPropagation(); openMore(it, true); });
      labelsEl.appendChild(el);
      mlabels.push({ it: it, el: el, pos: new T.Vector3(v.x, y + M.R * 0.5, v.z), w: 0, h: 0 });
    });
    mlabels.sort(function (a, b) { return b.it.n - a.it.n; });
    world.add(mesh); M.moreMesh = mesh; dirty = true;
  }
  function refLabel(r) {
    var p = r.split('.'), bi = BOOK_CODES.indexOf(p[0]) + 1, B = typeof findBibleBook === 'function' ? findBibleBook(bi) : null;
    return { text: (B ? B.name : p[0]) + ' ' + p[1] + ':' + p[2], url: B && typeof bibleReadUrl === 'function' ? bibleReadUrl(bi, p[1]) : '' };
  }
  function openMore(it, fly) {
    stopPlayer(true); $('sheet').classList.remove('tour');
    state.sel = null; refreshLabels();
    var h = '<h2>' + esc(it.ko) + '</h2><div class="sub">성경에 ' + it.n + '절 나오는 곳</div><div class="refs">';
    it.refs.forEach(function (r) { var R = refLabel(r); h += R.url ? '<a href="' + R.url + '" target="_blank" rel="noopener">' + esc(R.text) + '</a>' : '<span>' + esc(R.text) + '</span>'; });
    h += '</div>' + (it.n > it.refs.length ? '<div class="note">그 밖에 ' + (it.n - it.refs.length) + '절에 더 나와요.</div>' : '') +
      '<div class="note">누르면 대한성서공회 개역개정 화면에서 그 장을 읽어요. 이 지명의 한글 이름은 개역개정 본문에서 자동으로 찾아 확인한 것이고, 위치는 OpenBible.info 자료를 따랐어요.</div>';
    $('sheetBody').innerHTML = h; $('sheet').classList.add('open'); $('sheet').scrollTop = 0;
    if (fly) { var v = ll2v(it.lon, it.lat); flyTo(v.x, v.z + 3, Math.min(cam.dist, M.key === 'world' ? 45 : 36), 0.9); }
  }
  function goMore(it) {
    var want = inIsraelBox(it) ? 'israel' : 'world';
    if (want !== state.map) setMap(want);
    openMore(it, true);
  }

  // ── 이름표 ──
  var labels = [];
  function makeLabels() {
    labelsEl.innerHTML = ''; labels = [];
    var placeKeys = M.m.places.slice();
    if (state.path) {   // 길에 있는 곳은 넓은 지도에서도 보이게
      var P = D.paths.filter(function (p) { return p.id === state.path; })[0];
      P.stops.forEach(function (k) { if (placeKeys.indexOf(k) < 0 && inMap(D.places[k])) placeKeys.push(k); });
    }
    placeKeys.forEach(function (pk) {
      var P = D.places[pk], el = document.createElement('div');
      el.className = 'lab' + (P.unsure ? ' unsure' : '');
      el.innerHTML = '<i></i><span></span>';
      el.querySelector('span').textContent = P.ko;
      el.addEventListener('click', function (e) { e.stopPropagation(); openPlace(pk, true); });
      labelsEl.appendChild(el);
      var mk = M.markers[pk], v;
      if (mk) v = mk.pos.clone(); else { v = ll2v(P.lon, P.lat); v.y = topAtXZ(v.x, v.z) + M.R; }
      labels.push({ pk: pk, el: el, pos: v, w: 0, h: 0 });
    });
    refreshLabels();
  }
  function placeActive(pk) {
    if (!state.era) return true;
    return D.places[pk].ev.some(function (e) { return e.era === state.era; });
  }
  function refreshLabels() {
    var P = state.path ? D.paths.filter(function (p) { return p.id === state.path; })[0] : null;
    labels.forEach(function (L) {
      var active = placeActive(L.pk), nums = [];
      if (P) P.stops.forEach(function (k, i) { if (k === L.pk) nums.push(i + 1); });
      L.el.classList.toggle('dim', !!(P ? !nums.length : !active));
      L.el.classList.toggle('on', state.sel === L.pk);
      L.el.classList.toggle('stopn', nums.length > 0);
      var b = L.el.querySelector('b'); if (b) b.remove();
      if (nums.length) { b = document.createElement('b'); b.textContent = nums.join('·'); L.el.appendChild(b); }
      L.prio = (state.sel === L.pk ? 100 : 0) + (nums.length ? 50 : 0) + (active ? 10 : 0) + D.places[L.pk].ev.length;
      L.w = 0;
    });
    labels.sort(function (a, b) { return b.prio - a.prio; });
    dirty = true;
  }
  var v3 = new T.Vector3();
  function placeLabels() {
    var w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight, used = [];
    var bottomH = $('sheet').classList.contains('open') ? h - $('sheet').getBoundingClientRect().top : $('bottom').offsetHeight;
    var headH = document.querySelector('header').getBoundingClientRect().bottom - 8;
    function placePlace(L) {
      v3.copy(L.pos).project(camera);
      var x = (v3.x * 0.5 + 0.5) * w, y = (-v3.y * 0.5 + 0.5) * h;
      if (!L.w) { L.w = L.el.offsetWidth || 60; L.h = L.el.offsetHeight || 24; }
      var vis = v3.z < 1 && x - L.w / 2 > 2 && x + L.w / 2 < w - 2 && y - L.h > headH && y < h - bottomH + 10;
      var rect = [x - L.w / 2, y - L.h, x + L.w / 2, y];
      if (vis) for (var i = 0; i < used.length; i++) { var u = used[i]; if (rect[0] < u[2] && rect[2] > u[0] && rect[1] < u[3] && rect[3] > u[1]) { vis = false; break; } }
      if (vis) { used.push(rect); L.el.style.display = ''; L.el.style.left = x + 'px'; L.el.style.top = y + 'px'; }
      else L.el.style.display = 'none';
    }
    // 자리 잡는 순서: 지금 시대 장소 → 땅 이름 → 흐린 장소
    labels.forEach(function (L) { if (!L.el.classList.contains('dim')) placePlace(L); });
    rlabels.forEach(function (L) {
      v3.copy(L.pos).project(camera);
      var x = (v3.x * 0.5 + 0.5) * w, y = (-v3.y * 0.5 + 0.5) * h;
      if (!L.w) { L.w = L.el.offsetWidth || 60; L.h = L.el.offsetHeight || 20; }
      var rect = [x - L.w / 2, y - L.h / 2, x + L.w / 2, y + L.h / 2];
      var vis = v3.z < 1 && rect[0] > 2 && rect[2] < w - 2 && rect[1] > headH && rect[3] < h - bottomH;
      if (vis) for (var i = 0; i < used.length; i++) { var u = used[i]; if (rect[0] < u[2] && rect[2] > u[0] && rect[1] < u[3] && rect[3] > u[1]) { vis = false; break; } }
      if (vis) { used.push(rect); L.el.style.display = ''; L.el.style.left = x + 'px'; L.el.style.top = y + 'px'; } else L.el.style.display = 'none';
    });
    labels.forEach(function (L) { if (L.el.classList.contains('dim')) placePlace(L); });
    var showMini = !state.era && !state.path && cam.dist < (M && M.key === 'world' ? 110 : 78);
    mlabels.forEach(function (L) { if (showMini) placePlace(L); else L.el.style.display = 'none'; });
  }

  // ── 카메라 ──
  var cam = { tx: 0, tz: 0, dist: 120, yaw: 0, pitch: 0.95 }, goal = null;
  function applyCam() {
    var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var ty = 0;
    camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * cam.dist, ty + sp * cam.dist, cam.tz + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.tx, ty, cam.tz);
    var f = cam.dist;
    scene.fog = new T.Fog(BG, f * 1.6, f * 3.6);
  }
  function clampCam() {
    var B = M && M.box ? M.box : { x0: -50, x1: 50, z0: -60, z1: 60 };
    cam.tx = Math.max(B.x0 - 2, Math.min(B.x1 + 2, cam.tx)); cam.tz = Math.max(B.z0 - 2, Math.min(B.z1 + 2, cam.tz));
    cam.dist = Math.max(6, Math.min(M && M.maxDist ? M.maxDist : 340, cam.dist)); cam.pitch = Math.max(0.42, Math.min(1.45, cam.pitch));
    if (M && M.gbox) keepInside(M.gbox);
  }
  // 화면 네 귀퉁이가 땅의 어디를 비추는지 보고, 땅 밖(빈 곳)이 보이면 그만큼 되밀어 놓는다.
  // 안개 끝보다 먼 곳은 어차피 배경색이라 거기까지만 센다. 화면보다 땅이 좁으면 가운데에 둔다.
  var kv = new T.Vector3(), kd = new T.Vector3();
  function keepInside(G) {
    for (var pass = 0; pass < 2; pass++) {
      applyCam(); camera.updateMatrixWorld();
      var far = cam.dist * 3.2, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
        kv.set(c[0], c[1], 0.5).unproject(camera); kd.copy(kv).sub(camera.position).normalize();
        var t = kd.y < -1e-4 ? Math.min(far, -camera.position.y / kd.y) : far;
        var px = camera.position.x + kd.x * t, pz = camera.position.z + kd.z * t;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz);
      });
      var dx = 0, dz = 0;
      if (x1 - x0 >= G.x1 - G.x0) dx = (G.x0 + G.x1) / 2 - (x0 + x1) / 2; else if (x0 < G.x0) dx = G.x0 - x0; else if (x1 > G.x1) dx = G.x1 - x1;
      if (z1 - z0 >= G.z1 - G.z0) dz = (G.z0 + G.z1) / 2 - (z0 + z1) / 2; else if (z0 < G.z0) dz = G.z0 - z0; else if (z1 > G.z1) dz = G.z1 - z1;
      if (Math.abs(dx) < 1e-3 && Math.abs(dz) < 1e-3) return;
      cam.tx += dx; cam.tz += dz;
    }
  }
  function fitAll(now) {
    // 지도 네 모서리를 실제로 화면에 비춰 보고, 위 제목줄과 아래 단추 사이를 꽉 채우는 거리를 찾는다
    var W = window.innerWidth, H = window.innerHeight;
    if (!W || !H) return;
    var hdr = document.querySelector('header'), bot = $('bottom');
    var top = hdr ? hdr.getBoundingClientRect().bottom + 4 : 0, low = bot ? bot.getBoundingClientRect().top + 18 : H;
    var portrait = W < H, pitch = portrait ? 1.0 : 0.92, mx = portrait ? 2 : 18;
    // 세로 화면에서는 가로로 다 넣으면 지도가 작아지므로, 위아래를 꽉 채우고 양옆은 밀어서 본다
    var fillH = portrait;
    var save = Object.assign({}, cam), v = new T.Vector3(), cx = 0;
    var homeB = { x0: -50, x1: 50, z0: -M.depth / 2, z1: M.depth / 2 }, coreB = M.box, gridB = M.gbox;
    function corners(B) { return [[B.x0, B.z0], [B.x1, B.z0], [B.x0, B.z1], [B.x1, B.z1]]; }
    function look(x, tz, d) { cam.tx = x; cam.tz = tz; cam.dist = d; cam.pitch = pitch; cam.yaw = 0; applyCam(); camera.updateMatrixWorld(); }
    function box(B, x, d, tz) {
      look(x, tz, d);
      var b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
      corners(B).forEach(function (c) {
        v.set(c[0], 0, c[1]).project(camera);
        var sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
        b.x0 = Math.min(b.x0, sx); b.x1 = Math.max(b.x1, sx); b.y0 = Math.min(b.y0, sy); b.y1 = Math.max(b.y1, sy);
      });
      return b;
    }
    // 네모 B가 위 제목줄과 아래 단추 사이에 꽉 차는 거리와 앞뒤 위치(widthToo면 가로도 화면 안에)
    function solve(B, x, widthToo) {
      var hz = (B.z1 - B.z0) / 2, tz = (B.z0 + B.z1) / 2, d = 150;
      for (var it = 0; it < 5; it++) {
        var lo = 15, hi = 900;
        for (var k = 0; k < 24; k++) {
          var mid = (lo + hi) / 2, b0 = box(B, x, mid, tz);
          if ((!widthToo || b0.x1 - b0.x0 <= W - 2 * mx) && b0.y1 - b0.y0 <= low - top) hi = mid; else lo = mid;
        }
        d = hi;
        var b = box(B, x, d, tz), dy = (b.y0 + b.y1) / 2 - (top + low) / 2;
        tz += dy * (2 * hz) / Math.max(1, b.y1 - b.y0);
      }
      return { d: d, tz: tz };
    }
    // 처음 화면: 지금까지처럼 본래 지도 범위를 꽉 차게. 가운데는 세계 지도는 구브로 바다 쪽, 이스라엘 땅은 요단 강 줄기
    if (fillH) cx = M.key === 'world' ? ll2v(32.5, 35).x : ll2v(35.35, 32).x;
    var start = solve(homeB, 0, !fillH);
    // 오므려 멀리 보기: 넓힌 지도 전체가 들어오는 데까지, 그리고 흐린 바깥 땅이 화면을 다 덮는 데까지만
    var whole = solve(coreB, (coreB.x0 + coreB.x1) / 2, true);
    function covered(d) {
      look(cx, start.tz, d);
      var p = corners(gridB).map(function (c) { v.set(c[0], 0, c[1]).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; });
      // p: 0 먼 왼쪽, 1 먼 오른쪽, 2 가까운 왼쪽, 3 가까운 오른쪽
      return p[2][2] < 1 && p[2][0] <= 0 && p[3][0] >= W && p[2][1] >= H && p[3][1] >= H && p[0][1] <= 0 && p[1][1] <= 0 && p[0][0] <= 0 && p[1][0] >= W;
    }
    var cmax = start.d, hiD = Math.max(start.d, whole.d * 1.05);
    if (covered(start.d)) { var lo2 = start.d, hi2 = hiD; for (var k2 = 0; k2 < 20; k2++) { var m2 = (lo2 + hi2) / 2; if (covered(m2)) lo2 = m2; else hi2 = m2; } cmax = lo2; }
    // 넓은 화면은 넓힌 지도 전체까지(바깥 끝은 들쭉날쭉 배경으로 스며든다).
    // 세로 화면은 위아래가 길게 비어 보이므로 바깥 땅이 화면을 다 덮는 데까지만.
    M.maxDist = Math.max(start.d, Math.min(hiD, portrait ? cmax : Math.max(cmax, whole.d)));
    Object.assign(cam, save); cam.yaw = 0; applyCam();   // 두 손가락으로 돌려 놓았어도 북쪽이 위로
    flyTo(cx, start.tz, start.d, pitch, now);
  }
  function flyTo(x, z, dist, pitch, now) {
    goal = { tx: x, tz: z, dist: dist, pitch: pitch == null ? cam.pitch : pitch, yaw: cam.yaw, t0: performance.now(), from: Object.assign({}, cam) };
    if (now) { Object.assign(cam, { tx: x, tz: z, dist: dist, pitch: goal.pitch }); goal = null; clampCam(); applyCam(); }
    dirty = true;
  }
  function focusPlace(pk) {
    var P = D.places[pk], v = ll2v(P.lon, P.lat);
    flyTo(v.x, v.z + 3, Math.min(cam.dist, M.key === 'world' ? 45 : 40), 0.9);
  }
  function fitPath(P) {
    var xs = [], zs = [];
    P.stops.forEach(function (k) { var v = ll2v(D.places[k].lon, D.places[k].lat); xs.push(v.x); zs.push(v.z); });
    var cx = (Math.min.apply(0, xs) + Math.max.apply(0, xs)) / 2, cz = (Math.min.apply(0, zs) + Math.max.apply(0, zs)) / 2;
    var sx = Math.max.apply(0, xs) - Math.min.apply(0, xs) + 8, sz = Math.max.apply(0, zs) - Math.min.apply(0, zs) + 8;
    var aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
    var vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    var pitch = aspect < 1 ? 1.2 : 0.95;
    // 가로로 다 들어오는 거리와 세로로 다 들어오는 거리 중 큰 쪽(아래 설명 창 높이만큼 조금 더)
    var d = Math.max((sx / 2) / Math.tan(hf / 2), (sz * Math.sin(pitch) / 2) / Math.tan(vf / 2) * 1.5) * 1.12;
    flyTo(cx, cz + sz * 0.18, d, pitch);
  }

  // 손가락·마우스
  var ptrs = {}, last = null, moved = 0, downT = 0;
  var el = renderer.domElement;
  el.addEventListener('pointerdown', function (e) {
    touched = true;
    // 새로 손을 대면(첫 손가락) 예전 손가락 기록을 비운다 — 떼는 신호를 놓친 손가락이 남아 한 손가락 끌기가 확대·축소로 바뀌던 문제(삼성 인터넷)
    if (e.isPrimary || e.pointerType === 'mouse') ptrs = {};
    if (player && player.playing) pausePlayer(); try { el.setPointerCapture(e.pointerId); } catch (er) {} ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, b: e.button }; last = snap(); moved = 0; downT = performance.now(); goal = null; });
  el.addEventListener('pointermove', function (e) {
    if (!ptrs[e.pointerId]) return;
    ptrs[e.pointerId].x = e.clientX; ptrs[e.pointerId].y = e.clientY;
    var now = snap(); if (!last || now.n !== last.n) { last = now; return; }
    var scale = cam.dist / el.clientHeight * 1.15;
    if (now.n === 1) {
      var dx = now.x - last.x, dy = now.y - last.y; moved += Math.abs(dx) + Math.abs(dy);
      if (now.b === 2 || e.ctrlKey || e.shiftKey) { cam.yaw -= dx * 0.006; cam.pitch += dy * 0.005; }
      else {
        var c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
        cam.tx -= (dx * c + dy * s / Math.sin(cam.pitch)) * scale;
        cam.tz -= (-dx * s + dy * c / Math.sin(cam.pitch)) * scale;
      }
    } else if (now.n >= 2) {
      moved += 10;
      // 손가락 사이가 너무 가까우면 작은 떨림에도 크게 변하므로 무시하고, 한 번에 바뀌는 양도 묶는다
      if (now.d > 24 && last.d > 24) cam.dist *= Math.max(0.8, Math.min(1.25, last.d / now.d));
      var da = now.a - last.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      twist += da; if (!twistOn && Math.abs(twist) > 0.35) twistOn = true;
      if (twistOn) cam.yaw -= da;
      cam.pitch += (now.y - last.y) * 0.004;
      var c2 = Math.cos(cam.yaw), s2 = Math.sin(cam.yaw), mx = now.x - last.x;
      cam.tx -= mx * c2 * scale; cam.tz += mx * s2 * scale;
    }
    last = now; clampCam(); applyCam(); dirty = true;
  });
  var twist = 0, twistOn = false;
  function up(e) {
    delete ptrs[e.pointerId]; last = snap();
    if (Object.keys(ptrs).length < 2) { twist = 0; twistOn = false; }
    if (!Object.keys(ptrs).length && moved < 8 && performance.now() - downT < 400) tapAt(e.clientX, e.clientY);
  }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', function (e) { if (ptrs[e.pointerId]) up(e); });
  el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.addEventListener('wheel', function (e) { e.preventDefault(); touched = true; goal = null; cam.dist *= Math.exp(e.deltaY * 0.0012); clampCam(); applyCam(); dirty = true; }, { passive: false });
  function snap() {
    var ks = Object.keys(ptrs), n = ks.length;
    if (!n) return { n: 0 };
    if (n === 1) { var p = ptrs[ks[0]]; return { n: 1, x: p.x, y: p.y, b: p.b }; }
    var a = ptrs[ks[0]], b = ptrs[ks[1]];
    return { n: 2, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  var ray = new T.Raycaster(), ndc = new T.Vector2();
  function tapAt(x, y) {
    // 마을 가까이 누르면 그 장소, 아니면 창 닫기
    var best = null, bd = 34 * 34, w = el.clientWidth, h = el.clientHeight;
    for (var pk in M.markers) {
      v3.copy(M.markers[pk].pos).project(camera);
      var sx = (v3.x * 0.5 + 0.5) * w, sy = (-v3.y * 0.5 + 0.5) * h, d = (sx - x) * (sx - x) + (sy - y) * (sy - y);
      if (d < bd) { bd = d; best = pk; }
    }
    if (best) openPlace(best, false); else closeSheet();
  }

  // ── 아래 고르기 줄 ──
  function chip(text, on, color) {
    var b = document.createElement('button'); b.className = 'chip' + (on ? ' on' : '');
    if (color) { var d = document.createElement('span'); d.className = 'dot'; d.style.background = color; b.appendChild(d); }
    b.appendChild(document.createTextNode(text)); return b;
  }
  function renderRows() {
    var er = $('eraRow'); er.innerHTML = '';
    var fl = chip('▶ 이야기 흐름', false); fl.classList.add('play'); fl.onclick = function () { startFlow(state.era); }; er.appendChild(fl);
    var all = chip('모든 시대', state.era === 0); all.onclick = function () { setEra(0); }; er.appendChild(all);
    D.eras.forEach(function (e) { var b = chip(e.name, state.era === e.id); b.title = e.desc; b.onclick = function () { setEra(e.id); }; er.appendChild(b); });
    var pr = $('pathRow'); pr.innerHTML = '';
    var none = chip('길 끄기', !state.path); none.onclick = function () { setPath(null); }; pr.appendChild(none);
    D.paths.forEach(function (p) { var b = chip(p.name, state.path === p.id, p.color); b.onclick = function () { setPath(state.path === p.id ? null : p.id); }; pr.appendChild(b); });
    [er, pr].forEach(function (row) { var on = row.querySelector('.chip.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' }); });
  }
  function setEra(id) {
    state.era = id; renderRows(); refreshLabels(); applyTerritory();
    if (id) openEra(id); else if (state.sel) openPlace(state.sel, false); else closeSheet();
  }
  // 이스라엘 땅 안이면 지금 지도(넓은 지도에 있으면 그대로), 밖이면 성경 세계
  function inIsraelBox(P) { var bx = D.maps.israel.box || [34.15, 36.75, 29.95, 33.55]; return P.lon >= bx[0] && P.lon <= bx[1] && P.lat >= bx[2] && P.lat <= bx[3]; }
  function mapFor(pk) {
    if (!inIsraelBox(D.places[pk])) return 'world';
    return state.map === 'world' && D.maps.world.places.indexOf(pk) >= 0 ? 'world' : 'israel';
  }
  function goPlace(pk) {
    var want = mapFor(pk);
    if (want !== state.map) setMap(want);
    openPlace(pk, true);
  }
  // 시대 이야기: 그 시대에 있었던 일을 성경 순서대로
  function openEra(id) {
    var E = ERA[id], items = [];
    Object.keys(D.places).forEach(function (pk) { D.places[pk].ev.forEach(function (e) { if (e.era === id) items.push([pk, e]); }); });
    items.sort(function (a, b) { return a[1].o - b[1].o; });
    var h = '<h2>' + esc(E.name) + '</h2><div class="sub">' + esc(E.desc) + ' · 있었던 일 ' + items.length + '가지(성경 순서)</div>';
    var RG = M.m.regions && M.m.regions[String(id)], other = (M.key === 'israel' ? D.maps.world : D.maps.israel).regions;
    if (RG) {
      h += '<div class="note">땅 색: ' + esc(RG.note) + ' — 대략적인 경계예요. 지도책마다 조금씩 달라요.</div><div class="legend">';
      RG.names.forEach(function (n, k) { h += '<span><i style="background:' + RG.colors[k] + '"></i>' + esc(n) + '</span>'; });
      h += '</div>';
    } else if (other && other[String(id)]) h += '<div class="note">이 시대의 땅 나눔은 「' + (M.key === 'israel' ? '성경 세계' : '이스라엘 땅') + '」 지도에서 볼 수 있어요.</div>';
    h += '<div class="evlist">';
    items.forEach(function (it) {
      h += '<button data-k="' + it[0] + '"><b>' + esc(D.places[it[0]].ko) + '</b>' + esc(it[1].label) + '<small>' + esc(D.verses[it[1].v].ref) + '</small></button>';
    });
    h += '</div><div class="note">누르면 그곳으로 가서 말씀을 보여 줘요.</div>';
    h = h.replace('<div class="evlist">', '<button class="playbtn" id="eraPlay">▶ 이 지도에서 차례로 보기</button><div class="evlist">');
    state.sel = null; refreshLabels();
    $('sheetBody').innerHTML = h; $('sheet').classList.add('open'); $('sheet').scrollTop = 0;
    [].forEach.call($('sheetBody').querySelectorAll('.evlist button'), function (b) { b.onclick = function () { goPlace(b.dataset.k); }; });
    $('eraPlay').onclick = function () { startFlow(id); };
  }
  function setPath(id) {
    state.path = id; renderRows();
    if (id) {
      var P = D.paths.filter(function (p) { return p.id === id; })[0];
      var inIsr = P.stops.every(function (k) { return inIsraelBox(D.places[k]); });
      var want = inIsr ? 'israel' : 'world';
      state.era = P.era; renderRows(); applyTerritory();
      if (want !== state.map) { setMap(want, true); }
      else { drawPath(); makeLabels(); }
      fitPath(P); openPath(P);
    } else { drawPath(); makeLabels(); closeSheet(); }
    dirty = true;
  }
  function setMap(key, keepPath) {
    state.map = key; state.sel = null;
    [].forEach.call($('mapSeg').children, function (b) { b.classList.toggle('on', b.dataset.map === key); });
    if (!keepPath) state.path = null;
    buildMap(key); renderRows(); closeSheet();
  }
  [].forEach.call($('mapSeg').children, function (b) { b.onclick = function () { if (state.map !== b.dataset.map) setMap(b.dataset.map); else fitAll(false); }; });


  // ── 여행 모드(길 따라가기)·이야기 흐름(성경 순서로 차례차례) ──
  var player = null;
  function evFor(pk, era) { var ev = D.places[pk].ev; return ev.filter(function (e) { return e.era === era; })[0] || ev[0]; }
  function startPathTour(P) {
    if (state.path !== P.id) setPath(P.id);
    var steps = M.pathStops.map(function (pk, i) { return { pk: pk, ev: evFor(pk, P.era), n: i + 1 }; });
    startPlayer({ kind: 'path', title: P.name, steps: steps });
  }
  function startFlow(era) {
    var items = [];
    M.m.places.forEach(function (pk) { D.places[pk].ev.forEach(function (e) { if (!era || e.era === era) items.push({ pk: pk, ev: e }); }); });
    items.sort(function (a, b) { return a.ev.o - b.ev.o; });
    if (!items.length) return;
    if (state.path) { state.path = null; drawPath(); makeLabels(); renderRows(); }
    startPlayer({ kind: 'flow', title: era ? ERA[era].name + ' 이야기' : '성경 이야기 흐름', steps: items, era: era });
  }
  function startPlayer(o) { stopPlayer(true); player = o; player.i = 0; player.playing = true; showStep(); }
  function stopPlayer(quiet) {
    if (!player) return;
    clearTimeout(player.timer); player = null;
    if (M) M.walkTo = null;
    if (!quiet) closeSheet();
  }
  function pausePlayer() { if (!player) return; player.playing = false; clearTimeout(player.timer); var b = $('tPlay'); if (b) b.textContent = '▶'; }
  function stepTo(i) { if (!player) return; player.i = Math.max(0, Math.min(player.steps.length - 1, i)); showStep(); }
  function showStep() {
    var st = player.steps[player.i], P = D.places[st.pk], n = player.steps.length, E = ERA[st.ev.era], V = D.verses[st.ev.v];
    if (player.kind === 'flow' && state.era !== (player.era || 0)) { state.era = player.era || 0; renderRows(); applyTerritory(); }
    state.sel = st.pk; refreshLabels();
    var v = ll2v(P.lon, P.lat);
    flyTo(v.x, v.z + 3, M.key === 'world' ? 44 : 33, 0.85);
    if (player.kind === 'path' && M.pathStopU) {
      var cur = M.walkTo ? M.walkTo.b : 0;
      M.walkTo = { a: cur, b: M.pathStopU[player.i], t0: performance.now() };
    }
    var h = '<div class="tourbar"><button id="tPrev" aria-label="이전">◀</button><button id="tPlay" aria-label="재생·멈춤">' + (player.playing ? '❚❚' : '▶') + '</button><button id="tNext" aria-label="다음">▶▶</button>' +
      '<div class="prog"><i style="width:' + ((player.i + 1) / n * 100) + '%"></i></div><span>' + (player.i + 1) + ' / ' + n + '</span></div>' +
      '<div class="sub">' + esc(player.title) + '</div><h2>' + (st.n ? st.n + '. ' : '') + esc(P.ko) + '</h2>' +
      '<div class="ev" style="border-top:0;padding-top:4px"><span class="era">' + esc(E.name) + '</span><div class="lbl">' + esc(st.ev.label) + '</div>' +
      '<blockquote>' + esc(V.text) + '<cite>' + esc(V.ref) + '</cite></blockquote></div>' +
      (P.unsure ? '<div class="note">정확한 자리는 여러 견해가 있어요.</div>' : '');
    $('sheetBody').innerHTML = h; $('sheet').classList.add('open', 'tour'); $('sheet').scrollTop = 0;
    $('tPrev').onclick = function () { pausePlayer(); stepTo(player.i - 1); };
    $('tNext').onclick = function () { stepTo(player.i + 1); };
    $('tPlay').onclick = function () { if (player.playing) pausePlayer(); else { player.playing = true; if (player.i >= n - 1) player.i = -1; stepTo(player.i + 1); } };
    clearTimeout(player.timer);
    if (player.playing) {
      var dwell = Math.min(12000, 3800 + V.text.length * 55);
      player.timer = setTimeout(function () { if (!player) return; if (player.i < n - 1) stepTo(player.i + 1); else pausePlayer(); }, dwell);
    }
  }

  // ── 설명 창 ──
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function openPlace(pk, fly) {
    stopPlayer(true); $('sheet').classList.remove('tour');
    state.sel = pk; refreshLabels();
    var P = D.places[pk], evs = P.ev.slice();
    if (state.era) evs.sort(function (a, b) { return (b.era === state.era) - (a.era === state.era); });
    var h = '<h2>' + esc(P.ko) + '</h2><div class="sub">' + (P.unsure ? '정확한 자리는 여러 견해가 있어요. 지도는 그중 한 견해를 따랐어요.' : '이곳에서 있었던 일') + '</div>';
    evs.forEach(function (e) {
      var V = D.verses[e.v];
      h += '<div class="ev"><span class="era' + (state.era && e.era !== state.era ? ' off' : '') + '">' + esc(ERA[e.era].name) + '</span>' +
        '<div class="lbl">' + esc(e.label) + '</div>' +
        '<blockquote>' + esc(V.text) + '<cite>' + esc(V.ref) + '</cite></blockquote></div>';
    });
    $('sheetBody').innerHTML = h; $('sheet').classList.add('open');
    if (fly) focusPlace(pk);
  }
  function openPath(P) {
    var h = '<h2>' + esc(P.name) + '</h2><div class="sub">' + esc(P.desc) + '</div><div class="stops">';
    P.stops.forEach(function (k, i) { h += '<button data-k="' + k + '">' + (i + 1) + '. ' + esc(D.places[k].ko) + '</button>'; });
    h += '</div><button class="playbtn" id="pathPlay">▶ 따라가기</button><div class="note">번호를 누르면 그곳에서 있었던 일과 말씀이 나와요.</div>';
    $('sheetBody').innerHTML = h; $('sheet').classList.add('open'); $('sheet').classList.remove('tour');
    $('pathPlay').onclick = function () { startPathTour(P); };
    [].forEach.call($('sheetBody').querySelectorAll('.stops button'), function (b) { b.onclick = function () { openPlace(b.dataset.k, true); }; });
  }
  function renderFind() {
    var q = $('findIn').value.replace(/\s+/g, ''), list = $('findList'), out = [];
    Object.keys(D.places).forEach(function (pk) {
      var P = D.places[pk], name = P.ko.replace(/\s+/g, '');
      if (!q || name.indexOf(q) >= 0 || P.ev.some(function (e) { return e.label.replace(/\s+/g, '').indexOf(q) >= 0; })) out.push(pk);
    });
    out.sort(function (a, b) { var A = D.places[a].ko, B = D.places[b].ko, qa = A.replace(/\s+/g, '').indexOf(q) === 0, qb = B.replace(/\s+/g, '').indexOf(q) === 0; return (qb - qa) || A.localeCompare(B, 'ko'); });
    var more = [];
    if (q && D.more) D.more.forEach(function (it) { if (it.ko.replace(/\s+/g, '').indexOf(q) >= 0) more.push(it); });
    more.sort(function (a, b) { return (b.ko.replace(/\s+/g, '').indexOf(q) === 0) - (a.ko.replace(/\s+/g, '').indexOf(q) === 0) || b.n - a.n; });
    list.innerHTML = (out.length || more.length) ? '' : '<div class="note">찾는 곳이 아직 지도에 없어요.</div>';
    out.slice(0, 40).forEach(function (pk) {
      var P = D.places[pk], eras = [];
      P.ev.forEach(function (e) { if (eras.indexOf(ERA[e.era].name) < 0) eras.push(ERA[e.era].name); });
      var b = document.createElement('button'); b.innerHTML = esc(P.ko) + '<small>' + esc(eras.join(' · ')) + ' · ' + esc(P.ev[0].label) + '</small>';
      b.onclick = function () { $('find').hidden = true; goPlace(pk); }; list.appendChild(b);
    });
    more.slice(0, 30).forEach(function (it) {
      var b = document.createElement('button'); b.innerHTML = esc(it.ko) + '<small>성경에 ' + it.n + '절 · ' + esc(refLabel(it.refs[0]).text) + ' 등</small>';
      b.onclick = function () { $('find').hidden = true; goMore(it); }; list.appendChild(b);
    });
  }
  $('findBtn').onclick = function () { $('find').hidden = false; $('findIn').value = ''; renderFind(); setTimeout(function () { $('findIn').focus(); }, 50); };
  $('findClose').onclick = function () { $('find').hidden = true; };
  $('findIn').addEventListener('input', renderFind);
  $('findIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { var f = $('findList').querySelector('button'); if (f) f.click(); } });
  function closeSheet() { stopPlayer(true); $('sheet').classList.remove('open', 'tour'); if (state.sel) { state.sel = null; refreshLabels(); } }
  $('sheetClose').onclick = closeSheet;

  // ── 그리기 ──
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    labels.forEach(function (L) { L.w = 0; }); dirty = true;
    // 아직 손대지 않았으면 바뀐 화면 크기에 맞춰 다시 꽉 채운다(휴대폰은 처음 몇 순간 화면 크기가 바뀐다)
    if (M && !touched && !state.path && !player) fitAll(true);
  }
  var touched = false;
  window.addEventListener('resize', resize);
  [300, 1000, 2500].forEach(function (t) { setTimeout(function () { if (M && !touched && !state.path && !player) fitAll(true); }, t); });
  function frame(now) {
    requestAnimationFrame(frame);
    if (goal) {
      var t = Math.min(1, (now - goal.t0) / 900), k = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, f = goal.from;
      cam.tx = f.tx + (goal.tx - f.tx) * k; cam.tz = f.tz + (goal.tz - f.tz) * k; cam.dist = f.dist + (goal.dist - f.dist) * k; cam.pitch = f.pitch + (goal.pitch - f.pitch) * k;
      clampCam(); applyCam(); dirty = true; if (t >= 1) goal = null;
    }
    if (M && M.pathObj && M.pathCurve) {
      var u;
      if (M.walkTo) { var wt = Math.min(1, (now - M.walkTo.t0) / 1600); u = M.walkTo.a + (M.walkTo.b - M.walkTo.a) * (wt < 0.5 ? 2 * wt * wt : 1 - Math.pow(-2 * wt + 2, 2) / 2); }
      else u = Math.max(0, (now - M.pathT0) / 9000) % 1;
      var p = M.pathCurve.getPointAt(Math.min(0.9999, Math.max(0, u)));
      M.walker[0].position.copy(p); M.walker[1].position.copy(p); M.walker[1].scale.setScalar(1 + 0.25 * Math.sin(now / 180));
      dirty = true;
    }
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
    placeLabels();
  }

  // ── 시작 ──
  resize(); renderRows(); buildMap(state.map); applyCam();
  requestAnimationFrame(frame);
  setTimeout(function () { $('loading').hidden = true; loadMore(); }, 50);
  try { if (!localStorage.getItem('biblemap.help')) $('help').hidden = false; } catch (e) { $('help').hidden = false; }
  $('helpOk').onclick = function () { $('help').hidden = true; try { localStorage.setItem('biblemap.help', '1'); } catch (e) {} };
  window.__biblemap = { goMore: goMore, startFlow: startFlow, startPathTour: function (id) { startPathTour(D.paths.filter(function (p) { return p.id === id; })[0]); }, goPlace: goPlace, openEra: openEra, state: state, setMap: setMap, setEra: setEra, setPath: setPath, openPlace: openPlace, cam: cam, apply: function () { clampCam(); applyCam(); dirty = true; } };
})();

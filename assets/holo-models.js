// 홀로그램 시험판(lab/holo.html) 전용 성경 모형 — three r128 뒤에 불러온다.
// 노아의 방주(창 6:14-16, 8:13)와 언약궤(출 25:10-22, 히 9:4). 치수 비율은 본문 그대로, 모양은 본문에 없는 부분을 단순하게 둔다.
// 우물지기(wooljigi-3d.js)와 같은 조작 함수(돌리기·분해·단면·설계도·부품 끌어내기·강조·사진)를 돌려준다.
window.mountHoloModel = function (stage, kind) {
  if (!window.THREE) return null;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.localClippingEnabled = false;
  var cv = renderer.domElement;
  cv.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:none";
  stage.appendChild(cv);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  camera.position.set(0, 3.5, 9.9); camera.lookAt(0, 0.66, 0);
  scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x6a5a40, 0.8));
  var key = new THREE.DirectionalLight(0xfff0d8, 1.1); key.position.set(-2, 8, 4); scene.add(key);
  var fill = new THREE.DirectionalLight(0xffd0a0, 0.35); fill.position.set(4, 2, 3); scene.add(fill);
  var rim = new THREE.DirectionalLight(0xbcd6ff, 0.55); rim.position.set(1, 3.5, -5); scene.add(rim);
  var root = new THREE.Group(); scene.add(root);

  function lin(c) { return new THREE.Color(c).convertSRGBToLinear(); }
  // 부품마다 따로 재질을 둔다(한 부품만 빛나게 하려고)
  var MATS = {};
  function M(part, c, o) {
    var k = part + ":" + c + ":" + (o ? JSON.stringify(o) : "");
    if (!MATS[k]) { o = o || {}; MATS[k] = new THREE.MeshStandardMaterial({ color: lin(c), roughness: o.r === undefined ? 0.7 : o.r, metalness: o.m || 0, emissive: new THREE.Color(0, 0, 0) }); MATS[k].userData.part = part; }
    return MATS[k];
  }
  function mesh(geo, mat, x, y, z, parent) { var m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); (parent || root).add(m); return m; }
  function box(w, h, d, mat, x, y, z, parent) { return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent); }

  var G = {}, EX = {}, PART_AT = [], PART_GROUPS = {}, INFO = "", LINK = {}, SUBOK = {}, SUB = {};
  function group(id, at, ex, parent) {   // at: 이름표가 가리킬 자리(묶음 안 좌표), ex: 분해할 때 옮길 양
    var g = new THREE.Group(); (parent || root).add(g); G[id] = g; PART_GROUPS[id] = [g];
    g.userData.p0 = new THREE.Vector3(); EX[id] = new THREE.Vector3(ex[0], ex[1], ex[2]);
    PART_AT.push([id, g, at[0], at[1], at[2]]); return g;
  }
  var PIVOT_Y = 0.55, FIT = 1;

  if (kind === "ark") {
    // ---------- 노아의 방주: 길이 300 · 너비 50 · 높이 30 규빗(창 6:15) — 1규빗 = 0.0115 ----------
    var u = 0.0115, L = 300 * u, Wd = 50 * u, H = 30 * u, dh = H / 3, y0 = 0.2;
    var pitch = 0x4b3424, wood = 0x9a6b3c, woodL = 0xb98a55;
    // 상 중 하 삼층(창 6:16): 층마다 한 묶음. 겉은 역청(창 6:14)을 칠한 짙은 색, 층 사이에 나무 띠
    var decks = [["lower", "하층", 0], ["middle", "중층", 1], ["upper", "상층", 2]];
    var deckG = group("decks", [L * 0.36, y0 + dh * 1.5, Wd / 2], [0, 0, 0]);
    decks.forEach(function (d) {
      var g = new THREE.Group(); deckG.add(g); g.userData.lv = d[2]; g.position.y = y0 + dh * (d[2] + 0.5); g.userData.y0 = g.position.y;
      box(L, dh * 0.92, Wd, M("decks", pitch), 0, 0, 0, g);
      box(L + 0.01, dh * 0.08, Wd + 0.01, M("decks", wood), 0, dh * 0.46, 0, g);           // 층 사이 나무 띠
      for (var i = -5; i <= 5; i++) box(0.012, dh * 0.92, Wd + 0.012, M("decks", 0x3a2819), i * L / 11, 0, 0, g);   // 판자 이음
      deckG.userData["d" + d[2]] = g;
    });
    // 칸들(창 6:14): 가운데 층 안의 칸막이(분해하거나 단면으로 보면 보인다)
    var rooms = group("rooms", [-L * 0.18, 0, 0], [0, 0, 0], deckG.userData.d1);
    rooms.position.y = 0;
    for (var r = -6; r <= 6; r++) box(0.015, dh * 0.8, Wd * 0.9, M("rooms", woodL), r * L / 13.5, 0, 0, rooms);
    box(L * 0.96, dh * 0.8, 0.015, M("rooms", woodL), 0, 0, 0, rooms);
    // 창: 위에서부터 한 규빗에(창 6:16) — 지붕 아래 둘레로 낸 틈(보이게 조금 두껍게)
    var win = group("window", [L * 0.2, y0 + H + 0.03, Wd / 2], [0, 0.55, 0]);
    box(L * 0.98, 0.05, 0.02, M("window", 0x1b2a3a, { r: 0.3 }), 0, y0 + H + 0.03, Wd / 2 - 0.005, win);
    box(L * 0.98, 0.05, 0.02, M("window", 0x1b2a3a, { r: 0.3 }), 0, y0 + H + 0.03, -Wd / 2 + 0.005, win);
    for (var w2 = -9; w2 <= 9; w2++) box(0.02, 0.055, Wd + 0.03, M("window", woodL), w2 * L / 19, y0 + H + 0.03, 0, win);
    // 뚜껑(창 8:13 「방주 뚜껑을 제치고」): 박공 모양
    var roof = group("cover", [-L * 0.3, y0 + H + 0.16, 0], [0, 1.0, 0]);
    var sh = new THREE.Shape(); sh.moveTo(-Wd / 2 - 0.05, 0); sh.lineTo(0, 0.2); sh.lineTo(Wd / 2 + 0.05, 0); sh.lineTo(-Wd / 2 - 0.05, 0);
    var rg = new THREE.ExtrudeGeometry(sh, { depth: L + 0.06, bevelEnabled: false }); rg.translate(0, 0, -(L + 0.06) / 2); rg.rotateY(Math.PI / 2);
    mesh(rg, M("cover", 0x5e432c), 0, y0 + H + 0.06, 0, roof);
    // 문은 옆으로(창 6:16)
    var door = group("door", [-L * 0.22, y0 + dh * 1.4, Wd / 2 + 0.02], [0, 0, 0.55]);
    box(0.2, dh * 1.5, 0.025, M("door", woodL), -L * 0.22, y0 + dh * 1.25, Wd / 2 + 0.012, door);
    box(0.24, 0.02, 0.4, M("door", wood), -L * 0.22, y0 + dh * 0.45, Wd / 2 + 0.2, door);   // 내려놓은 문판(경사로)
    // 물: 방주 아래 출렁이는 물(이름표 없음)
    var water = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshBasicMaterial({ color: lin(0x2ba8ff), transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false }));
    water.rotation.x = -Math.PI / 2; water.position.y = y0 + 0.04; root.add(water); G.water = water;
    PART_AT.forEach(function (a) { if (a[0] === "decks") { a[1] = deckG.userData.d1; a[3] = 0; } });   // 「삼층」 이름표는 가운데 층을 따라간다
    SUBOK = {};   // 방주는 층이 이미 위아래로 벌어진다(부품 안 분해 없음)
    FIT = 1.3; PIVOT_Y = y0 + H / 2;   // 길고 납작해서(10:1.7:1) 조금 키워 보인다
    INFO = "치수: 길이 300 · 너비 50 · 높이 30 규빗(창 6:15)\n고페르 나무 · 안팎에 역청(창 6:14) · 상 중 하 삼층(창 6:16)";
    root.rotation.y = -0.55;
  } else if (kind === "shirt") {
    // ---------- 티셔츠(12/8): 앞판·뒤판·소매 둘·목둘레·앞 로고·뒷면 인쇄. 시안 그림은 화면에 끌어다 놓으면 이 기기 안에서만 읽어 붙인다 ----------
    var SH = { body: [], prints: {} }, sy = 0.75, th = 0.07;
    function half(pts) { var sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); return sh; }
    // 몸판 윤곽(소매 자리까지): 어깨에서 겨드랑이로, 밑단은 살짝 둥글게. 목은 앞이 더 깊다
    function bodyShape(neckDrop) {
      var sh = new THREE.Shape(); sh.moveTo(-0.3, 1.05);
      sh.quadraticCurveTo(0, 1.05 - neckDrop, 0.3, 1.05);
      sh.lineTo(0.66, 0.96); sh.lineTo(0.66, 0.5); sh.lineTo(0.64, -0.95); sh.quadraticCurveTo(0, -1.0, -0.64, -0.95); sh.lineTo(-0.66, 0.5); sh.lineTo(-0.66, 0.96); sh.lineTo(-0.3, 1.05);
      return sh;
    }
    function shirtMat(part) { var m = M(part, 0xf4efe8, { r: 0.92 }); m.side = THREE.DoubleSide; SH.body.push(m); return m; }
    var ext = { depth: th, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 18 };
    var front = group("front", [0.45, sy - 0.2, th + 0.05], [0, 0, 0.75]);
    var fg = new THREE.ExtrudeGeometry(bodyShape(0.2), ext); fg.translate(0, 0, 0.02); mesh(fg, shirtMat("front"), 0, sy, 0, front);
    var back = group("back", [-0.45, sy - 0.2, -th - 0.05], [0, 0, -0.75]);
    var bg = new THREE.ExtrudeGeometry(bodyShape(0.07), ext); bg.translate(0, 0, -0.02 - th); mesh(bg, shirtMat("back"), 0, sy, 0, back);
    [[-1, "sleeveL"], [1, "sleeveR"]].forEach(function (a) {
      var sx = a[0], sg = group(a[1], [sx * 0.95, sy + 0.72, 0], [sx * 0.65, 0.1, 0]);
      var shp = half([[0, 0.96], [0.5, 0.66], [0.34, 0.4], [0, 0.56], [0, 0.96]].map(function (q) { return [q[0], q[1]]; }));
      var g = new THREE.ExtrudeGeometry(shp, { depth: th * 2 + 0.06, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
      g.translate(0, 0, -th - 0.03); if (sx < 0) g.scale(-1, 1, 1);
      mesh(g, shirtMat(a[1]), sx * 0.64, sy, 0, sg);
    });
    var collar = group("collar", [0, sy + 1.08, 0.2], [0, 0.55, 0]);
    var cr = mesh(new THREE.TorusGeometry(0.31, 0.035, 10, 40), M("collar", 0xe6ded2, { r: 0.85 }), 0, sy + 1.0, 0, collar); cr.rotation.x = Math.PI / 2 - 0.35; cr.scale.set(1, 0.62, 1);
    SH.collarMat = cr.material;
    // 인쇄면: 그림이 없으면 「시안을 끌어다 놓으세요」 자리 표시
    function holder(text) {
      var c = document.createElement("canvas"); c.width = c.height = 512; var x = c.getContext("2d");
      x.strokeStyle = "rgba(40,60,80,.55)"; x.lineWidth = 10; x.setLineDash([26, 18]); x.strokeRect(24, 24, 464, 464);
      x.fillStyle = "rgba(40,60,80,.7)"; x.font = "bold 54px sans-serif"; x.textAlign = "center"; x.fillText(text, 256, 240); x.font = "36px sans-serif"; x.fillText("시안 그림을 끌어다 놓기", 256, 310);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    }
    function printPlane(id, w, h, x, y, z, flip, label, at, ex) {
      var g = group(id, at, ex);
      var m = new THREE.MeshStandardMaterial({ map: holder(label), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, emissive: new THREE.Color(0, 0, 0) }); m.userData.part = id;
      var pl = mesh(new THREE.PlaneGeometry(w, h), m, x, y, z, g); if (flip) pl.rotation.y = Math.PI;
      SH.prints[id] = { m: m, pl: pl, w: w, h: h }; return g;
    }
    printPlane("logo", 0.52, 0.52, 0, sy + 0.5, th + 0.085, false, "앞 로고", [0.18, sy + 0.62, th + 0.1], [0, 0.15, 1.25]);
    printPlane("print", 0.95, 0.98, 0, sy + 0.25, -th - 0.085, true, "뒷면", [-0.3, sy + 0.4, -th - 0.1], [0, 0, -1.25]);
    SUBOK = {};
    FIT = 1.05; PIVOT_Y = sy + 0.05;
    INFO = "시안 그림(로고·뒷면)을 화면에 끌어다 놓으면 이 기기 안에서만 읽어 티셔츠에 붙여요(어디로도 보내지 않아요)";
    root.rotation.y = 0.35;
  } else if (kind === "program") {
    // ---------- 수련회 프로그램(12/8): 날마다 한 줄, 순서마다 블록(높이 = 시간). 빼거나 옮기면 뒤 순서 시간이 저절로 다시 계산된다 ----------
    var PR = { days: [], ids: [], byId: {}, k: 0.5, top: 2.3, colW: 1.25, cache: {} };
    var TYPE_C = { 예배: 0xe9b934, 말씀: 0x38c8e8, 조별: 0x5fcf80, 식사: 0xf09a4a, 레크: 0xf06ea0, 기도: 0x9a7cf0, 쉼: 0x8a96a8, 기타: 0x6f8fb0 };
    var mins = function (t) { var a = String(t).split(":"); return (+a[0]) * 60 + (+a[1] || 0); };
    var hhmm = function (m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0"); };
    PR.hhmm = hhmm;
    function blockTex(b, st) {
      var c = document.createElement("canvas"); c.width = 512; c.height = 256; var x = c.getContext("2d");
      x.fillStyle = "rgba(4,18,30,.82)"; x.fillRect(0, 0, 512, 256);
      x.fillStyle = "#" + new THREE.Color(TYPE_C[b.type] || TYPE_C.기타).getHexString(); x.fillRect(0, 0, 18, 256);
      x.fillStyle = "#bfefff"; x.font = "bold 44px sans-serif"; x.fillText(hhmm(st) + "–" + hhmm(st + b.min), 40, 78);
      x.fillStyle = "#ffffff"; x.font = "bold 70px sans-serif"; var nm = b.name; while (x.measureText(nm).width > 450 && nm.length > 2) nm = nm.slice(0, -1); if (nm !== b.name) nm += "…"; x.fillText(nm, 40, 170);
      x.fillStyle = "#8fd8ea"; x.font = "38px sans-serif"; x.fillText(b.min + "분 · " + (b.type || "기타"), 40, 228);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
    }
    function clearProgram() {
      PR.ids.forEach(function (id) { var g = G[id]; if (g && g.parent) g.parent.remove(g); delete G[id]; delete EX[id]; if (PULL) delete PULL[id]; delete PART_GROUPS[id]; });
      PART_AT = PART_AT.filter(function (a) { return PR.ids.indexOf(a[0]) < 0; }); PR.ids = []; PR.byId = {}; PR.cache = {};
      (PR.heads || []).forEach(function (h) { if (h.parent) h.parent.remove(h); }); PR.heads = [];
    }
    function headTex(t) { var c = document.createElement("canvas"); c.width = 512; c.height = 128; var x = c.getContext("2d"); x.fillStyle = "#e9fbff"; x.font = "bold 64px sans-serif"; x.textAlign = "center"; x.fillText(t, 256, 88); var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx; }
    PR.build = function (data) {
      clearProgram(); PR.title = data.title || "프로그램"; PR.days = data.days.map(function (d) { return { name: d.name, start: mins(d.start || "9:00"), items: d.items.slice() }; });
      var nd = PR.days.length, longest = 60;
      PR.days.forEach(function (d) { var sum = 0; d.items.forEach(function (b) { sum += b.min; }); longest = Math.max(longest, sum); });
      PR.k = 3.0 / longest * 60; PR.colW = Math.min(1.3, 4.2 / Math.max(1, nd));
      PR.days.forEach(function (d, di) {
        var x = (di - (nd - 1) / 2) * PR.colW;
        var hd = new THREE.Mesh(new THREE.PlaneGeometry(PR.colW * 0.9, PR.colW * 0.225), new THREE.MeshBasicMaterial({ map: headTex(d.name), transparent: true, depthWrite: false, toneMapped: false }));
        hd.position.set(x, PR.top + 0.25, 0); root.add(hd); PR.heads.push(hd);
        d.items.forEach(function (b, bi) {
          var id = b.id || ("s" + di + "_" + bi); b.id = id; b.day = di; PR.ids.push(id); PR.byId[id] = b;
          var g = group(id, [0, 0, 0.2], [ (di - (nd - 1) / 2) * 0.45, 0, 0 ]);
          var mat = M(id, TYPE_C[b.type] || TYPE_C.기타, { r: 0.55, m: 0.1 }); mat.transparent = true; mat.opacity = 0.92;
          b.box = mesh(new THREE.BoxGeometry(PR.colW * 0.86, 1, 0.3), mat, 0, 0, 0, g);
          b.face = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false }), 0, 0, 0.152, g);
          b.face.material.userData.part = id;
          g.position.set(x, PR.top, 0); g.userData.p0 = g.position.clone();
        });
      });
      PR.layout(true);
    };
    // 빠진 블록은 건너뛰고 시간을 다시 쌓는다(정해진 날 시작 시간부터)
    PR.layout = function (snap) {
      var nd = PR.days.length, ends = [];
      PR.days.forEach(function (d, di) {
        var x = (di - (nd - 1) / 2) * PR.colW, off = 0;
        d.items.forEach(function (b) {
          var P = PULL && PULL[b.id], out = P && P.kept, h = Math.max(0.06, b.min / 60 * PR.k - 0.025), g = G[b.id]; if (!g) return;
          var st = d.start + off; b.st = st;
          b.box.scale.y = h; var fh = Math.min(h * 0.92, PR.colW * 0.86 * 0.5), fw = fh * 2; if (fw > PR.colW * 0.84) { fw = PR.colW * 0.84; fh = fw / 2; } b.face.scale.set(fw, fh, 1);
          var key = st + "|" + b.min + "|" + b.name; if (PR.cache[b.id] !== key) { PR.cache[b.id] = key; if (b.face.material.map) b.face.material.map.dispose(); b.face.material.map = blockTex(b, st); b.face.material.needsUpdate = true; }
          b.ty = PR.top - (off + b.min / 2) / 60 * PR.k; b.tx = x;
          if (!out) off += b.min;
          if (snap) { g.userData.p0.set(x, b.ty, 0); g.position.copy(g.userData.p0); }
        });
        ends.push(d.start + off);
      });
      PR.ends = ends;
    };
    PR.build({ title: "예시 수련회", days: [
      { name: "첫째 날", start: "13:00", items: [{ name: "모임·등록", min: 30, type: "기타" }, { name: "여는 예배", min: 60, type: "예배" }, { name: "조별 만남", min: 60, type: "조별" }, { name: "저녁 식사", min: 60, type: "식사" }, { name: "저녁 집회", min: 90, type: "예배" }, { name: "조별 나눔", min: 45, type: "조별" }] },
      { name: "둘째 날", start: "8:00", items: [{ name: "아침 식사", min: 60, type: "식사" }, { name: "큐티", min: 40, type: "말씀" }, { name: "오전 특강", min: 90, type: "말씀" }, { name: "점심 식사", min: 60, type: "식사" }, { name: "레크리에이션", min: 120, type: "레크" }, { name: "저녁 식사", min: 60, type: "식사" }, { name: "저녁 집회", min: 120, type: "예배" }, { name: "기도회", min: 60, type: "기도" }] },
      { name: "셋째 날", start: "8:00", items: [{ name: "아침 식사", min: 60, type: "식사" }, { name: "닫는 예배", min: 60, type: "예배" }, { name: "정리·출발", min: 60, type: "기타" }] }] });
    SUBOK = {}; FIT = 1.1; PIVOT_Y = PR.top - 1.5;
    INFO = "블록을 집어 빼면 뒤 순서가 당겨지고, 다른 블록 옆에 놓으면 그 자리로 옮겨져요. 일정 파일(txt·json)을 끌어다 놓으면 이 기기 안에서만 읽어요";
    root.rotation.y = 0;
  } else if (kind === "run") {
    // ---------- RUN 블록 로고(12/9): 수련회 주제 「RUN」(히 12:1-2)을 네모 블록으로 쌓은 글자. 글자마다 한 부품이고, 부품 안 분해를 하면 블록이 낱낱이 흩어진다.
    // 길 끝에는 결승점 십자가(「예수를 바라보자」 히 12:2). 블록 무늬는 여기서 직접 만든 16칸 무늬다 ----------
    var bs = 0.17, gy = 0.22;
    var VX = { R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"], U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."], N: ["#...#", "##..#", "#.#.#", "#.#.#", "#..##", "#...#", "#...#"] };
    var rseed = 7; function rnd() { rseed = (rseed * 16807) % 2147483647; return rseed / 2147483647; }
    function pixTex(rep) {   // 밝기만 다른 16x16 픽셀 무늬(재질 색과 곱해진다)
      var c = document.createElement("canvas"); c.width = c.height = 16; var x = c.getContext("2d");
      for (var i = 0; i < 16; i++) for (var j = 0; j < 16; j++) { var v = 196 + Math.floor(rnd() * 5) * 14; if (i === 0 || j === 0 || i === 15 || j === 15) v -= 46; x.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; x.fillRect(i, j, 1, 1); }
      var t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.encoding = THREE.sRGBEncoding;
      if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
      return t;
    }
    function blockMat(part, c, k, rep) { var m = M(part, c, { r: 0.88, k: k }); if (!m.map) m.map = pixTex(rep); return m; }
    var COL = { R: [0xf2553c, 0xe04a34, 0xff6a4d], U: [0x45c463, 0x39b257, 0x58d676], N: [0x34b6ee, 0x2aa3da, 0x55c8f8] };
    var LX = { R: -1.62, U: -0.47, N: 0.68 }, EXV = { R: [-0.55, 0.15, 0.1], U: [0, 0.6, 0], N: [0.35, 0.15, 0.1] };
    ["R", "U", "N"].forEach(function (ch) {
      var g = group(ch, [LX[ch] + bs * 2, gy + bs * 7 + 0.1, bs], EXV[ch]);
      VX[ch].forEach(function (row, r) {
        for (var cx = 0; cx < 5; cx++) if (row.charAt(cx) === "#") for (var dz = 0; dz < 2; dz++) {
          var k = Math.floor(rnd() * 3);
          box(bs * 0.985, bs * 0.985, bs * 0.985, blockMat(ch, COL[ch][k], k), LX[ch] + cx * bs, gy + (6 - r + 0.5) * bs, (dz - 0.5) * bs, g);
        }
      });
    });
    // 결승점 십자가: 길 끝에 선 금빛 블록 십자가
    var cg = group("cross", [1.98, gy + bs * 8.2, bs], [0.7, 0.35, 0]), cxx = 1.98;
    for (var cy = 0; cy < 8; cy++) for (var cz = 0; cz < 2; cz++) { var ck = Math.floor(rnd() * 3); box(bs * 0.985, bs * 0.985, bs * 0.985, blockMat("cross", [0xf7c832, 0xe9b520, 0xffd84f][ck], ck), cxx, gy + (cy + 0.5) * bs, (cz - 0.5) * bs, cg); }
    [-1, 1].forEach(function (sx) { for (var cz = 0; cz < 2; cz++) { var ck = Math.floor(rnd() * 3); box(bs * 0.985, bs * 0.985, bs * 0.985, blockMat("cross", [0xf7c832, 0xe9b520, 0xffd84f][ck], ck), cxx + sx * bs, gy + 5.5 * bs, (cz - 0.5) * bs, cg); } });
    // 경주 길: 풀 블록 띠 위에 흰 점선 길이 십자가 쪽으로 이어진다
    var gg = group("ground", [-0.9, gy - 0.05, 0.62], [0, -0.55, 0]), gw = 4.6, gd = 1.36;
    box(gw, bs * 0.45, gd, blockMat("ground", 0x58b84a, 0, [27, 8]), 0.16, gy - bs * 0.225, 0, gg);
    box(gw, bs * 0.9, gd, blockMat("ground", 0x8a5a35, 1, [27, 8]), 0.16, gy - bs * 0.45 - bs * 0.45, 0, gg);
    for (var q = 0; q < 12; q++) box(bs * 1.1, 0.012, bs * 0.5, M("ground", 0xfdf6e3, { r: 0.9 }), -1.92 + q * 0.34, gy + 0.008, 0.46, gg);
    SUBOK = { R: 1, U: 1, N: 1, cross: 1 };
    FIT = 1.02; PIVOT_Y = gy + bs * 3.6;
    INFO = "「인내로써 우리 앞에 당한 경주를 하며 믿음의 주요 또 온전하게 하시는 이인 예수를 바라보자」(히 12:1-2)\n글자를 집어 빼거나, 「분해」로 블록을 흩어 보세요";
    root.rotation.y = -0.32;
  } else {
    // ---------- 언약궤: 길이 두 규빗 반, 너비·높이 한 규빗 반(출 25:10) — 1규빗 = 0.8 ----------
    var c = 0.8, LL = 2.5 * c, WW = 1.5 * c, HH = 1.5 * c, gold = 0xe9b934, gOpt = { r: 0.32, m: 0.85 }, base = -0.15;
    var boxG = group("box", [-LL * 0.3, base + HH * 0.45, WW / 2], [0, 0, 0]);
    box(LL, HH, WW, M("box", gold, gOpt), 0, base + HH / 2, 0, boxG);
    box(LL * 0.98, HH * 0.04, WW * 1.01, M("box", 0xc99a22, gOpt), 0, base + HH * 0.12, 0, boxG);   // 아래 띠
    // 금 테(출 25:11): 위쪽 가장자리로 돌아가며
    var crown = group("crown", [LL * 0.3, base + HH + 0.02, WW / 2 + 0.03], [0, 0.25, 0]);
    [[0, WW / 2 + 0.02, LL + 0.08, 0.04], [0, -WW / 2 - 0.02, LL + 0.08, 0.04]].forEach(function (a) { box(a[2], 0.07, a[3], M("crown", 0xffd24d, gOpt), a[0], base + HH - 0.01, a[1], crown); });
    [LL / 2 + 0.02, -LL / 2 - 0.02].forEach(function (x) { box(0.04, 0.07, WW + 0.08, M("crown", 0xffd24d, gOpt), x, base + HH - 0.01, 0, crown); });
    // 금 고리 넷을 네 발에(출 25:12), 조각목을 금으로 싼 채 둘(출 25:13-15)
    var poles = group("poles", [LL * 0.9, base + 0.2, WW / 2 + 0.12], [0, 0, 0]);
    [-1, 1].forEach(function (sz) {
      [-1, 1].forEach(function (sx) { var ring = mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 20), M("poles", gold, gOpt), sx * LL * 0.36, base + 0.2, sz * (WW / 2 + 0.05), poles); ring.rotation.y = Math.PI / 2; });
      var pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, LL * 1.9, 14), M("poles", 0xd9a92c, gOpt), 0, base + 0.2, sz * (WW / 2 + 0.05), poles); pole.rotation.z = Math.PI / 2;
      pole.userData.side = sz;
    });
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { box(0.1, 0.08, 0.1, M("box", 0xc99a22, gOpt), sx * (LL / 2 - 0.06), base - 0.04, sz * (WW / 2 - 0.06), boxG); }); });
    // 속죄소(출 25:17, 21): 순금, 궤 위에
    var mercy = group("mercy", [-LL * 0.15, base + HH + 0.1, WW / 2], [0, 1.15, 0]);
    box(LL, 0.08, WW, M("mercy", 0xffd85a, { r: 0.22, m: 0.95 }), 0, base + HH + 0.06, 0, mercy);
    // 그룹 둘(출 25:18-20): 속죄소 두 끝에 한 덩이로, 날개를 높이 펴서 덮고 얼굴을 서로 대하여 속죄소를 향하게
    var cher = group("cherub", [LL * 0.32, base + HH + 0.75, 0], [0, 1.15, 0]);
    [-1, 1].forEach(function (s) {
      var f = new THREE.Group(); cher.add(f); f.position.set(s * (LL / 2 - 0.22), base + HH + 0.1, 0); f.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      var mt = M("cherub", 0xffd24d, gOpt);
      mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.42, 14), mt, 0, 0.21, 0, f);                  // 몸(무릎 꿇은 모습을 단순하게)
      mesh(new THREE.SphereGeometry(0.1, 16, 12), mt, 0, 0.5, 0.04, f);                           // 얼굴(서로 마주 봄)
      [-1, 1].forEach(function (w) {                                                               // 날개: 위로 높이, 가운데를 향해
        var wing = mesh(new THREE.BoxGeometry(0.04, 0.16, 0.62), mt, w * 0.1, 0.58, 0.26, f);
        wing.rotation.x = -0.75; wing.rotation.z = w * 0.25;
      });
    });
    // 궤 속(출 25:16, 히 9:4): 증거판 · 만나를 담은 금 항아리 · 아론의 싹난 지팡이 — 분해하거나 단면으로 보면 보인다
    var tab = group("tablets", [-0.18, base + 0.65, 0], [-0.55, 1.3, 0]);
    [-1, 1].forEach(function (s) { var t = box(0.3, 0.42, 0.06, M("tablets", 0x9aa3ad, { r: 0.9 }), -0.18 + s * 0.17, base + 0.38, 0, tab); var top = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 16, 1, false, 0, Math.PI), M("tablets", 0x9aa3ad, { r: 0.9 }), -0.18 + s * 0.17, base + 0.59, 0, tab); top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI / 2; });
    var jar = group("manna", [0.42, base + 0.45, 0.1], [0.15, 1.45, 0.2]);
    var lp = []; [[0, 0], [0.09, 0.02], [0.12, 0.12], [0.1, 0.24], [0.06, 0.3], [0.08, 0.34]].forEach(function (a) { lp.push(new THREE.Vector2(a[0], a[1])); });
    mesh(new THREE.LatheGeometry(lp, 18), M("manna", 0xffd24d, gOpt), 0.42, base + 0.12, 0.1, jar);
    var rod = group("rod", [0.72, base + 0.7, -0.1], [0.55, 1.2, -0.1]);
    var stick = mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.95, 8), M("rod", 0x8a5a2b), 0.72, base + 0.55, -0.12, rod); stick.rotation.z = 0.12;
    [[0.7, 0.85], [0.75, 0.7], [0.68, 0.55], [0.74, 0.95]].forEach(function (a, i) { mesh(new THREE.SphereGeometry(0.035, 8, 6), M("rod", i % 2 ? 0x7fd36a : 0xfff4e0), a[0], base + a[1], -0.12, rod); });
    LINK = { mercy: ["cherub"], cherub: ["mercy"] };   // 그룹은 속죄소와 한 덩이(출 25:19): 하나를 빼면 같이 빠진다
    SUBOK = { poles: 1, cherub: 1, tablets: 1, crown: 1, box: 1 };
    PIVOT_Y = base + HH * 0.6;
    INFO = "치수: 길이 두 규빗 반 · 너비 한 규빗 반 · 높이 한 규빗 반(출 25:10)\n조각목 · 순금으로 안팎을 쌈 · 금 테(출 25:11)";
  }

  // ---------- 공통: 크기·자세·분해·끌어내기·강조·단면·설계도·사진 ----------
  function resize() {
    var w = stage.clientWidth || 300, h = stage.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 26 / Math.max(0.62, w / h / 0.8) : 26; camera.updateProjectionMatrix();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener("resize", resize);
  resize();
  root.children.forEach(function (o) { if (o.userData && o.userData.p0) o.userData.p0.copy(o.position); });
  Object.keys(G).forEach(function (id) { if (G[id].userData.p0) G[id].userData.p0.copy(G[id].position); });

  var yaw = root.rotation.y, yaw0 = yaw, pitch = 0, orientQ = null, settleQ = null, time = 0, hop = 0, hopT = -1, wiggleT = -1;
  var explodeT = 0, explodeNow = 0, hiMats = null, sectionOn = false, wireOn = false, wireMats = null, active = false, PULL = {};
  function linked(id) { return [id].concat(LINK[id] || []); }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function frame(dt) {
    time += dt;
    if (explodeNow !== explodeT) { explodeNow += (explodeT - explodeNow) * Math.min(1, dt * 5.5); if (Math.abs(explodeT - explodeNow) < 0.002) explodeNow = explodeT; }
    var e = explodeNow;
    if (kind === "program") { PR.layout(false); PR.ids.forEach(function (id) { var b = PR.byId[id], g = G[id]; if (g && b.ty !== undefined) g.userData.p0.lerp(new THREE.Vector3(b.tx, b.ty, 0), Math.min(1, dt * 9)); }); }
    Object.keys(EX).forEach(function (id) { var g = G[id]; if (!g || g.userData.pb) return; g.position.copy(g.userData.p0).addScaledVector(EX[id], e); });
    if (kind === "ark") ["d0", "d1", "d2"].forEach(function (k, i) { var g = G.decks.userData[k]; g.position.y = g.userData.y0 + e * i * 0.42; });   // 층이 위아래로 벌어진다
    if (kind !== "ark" && G.poles) G.poles.children.forEach(function (o) { if (o.userData.side !== undefined) o.position.z = o.userData.side * (0.65 + 0.55 * e); });   // 채가 고리에서 양옆으로 빠진다
    if (G.water) { G.water.material.opacity = 0.32 * (1 - e * 0.6); G.water.scale.setScalar(1 + Math.sin(time * 1.3) * 0.015); }
    // 끌어낸 부품
    Object.keys(PULL).forEach(function (id) {
      var P = PULL[id], back = P.want.lengthSq() === 0 && !P.kept; P.cur.lerp(P.want, Math.min(1, dt * (back ? 7 : 16)));
      var g = G[id], done = back && P.cur.lengthSq() < 1e-6;
      if (!g.userData.pb) { delete PULL[id]; return; }
      if (done) { g.position.copy(g.userData.pb); g.userData.pb = null; delete PULL[id]; return; }
      var par = g.parent, o = g.userData.pb.clone(); par.localToWorld(o);
      var a = par.worldToLocal(o.clone()), b = par.worldToLocal(o.clone().add(P.cur)); g.position.copy(g.userData.pb).add(b.sub(a));
    });
    Object.keys(SUB).forEach(function (id) {
      var S = SUB[id]; S.now += (S.on - S.now) * Math.min(1, dt * 5.5); if (Math.abs(S.on - S.now) < 0.002) S.now = S.on;
      S.kids.forEach(function (k) { k.o.position.copy(k.p0).addScaledVector(k.d, S.now); });
      if (!S.on && S.now === 0) delete SUB[id];
    });
    if (hopT >= 0) { hopT += dt; hop = Math.abs(Math.sin(hopT * 6)) * 0.22 * Math.max(0, 1 - hopT / 1.2); if (hopT > 1.2) { hopT = -1; hop = 0; } }
    var wig = wiggleT >= 0 ? Math.sin(wiggleT * 10) * 0.12 * Math.max(0, 1 - wiggleT / 1.4) : 0; if (wiggleT >= 0) { wiggleT += dt; if (wiggleT > 1.4) wiggleT = -1; }
    root.scale.setScalar(FIT * (1 - 0.18 * e));
    root.position.y = hop - 0.25 * e;
    if (orientQ || settleQ) {
      var want = orientQ ? orientQ.clone() : new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0));
      if (orientQ) { if (!settleQ) settleQ = root.quaternion.clone(); settleQ.slerp(want, Math.min(1, dt * 22)); }
      else { settleQ.slerp(want, Math.min(1, dt * 3.2)); if (settleQ.angleTo(want) < 0.01) settleQ = null; }
      if (settleQ) { root.quaternion.copy(settleQ); var cc = new THREE.Vector3(0, PIVOT_Y, 0), rc = cc.clone().applyQuaternion(settleQ); root.position.x = cc.x - rc.x; root.position.y += cc.y - rc.y; root.position.z = cc.z - rc.z; }
    }
    if (!settleQ) { root.rotation.set(pitch, yaw + Math.sin(time * 0.6) * 0.06 + wig, 0); root.position.x = 0; root.position.z = 0; }
    if (hiMats) { var hp = 0.3 + 0.22 * Math.sin(time * 7); hiMats.forEach(function (m) { m.emissive.setRGB(0.3 * hp, 0.95 * hp, hp); }); }
  }
  var clock = new THREE.Clock();
  (function loop() { var dt = Math.min(clock.getDelta(), 0.05); if (active) { frame(dt); renderer.render(scene, camera); } requestAnimationFrame(loop); })();

  function wire(on) {
    wireOn = !!on;
    if (!wireMats) wireMats = {
      face: new THREE.MeshBasicMaterial({ color: 0x2fd6ff, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }),
      line: new THREE.LineBasicMaterial({ color: 0x9ff6ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }) };
    root.traverse(function (o) {
      if (!o.isMesh || !o.material || o.userData.wireLine) return;
      var m0 = o.userData.mat0 || o.material; if (m0.transparent) return; o.userData.mat0 = m0;
      if (wireOn && !o.userData.edges) { var e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 28), wireMats.line); e.userData.wireLine = true; o.add(e); o.userData.edges = e; }
      if (o.userData.edges) o.userData.edges.visible = wireOn;
      o.material = wireOn ? wireMats.face : m0;
    });
  }
  return {
    kind: kind,
    show: function (on) { active = !!on; cv.style.display = on ? "" : "none"; if (on) { clock.getDelta(); resize(); } },
    play: function (k) { if (k === "wave") wiggleT = 0; else hopT = 0; },
    setStage: function () {}, setColor: function () {},
    pose: function (y, k, t, p) { if (kind === "program") return; yaw = yaw0 + y; pitch = p || 0; },   // 프로그램은 늘 정면(돌면 블록 자리를 고르기 어렵다)
    orient: function (q) {
      if (kind === "program") return null;
      if (q) { orientQ = (orientQ || new THREE.Quaternion()).set(q[0], q[1], q[2], q[3]); return null; }
      orientQ = null; var f = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
      return Math.hypot(f.x, f.z) > 0.2 ? Math.atan2(f.x, f.z) - yaw0 : null;
    },
    viewQuat: function () { var v = root.quaternion; return [v.x, v.y, v.z, v.w]; },
    explode: function (k) { explodeT = Math.max(0, Math.min(1, +k || 0)); },
    parts: function () {
      var out = {}, v = new THREE.Vector3();
      PART_AT.forEach(function (a) { a[1].updateWorldMatrix(true, false); v.set(a[2], a[3], a[4]).applyMatrix4(a[1].matrixWorld).project(camera); out[a[0]] = { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; });
      return out;
    },
    highlight: function (id) {
      if (hiMats) hiMats.forEach(function (m) { m.emissive.setRGB(0, 0, 0); }); hiMats = null;
      if (!id || !G[id]) return; hiMats = [];
      G[id].traverse(function (o) { if (o.isMesh && o.material && o.material.emissive && hiMats.indexOf(o.material) < 0) hiMats.push(o.material); });
    },
    section: function (on) {
      sectionOn = !!on; renderer.clippingPlanes = sectionOn ? [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.02)] : [];
      root.traverse(function (o) { if (!o.isMesh || !o.material) return; var m = o.material; if (m._side0 === undefined) m._side0 = m.side; m.side = sectionOn ? THREE.DoubleSide : m._side0; m.needsUpdate = true; });
    },
    wire: function (on) { wire(on); },
    // 부품 빼기·끼우기(12/8): grabPart로 잡기 시작 → pull로 옮김 → keep이면 빼 둔 채 남고, pull(id, null)이면 제자리로.
    // 한 덩이로 붙은 부품(LINK)은 같이 움직인다
    grabPart: function (id) {
      linked(id).forEach(function (q) { var g = G[q]; if (!g) return; var P = PULL[q] || (PULL[q] = { cur: new THREE.Vector3(), want: new THREE.Vector3(), base: new THREE.Vector3() }); if (!g.userData.pb) g.userData.pb = g.position.clone(); P.base.copy(P.cur); P.want.copy(P.cur); });
    },
    linkedOf: function (id) { return linked(id); },
    // 프로그램: 일정 바꾸기 · 부품 설명 · 옮기기 · 날마다 끝나는 시간
    setProgram: function (data) { if (kind !== "program") return false; PR.build(data); return true; },
    partsInfo: function () {
      if (kind !== "program") return null; var out = {};
      PR.days.forEach(function (d) { d.items.forEach(function (b) { out[b.id] = { n: b.name, side: 1, d: d.name + " " + PR.hhmm(b.st) + "–" + PR.hhmm(b.st + b.min) + " · " + b.min + "분 · " + (b.type || "기타"), say: new RegExp(b.name.replace(/[\s·.,]/g, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), out: "" }; }); });
      return out;
    },
    programEnds: function () {   // 지금 빠진 블록을 뺀 채로 바로 계산(화면 배치를 기다리지 않음)
      if (kind !== "program") return null;
      return PR.days.map(function (d) { var e = d.start; d.items.forEach(function (x) { if (!(PULL[x.id] && PULL[x.id].kept)) e += x.min; }); return { name: d.name, end: PR.hhmm(e), endM: e, start: PR.hhmm(d.start) }; });
    },
    sessionAt: function (id) {   // 빠진 블록을 뺀 채로 바로 계산
      var b = PR.byId && PR.byId[id]; if (!b) return null; var d = PR.days[b.day], st = d.start;
      for (var i = 0; i < d.items.length && d.items[i] !== b; i++) if (!(PULL[d.items[i].id] && PULL[d.items[i].id].kept)) st += d.items[i].min;
      return { name: b.name, day: d.name, st: PR.hhmm(st), en: PR.hhmm(st + b.min), min: b.min };
    },
    moveTo: function (id, target, after) {
      if (kind !== "program" || id === target) return false; var a = PR.byId[id], t = PR.byId[target]; if (!a || !t) return false;
      var from = PR.days[a.day].items; from.splice(from.indexOf(a), 1);
      var to = PR.days[t.day].items, i = to.indexOf(t) + (after ? 1 : 0); to.splice(i, 0, a); a.day = t.day;
      PR.days.forEach(function (d, di) { d.items.forEach(function (b) { b.day = di; }); });
      var P = PULL[id]; if (P) { P.kept = false; } return true;
    },
    // 티셔츠: 인쇄 그림 바꾸기(url: 이 기기 안의 그림 주소, null이면 자리 표시) · 천 색
    setPrint: function (id, url, done) {
      if (kind !== "shirt" || !SH.prints[id]) return false; var P = SH.prints[id];
      if (!url) { P.m.map = P.m.userData.holder || P.m.map; P.m.needsUpdate = true; if (done) done(true); return true; }
      if (!P.m.userData.holder) P.m.userData.holder = P.m.map;
      new THREE.TextureLoader().load(url, function (t) {
        t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
        var iw = t.image.width || 1, ih = t.image.height || 1, k = Math.min(P.w / iw, P.h / ih); P.pl.scale.set(iw * k / P.w, ih * k / P.h, 1);   // 그림 비율 그대로
        P.m.map = t; P.m.needsUpdate = true; if (done) done(true);
      }, undefined, function () { if (done) done(false); });
      return true;
    },
    setShirtColor: function (hex) { if (kind !== "shirt") return false; SH.body.forEach(function (m) { m.color.copy(lin(hex)); }); var c = new THREE.Color(hex).convertSRGBToLinear().multiplyScalar(0.92); SH.collarMat.color.copy(c); return true; },
    keep: function (id) { linked(id).forEach(function (q) { if (PULL[q]) PULL[q].kept = true; }); },
    removed: function () { return Object.keys(PULL).filter(function (q) { return PULL[q].kept; }); },
    hidePart: function (id, on) { linked(id).forEach(function (q) { if (G[q]) G[q].visible = !on; }); },
    restoreAll: function () { Object.keys(PULL).forEach(function (q) { var P = PULL[q]; P.kept = false; P.want.set(0, 0, 0); P.base.set(0, 0, 0); if (G[q]) G[q].visible = true; }); Object.keys(SUB).forEach(function (q) { SUB[q].on = 0; }); },
    // 제자리에서 얼마나 떨어졌나(화면 폭 비율)
    homeGap: function (id) {
      var P = PULL[id], at = PART_AT.filter(function (q) { return q[0] === id; })[0]; if (!P || !at) return 0;
      at[1].updateWorldMatrix(true, false); var a = new THREE.Vector3(at[2], at[3], at[4]).applyMatrix4(at[1].matrixWorld), b = a.clone().sub(P.cur);
      a.project(camera); b.project(camera); return Math.hypot((a.x - b.x) / 2 * camera.aspect, (a.y - b.y) / 2);
    },
    // 빼 둔 부품의 제자리(화면 비율 좌표) — 끼울 자리 표시와 시험용
    homeAt: function (id) {
      var P = PULL[id], at = PART_AT.filter(function (q) { return q[0] === id; })[0]; if (!at) return null;
      at[1].updateWorldMatrix(true, false); var a = new THREE.Vector3(at[2], at[3], at[4]).applyMatrix4(at[1].matrixWorld); if (P) a.sub(P.cur);
      a.project(camera); return { x: (a.x + 1) / 2, y: (1 - a.y) / 2 };
    },
    // 부품 안 분해: 그 부품을 이루는 조각들이 가운데에서 바깥으로 벌어진다
    canSub: function (id) { return !!(SUBOK[id] && G[id] && G[id].children.length > 1); },
    subExplode: function (id, on) {
      var g = G[id]; if (!g || !SUBOK[id]) return false;
      if (!SUB[id]) {
        var box3 = new THREE.Box3(), c = new THREE.Vector3(), kids = [];
        g.children.forEach(function (o) { if (o.isLineSegments) return; box3.expandByObject(o); });
        g.updateWorldMatrix(true, true); box3.getCenter(c); g.worldToLocal(c);
        var size = box3.getSize(new THREE.Vector3()).length() / Math.max(1e-3, g.getWorldScale(new THREE.Vector3()).x);
        g.children.forEach(function (o) {
          var b = new THREE.Box3().setFromObject(o), oc = new THREE.Vector3(); b.getCenter(oc); g.worldToLocal(oc);
          var d = oc.sub(c); if (d.lengthSq() < 1e-6) d.set(0, 1, 0);
          d.normalize().multiplyScalar(0.25 + size * 0.35); kids.push({ o: o, p0: o.position.clone(), d: d });
        });
        SUB[id] = { on: 0, now: 0, kids: kids };
      }
      SUB[id].on = on === undefined ? (SUB[id].on ? 0 : 1) : (on ? 1 : 0); return !!SUB[id].on;
    },
    pull: function (id, fx, fy) {
      var ids = linked(id); if (ids.length > 1 && !this._inLink) { var self = this; self._inLink = true; ids.forEach(function (q) { self.pull(q, fx, fy); }); self._inLink = false; return; }
      var g = G[id]; if (!g) return;
      var P = PULL[id] || (PULL[id] = { cur: new THREE.Vector3(), want: new THREE.Vector3(), base: new THREE.Vector3() });
      if (fx === null || fx === undefined) { P.want.set(0, 0, 0); P.base.set(0, 0, 0); P.kept = false; if (g) g.visible = true; return; }
      if (!g.userData.pb) g.userData.pb = g.position.clone();
      var at = PART_AT.filter(function (q) { return q[0] === id; })[0], wp = new THREE.Vector3(at[2], at[3], at[4]); g.updateWorldMatrix(true, false); wp.applyMatrix4(g.matrixWorld);
      var fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
      var hgt = 2 * Math.max(0.5, wp.clone().sub(camera.position).dot(fwd)) * Math.tan(camera.fov * Math.PI / 360);
      var right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      P.want.copy(P.base).add(right.multiplyScalar(fx * hgt * camera.aspect)).add(up.multiplyScalar(-fy * hgt));
    },
    pulled: function () { return Object.keys(PULL).length; },
    snap: function (ctx, x, y, w, h) { renderer.render(scene, camera); ctx.drawImage(cv, x, y, w, h); },
    info: function () { return { text: INFO }; }
  };
};

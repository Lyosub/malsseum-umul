// 새해 말씀카드 이미지 디자인 6가지(yearend.html). 캔버스에 직접 그린다.
// drawYearCard(canvas, designKey, verse, { W, H, bg, who, stats, seed })
//   verse: { ref, text }  bg: 사진 디자인에 쓸 Image(없으면 그라데이션)  who: "OO님에게 주신 2027 말씀"  stats: "2026 출석 12일 · 묵상 8일"
var YEAR_CARD_DESIGNS = [
  { key: "photo", label: "풍경 사진" },
  { key: "gold", label: "금빛 테두리" },
  { key: "paper", label: "종이 카드" },
  { key: "dawn", label: "새벽 노을" },
  { key: "night", label: "밤하늘 별" },
  { key: "clean", label: "깔끔한 흰색" }
];

(function () {
  var SANS = '"Pretendard", sans-serif';
  var SERIF = '"Nanum Myeongjo", "Pretendard", serif';

  function rng(seed) {
    var s = (seed * 9301 + 49297) % 233280 || 1;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  // 글자 폭에 맞춰 줄을 나눈다(한국어는 띄어쓰기 단위, 너무 긴 말은 글자 단위).
  function wrap(ctx, text, maxW) {
    var words = text.split(" "), lines = [], cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width <= maxW) { cur = t; return; }
      if (cur) lines.push(cur);
      if (ctx.measureText(w).width <= maxW) { cur = w; return; }
      cur = "";
      for (var i = 0; i < w.length; i++) {
        var tt = cur + w[i];
        if (ctx.measureText(tt).width > maxW && cur) { lines.push(cur); cur = w[i]; } else cur = tt;
      }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  // 말씀 길이에 맞춰 글자 크기를 정한다: 정해진 높이 안에 들어갈 때까지 줄인다.
  function fitVerse(ctx, text, font, weight, maxW, maxH, start, min) {
    for (var size = start; size >= min; size -= 2) {
      ctx.font = weight + " " + size + "px " + font;
      var lines = wrap(ctx, text, maxW);
      var lh = Math.round(size * 1.55);
      if (lines.length * lh <= maxH) return { size: size, lines: lines, lh: lh };
    }
    ctx.font = weight + " " + min + "px " + font;
    return { size: min, lines: wrap(ctx, text, maxW), lh: Math.round(min * 1.55) };
  }

  function drawLines(ctx, fit, x, yCenter) {
    var total = fit.lines.length * fit.lh;
    var y = yCenter - total / 2 + fit.lh / 2;
    fit.lines.forEach(function (l, i) { ctx.fillText(l, x, y + i * fit.lh); });
    return { top: y - fit.lh / 2, bottom: y + (fit.lines.length - 1) * fit.lh + fit.lh / 2 };
  }

  // low: 위아래를 자를 때 아래쪽을 더 살린다(새 사진은 물건이 아래에 있다).
  function cover(ctx, img, W, H, low) {
    var s = Math.max(W / img.width, H / img.height), dw = img.width * s, dh = img.height * s;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) * (low ? 0.7 : 0.5), dw, dh);
  }

  function stars(ctx, W, H, n, r, color, seed) {
    var R = rng(seed);
    ctx.save();
    for (var i = 0; i < n; i++) {
      var x = R() * W, y = R() * H * 0.95, s = (R() * 0.8 + 0.3) * r;
      ctx.globalAlpha = 0.35 + R() * 0.65;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function sparkle(ctx, x, y, s, color) {
    ctx.save(); ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill(); ctx.restore();
  }

  var THEMES = {
    photo: { font: SANS, weight: "800", ink: "#ffffff", sub: "rgba(255,255,255,.86)", accent: "#ffe7a8", shadow: "rgba(0,0,0,.55)" },
    gold: { font: SANS, weight: "800", ink: "#ffffff", sub: "rgba(255,255,255,.8)", accent: "#e9c46a", shadow: "rgba(0,0,0,.3)" },
    paper: { font: SERIF, weight: "800", ink: "#2f2412", sub: "#8a6a3a", accent: "#a33a2a", shadow: null },
    dawn: { font: SANS, weight: "800", ink: "#ffffff", sub: "rgba(255,255,255,.9)", accent: "#fff1c9", shadow: "rgba(60,20,40,.35)" },
    night: { font: SERIF, weight: "800", ink: "#fdf6e3", sub: "rgba(253,246,227,.78)", accent: "#e9c46a", shadow: "rgba(0,0,0,.4)" },
    clean: { font: SANS, weight: "800", ink: "#17287e", sub: "#6b74a0", accent: "#c9932f", shadow: null }
  };

  function background(ctx, key, W, H, o) {
    var g, R;
    if (key === "photo") {
      if (o.bg) cover(ctx, o.bg, W, H, o.soft);
      else { g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#9fb4e6"); g.addColorStop(1, "#e9c9a0"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      g = ctx.createLinearGradient(0, 0, 0, H);
      // soft: 새 사진(128번부터)은 예전 사진보다 덜 밝아 막을 옅게 덮는다(12/28).
      var dim = o.soft ? ["rgba(12,14,24,.24)", "rgba(12,14,24,.17)", "rgba(12,14,24,.38)"] : ["rgba(8,12,40,.5)", "rgba(8,12,40,.32)", "rgba(8,12,40,.6)"];
      g.addColorStop(0, dim[0]); g.addColorStop(0.5, dim[1]); g.addColorStop(1, dim[2]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else if (key === "gold") {
      g = ctx.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, Math.max(W, H) * 0.75);
      g.addColorStop(0, "#2a44c9"); g.addColorStop(0.55, "#17287e"); g.addColorStop(1, "#0b1450");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      stars(ctx, W, H, 60, W * 0.003, "#ffe7a8", o.seed + 3);
      var m = W * 0.055;
      ctx.strokeStyle = "#e9c46a"; ctx.lineWidth = W * 0.006; ctx.strokeRect(m, m, W - m * 2, H - m * 2);
      ctx.lineWidth = W * 0.0022; ctx.strokeRect(m + W * 0.018, m + W * 0.018, W - (m + W * 0.018) * 2, H - (m + W * 0.018) * 2);
      [[m, m], [W - m, m], [m, H - m], [W - m, H - m]].forEach(function (p) { sparkle(ctx, p[0], p[1], W * 0.03, "#ffe7a8"); });
    } else if (key === "paper") {
      // 밝고 깨끗한 크림색 종이. 가장자리를 어둡게 하지 않는다(어두우면 회색 종이처럼 보였다, 11/6).
      g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#fffaf0"); g.addColorStop(0.5, "#fdf4e1"); g.addColorStop(1, "#faeed6");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      R = rng(o.seed + 7);
      ctx.save();
      for (var i = 0; i < 1400; i++) { ctx.globalAlpha = R() * 0.035; ctx.fillStyle = "#c9a36a"; ctx.fillRect(R() * W, R() * H, 2, 2); }
      ctx.restore();
      var pm = W * 0.07, pl = W * 0.08;
      ctx.strokeStyle = "rgba(201,147,47,.7)"; ctx.lineWidth = W * 0.0025;
      ctx.strokeRect(pm, pm, W - pm * 2, H - pm * 2);
      ctx.strokeStyle = "rgba(201,147,47,.35)"; ctx.lineWidth = W * 0.0015;
      ctx.strokeRect(pm + W * 0.014, pm + W * 0.014, W - (pm + W * 0.014) * 2, H - (pm + W * 0.014) * 2);
      [[pm, pm], [W - pm, pm], [pm, H - pm], [W - pm, H - pm]].forEach(function (q) { sparkle(ctx, q[0], q[1], W * 0.022, "#c9932f"); });
      // 위·아래 가운데 작은 장식
      sparkle(ctx, W / 2, pm, W * 0.016, "#c9932f"); sparkle(ctx, W / 2, H - pm, W * 0.016, "#c9932f");
      void pl;
    } else if (key === "dawn") {
      g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#1d2b6e"); g.addColorStop(0.45, "#6b5aa8"); g.addColorStop(0.72, "#e98aa0"); g.addColorStop(0.9, "#f7c27c"); g.addColorStop(1, "#fde3a7");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var sy = H - 10 * (W / 1080), sr = W * 0.17;
      g = ctx.createRadialGradient(W / 2, sy, sr * 0.2, W / 2, sy, sr * 3);
      g.addColorStop(0, "rgba(255,244,214,.95)"); g.addColorStop(0.3, "rgba(255,214,150,.45)"); g.addColorStop(1, "rgba(255,214,150,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,248,230,.95)"; ctx.beginPath(); ctx.arc(W / 2, sy, sr * 0.55, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "rgba(40,30,70,.35)"; ctx.fillRect(0, sy, W, H - sy);
      stars(ctx, W, H * 0.35, 40, W * 0.0028, "#ffffff", o.seed + 11);
    } else if (key === "night") {
      g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#050a26"); g.addColorStop(0.6, "#0f1b55"); g.addColorStop(1, "#1f2f7a");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      stars(ctx, W, H, 260, W * 0.0035, "#ffffff", o.seed + 5);
      stars(ctx, W, H, 40, W * 0.005, "#ffe7a8", o.seed + 9);
      var bx = W * 0.78, by = H * 0.12;
      g = ctx.createRadialGradient(bx, by, 2, bx, by, W * 0.16);
      g.addColorStop(0, "rgba(255,240,200,.9)"); g.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      sparkle(ctx, bx, by, W * 0.05, "#fff6dc");
      ctx.fillStyle = "rgba(5,10,38,.85)";
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.9);
      ctx.quadraticCurveTo(W * 0.3, H * 0.86, W * 0.55, H * 0.9); ctx.quadraticCurveTo(W * 0.8, H * 0.94, W, H * 0.88); ctx.lineTo(W, H); ctx.fill();
    } else {
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#f3f5fd"; ctx.fillRect(0, H * 0.86, W, H * 0.14);
      ctx.fillStyle = "#c9932f"; ctx.fillRect(W * 0.1, H * 0.86, W * 0.8, Math.max(2, W * 0.003));
    }
  }

  window.drawYearCard = function (canvas, key, v, o) {
    o = o || {};
    var W = o.W || 1080, H = o.H || 1350;
    var th = THEMES[key] || THEMES.photo;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    background(ctx, key, W, H, o);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var u = W / 1080;
    var tall = H / W > 1.6;
    var midY = H * (tall ? 0.47 : 0.5);

    // 가운데: 말씀(먼저 크기를 재서, 이름표를 말씀 바로 위에 붙인다)
    ctx.shadowColor = th.shadow || "transparent";
    var fit = fitVerse(ctx, v.text, th.font, th.weight, W * 0.78, H * (tall ? 0.4 : 0.42), Math.round((tall ? 72 : 58) * u), Math.round(30 * u));
    var blockH = fit.lines.length * fit.lh;

    if (key === "clean") {
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(37,64,216,.12)";
      ctx.font = "800 " + Math.round(300 * u) + "px Georgia, serif";
      ctx.fillText("“", W * 0.2, midY - blockH / 2 - 60 * u);
    }

    // 위: 이름표
    ctx.shadowBlur = th.shadow ? 10 * u : 0;
    var labelY = midY - blockH / 2 - (tall ? 160 : 138) * u;
    ctx.fillStyle = th.sub;
    ctx.font = "600 " + Math.round((tall ? 27 : 24) * u) + "px " + SANS;
    ctx.fillText("2026 한 해를 마무리하며", W / 2, labelY);
    ctx.fillStyle = th.accent;
    ctx.font = "800 " + Math.round((tall ? 34 : 30) * u) + "px " + SANS;
    ctx.fillText("✦  2027 나에게 주신 말씀  ✦", W / 2, labelY + 48 * u);

    ctx.font = th.weight + " " + fit.size + "px " + th.font;
    ctx.fillStyle = th.ink;
    ctx.shadowBlur = th.shadow ? 14 * u : 0;
    var box = drawLines(ctx, fit, W / 2, midY);

    // 말씀 아래: 구절
    ctx.shadowBlur = th.shadow ? 8 * u : 0;
    ctx.fillStyle = th.accent;
    ctx.font = "800 " + Math.round((tall ? 42 : 36) * u) + "px " + SANS;
    ctx.fillText(v.ref, W / 2, box.bottom + 74 * u);
    if (key === "paper") {
      // 도장
      var sx = W / 2, sy = box.bottom + 160 * u, sr = 46 * u;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(163,58,42,.85)"; ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(163,58,42,.9)"; ctx.font = "800 " + Math.round(26 * u) + "px " + SERIF;
      ctx.fillText("2027", sx, sy);
    }

    // 아래: 받는 사람·기록·말씀우물
    ctx.shadowBlur = th.shadow ? 6 * u : 0;
    var footY = H - (tall ? 210 : 150) * u;
    if (key === "dawn") footY = H - (tall ? 330 : 270) * u;
    if (o.who) {
      ctx.fillStyle = th.ink; ctx.font = "700 " + Math.round(28 * u) + "px " + SANS;
      ctx.fillText(o.who, W / 2, footY);
    }
    if (o.stats) {
      ctx.fillStyle = th.sub; ctx.font = "500 " + Math.round(23 * u) + "px " + SANS;
      ctx.fillText(o.stats, W / 2, footY + 42 * u);
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = th.sub; ctx.font = "600 " + Math.round(22 * u) + "px " + SANS;
    var markY = key === "dawn" ? footY + 86 * u : H - (tall ? 110 : 60) * u;
    if (key === "gold") markY = Math.min(markY, H - W * 0.073 - 36 * u);   // 금빛·종이 카드는 테두리 안쪽에(테두리 선과 겹치지 않게, 11/25)
    if (key === "paper") markY = Math.min(markY, H - W * 0.084 - 36 * u);
    ctx.fillText("💧 말씀우물 · logoswell.kr/2027", W / 2, markY);
  };

  // 카드 그리기 전에 글꼴을 받아 둔다. 나눔명조는 글자 묶음별로 나뉘어 있어, 쓸 글자를 함께 넘겨야 그 묶음을 받는다.
  window.loadYearCardFonts = function (text) {
    var sample = (text || "") + "2027 나에게 주신 말씀 한 해를 마무리하며";
    var specs = ['800 40px "Pretendard"', '700 40px "Pretendard"', '600 40px "Pretendard"', '500 40px "Pretendard"', '800 40px "Nanum Myeongjo"'];
    return Promise.all(specs.map(function (s) { return document.fonts.load(s, sample).catch(function () {}); }))
      .then(function () { return document.fonts.ready; });
  };
})();

// ---- 말씀에 어울리는 카드 짝짓기 ----
// 말씀 속 낱말로 주제를 찾고, 주제에 맞는 카드 모양(디자인 + 사진) 후보 가운데 하나를 고른다.
// seed가 같으면 늘 같은 카드가 나온다(다시 열어도 같은 카드). 사람마다 seed가 달라 같은 말씀도 카드가 다를 수 있다.
// 사진 번호는 assets/verse-card-bg 밝은 사진: 71 냇가 72 호수와 나무 73 바다 74 노을 도시 75 호수 76 해 뜨는 언덕 77 들판 나무
// 78 초록 언덕 79 황금 들판 80 은행나무 길 81 단풍 언덕 82 벤치 83 노을 속 나무 84 억새 언덕 85 가을 호수
// 새해 사진: 86 바다 해돋이 87 눈밭의 나무 88 안개 낀 산 능선 89 눈 쌓인 솔숲 길 90 얼어붙은 호수 91 해돋이 언덕 벤치
// 92 새벽 시골길 93 눈 사이 시냇물 94 첫 햇살 받는 봉우리 95 샛별과 눈 언덕 96 구름 사이 햇살 97 서리 내린 상록수
// 예전 배경: 전도사님이 만든 새해 사진 42장(86~127번)(11/6 결정: 그린 디자인이 아니라 우리가 만든 배경으로).
// 86 바다 해돋이 87 눈밭의 나무 88 안개 산 능선 89 눈 솔숲 길 90 얼어붙은 호수 91 언덕 벤치 92 새벽 시골길 93 눈 사이 시냇물
// 94 첫 햇살 봉우리 95 샛별과 눈 언덕 96 구름 사이 햇살 97 서리 상록수 98 숲 오솔길 99 겨울 바닷가 바위 100 넓은 설원 101 눈 속 새싹
// 102 해 뜨는 강 103 안개 골짜기 104 눈 덮인 과수원 105 시냇물 나무다리 106 동트기 전 설원 107 얼음 사이 맑은 물 108 언덕 위로 오르는 눈길
// 109 서리 갈대 연못 110 두 봉우리 사이 해돋이 111 눈 위 등불 112 얼어붙은 폭포 113 내리는 눈 114 눈 위 나무 그림자 115 솔숲 사이 햇살
// 116 열린 나무 문 117 큰 나무와 어린 나무 118 서리 결정 119 새벽 바다 분홍 구름 120 안개 속 산길 121 분홍·금빛 구름 하늘
// 122 서리 맺힌 붉은 열매 123 설원의 큰 바위 124 바람에 날리는 눈 125 눈 덮인 밭고랑 126 빛 기둥 127 안개 낀 고요한 호수
// 12/28 전에 뽑은 카드에만 쓰는 예전 묶음. 고치면 이미 뽑은 사람의 카드가 바뀐다.
var YEAR_CARD_OLD_THEMES = [
  { re: /새벽|아침|햇살|돋는|해요|빛|비추|광명/, looks: [86, 88, 96, 103, 110, 115, 118, 126] },
  { re: /새 일|새 노래|새 마음|새 영|새롭|새 사람|새로워|만물|내일|앞에 있는|이전 일|옛날 일/, looks: [87, 95, 97, 101, 108, 113, 116, 118] },
  { re: /별|밤|영광|영원|보좌|하늘/, looks: [95, 96, 106, 121, 126] },
  { re: /길|인도|가든지|다닐|달려|걸|발을|출입|나아가|이끌|지도하/, looks: [89, 92, 98, 102, 105, 108, 116, 120] },
  { re: /(?<!만)물|시냇가|샘|강변|비와|적시|바다/, looks: [86, 90, 93, 99, 102, 105, 107, 112, 119, 127] },
  { re: /나무|열매|뿌리|잎|심은|결실|씨를|거두|동산/, looks: [87, 89, 97, 101, 104, 114, 117, 122, 125] },
  { re: /산|언덕|반석|요새|산성|바위|피난처|높은 곳|눈을 들/, looks: [88, 94, 99, 103, 110, 120, 123] },
  { re: /쉬게|쉼|평안|평강|근심하지|염려하지|가만히|잠잠|두려워하지|기다리|바라보/, looks: [91, 90, 100, 106, 109, 113, 114, 119, 127] },
  { re: /복|은혜|은택|선물|은사|관 씌우|채우|넉넉|좋은 것|소원/, looks: [96, 115, 121, 122, 104, 125] },
  { re: /말씀|진리|교훈|지혜|가르치|기록|명철|도를/, looks: [111, 111, 92, 96, 98] },
  { re: /힘|능력|강하고|담대|이기|독수리|싸우|견고/, looks: [94, 88, 110, 112, 123, 124] },
  { re: /성령|나의 영|새 영|권능/, looks: [124, 115, 126] },
  { re: /사랑|마음|인자/, looks: [87, 117, 114, 109, 100] }
];
var YEAR_CARD_OLD_ANY = [];
for (var _n = 86; _n <= 127; _n++) YEAR_CARD_OLD_ANY.push(_n);

// 12/28 전도사님 결정: 비슷한 구도는 7장까지만, AI 티 나지 않는 사진으로, 겨울 풍경이 아니어도 된다.
// 그래서 실제로 찍은 사진 느낌의 새 배경 73장(128~200번)만 쓴다. 위의 86~127번은 그 전에 뽑은 카드에만 쓴다(카드가 바뀌지 않게).
// 128~133 내려다본 것 134~138 올려다본 것 139~145 벽·집 안 146~152 식물 가까이 153~158 길 159~163 산비탈 164~169 물
// 170~174 하늘 175~180 하나만 있는 것 181~185 창·문 너머 186~189 겨울 조금 190~200 그 밖(142 유채밭 184 열린 창 189 돌 틈 민들레 193 담쟁이 198 얕은 바다)
var YEAR_CARD_THEMES = [
  { re: /새벽|아침|햇살|돋는|해요|빛|비추|광명/, looks: [139, 143, 145, 169, 170, 174, 192, 142] },
  { re: /새 일|새 노래|새 마음|새 영|새롭|새 사람|새로워|만물|내일|앞에 있는|이전 일|옛날 일|창조/, looks: [148, 137, 152, 188, 132, 199, 134, 189] },
  { re: /별|밤|영광|영원|보좌|하늘/, looks: [170, 171, 172, 173, 174, 137] },
  { re: /길|인도|가든지|다닐|달려|걸|발을|출입|나아가|이끌|지도하/, looks: [153, 154, 155, 156, 157, 158, 168, 185, 187, 186, 182] },
  { re: /(?<!만)물|시냇가|샘|강변|비와|적시|바다/, looks: [128, 130, 133, 164, 165, 166, 167, 168, 169, 178, 198] },
  { re: /나무|열매|뿌리|잎|심은|결실|씨를|거두|동산/, looks: [135, 138, 193, 146, 151, 177, 194, 196, 197, 200] },
  { re: /산|언덕|반석|요새|산성|바위|피난처|높은 곳|눈을 들|망대/, looks: [159, 160, 161, 162, 175, 195, 183] },
  { re: /쉬게|쉼|평안|평강|근심하지|염려하지|가만히|잠잠|두려워하지|기다리|바라보/, looks: [140, 184, 143, 145, 165, 181, 163, 180] },
  { re: /복|은혜|은택|선물|은사|관 씌우|채우|넉넉|좋은 것|소원|만족/, looks: [131, 144, 129, 179, 191, 196, 142, 200] },
  { re: /말씀|진리|교훈|지혜|가르치|기록|명철|도를/, looks: [140, 192, 141, 139, 178] },
  { re: /힘|능력|강하고|담대|이기|독수리|싸우|견고|방패/, looks: [175, 177, 180, 167, 164, 197, 176] },
  { re: /성령|나의 영|새 영|권능/, looks: [149, 190, 172, 146] },
  { re: /사랑|마음|인자/, looks: [150, 147, 163, 179, 191, 158, 183] }
];
var YEAR_CARD_ANY = [];
for (var _n = 128; _n <= 200; _n++) YEAR_CARD_ANY.push(_n);

// old: 12/28 전에 뽑은 카드면 true(예전 사진 묶음).
function yearCardLook(verse, seed, old) {
  var themes = old ? YEAR_CARD_OLD_THEMES : YEAR_CARD_THEMES, any = old ? YEAR_CARD_OLD_ANY : YEAR_CARD_ANY;
  // 맞는 주제의 사진을 겹치지 않게 모은다(여러 주제에 든 사진만 자꾸 나오지 않게).
  var pool = [];
  themes.forEach(function (t) {
    if (t.re.test(verse.text)) t.looks.forEach(function (n) { if (pool.indexOf(n) === -1) pool.push(n); });
  });
  if (pool.length < 3) any.forEach(function (n) { if (pool.indexOf(n) === -1) pool.push(n); });
  // 수를 고르게 섞는다(사람마다, 말씀마다 다른 사진이 나오게).
  var h = (Math.floor(seed) >>> 0) || 1;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = (h ^ (h >>> 16)) >>> 0;
  return { design: "photo", bg: pool[h % pool.length] };
}

// 짝짓기에 쓸 수: 로그인한 사람은 계정 번호로, 비로그인은 이 기기에 저장한 수로 만든다.
function yearCardSeed(id, pick) {
  var h = 5381;
  var s = String(id || "") + ":" + pick;
  for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h;
}

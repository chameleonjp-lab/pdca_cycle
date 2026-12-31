/* 動画の構成 21〜30：前の文字が、次の文字を動かす。決まりは ideas.js・ideas2.js と同じ。
   8秒で3周と締め、t=8 の絵は t=0 と同じ。並びと矢印は右回り、文字の輪ごと回すときは左へ。最後は A が P を動かす。 */
(() => {
  const { W, H, TAU, INK, SHAPE, cl, mix, seg, ez, out, into, back, boing, rnd, tone, fill, dot, box, glyph, word, jump, rays, burst, root, words4, U, eyes, legs, tick } = Ideas.kit;
  // 30案で共通に使う道具
  const big = (x, k, i, X, Y, s, o = {}) => glyph(x, i, X, Y, s, { face: k.K[i], dx: 38, dy: 48, ...o });                       // 色のついた、厚みのある1文字
  const hop = b => jump(b.k || b.fin >= 0 ? b.s : 9, b.len);                                                                     // 単語が1字ずつ跳んで入る。いちばん最初の P は、もう入っている
  const say = (x, b, k, Y, o = {}) => word(x, k.T[b.i], 360, Y, o.max || 650, o.size || 190, { d: .1, move: hop(b), ...o }); // いまの単語
  const land = (b, d = .45) => b.k ? seg(b.s, 0, d * root(b)) : 1;                                                               // 拍の頭の着地。いちばん最初は着地し終えている
  const quad = (a, c, z, p) => { const q = 1 - p; return [q * q * a[0] + 2 * q * p * c[0] + p * p * z[0], q * q * a[1] + 2 * q * p * c[1] + p * p * z[1]]; }; // 曲がった道の上の点
  const poly = (x, a, c, lw, lc = INK) => { x.beginPath(); a.forEach((p, j) => x[j ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); if (c) { x.fillStyle = c; x.fill(); } if (lw) { x.lineWidth = lw; x.lineJoin = 'round'; x.strokeStyle = lc; x.stroke(); } };
  const star = (x, X, Y, r, n, c, lw = 0, rot = 0, deep = .55) => poly(x, Array.from({ length: n * 2 }, (_, j) => { const a = j / n * Math.PI + rot, q = j % 2 ? r * deep : r; return [X + Math.sin(a) * q, Y - Math.cos(a) * q]; }), c, lw);
  const oval = (x, X, Y, a, c, col, lw, rot = 0, lc = INK) => { x.beginPath(); x.ellipse(X, Y, Math.max(0, a), Math.max(0, c), rot, 0, TAU); if (col) { x.fillStyle = col; x.fill(); } if (lw) { x.lineWidth = lw; x.strokeStyle = lc; x.stroke(); } };
  const line = (x, a, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); a.forEach((p, j) => x[j ? 'lineTo' : 'moveTo'](p[0], p[1])); x.stroke(); };
  const dots = (x, c, gap, r, ox = 0, oy = 0) => { x.fillStyle = c; x.beginPath(); for (let Y = -gap, n = 0; Y < H + gap; Y += gap * .5, n++) for (let X = -gap + (n % 2) * gap / 2; X < W + gap; X += gap) { const a = X + ox % gap, y = Y + oy % gap; x.moveTo(a + r, y); x.arc(a, y, r, 0, TAU); } x.fill(); };
  const COR = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; // 角を右回りに：左上 P、右上 D、右下 C、左下 A
  Object.assign(Ideas.kit, { big, hop, say, land, quad, poly, star, oval, line, dots, COR });

  /* ===== 21. しっぽをかむヘビ ===== */
  function snake(x, b, k) {
    const u = U(b), i = b.i, fin = b.fin, cx = 360, cy = 505, at = v => { const a = v / 4 * TAU - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2); return [cx + c * q * 268, cy + s * q * 385]; };
    const len = fin < 0 ? .7 + b.k * .235 + .235 * back(land(b)) - .235 : mix(3.52, 3.9, seg(fin, 0, .12)) - 3.2 * ez(seg(fin, .6, .96)), th = mix(58, 92, seg(len, .7, 3.8));
    fill(x, tone(k.K[(i + 2) % 4], INK, .72)); const c0 = tone(k.K[(i + 2) % 4], INK, .62); x.fillStyle = c0; for (let r = 0; r < 16; r++) for (let c = r % 2; c < 9; c += 2) x.fillRect(c * 80, r * 80, 80, 80);
    // まん中の、いまの文字と単語
    const s0 = b.k ? boing(land(b, .5)) : 1; if (fin < 0) big(x, k, i, cx - 8, cy - 14, 290 * s0, { line: '#fff', lw: 60 }), big(x, k, i, cx - 8, cy - 14, 290 * s0, { dx: 0, dy: 0 });
    // えさ
    for (let j = 0; j < 4; j++) { const [X, Y] = at(j), eaten = fin < 0 && (j === i || (u - j + 4) % 4 < len + .12); if (!eaten && fin < 0) { const q = 1 + .1 * Math.sin(b.t * TAU * 2 + j); big(x, k, j, X, Y, 140 * q, { dx: 26, dy: 34 }); } }
    // 体。しまは文字の色。食べたものがふくらみになって、しっぽへ流れる
    const N = Math.ceil(len * 30), P = Array.from({ length: N + 1 }, (_, j) => at(u - len * j / N)), wide = j => th * (.42 + .58 * Math.min(1, (N - j) / 14)) * (1 + (fin < 0 && b.k ? .5 * Math.exp(-((((j / N * len) - b.f * 1.3 * Math.min(len, 1.6)) * 7) ** 2)) * (1 - b.f) : 0));
    x.fillStyle = '#00000040'; for (let j = N; j >= 0; j--) dot(x, P[j][0] + 10, P[j][1] + 18, wide(j) * .56, '#00000014');
    for (let j = N; j >= 0; j--) dot(x, P[j][0], P[j][1], wide(j) / 2 + 8, INK);
    for (let j = N; j >= 0; j--) { const m = Math.floor((u - len * j / N) * 4 + 400), run = fin > .12 && fin < .6 ? Math.floor(b.t * 24) : 0; dot(x, P[j][0], P[j][1], wide(j) / 2, tone(k.K[((m + run) % 4 + 4) % 4], '#ffffff', m % 2 ? .28 : 0)); }
    const [X, Y] = P[0], [q, r] = at(u + .06), a = Math.atan2(r - Y, q - X), open = fin < 0 ? seg(b.f, .55, .92) * (1 - land(b, .1) * 0) : 1 - seg(fin, .12, .2), hs = th * 1.25;
    x.save(); x.translate(X, Y); x.rotate(a); for (const d of [-1, 1]) { x.save(); x.rotate(d * open * .5); x.fillStyle = tone(k.K[i], '#ffffff', .15); x.strokeStyle = INK; x.lineWidth = 9; x.beginPath(); x.ellipse(hs * .22, d * hs * .2, hs * .66, hs * .36, 0, 0, TAU); x.stroke(); x.fill(); x.restore(); }
    line(x, [[hs * .8, 0], [hs * (1.05 + .15 * Math.sin(b.t * 30)), 0]], '#e6233a', 9); for (const d of [-1, 1]) { dot(x, hs * .12, d * hs * .36, hs * .23, INK); dot(x, hs * .12, d * hs * .36, hs * .18, '#fff'); dot(x, hs * .19, d * hs * .34, hs * .09, INK); } x.restore();
    if (b.k && fin < 0) burst(x, ...at(i), b.s / .4, { n: 12, r: 190, c: [k.K[i], '#fff'], size: 18, seed: b.k });
    if (fin < 0) say(x, b, k, 1110); else { // しっぽをかんで、輪になる
      if (fin < .4) burst(x, ...at(u), seg(fin, .1, .34), { n: 14, r: 260, line: 1, size: 22, c: ['#fff', '#ffe14d'] });
      k.T.forEach((w, j) => { const z = back(seg(fin, .12 + j * .07, .3 + j * .07)) * (1 - seg(fin, .78, .9)); if (z > .02) word(x, w, cx, cy - 195 + j * 130, 400, 110, { face: k.K[j], d: .1, z }); });
      const z = seg(fin, .86, 1); if (z > 0) { big(x, k, 0, cx - 8, cy - 14, 290 * back(z), { line: '#fff', lw: 60 }); big(x, k, 0, cx - 8, cy - 14, 290 * back(z), { dx: 0, dy: 0 }); say(x, { ...b, i: 0, s: z * .6, len: .5 }, k, 1110); }
    }
  }

  /* ===== 22. たまごがかえる ===== */
  function shell(x, X, Y, s, c, spot, crack, half = 0) { // half：1＝上のから、-1＝下のから
    x.save(); x.translate(X, Y); x.scale(s / 200, s / 200); const zig = () => { for (let j = 0; j <= 8; j++) x.lineTo(90 - j * 22.5, (j % 2 ? -18 : 14)); };
    x.beginPath(); if (half) { x.save(); x.beginPath(); if (half > 0) { x.moveTo(-140, -200); x.lineTo(140, -200); x.lineTo(140, 0); } else { x.moveTo(-140, 200); x.lineTo(140, 200); x.lineTo(140, 0); } zig(); x.lineTo(-140, 0); x.closePath(); x.clip(); }
    const egg = () => { x.beginPath(); x.moveTo(0, -128); x.bezierCurveTo(62, -128, 98, -20, 98, 34); x.bezierCurveTo(98, 92, 54, 122, 0, 122); x.bezierCurveTo(-54, 122, -98, 92, -98, 34); x.bezierCurveTo(-98, -20, -62, -128, 0, -128); }; egg(); x.fillStyle = c; x.fill(); x.save(); x.clip(); for (const [a, d, r] of [[-50, -40, 24], [38, -64, 18], [54, 22, 28], [-20, 40, 20], [-68, 60, 26], [20, 92, 22]]) dot(x, a, d, r, spot); oval(x, -42, -56, 16, 34, '#ffffff90', 0, .5); x.restore(); egg(); x.lineWidth = 9; x.strokeStyle = INK; x.stroke(); if (half) x.restore();
    if (half || crack > 0) { x.strokeStyle = INK; x.lineWidth = 8; x.lineJoin = 'round'; x.beginPath(); const m = half ? 8 : Math.ceil(crack * 8); for (let j = 0; j <= m; j++) x[j ? 'lineTo' : 'moveTo'](90 - j * 22.5, j % 2 ? -18 : 14); x.stroke(); }
    x.restore();
  }
  function hatch(x, b, k) {
    const i = b.i, n = (i + 1) % 4, fin = b.fin, u = U(b), S = [1, 1.15, 1.34][b.lap], base = 850, sky = ['#aee9ff', '#ffd9a8', '#cdb7ff'][b.lap];
    fill(x, sky); rays(x, 360, 560, '#ffffff3c', 12, b.t * TAU / 8); for (let j = 0; j < 4; j++) { const X = ((j * 260 - u * 90) % 1040 + 1040) % 1040 - 160; for (const [a, c, r] of [[0, 0, 44], [46, -20, 56], [98, 0, 42]]) dot(x, X + a, 150 + (j % 2) * 130 + c, r, '#fff'); }
    x.fillStyle = '#6cc24a'; x.beginPath(); x.moveTo(-60, 800); x.quadraticCurveTo(200, 690, 400, 780); x.quadraticCurveTo(600, 860, 780, 760); x.lineTo(780, 1340); x.lineTo(-60, 1340); x.fill(); x.fillStyle = '#4fa535'; x.fillRect(-60, 880, 840, 460);
    const nest = f => { x.strokeStyle = f ? '#c98d2b' : '#9b6716'; x.lineWidth = 13; x.lineCap = 'round'; for (let j = 0; j < 26; j++) { const a = -300 + j * 24, h = rnd(j, 5) * 50; x.beginPath(); x.moveTo(360 + a, base + (f ? 60 : 10) + h * .5); x.lineTo(360 + a * 1.06 + (rnd(j, 6) - .5) * 90, base + (f ? 104 : 36) + h); x.stroke(); } };
    nest(0);
    if (fin < 0) {
      const p0 = land(b, .5), lay = seg(b.f, .46, .72), go = into(seg(b.f, .66, 1)), sq = lay > 0 && lay < 1 ? Math.sin(lay * Math.PI) * .22 : 0, X = 360 + go * (i % 2 ? -640 : 640), Y = 590 - Math.sin(go * Math.PI) * 190 - lay * 150 * (1 - go * .3), z = back(cl(p0 * 1.3));
      if (lay > 0) { const wob = Math.sin(b.t * 50) * 6 * seg(b.f, .8, 1); shell(x, 360 + wob, mix(base - 210, base - 60, back(lay)), 250 * S * Math.min(1, .3 + lay), '#fffaf0', k.K[n], seg(b.f, .78, .98)); }
      if (p0 < 1) for (const d of [1, -1]) shell(x, 360 + (d > 0 ? 210 : 0) * p0, base - 60 - (d > 0 ? out(p0) * 460 : 0) + p0 * p0 * (d > 0 ? 300 : 90), 250 * S, '#fffaf0', k.K[i], 1, d);
      big(x, k, i, X, Y, 470 * S * (.55 + .45 * z), { sx: 1 + sq, sy: 1 - sq, rot: go * (i % 2 ? -.9 : .9) }); eyes(x, X, Y - 190 * S * (1 - sq), 340 * S, go ? (i % 2 ? -1 : 1) : 0, lay > 0 ? 1 : 0); if (p0 < 1) burst(x, 360, base - 90, p0, { n: 16, r: 420, c: ['#fffaf0', k.K[i]], size: 26, seed: b.k });
    } else { // A が産んだ特大のたまごに、4つの単語。割れると、小さな P が出てくる
      const g = back(seg(fin, .04, .3)), sh = Math.sin(fin * 160) * 12 * seg(fin, .5, .68) * (1 - seg(fin, .68, .7)), o = seg(fin, .7, .95); if (fin < .7) { const lift = fin < .3 ? 1 - g : 0; shell(x, 360 + sh, 560 + lift * 380, 860 * Math.max(.2, g), '#fffaf0', '#f1e2c4', seg(fin, .5, .69)); k.T.forEach((w, j) => { const z = back(seg(fin, .2 + j * .06, .36 + j * .06)); if (z > .02) word(x, w, 360 + sh, 390 + j * 130, 560 - Math.abs(j - 1.7) * 26, 128, { face: k.K[j], d: .09, z }); }); const up = into(seg(fin, 0, .28)); if (up < 1) big(x, k, 3, 360, 590 - up * 900, 610, {}); }
      else { for (const d of [1, -1]) shell(x, 360, 560 + (d > 0 ? -out(o) * 1200 : into(o) * 1300), 860, '#fffaf0', '#f1e2c4', 1, d); burst(x, 360, 560, seg(fin, .69, .96), { n: 26, r: 620, c: [...k.K, '#fff'], size: 34, seed: 9 }); const z = back(seg(fin, .7, .92)); big(x, k, 0, 360, 590, 470 * z); eyes(x, 360, 590 - 190 * z, 340 * z); }
    }
    nest(1); if (fin < 0) say(x, b, k, 1110); else if (fin > .84) say(x, { ...b, i: 0, s: (fin - .84) * 3, len: .5 }, k, 1110);
  }

  /* ===== 23. 大砲リレー ===== */
  const GUN = COR.map(([a, c]) => [360 + a * 205, 600 + c * 390]);
  function cannon(x, X, Y, r, rot, c, kick) {
    x.save(); x.translate(X, Y); x.rotate(rot); x.translate(-kick * 40, 0); box(x, -r * .9, -r * .66, r * 2.1, r * 1.32, r * .5, '#2a2a38', 10); box(x, r * .92, -r * .78, r * .36, r * 1.56, r * .12, c, 10); box(x, -r * .1, -r * .68, r * .26, r * 1.36, 6, c, 8); x.fillStyle = '#ffffff30'; x.fillRect(-r * .6, -r * .48, r * 1.4, r * .16); x.restore();
    dot(x, X, Y, r * .62, INK); dot(x, X, Y, r * .54, '#fff'); dot(x, X, Y, r * .46, c);
  }
  function relayGun(x, b, k) {
    const i = b.i, n = (i + 1) % 4, fin = b.fin, hold = [.56, .5, .42][b.lap], go = fin < 0 ? seg(b.f, hold, 1) : 0, p0 = land(b), bg = tone(k.K[(i + 2) % 4], '#ffffff', .1);
    fill(x, bg); for (let j = 0; j < 16; j++) if (j % 2) poly(x, [[360, 600], [360 + Math.cos(j / 16 * TAU + b.t * TAU / 8) * 1500, 600 + Math.sin(j / 16 * TAU + b.t * TAU / 8) * 1500], [360 + Math.cos((j + 1) / 16 * TAU + b.t * TAU / 8) * 1500, 600 + Math.sin((j + 1) / 16 * TAU + b.t * TAU / 8) * 1500]], tone(bg, INK, .16));
    const quake = b.k && b.s < .16 ? 10 * (1 - b.s / .16) : 0; x.save(); x.translate(Math.sin(b.t * 170) * quake, Math.cos(b.t * 150) * quake);
    for (let j = 0; j < 4; j++) { // 通った道が、周ごとに太くなって輪になる
      const seen = Math.floor((b.k - j + 3) / 4), A = GUN[j], B = GUN[(j + 1) % 4]; if (fin < 0 && seen > 0) for (let q = 1; q < 9; q++) { const m = quad(A, [360 + ((A[0] + B[0]) / 2 - 360) * 1.75, 600 + ((A[1] + B[1]) / 2 - 600) * 1.45], B, q / 9); dot(x, m[0], m[1], 5 + seen * 5, '#ffffffb0'); }
    }
    const up = fin < 0 ? 0 : seg(fin, .04, .3), down = fin < 0 ? 0 : seg(fin, .74, .95);
    GUN.forEach(([X, Y], j) => { const T = GUN[(j + 1) % 4], a = Math.atan2(T[1] - Y, T[0] - X), hot = j === i && fin < 0, wind = hot ? seg(b.f, hold - .22, hold) : 0, kick = hot && go > 0 ? 1 - seg(go, 0, .5) : 0, aim = fin >= 0 ? mix(a, -Math.PI / 2 + (j === 0 || j === 3 ? .25 : -.25), seg(fin, .02, .1) * (1 - seg(fin, .8, .95))) : a, fire = fin >= 0 ? seg(fin, .32 + j * .06, .5 + j * .06) : 0;
      cannon(x, X, Y, 118 * (1 + .16 * wind) * (j === i ? .92 + .08 * boing(p0) : 1), aim, k.K[j], kick + (fire > 0 && fire < .5 ? 1 : 0)); if (hot && b.f < hold) { line(x, [[X - 60, Y - 70], [X - 82, Y - 112]], '#f2e6c9', 9); star(x, X - 82, Y - 116, 22 + 12 * Math.sin(b.t * 60), 7, '#ffd21f', 0, b.t * 20); }
      if (kick) { const m = [X + Math.cos(a) * 170, Y + Math.sin(a) * 170]; for (let q = 0; q < 7; q++) dot(x, m[0] + Math.cos(q * 2.2) * 70 * (1.4 - kick), m[1] + Math.sin(q * 2.2) * 70 * (1.4 - kick), 46 * kick, q % 2 ? '#fff' : '#d8d8e0'); }
      if (fire > 0 && fire < 1) { const d = j === 0 || j === 3 ? 1 : -1; for (let q = 0; q < 16; q++) { const v = 500 + rnd(q, j) * 700, th = -Math.PI / 2 + d * .25 + (rnd(q, j + 5) - .5) * .7; x.save(); x.translate(X + Math.cos(th) * v * fire, Y + Math.sin(th) * v * fire + 900 * fire * fire); x.rotate(q + fire * 12); x.fillStyle = [...k.K, '#fff'][q % 5]; x.fillRect(-14, -8, 28, 16); x.restore(); } }
      if (fin >= 0 || j !== i) big(x, k, j, X, Y, 96, { face: '#fff', lw: 26, dx: 0, dy: 0 });
    });
    if (fin < 0) {
      const A = GUN[i], B = GUN[n]; if (go <= 0) { const w = seg(b.f, hold - .22, hold); big(x, k, i, A[0], A[1], 260 * (.55 + .45 * boing(p0)) * (1 - w * .45), { line: '#fff', lw: 58 }); }
      else { const m = quad(A, [360 + ((A[0] + B[0]) / 2 - 360) * 1.75, 600 + ((A[1] + B[1]) / 2 - 600) * 1.45], B, go), turn = go * TAU, flip = Math.cos(go * Math.PI), z = 260 + 190 * Math.sin(go * Math.PI); big(x, k, go < .5 ? i : n, m[0], m[1], z, { sx: Math.max(.08, Math.abs(flip)), rot: Math.sin(turn) * .3, line: '#fff', lw: 58 }); }
      word(x, k.T[i], 360, 600, 640, 180, { d: .12, move: hop(b), rot: -.05 });
    } else { // 真上へ撃ち上げ、4門がいっせいに祝砲。落ちてきて P に戻る
      if (up < 1) { const z = 260 + out(up) * 900; big(x, k, 3, mix(GUN[3][0], 360, out(up)), mix(GUN[3][1], -700, into(up)), z, { rot: up * 5 }); }
      k.T.forEach((w, j) => { const z = back(seg(fin, .2 + j * .08, .4 + j * .08)) * (1 - seg(fin, .74, .84)); if (z > .02) word(x, w, 360, 415 + j * 124, 420, 116, { face: '#fff', d: .1, z }); });
      if (down > 0) big(x, k, 0, mix(420, GUN[0][0], down), mix(-500, GUN[0][1], down * down), mix(700, 260, down), { rot: (1 - down) * -4, line: '#fff', lw: 58 }); if (fin > .88) word(x, k.T[0], 360, 600, 640, 180, { d: .12, rot: -.05, z: back(seg(fin, .88, 1)) });
    }
    x.restore();
    if (b.k && fin < 0) burst(x, ...GUN[i], p0, { n: 12, r: 240, line: 1, size: 18, c: ['#fff'], seed: b.k });
    if (fin < 0) { const Y = 1205; for (let j = 0; j < 12; j++) { const on = j <= b.k; star(x, 96 + (j % 12) * 48, Y, on ? 25 : 12, 5, on ? k.K[j % 4] : '#00000030', on ? 6 : 0); } }
  }

  /* ===== 24. だるま落とし ===== */
  function daruma(x, b, k) {
    const i = b.i, fin = b.fin, bw = 540, bh = 168, floor = 1090, hold = [.55, .48, .4][b.lap], hit = fin < 0 ? seg(b.f, hold, 1) : 0, fly = ez(seg(hit, .04, .96)), p0 = land(b, .4), y0 = j => floor - bh / 2 - j * bh, spin = fin < 0 ? 0 : seg(fin, .3, .72), lift = fin < 0 ? 0 : Math.sin(seg(fin, .12, .84) * Math.PI);
    fill(x, '#ffe9c4'); x.fillStyle = '#f6cf8f'; for (let j = 0; j < 7; j += 2) x.fillRect(j * 103, -60, 103, 1300); star(x, 360, 520, 640, 16, tone(k.K[(i + 1) % 4], '#ffffff', .35), 0, b.t * TAU / 8 / 2, .8); x.fillStyle = '#a5672e'; x.fillRect(-60, floor, 840, 260); x.fillStyle = '#c98445'; x.fillRect(-60, floor, 840, 26);
    const block = (j, X, Y, rot = 0, sx = 1, sy = 1) => { x.save(); x.translate(X, Y); x.rotate(rot); x.scale(sx, sy); box(x, -bw / 2 + 12, -bh / 2 + 14, bw, bh - 6, 44, tone(k.K[j], INK, .45), 0); box(x, -bw / 2, -bh / 2 + 3, bw, bh - 6, 44, k.K[j], 10); x.fillStyle = '#ffffff40'; x.fillRect(-bw / 2 + 40, -bh / 2 + 16, bw - 80, 14); glyph(x, j, -bw / 2 + 92, 0, 126, { face: '#fff', dx: 28, dy: 34 }); word(x, k.T[j], 78, 0, 350, 104, { d: .08 }); x.restore(); };
    const drop = into(seg(hit, .3, .62)), sway = Math.sin(b.t * 9) * [.004, .01, .02][b.lap] * (fin < 0 ? 1 : 0), jig = p0 < 1 ? Math.sin(p0 * 20) * 9 * (1 - p0) : 0;
    for (let m = 3; m >= 0; m--) {
      const j = (i + m) % 4; if (fin >= 0) { const q = spin * TAU * (m % 2 ? 1 : -1); block(j, 360 + Math.sin(spin * Math.PI) * (m % 2 ? 40 : -40), y0(m) - lift * (150 + m * 130), ez(spin) * (m % 2 ? 1 : -1) * TAU); continue; }
      if (m === 0 && hit > 0) { // 右から打たれ、左から上へ回って、いちばん上へ積まれる
        const m2 = fly < .5 ? quad([360, y0(0)], [-330, y0(0)], [-60, 520], fly * 2) : quad([-60, 520], [100, -60], [360, y0(3) - 24 * (1 - fly)], fly * 2 - 1); block(j, m2[0], m2[1], -fly * TAU); continue; }
      block(j, 360 + jig * m * .5 + sway * m * 400, y0(m) + (m ? drop * bh : 0), jig * .002 * m, 1, 1 - (p0 < .3 ? .05 : 0));
    }
    // だるま
    const hop = fin < 0 ? 0 : lift * 560, dy = y0(3) - bh / 2 - 92 + drop * bh - (hit > .7 ? into(seg(hit, .7, 1)) * bh : 0) - hop, up = fin < 0 && hit > .55 ? Math.sin(seg(hit, .55, 1) * Math.PI) * 170 : 0;
    x.save(); x.translate(360 + jig * 2, dy - up); x.rotate(sway * 6 + jig * .01 + ez(spin) * TAU); dot(x, 0, 0, 104, INK); dot(x, 0, 0, 95, '#e0242f'); oval(x, 0, 6, 64, 54, '#ffe3c2', 7); for (const d of [-1, 1]) { dot(x, d * 27, -2, 19, '#fff'); x.lineWidth = 5; x.strokeStyle = INK; x.beginPath(); x.arc(d * 27, -2, 19, 0, TAU); x.stroke(); dot(x, d * 27 + (hit > 0 ? 6 : 0), hit > 0 ? 5 : -2, 9, INK); line(x, [[d * 12, -32], [d * 46, -38 - (hit > 0 ? 8 : 0)]], INK, 10); } oval(x, 0, 38, hit > 0 || lift > .1 ? 12 : 16, hit > 0 || lift > .1 ? 14 : 4, '#8b1220', 0); x.restore();
    // 木づち
    const sw = fin < 0 ? (b.f < hold ? mix(1.46, 1.62, seg(b.f, hold - .2, hold)) : mix(1.62, -.12, out(seg(hit, 0, .1))) + ez(seg(hit, .3, .8)) * 1.58) : 1.46; x.save(); x.translate(790, floor - 120); x.rotate(sw); box(x, -330, -16, 420, 32, 14, '#d79a52', 9); box(x, -420, -84, 124, 168, 24, '#8a4f22', 10); x.fillStyle = '#ffffff30'; x.fillRect(-404, -66, 20, 130); x.restore();
    if (hit > 0 && hit < .4) star(x, 610, y0(0), 130 * (1 - hit * 2), 9, '#fff', 9, 0, .5); if (fin > .84) burst(x, 360, floor, seg(fin, .84, 1), { n: 14, r: 300, line: 1, size: 18, c: ['#fff'] });
  }

  /* ===== 25. お手玉の名人 ===== */
  function juggle(x, b, k) {
    const i = b.i, fin = b.fin, v = fin < 0 ? b.k + ez(seg(b.f, .42, 1)) : 12, hi = [0, 50, 80][b.lap], toss = fin < 0 ? 0 : seg(fin, .06, .32), fall = fin < 0 ? 0 : seg(fin, .66, .96), rx = 236, ry = 262 + hi, cy = 500 + hi * .62;
    fill(x, k.K[(i + 1) % 4]); const a0 = b.t * TAU / 8; for (let j = 0; j < 12; j++) if (j % 2) poly(x, [[360, 330], ...[j, j + 1].map(q => [360 + Math.cos(q / 12 * TAU + a0) * 1500, 330 + Math.sin(q / 12 * TAU + a0) * 1500])], '#fff6e0'); oval(x, 360, 1210, 620, 210, '#7a2136', 0); oval(x, 360, 1190, 560, 170, '#f2b63d', 10);
    const look = fin < 0 ? 0 : 1; // 顔
    const X = 360, Y = 930; for (const d of [-1, 1]) { dot(x, X + d * 128, Y - 30, 62, INK); dot(x, X + d * 128, Y - 30, 54, k.K[(i + 2) % 4]); dot(x, X + d * 150, Y + 20, 48, INK); dot(x, X + d * 150, Y + 20, 41, k.K[(i + 2) % 4]); } dot(x, X, Y, 132, INK); dot(x, X, Y, 122, '#fff3e6'); const ga = -Math.PI / 2; for (const d of [-1, 1]) { oval(x, X + d * 48, Y - 40, 32, 42, '#fff', 7); dot(x, X + d * 48 + (fin < 0 ? Math.sin(v * TAU / 4) * 8 : 0), Y - 58, 14, INK); } dot(x, X, Y - 2, 32, INK); dot(x, X, Y - 2, 26, '#e6233a'); x.fillStyle = '#b3152b'; x.strokeStyle = INK; x.lineWidth = 7; x.beginPath(); if (fin > .3 && fin < .66) x.ellipse(X, Y + 66, 20, 24, 0, 0, TAU); else x.arc(X, Y + 34, 62, .2, Math.PI - .2); x.closePath(); x.fill(); x.stroke(); poly(x, [[X - 70, Y - 118], [X + 70, Y - 118], [X + 12, Y - 232]].map(([p, q]) => [p, q + 10]), k.K[i], 10);
    const hand = d => { const w = Math.sin(v * TAU / 2 + (d > 0 ? 0 : Math.PI)) * 22, hx = 360 + d * 246, hy = 900 + w - (fin > .02 && fin < .12 ? 60 : 0) + (fall > .8 ? 20 * Math.sin(fall * 30) * (1 - fall) : 0); line(x, [[360 + d * 90, 1090], [360 + d * 210, 1070], [hx, hy + 30]], INK, 62); line(x, [[360 + d * 90, 1090], [360 + d * 210, 1070], [hx, hy + 30]], k.K[(i + 3) % 4], 44); oval(x, hx, hy, 74, 46, '#fff', 9); for (const q of [-1, 0, 1]) oval(x, hx + q * 40, hy - 30, 17, 28, '#fff', 8, q * .3); };
    const spot = j => { const a = -Math.PI / 2 + (j - v) * TAU / 4; return [360 + Math.cos(a) * rx, cy + Math.sin(a) * (Math.sin(a) > 0 ? 165 : ry), -Math.sin(a)]; };
    [0, 1, 2, 3].map(j => [j, ...spot(j)]).sort((p, q) => p[3] - q[3]).forEach(([j, px, py, top]) => { let z = mix(190, 330, seg(top, -.4, 1)), rot = (v * .5 % 1) * 0 + Math.sin(v * TAU / 4 + j) * .25 * (b.lap + 1) * .5; if (fin >= 0) { if (toss > j * .12) py -= into(seg(toss, j * .1, .6 + j * .1)) * 1500 * (1 - 0); if (fall > 0) { const q = seg(fall, ((4 - j) % 4) * .1, .7 + ((4 - j) % 4) * .1); py = mix(-700, spot(j)[1], q < 1 ? q * q : 1); } else if (toss >= 1) return; }
      if (b.lap === 2 && fin < 0) for (let q = 3; q > 0; q--) { const a = -Math.PI / 2 + (j - v + q * .09) * TAU / 4; x.globalAlpha = .3 / q + .08; dot(x, 360 + Math.cos(a) * rx, cy + Math.sin(a) * (Math.sin(a) > 0 ? 165 : ry), z * .42, q % 2 ? '#ffb01f' : '#ff5a1f'); x.globalAlpha = 1; }
      big(x, k, j, px, py, z, { rot, line: '#fff', lw: 54 }); big(x, k, j, px, py, z, { rot, dx: 0, dy: 0, lw: 30 }); });
    hand(-1); hand(1);
    if (fin < 0) say(x, b, k, 1165, { size: 170 }); else { k.T.forEach((w, j) => { const z = back(seg(fin, .22 + j * .07, .4 + j * .07)) * (1 - seg(fin, .68, .78)); if (z > .02) word(x, w, 360, 190 + j * 142, 600, 130, { d: .1, z, face: '#fff' }); }); if (fin > .84) say(x, { ...b, i: 0, s: (fin - .84) * 3, len: .5 }, k, 1165, { size: 170 }); }
  }

  /* ===== 26. 4コマ大乱闘 ===== */
  function comic(x, b, k) {
    const i = b.i, n = (i + 1) % 4, fin = b.fin, P = (i + 3) % 4, big1 = [.2, .27, .32][b.lap], foc = j => [j === 0 || j === 3 ? .5 + big1 : .5 - big1, j < 2 ? .5 + big1 * .8 : .5 - big1 * .8], hold = [.56, .5, .44][b.lap], pun = fin < 0 ? seg(b.f, hold, 1) : 0, p0 = land(b, .4), A = foc(b.k ? P : 0), B = foc(i), C = foc(n), m = ez(cl(p0 * 1.6)), g = [mix(A[0], B[0], m), mix(A[1], B[1], m)], f1 = fin < 0 ? 0 : ez(seg(fin, 0, .1)) * (1 - ez(seg(fin, .86, 1))), sx = mix(g[0], .5, f1), sy = mix(g[1], .5, f1), X = 24 + sx * 672, Y = 24 + sy * 1232, gap = 9;
    const cx0 = fin >= 0 ? 24 + mix(fin < .5 ? foc(3)[0] : .7, .5, f1) * 672 : X, cy0 = fin >= 0 ? 24 + mix(fin < .5 ? foc(3)[1] : .66, .5, f1) * 1232 : Y;
    fill(x, '#fff'); const R = j => { const l = j === 0 || j === 3, t = j < 2; return [l ? 24 : cx0 + gap, t ? 24 : cy0 + gap, l ? cx0 - 24 - gap : 696 - cx0 - gap, t ? cy0 - 24 - gap : 1256 - cy0 - gap]; };
    const mid = j => { const [a, c, w, h] = R(j); return [a + w / 2, c + h / 2, Math.min(w * .82, h * .56)]; };
    for (let j = 0; j < 4; j++) {
      const [a, c, w, h] = R(j); x.save(); x.beginPath(); x.rect(a, c, w, h); x.clip(); x.fillStyle = tone(k.K[j], '#ffffff', .55); x.fillRect(a, c, w, h); const [mx, my, s] = mid(j), on = fin < 0 ? j === i : fin > .86 && j === 0;
      if (on || fin >= 0 && fin <= .86) { x.fillStyle = '#ffffffc0'; for (let q = 0; q < 22; q++) { const t = q / 22 * TAU + (on ? Math.floor(b.t * 12) * .4 : 0); x.beginPath(); x.moveTo(mx + Math.cos(t) * s * .62, my + Math.sin(t) * s * .62); x.lineTo(mx + Math.cos(t - .06) * 1200, my + Math.sin(t - .06) * 1200); x.lineTo(mx + Math.cos(t + .06) * 1200, my + Math.sin(t + .06) * 1200); x.fill(); } } else { x.fillStyle = tone(k.K[j], '#ffffff', .25); for (let q = 0; q < 9; q++) for (let r = 0; r < 16; r++) { const e = 15 * (1 - r / 17); x.beginPath(); x.arc(a + q * 44 + (r % 2) * 22, c + h - r * 38, e, 0, TAU); x.fill(); } }
      x.restore(); x.lineWidth = 11; x.strokeStyle = INK; x.strokeRect(a, c, w, h);
    }
    const cloud = fin < 0 ? 0 : back(seg(fin, .16, .34)) * (1 - seg(fin, .7, .84));
    for (const j of [n, (i + 2) % 4, P, i]) { // いまの文字は、枠からはみ出す
      let [mx, my, s] = mid(j), on = fin < 0 ? j === i : fin > .86 && j === 0, hurt = on && b.k ? 1 - p0 : 0, lean = 0; const D = [[1, 0], [0, 1], [-1, 0], [0, -1]][j], F = [[0, -1], [1, 0], [0, 1], [-1, 0]][j]; if (on && fin < 0) { const w = seg(b.f, hold - .18, hold); mx -= D[0] * 36 * w * (1 - pun); my -= D[1] * 36 * w * (1 - pun); mx += F[0] * 60 * hurt; my += F[1] * 60 * hurt; lean = hurt * .5; } if (fin >= 0) { const q = ez(seg(fin, .04, .2)) * (1 - ez(seg(fin, .74, .9))); mx = mix(mx, 360, q); my = mix(my, 640, q); if (cloud > .9) continue; }
      s = Math.max(120, s) * (on ? 1.12 : 1); if (j === n && pun > .55) mx += Math.sin(b.t * 90) * 8;
      big(x, k, j, mx, my - s * .1, s, { rot: lean + (on ? .04 : 0), dx: 40, dy: 50 }); eyes(x, mx, my - s * .48, s * .9, D[0], D[1]); if (hurt > .3) for (const d of [-1, 1]) star(x, mx + d * s * .5, my - s * .6, 26, 5, '#ffe14d', 5, b.t * 9);
      if (fin < 0 || fin > .9) word(x, k.T[j], ...(([a, c, w, h]) => [a + w / 2, c + h - Math.min(80, h * .14), w - 26])(R(j)), 150, { d: .1, ...(on && fin < 0 ? { move: hop(b) } : {}) });
    }
    if (pun > 0 && pun < 1) { // ばねのついた手が、枠をつき破って次の文字へ
      const [ax, ay, s] = mid(i), [dx, dy] = mid(n), e = pun < .45 ? out(pun / .45) : 1 - into(seg(pun, .6, 1)) * .9, tx = mix(ax, dx, e * .8), ty = mix(ay, dy, e * .8), a = Math.atan2(dy - ay, dx - ax); const N = 9; line(x, Array.from({ length: N * 2 + 1 }, (_, q) => { const f = q / (N * 2), o = q % 2 ? 24 : -24; return [mix(ax, tx, f) - Math.sin(a) * o, mix(ay, ty, f) + Math.cos(a) * o]; }), INK, 18); line(x, Array.from({ length: N * 2 + 1 }, (_, q) => { const f = q / (N * 2), o = q % 2 ? 24 : -24; return [mix(ax, tx, f) - Math.sin(a) * o, mix(ay, ty, f) + Math.cos(a) * o]; }), '#dfe4ee', 9);
      x.save(); x.translate(tx, ty); x.rotate(a); box(x, -50, -62, 128, 124, 50, '#e6233a', 11); box(x, -22, -86, 66, 46, 22, '#e6233a', 10); box(x, -78, -48, 40, 96, 12, '#fff', 9); x.restore(); if (pun > .4) star(x, mix(ax, dx, .92), mix(ay, dy, .92), 150 * boing(seg(pun, .4, .8)), 11, '#ffe14d', 11, .2, .58);
    }
    if (cloud > .02) { for (let q = 0; q < 11; q++) { const a = q / 11 * TAU + b.t * 5; dot(x, 360 + Math.cos(a) * 210 * cloud, 560 + Math.sin(a) * 230 * cloud, 128 * cloud + 9, INK); } for (let q = 0; q < 11; q++) { const a = q / 11 * TAU + b.t * 5; dot(x, 360 + Math.cos(a) * 210 * cloud, 560 + Math.sin(a) * 230 * cloud, 128 * cloud, '#f1ede4'); } dot(x, 360, 560, 250 * cloud, '#f1ede4'); for (let q = 0; q < 4; q++) { const a = -b.t * 9 + q * TAU / 4; big(x, k, q, 360 + Math.cos(a) * 300 * cloud, 560 + Math.sin(a) * 320 * cloud, 190 * cloud, { rot: b.t * 7 + q }); } k.T.forEach((w, j) => word(x, w, 360, 380 + j * 122, 430, 112, { face: k.K[j], d: .1, z: Math.max(.01, cloud) })); }
  }

  /* ===== 27. 花火の連鎖 ===== */
  let PT = null; // 文字の形にならんだ火花の置き場所
  const points = () => { if (PT) return PT; const c = document.createElement('canvas').getContext('2d'); return PT = SHAPE.map(p => { const a = []; for (let y = -480; y <= 480; y += 52) for (let q = -480 + (y / 52 % 2 ? 26 : 0); q <= 480; q += 52) if (c.isPointInPath(p, q, y)) a.push([q, y]); return a; }); };
  function fireworks(x, b, k) {
    const i = b.i, n = (i + 1) % 4, fin = b.fin, big0 = [1, 1.1, 1.22][b.lap], pre = .22;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#080a24'); g.addColorStop(.7, tone(k.K[i], '#080a24', .62)); g.addColorStop(1, '#15122e'); x.fillStyle = g; x.fillRect(-60, -60, 840, 1400); for (let j = 0; j < 60; j++) dot(x, rnd(j, 1) * W, rnd(j, 2) * 800, 1.5 + rnd(j, 3) * 2.5, '#ffffff80');
    const flower = (j, X, Y, s, age, seed, life = 1) => { // age：0で開き、1で消える
      if (age <= 0 || age >= 1) return; const p = Math.min(1, age / .16), e = p < 1 ? back(p) : 1, drop = into(seg(age, .62, 1)), al = 1 - seg(age, .72, 1), c = k.K[j]; x.globalAlpha = al; const halo = x.createRadialGradient(X, Y, 0, X, Y, s * .9); halo.addColorStop(0, tone(c, '#ffffff', .5) + '70'); halo.addColorStop(1, c + '00'); x.fillStyle = halo; x.fillRect(X - s, Y - s, s * 2, s * 2);
      for (let q = 0; q < 26; q++) { const a = q / 26 * TAU, r = s * (.62 + rnd(q, seed) * .16) * e; line(x, [[X + Math.cos(a) * r * .84, Y + Math.sin(a) * r * .84 + drop * 120], [X + Math.cos(a) * r, Y + Math.sin(a) * r + drop * 170]], q % 2 ? '#ffe9a8' : c, s * .016); }
      if (s > 300) glyph(x, j, X, Y + drop * 40, s * e, { face: tone(c, INK, .25), line: k.edge[j] || '#ffffff', lw: 30, dx: k.side[j] ? 34 : 0, dy: k.side[j] ? 40 : 0 }); points()[j].forEach(([a, d], q) => { const tw = .8 + .5 * Math.sin(b.t * 30 + q * 2.4); dot(x, X + a * s / 1000 * e + (rnd(q, seed) - .5) * drop * 160, Y + d * s / 1000 * e + drop * (140 + rnd(q, 4) * 260), s * .0165 * tw, q % 3 ? tone(c, '#ffffff', .55) : '#ffffff'); }); x.globalAlpha = 1; };
    const rocket = (X, p, c, y1 = 430) => { if (p <= 0 || p >= 1) return; const Y = mix(1010, y1, out(p)); for (let j = 0; j < 12; j++) { const q = p - j * .03; if (q > 0) dot(x, X + Math.sin(q * 26) * 9, mix(1010, y1, out(q)), 12 * (1 - j / 12), j ? '#ffcf5a' : '#fff'); } };
    if (fin < 0) {
      const a = (b.s + pre) / (b.len + pre + [.12, .1, .05][b.lap]); for (let j = 0; j < b.lap * 4; j++) flower((i + j) % 4, 90 + (j * 197 + b.k * 131) % 560, 130 + (j * 263 + b.k * 71) % 640, 170 + j * 12, (a * 1.2 + j * .13) % 1, j);
      if (b.k) flower((i + 3) % 4, 360, 430, 620 * big0, cl(.86 + a * .5), b.k - 1); flower(i, 360, 430, 620 * big0, cl(a, 0, .9), b.k); rocket(360 + (i % 2 ? 70 : -70) * (1 - seg(b.f, .5, 1)), seg(b.f, .5, 1), k.K[n]);
    } else { // 4発を輪に上げ、街じゅうの連発。最後の1発が P になる
      COR.forEach(([a, c], j) => flower(j, 360 + a * 172, 400 + c * 200, 330, seg(fin, .04 + j * .09, .86 + j * .02), j + 20)); for (let j = 0; j < 9; j++) flower(j % 4, 60 + j * 76, 140 + rnd(j, 8) * 560, 190, seg(fin, .3 + j * .03, .8), j + 40); rocket(360, seg(fin, .5, .78), k.K[0]); if (fin > .78) flower(0, 360, 430, 620, (fin - 1 + pre) / (1 + pre + .12), 0);
    }
    x.fillStyle = '#0a0918'; for (let j = 0; j < 13; j++) { const h = 60 + rnd(j, 12) * 150; x.fillRect(-20 + j * 60, 1010 - h, 62, h + 340); } for (let j = 0; j < 60; j++) if (rnd(j, 13) > .35) { x.fillStyle = tone(k.K[j % 4], '#ffe9a8', .6); x.fillRect(-10 + j % 13 * 60 + 8 + (j >> 2) % 3 * 15, 960 - (j * 37 % 90), 9, 12); } x.fillStyle = '#0a0918'; x.fillRect(-60, 1000, 840, 340); x.fillStyle = tone(k.K[i], '#0a0918', .5); for (let j = 0; j < 9; j++) x.fillRect(120 + rnd(j, Math.floor(b.t * 8) % 5) * 160, 1020 + j * 28, 200 + rnd(j, 3) * 200, 6);
    if (fin < 0) say(x, b, k, 1125, { face: '#fff', side: tone(k.K[i], INK, .3) }); else { words4(x, k, seg(fin, .08, .6), 1060, { gap: 128, face: j => tone(k.K[j], '#ffffff', .35), gone: seg(fin, .74, .86) }); if (fin > .84) say(x, { ...b, i: 0, s: (fin - .84) * 3, len: .5 }, k, 1125, { side: tone(k.K[0], INK, .3) }); }
  }

  /* ===== 28. ふくらむ風船 ===== */
  function balloon(x, k, j, X, Y, s, o = {}) { big(x, k, j, X, Y, s, { dx: 22, dy: 28, lw: 60, line: k.edge[j] || tone(k.K[j], INK, .5), over: () => { x.save(); x.clip(SHAPE[j]); x.lineCap = 'round'; x.strokeStyle = '#ffffffa0'; x.lineWidth = 46; x.beginPath(); x.moveTo(-330, -190); x.quadraticCurveTo(-320, -310, -190, -318); x.stroke(); dot(x, -330, -96, 25, '#ffffffa0'); x.fillStyle = tone(k.K[j], INK, .5) + '38'; x.fillRect(-520, 230, 1040, 300); x.restore(); }, ...o }); }
  function inflate(x, b, k) {
    const i = b.i, n = (i + 1) % 4, fin = b.fin, top = [600, 760, 980][b.lap], cy = 500, bg = tone(k.K[(i + 2) % 4], '#ffffff', .55); fill(x, bg); dots(x, '#ffffff70', 120, 16, 0, -b.t * 120 % 120);
    x.fillStyle = '#ffffff'; x.fillRect(-60, 930, 840, 420); x.fillStyle = tone(k.K[(i + 2) % 4], '#ffffff', .2); x.fillRect(-60, 930, 840, 18);
    const pumps = fin < 0 ? 3 : 0, f = fin < 0 ? b.f : 0, st = seg(f, .06, .84) * pumps, ph = st % 1, push = pumps ? Math.sin(ph * Math.PI) : 0, grow = fin < 0 ? (Math.floor(st) + ez(cl(ph * 1.6))) / 3 : 0;
    // 空気入れ
    const px = 596, py = 980 + (fin < 0 ? 0 : 520 * ez(seg(fin, 0, .08)) * (1 - ez(seg(fin, .86, .98)))); line(x, [[px, py - 20], [px + 40, py - 80], [430, py - 20], [362, cy + 262 + (py - 980)]], INK, 26); line(x, [[px, py - 20], [px + 40, py - 80], [430, py - 20], [362, cy + 262 + (py - 980)]], '#5a5a70', 12); box(x, px - 44, py - 150, 88, 190, 14, k.K[i], 10); box(x, px - 12, py - 260 + push * 90, 24, 130, 4, '#c9d0dc', 8); box(x, px - 74, py - 280 + push * 90, 148, 34, 16, INK); box(x, px - 78, py + 30, 156, 26, 10, INK);
    if (fin < 0) {
      const p0 = land(b, .4), q = seg(f, .84, .985), sh = q * 14, s = b.k ? mix(330, top, grow) * (.5 + .5 * back(p0)) : mix(330, top, grow); if (f < .985) balloon(x, k, i, 360 + Math.sin(b.t * 140) * sh, cy + Math.cos(b.t * 120) * sh * .6, s * (1 + .03 * push), { sx: 1 + q * .05, sy: 1 + q * .03 });
      if (b.k && p0 < 1) { star(x, 360, cy, 520 * out(p0), 14, null, 26 * (1 - p0), 0, .6); for (let j = 0; j < 14; j++) { const a = j / 14 * TAU + rnd(j, b.k), r = (180 + rnd(j, 2) * 420) * out(p0); x.save(); x.translate(360 + Math.cos(a) * r, cy + Math.sin(a) * r + p0 * p0 * 340); x.rotate(j + p0 * 9); x.scale(1 - p0 * .6, 1 - p0 * .6); poly(x, [[-44, -14], [30, -30], [46, 16], [-10, 34]], k.K[(i + 3) % 4], 7); x.restore(); } }
      say(x, b, k, 1130);
    } else { // 4つの風船が輪になって空へ。P だけが、しぼんで戻ってくる
      const up = back(seg(fin, .02, .3)), away = into(seg(fin, .66, .9)); COR.forEach(([a, c], j) => { const q = back(seg(fin, .02 + j * .06, .24 + j * .06)); if (q <= .01) return; const sw = Math.sin(b.t * 5 + j) * 12, X = 360 + a * 178 + sw, home = j === 0 ? ez(seg(fin, .66, .94)) : 0, Y = 640 + c * 290 - 90 - (j ? away * 1500 : 0), z = 280 * q; if (j) line(x, [[X, Y + 110], [X + 14, Y + 200], [X - 6, Y + 290]], INK, 5); balloon(x, k, j, mix(X, 360, home), mix(Y, cy, home), mix(z, 330, home)); if (home < .3) word(x, k.T[j], X, Y + 215 - (j ? 0 : 0), 318, 98, { d: .1, z: q * (1 - home * 3), face: k.K[j] }); });
      if (fin > .84) say(x, { ...b, i: 0, s: (fin - .84) * 3, len: .5 }, k, 1130);
    }
  }

  /* ===== 29. びっくり箱 ===== */
  function jack(x, b, k) {
    const fin = b.fin, i = b.i, n = (i + 1) % 4, step = 560, go = fin < 0 ? ez(seg(b.f, .66, 1)) : 0, cam = (fin < 0 ? b.k + go : 12) * step, floor = 1010, bs = 330, tall = fin < 0 ? [280, 300, 320][b.lap] : 280;
    fill(x, tone(k.K[(i + 1) % 4], '#ffffff', .5)); for (let c = -1; c < 6; c++) { x.fillStyle = tone(k.K[(i + 1) % 4], '#ffffff', .68); x.fillRect(c * 180 - cam * .5 % 180, -60, 90, 1100); } x.fillStyle = '#5b3a7a'; x.fillRect(-60, floor, 840, 340); x.fillStyle = '#7a52a0'; for (let c = -1; c < 7; c++) x.fillRect(c * 150 - cam % 150, floor, 75, 340);
    const crate = (m, X, open, press, z = 1) => { const j = (m % 4 + 4) % 4, s = bs * z, y = floor - s * (1 - press * .16); x.save(); x.translate(X, 0);
      if (open > 0) { const h = tall * z * (open > 1 ? 1 + (open - 1) * .35 : open); const N = 7; for (const [c, w] of [[INK, 30], ['#e8ecf4', 16]]) line(x, Array.from({ length: N * 2 + 1 }, (_, q) => [(q % 2 ? 1 : -1) * 74 * z, y - h * q / (N * 2)]), c, w * z); const sway = Math.sin(b.t * 16) * 14 * open; big(x, k, j, sway, y - h - 90 * z, 420 * z * Math.min(1, open), { rot: sway * .006 }); eyes(x, sway, y - h - 290 * z, 330 * z * Math.min(1, open), 1, go > 0 ? 1 : 0); }
      box(x, -s / 2 + 12, y + 12, s, floor - y, 14, INK); box(x, -s / 2, y, s, floor - y, 14, k.K[(j + 2) % 4], 11); x.fillStyle = '#ffffff50'; for (const d of [-1, 1]) for (const e of [0, 1]) star(x, d * s * .33, y + (floor - y) * (.2 + e * .6), 22 * z, 5, '#fff'); glyph(x, j, 0, y + (floor - y) / 2, 200 * z, { face: '#fff', dx: 30, dy: 36 });
      const lid = open > 0 ? -2.1 * Math.min(1, open * 1.6) : 0; x.save(); x.translate(-s / 2, y); x.rotate(lid); box(x, 0, -34 * z, s, 38 * z, 10, k.K[(j + 1) % 4], 10); x.restore();
      x.save(); x.translate(s / 2 + 8, y + (floor - y) * .55); x.rotate((open > 0 ? 0 : b.t * 9)); line(x, [[0, 0], [54 * z, 0], [54 * z, 30 * z]], INK, 18 * z); dot(x, 54 * z, 42 * z, 20 * z, k.K[j]); x.restore(); x.restore(); };
    if (fin < 0) {
      const p0 = b.k ? boing(land(b, .6)) : 1; for (const m of [b.k - 1, b.k + 1, b.k]) { const X = 360 + m * step - cam, me = m === b.k; crate(m, X, me ? p0 : m < b.k && m >= 0 ? 1 - seg(b.s, 0, .1) * .0 : 0, me && b.k ? 1 - land(b, .2) : m > b.k ? seg(b.f, .86, 1) : 0); }
      if (b.k && b.s < .4) burst(x, 360, floor - bs, b.s / .4, { n: 18, r: 520, c: [...k.K, '#fff'], size: 24, seed: b.k });
      say(x, b, k, 1135);
    } else { // ひとつの大きな箱から、4つがいっせいに飛び出す
      const z = 1 + .55 * ez(seg(fin, .02, .16)) * (1 - ez(seg(fin, .78, .92))), pop = back(seg(fin, .2, .38)) * (1 - ez(seg(fin, .68, .8))); if (fin < .2) crate(3, 360, 1 - ez(seg(fin, 0, .1)), 0, z); else if (fin > .8) crate(0, 360, back(seg(fin, .86, 1)), 0, z); else { [1.5, .5, -.5, -1.5].forEach((q, r) => { const j = [2, 1, 0, 3][r]; if (pop <= .02) return; const a = [-1.28, -.42, .42, 1.28][[0, 1, 2, 3][r]] * -.62, h = (r % 3 ? 600 : 470) * pop, X = 360 + Math.sin(a) * h * .72, Y = floor - 420 - Math.cos(a) * h * .72; line(x, [[360, floor - 420], [(360 + X) / 2 + 20, (floor - 420 + Y) / 2], [X, Y]], INK, 34); line(x, [[360, floor - 420], [(360 + X) / 2 + 20, (floor - 420 + Y) / 2], [X, Y]], '#e8ecf4', 18); big(x, k, [0, 1, 2, 3][r], 360 + [-215, -76, 76, 215][r], Y - 40, 230 * pop, { rot: [-.2, -.07, .07, .2][r] }); }); crate(0, 360, 0, 1 - pop, z); if (pop > .1) burst(x, 360, floor - 470, seg(fin, .2, .6), { n: 26, r: 640, c: [...k.K, '#fff'], size: 30 }); }
      words4(x, k, seg(fin, .24, .7), 1080, { gap: 118, gone: seg(fin, .72, .84) }); if (fin > .86) say(x, { ...b, i: 0, s: (fin - .86) * 3, len: .4 }, k, 1135);
    }
  }

  /* ===== 30. 水のめぐり ===== */
  function water(x, b, k) {
    const i = b.i, n = (i + 1) % 4, fin = b.fin, u = U(b), p0 = land(b, .5), go = fin < 0 ? ez(seg(b.f, [.6, .52, .45][b.lap], 1)) : 0, lv = [980, 900, 820][b.lap] - 40 * (b.k % 4) / 4, C = [[360, 215], [600, 560], [360, 905], [120, 560]], SKY = [['#7fd4ff', '#e6f8ff'], ['#4a5f8f', '#9db4d8'], ['#33b5d9', '#c9f5e6'], ['#ffb25e', '#fff0c2']];
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, SKY[i][0]); g.addColorStop(1, SKY[i][1]); x.fillStyle = g; x.fillRect(-60, -60, 840, 1400);
    rays(x, 110, 170, '#ffffff30', 10, b.t * TAU / 8); dot(x, 110, 170, 92, '#fff3b0'); dot(x, 110, 170, 74, i === 3 ? '#ff9b2f' : '#ffd84a');
    x.fillStyle = '#4c9a56'; x.beginPath(); x.moveTo(-60, 800); x.lineTo(150, 560); x.lineTo(330, 800); x.lineTo(520, 610); x.lineTo(780, 860); x.lineTo(780, 1340); x.lineTo(-60, 1340); x.fill(); x.fillStyle = '#ffffff'; poly(x, [[150, 560], [105, 612], [150, 640], [192, 606]], '#fff');
    if (i === 1 && fin < 0 || fin > .1 && fin < .4) { for (let j = 0; j < 46; j++) { const q = (rnd(j, 1) + b.t * 2) % 1; line(x, [[rnd(j, 2) * 760, q * 1000], [rnd(j, 2) * 760 - 9, q * 1000 + 46]], '#ffffffa0', 6); } }
    const wave = (y, c, sp, h) => { x.fillStyle = c; x.beginPath(); x.moveTo(-60, 1340); for (let X = -60; X <= 780; X += 30) x.lineTo(X, y + Math.sin(X / 70 + b.t * TAU * sp / 8) * h); x.lineTo(780, 1340); x.fill(); };
    wave(lv, '#1f7fc9', 8, 16); wave(lv + 46, '#2f9be6', -8, 20); if (i === 3 && fin < 0) for (let j = 0; j < 7; j++) { const q = (rnd(j, 4) + b.t) % 1; x.globalAlpha = 1 - q; dot(x, 60 + j * 100 + Math.sin(q * 9) * 20, lv - q * 520, 24 + q * 40, '#ffffff90'); x.globalAlpha = 1; }
    // 雲
    const cw = [1, 1.2, 1.4][b.lap]; for (const [a, c, r] of [[-150, 20, 70], [-70, -24, 92], [40, -34, 104], [140, 14, 76]]) dot(x, 430 + a * cw, 150 + c, r * cw * .8, i === 1 ? '#76839f' : '#fff');
    if (b.lap > 0 || fin >= 0) { const al = fin >= 0 ? 1 - seg(fin, .8, .95) : b.lap === 1 ? .55 : 1; x.globalAlpha = al; k.K.forEach((c, j) => { x.strokeStyle = c; x.lineWidth = 34; x.beginPath(); x.arc(360, 980, 520 - j * 34, Math.PI, TAU); x.stroke(); }); x.globalAlpha = 1; }
    // しずくが右回りにめぐり、着いた所で文字になる
    const M = [360, 545], way = v => { const a = -Math.PI / 2 + v / 4 * TAU; return [360 + Math.cos(a) * 270, 560 + Math.sin(a) * 385]; };
    if (fin < 0) {
      for (let j = 0; j < 4; j++) if (j !== i) { const [X, Y] = way(j); big(x, k, j, X, Y, 96, { dx: 26, dy: 32 }); }
      const z = b.k ? boing(p0) : 1, s = 400 * z * (1 - go), A = way(i); const [dx, dy] = way(b.k + go);
      if (s > 20) big(x, k, i, 360 - 8, 545, s, { sx: 1 + .03 * Math.sin(b.t * 9), sy: 1 - .03 * Math.sin(b.t * 9), line: '#fff', lw: 54 }), big(x, k, i, 352, 545, s, { dx: 0, dy: 0, sx: 1 + .03 * Math.sin(b.t * 9), sy: 1 - .03 * Math.sin(b.t * 9) });
      const dr = 62 + 16 * b.lap, an = -Math.PI / 2 + (b.k + go) / 4 * TAU; x.save(); x.translate(dx, dy); x.rotate(an + Math.PI + (go > 0 && go < 1 ? 0 : 0)); x.fillStyle = '#5cc4ff'; x.strokeStyle = INK; x.lineWidth = 9; x.beginPath(); x.moveTo(0, -dr * 1.7); x.bezierCurveTo(dr * .5, -dr * .9, dr, -dr * .3, dr, dr * .1); x.arc(0, dr * .1, dr, 0, Math.PI); x.bezierCurveTo(-dr, -dr * .3, -dr * .5, -dr * .9, 0, -dr * 1.7); x.fill(); x.stroke(); x.restore(); eyes(x, dx, dy, dr * 2.6, 0, 0); if (b.k) burst(x, dx, dy, p0, { n: 12, r: 200, c: ['#bfe8ff', '#fff'], size: 20, seed: b.k });
      say(x, b, k, 1120);
    } else {
      const v = 12 + 4 * ez(seg(fin, .02, .9)); for (let j = 0; j < 4; j++) { const [X, Y] = way(j), z = 1 - ez(seg(fin, .88, 1)) * (j === 0 ? 1 : 0); big(x, k, j, X, Y, (104 + 110 * Math.sin(seg(fin, .06, .84) * Math.PI)) * z + .01, { dx: 30, dy: 36 }); }
      k.T.forEach((w, j) => { const z = back(seg(fin, .1 + j * .08, .28 + j * .08)) * (1 - seg(fin, .74, .86)); if (z > .02) word(x, w, 360, 370 + j * 125, 330, 110, { d: .1, z }); }); const [dx, dy] = way(v), dr = 62; x.save(); x.translate(dx, dy); x.rotate(-Math.PI / 2 + v / 4 * TAU + Math.PI); x.fillStyle = '#5cc4ff'; x.strokeStyle = INK; x.lineWidth = 9; x.beginPath(); x.moveTo(0, -dr * 1.7); x.bezierCurveTo(dr * .5, -dr * .9, dr, -dr * .3, dr, dr * .1); x.arc(0, dr * .1, dr, 0, Math.PI); x.bezierCurveTo(-dr, -dr * .3, -dr * .5, -dr * .9, 0, -dr * 1.7); x.fill(); x.stroke(); x.restore(); eyes(x, dx, dy, dr * 2.6, 0, 0);
      const z = back(seg(fin, .86, 1)); if (z > .02) { big(x, k, 0, 352, 545, 400 * z, { line: '#fff', lw: 54 }); big(x, k, 0, 352, 545, 400 * z, { dx: 0, dy: 0 }); say(x, { ...b, i: 0, s: (fin - .86) * 3, len: .4 }, k, 1120); }
    }
  }

  Ideas.LIST.push(
    /* 21 しっぽをかむヘビ：ヘビが右回りに文字を食べて伸びる。最後は自分のしっぽをかみ、輪になる。 */ { top: 1.55, draw: snake, wave: 'square', fx: (t, o, h) => { h('lowpass', 2200, 300, t, .1, .7); o('square', 330, 660, t, .09, .25); o('square', 660, 990, t + .07, .08, .2); } },
    /* 22 たまごがかえる：文字がたまごを産み、割れると次の文字が出る。Aは特大のたまごを産み、中から P が生まれる。 */ { top: 1.869, draw: hatch, wave: 'triangle', fx: (t, o, h) => { h('highpass', 2400, 4200, t, .07, .8); o('sine', 520, 1300, t + .04, .13, .5); } },
    /* 23 大砲リレー：四すみの大砲が、右回りに文字を撃ち合う。飛んでいる間に次の文字へ変わる。 */ { top: 1.793, draw: relayGun, wave: 'sawtooth', fx: (t, o, h) => { o('sine', 180, 34, t, .34, .9); h('lowpass', 1800, 120, t, .28, .9); } },
    /* 24 だるま落とし：いちばん下を打つと、右回りに飛んで、いちばん上へ積まれる。落とされた分だけ次が下へ来る。 */ { top: 1.761, draw: daruma, wave: 'triangle', fx: (t, o, h) => { o('sine', 640, 420, t, .1, .8); h('bandpass', 1500, 700, t, .06, .8, 3); o('triangle', 1280, 900, t, .05, .3); } },
    /* 25 お手玉の名人：4文字を投げ続ける。高く投げ上げて全部が消え、少し間があって、全部が手に戻る。 */ { top: 1.712, draw: juggle, wave: 'square', fx: (t, o, h) => { o('sine', 420, 1050, t, .16, .55); h('lowpass', 1300, 500, t, .05, .5); } },
    /* 26 4コマ大乱闘：こまの枠を破って、次の文字を突く。やられた文字が、その次を突く。 */ { top: 1.483, draw: comic, wave: 'sawtooth', fx: (t, o, h) => { h('lowpass', 3400, 260, t, .12, 1); o('square', 240, 70, t, .14, .4); } },
    /* 27 花火の連鎖：火花が次の花火に火をつけ、夜空に文字が開く。街じゅうの連発のあと、また P が開く。 */ { top: 1.93, draw: fireworks, wave: 'sine', fx: (t, o, h) => { o('sine', 110, 40, t, .4, .9); h('bandpass', 2600, 500, t, .5, .5); h('highpass', 6000, 9000, t + .08, .3, .2); } },
    /* 28 ふくらむ風船：空気を入れすぎて割れると、中から次の風船が出る。周ごとに大きくふくらむ。 */ { top: 2.226, draw: inflate, wave: 'sine', fx: (t, o, h) => { h('highpass', 1800, 5200, t, .06, 1); o('sine', 900, 160, t, .09, .6); } },
    /* 29 びっくり箱：飛び出した文字が、次の箱を開ける。最後は1つの箱から、4つがいっせいに飛び出す。 */ { top: 1.522, draw: jack, wave: 'triangle', fx: (t, o, h) => { for (let j = 0; j < 4; j++) o('triangle', 260 + j * 130, 420 + j * 150, t + j * .035, .09, .4); h('highpass', 3000, 5000, t, .05, .35); } },
    /* 30 水のめぐり：ひとしずくが、雲・雨・川・湯気と右回りにめぐり、着いた所で文字になる。 */ { top: 1.767, draw: water, wave: 'sine', fx: (t, o, h) => { o('sine', 700, 1500, t, .09, .6); o('sine', 480, 980, t + .06, .1, .4); h('lowpass', 900, 300, t, .2, .4); } }
  );
})();

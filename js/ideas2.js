/* 動画の構成 11〜20（ideas.js の続き。21〜50 は ideas3.js〜ideas5.js）。決まりは同じ：8秒で3周と締め、t=8 の絵は t=0 と同じ。
   並びと矢印は右回り、文字の輪ごと回すときは左へ。最後は A が P を動かして、次の周に入る。 */
(() => {
  const { W, H, TAU, INK, FONT, SHAPE, cl, mix, seg, ez, out, into, back, boing, rnd, tone, fill, dot, box, glyph, word, jump, rays, burst } = Ideas.kit;
  const root = b => Math.sqrt(b.len), four = [[186, 0], [534, 0], [534, 1], [186, 1]]; // 4単語を右回りに置く場所（上段 P D、下段 A C）
  const words4 = (x, k, p, y, { gap = 120, size = 100, face = () => '#fff', gone = 0 } = {}) => four.forEach(([X, r], j) => { const q = back(seg(p, j * .12, j * .12 + .3)) * (1 - gone); if (q > .01) word(x, k.T[j], X, y + r * gap, 318, size, { face: face(j), d: .1, z: q }); });
  const U = b => b.fin < 0 ? b.u : 12 + 4 * b.fin; // 締めも3周目と同じ速さで、もう1周分進む
  function eyes(x, X, Y, s, look = 0, up = 0) { for (const d of [-.13, .13]) { x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = s * .028; x.beginPath(); x.ellipse(X + d * s, Y, s * .11, s * .125, 0, 0, TAU); x.fill(); x.stroke(); dot(x, X + (d + look * .045) * s, Y + up * s * .045, s * .052, INK); } }
  function legs(x, X, Y, s, ph, lift = 1) { // 走る足。Y は文字の中心
    for (const [q, d] of [[Math.PI, .1], [0, -.1]]) {
      const a = Math.sin(ph + q), hx = X + d * s, hy = Y + .3 * s, fx = hx + a * .3 * s * lift, fy = Y + .62 * s - Math.max(0, Math.cos(ph + q)) * .17 * s * lift;
      x.strokeStyle = INK; x.lineCap = x.lineJoin = 'round'; x.lineWidth = s * .085; x.beginPath(); x.moveTo(hx, hy); x.quadraticCurveTo(hx + (.12 + a * .06) * s * lift, (hy + fy) / 2, fx, fy); x.stroke();
      x.save(); x.translate(fx + s * .05, fy); x.rotate(-a * .3 * lift); x.fillStyle = '#fff'; x.lineWidth = s * .03; x.beginPath(); x.ellipse(0, 0, s * .115, s * .06, 0, 0, TAU); x.fill(); x.stroke(); x.restore();
    }
  }
  function grain(x, k) { // 紙のざらつき
    if (!k.cache.grain) { const c = document.createElement('canvas'); c.width = c.height = 160; const y = c.getContext('2d'); for (let j = 0; j < 900; j++) { y.fillStyle = j % 2 ? '#ffffff30' : '#00000018'; y.fillRect(rnd(j, 1) * 160, rnd(j, 2) * 160, 1 + rnd(j, 3) * 5, 1.4); } k.cache.grain = c; }
    x.fillStyle = x.createPattern(k.cache.grain, 'repeat'); x.fillRect(-60, -60, W + 120, H + 120);
  }

  /* ===== 11. やぶる紙 ===== */
  function sheet(x, i, k) {
    fill(x, k.K[i]); x.strokeStyle = '#ffffff26'; x.lineWidth = 3; x.beginPath(); for (let y = 60; y < H; y += 74) { x.moveTo(0, y); x.lineTo(W, y); } x.stroke(); grain(x, k);
    glyph(x, i, 350, 520, 610, { dx: 38, dy: 46 });
  }
  function tear(x, turn, p, seed, top) { // top を、turn の向きに裂いて左右へ開く
    const h = 830, tip = -h + p * 2 * h * 1.7, m = .72 * p, end = Math.min(tip, h), edge = [];
    for (let y = -h; y < end; y += 34) edge.push([(rnd(Math.round(y / 34), seed) - .5) * 62 + Math.sin(y / 130 + seed) * 34, y]); edge.push([Math.sin(end / 130 + seed) * 34, end]);
    const inside = () => { x.rotate(-turn); x.translate(-360, -640); top(); };
    if (tip < h) { x.save(); x.translate(360, 640); x.rotate(turn); x.beginPath(); x.rect(-1200, tip - 9, 2400, h * 2); x.clip(); inside(); x.restore(); }
    for (const d of [-1, 1]) {
      x.save(); x.translate(360, 640); x.rotate(turn); x.transform(1, 0, -d * m, 1, d * m * tip, 0);
      const line = () => { x.beginPath(); edge.forEach(([a, y], j) => x[j ? 'lineTo' : 'moveTo'](a, y)); }; x.lineJoin = 'round';
      line(); x.strokeStyle = '#00000030'; x.lineWidth = 58; x.stroke();
      line(); x.lineTo(d * 1200, end); x.lineTo(d * 1200, -h); x.closePath(); x.save(); x.clip(); x.save(); inside(); x.restore(); line(); x.strokeStyle = '#fffaf0'; x.lineWidth = 46; x.stroke(); x.strokeStyle = '#d9d2c4'; x.lineWidth = 7; x.stroke(); x.restore(); x.restore();
    }
  }
  function scraps(x, k, p, n, seed) { for (let j = 0; j < n; j++) { const q = (p * (1 + rnd(j, 5) * .5) - rnd(j, 4) * .25); if (q <= 0 || q >= 1.2) continue; const a = rnd(j, seed) * TAU, r = out(Math.min(1, q)) * (160 + rnd(j, 6) * 420); x.save(); x.translate(360 + Math.cos(a) * r, 560 + Math.sin(a) * r + q * q * 900); x.rotate(q * 9 * (rnd(j, 8) - .5) + j); x.scale(1, Math.cos(q * 14 + j)); x.fillStyle = [...k.K, '#fffaf0'][j % 5]; const s = 22 + rnd(j, 9) * 34; x.beginPath(); x.moveTo(-s, -s * .5); x.lineTo(s * .7, -s * .8); x.lineTo(s, s * .4); x.lineTo(-s * .4, s * .8); x.fill(); x.restore(); } }
  function paper(x, b, k) {
    const i = b.i, n = (i + 1) % 4;
    if (b.fin < 0) {
      const p = seg(b.f, [.52, .36, .12][b.lap], 1), q = p < .3 ? p * .9 : mix(.27, 1, ((p - .3) / .7) ** 1.5), now = () => sheet(x, i, k), copy = () => { // 切り口に細い線が出ないように、1枚の絵にしてから裂く
        const o = k.cache.sheet ||= document.createElement('canvas'), w = x.canvas.width, h = x.canvas.height; if (o.width !== w || o.height !== h) { o.width = w; o.height = h; } const y = o.getContext('2d'); y.setTransform(w / W, 0, 0, h / H, 0, 0); sheet(y, i, k); return () => { x.fillStyle = k.K[i]; for (const r of [[-1500, -1500, 3720, 1502], [-1500, H - 2, 3720, 1502], [-1500, 0, 1502, H], [W - 2, 0, 1502, H]]) x.fillRect(...r); x.drawImage(o, 0, 0, W, H); }; };
      if (p > 0) { sheet(x, n, k); tear(x, [.12, -.62, 1.35, .5][i] + b.lap * .35, q, b.k, copy()); } else now();
      if (b.k) scraps(x, k, b.s / .75, 10 + b.lap * 8, b.k);
      word(x, k.T[i], 360, 1050, 650, 200, { d: .1, move: jump(b.s, b.len), z: Math.max(.01, 1 - into(seg(b.f, .86, 1))) }); // 単語は紙といっしょに裂かず、手前に残して最後まで読ませる
    } else { // 破った紙切れが、右回りに貼られて1枚になり、はがれて P が残る
      const f = b.fin; sheet(x, 0, k);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, c], j) => {
        const q = seg(f, .06 + j * .11, .2 + j * .11), z = into(seg(f, .72 + j * .035, .9 + j * .03)); if (q <= 0 || z >= 1) return;
        x.save(); x.translate(360 + a * (172 + z * 620), 640 + c * (300 + z * 200) - z * 260); x.rotate((j % 2 ? .06 : -.05) + z * a * 1.6 + (1 - out(q)) * .5); const S = mix(1.3, 1, out(q)); x.scale(S, S);
        const pts = []; for (let m = 0; m < 40; m++) { const s = m / 10 | 0, t = (m % 10) / 10 * 2 - 1, w = 168, h = 288, J = () => (rnd(m, j + 20) - .5) * 20; pts.push(s === 0 ? [t * w, -h + J()] : s === 1 ? [w + J(), t * h] : s === 2 ? [-t * w, h + J()] : [-w + J(), -t * h]); }
        const path = () => { x.beginPath(); pts.forEach((e, m) => x[m ? 'lineTo' : 'moveTo'](...e)); x.closePath(); }; x.save(); x.translate(10, 16); path(); x.fillStyle = '#00000044'; x.fill(); x.restore(); path(); x.fillStyle = k.K[j]; x.fill(); x.strokeStyle = '#fffaf0'; x.lineWidth = 20; x.stroke();
        glyph(x, j, -6, -46, 300, { dx: 40, dy: 46 }); word(x, k.T[j], 0, 200, 290, 92, { d: .1 }); x.restore();
      });
      scraps(x, k, f / .8, 30, 77);
    }
  }

  /* ===== 12. 金太郎あめ ===== */
  const CX = 285, CY = 585, CR = 212, SLAB = 40, DIR = [.922, -.387]; // 切り口の中心、半径、1切れの厚み、あめの奥の向き
  function slab(x, i, X, Y, r, k, { rot = 0, thick = SLAB, sx = 1 } = {}) {
    x.save(); x.translate(X, Y); x.scale(sx, 1); const m = Math.ceil(thick * r / CR / 5);
    for (let j = m; j >= 0; j--) dot(x, DIR[0] * j * 5, DIR[1] * j * 5, r + 7, INK); for (let j = m; j > 0; j--) dot(x, DIR[0] * j * 5, DIR[1] * j * 5, r, j % 3 ? '#fff' : k.K[i]);
    x.rotate(rot); dot(x, 0, 0, r, '#fff7ea'); dot(x, 0, 0, r * .9, k.K[i]); x.strokeStyle = '#ffffff66'; x.lineWidth = r * .05; x.beginPath(); x.arc(0, 0, r * .82, 0, TAU); x.stroke(); glyph(x, i, 0, 0, r * 1.22, { face: '#fffdf7', lw: k.edge[i] ? 50 : 26, line: k.edge[i] || tone(k.K[i], INK, .55), dx: k.side[i] ? 44 : 0, dy: k.side[i] ? 52 : 0 });
    x.rotate(-rot); x.strokeStyle = '#ffffffa0'; x.lineCap = 'round'; x.lineWidth = r * .06; x.beginPath(); x.arc(0, 0, r * .93, -2.6, -1.9); x.stroke(); x.restore();
  }
  function candy(x, b, k) {
    const i = b.i, P = (i + 3) % 4, fin = b.fin, hold = [.8, .64, .5][b.lap], fall = fin < 0 && b.f > hold, q = fall ? into(seg(b.f, hold, 1)) : b.k ? 1 - ez(seg(b.s, .06, .34 * root(b))) : 0, push = b.k ? 1 - out(seg(b.s, .08, .4 * root(b))) : 0, hit = b.k ? 1 - seg(b.s, 0, .16) : 0;
    const slot = m => [104 + (m % 4) * 166, 1192 - (m >> 2) * 148], r = 70;
    fill(x, '#bdeadf'); x.fillStyle = '#ffffff66'; for (let j = 0; j < 9; j++) for (let c = 0; c < 6; c++) if ((j + c) % 2) x.fillRect(c * 120, j * 84, 120, 84);
    x.save(); x.translate(0, hit * 9); x.fillStyle = '#c98b4b'; x.fillRect(-60, 752, W + 120, 40); x.fillStyle = '#e8b573'; x.fillRect(-60, 768, W + 120, 600); x.strokeStyle = '#cf9450'; x.lineWidth = 5; for (let j = 0; j < 9; j++) { x.beginPath(); x.moveTo(-20, 806 + j * 58); x.bezierCurveTo(200, 790 + j * 58, 480, 834 + j * 58, 760, 804 + j * 58); x.stroke(); }
    x.fillStyle = '#00000022'; x.beginPath(); x.ellipse(CX + 170, CY + CR + 2, 420, 30, -.05, 0, TAU); x.fill();
    const ox = CX + DIR[0] * push * SLAB, oy = CY + DIR[1] * push * SLAB; x.save(); x.translate(ox, oy); x.rotate(Math.atan2(DIR[1], DIR[0])); x.fillStyle = INK; x.fillRect(0, -CR - 7, 760, CR * 2 + 14); // 棒の本体。回しながら切るので、しまが流れる
    for (let j = 0; j < 16; j++) { const w = -U(b) * TAU / 16, A = a => { const v = ((a / 16 * TAU + w) % TAU + TAU) % TAU; return v; }, a0 = A(j), a1 = a0 + TAU / 16; if (a0 >= Math.PI) continue; const y0 = -Math.cos(a0) * CR, y1 = -Math.cos(Math.min(Math.PI, a1)) * CR; x.fillStyle = j % 2 ? '#fff7ea' : k.K[(j >> 1) % 4]; x.fillRect(0, y0, 760, y1 - y0 + 1); }
    { const a = ((-U(b) * TAU / 16) % (TAU / 16) + TAU / 16) % (TAU / 16); x.fillStyle = '#fff7ea'; x.fillRect(0, -CR, 760, CR - Math.cos(a) * CR); } x.fillStyle = '#ffffff55'; x.fillRect(0, -CR * .78, 760, 26); x.fillStyle = '#00000022'; x.fillRect(0, CR * .55, 760, CR * .45); x.restore();
    const blade = () => { if (q <= 0) return; const Y = mix(-60, CY + CR + 16, q); box(x, 8, Y - 470, 560, 470, 16, '#e9eef5', 10); x.fillStyle = '#fff'; x.fillRect(16, Y - 46, 544, 36); x.fillStyle = '#b9c3d1'; x.fillRect(16, Y - 54, 544, 8); dot(x, 510, Y - 415, 20, INK); box(x, 568, Y - 440, 260, 74, 20, '#5a3420', 10); };
    if (fall) { blade(); slab(x, i, CX, CY, CR, k); } else { slab(x, i, ox, oy, CR, k, { thick: 0 }); blade(); }
    for (let m = 0; m < Math.min(b.k, 12); m++) { // 切れた輪が転がって並ぶ。締めでは、また1本に集まる
      const [X, Y] = slot(m), age = m === b.k - 1 ? seg(b.s, 0, .46 * root(b)) : 1, up = fin < 0 ? 0 : ez(seg(fin, .4 + (11 - m) * .025, .62 + (11 - m) * .025)); if (up >= 1) continue; const e = age < 1 ? ez(age) : 1 - up;
      slab(x, m % 4, mix(CX - 14, X, e), mix(CY + 8, Y, e * e) - Math.sin(e * Math.PI) * (age < 1 ? 50 : 160), mix(CR, r, e) * (up > .8 ? 1 - (up - .8) * 4 : 1), k, { rot: -(age < 1 ? e : e) * TAU * (age < 1 ? 1 : 1) });
    }
    x.restore(); if (hit) burst(x, CX, CY + CR, 1 - hit * .95, { n: 12, r: 300, line: 1, size: 18, c: ['#fff', k.K[P]], seed: b.k });
    if (fin < 0) word(x, k.T[i], 360, 178, 650, 200, { d: .1, move: jump(b.s, b.len) }); else words4(x, k, fin / .6, 118, { gap: 128, face: j => k.K[j], gone: seg(fin, .8, .94) });
  }

  /* ===== 13. ドミノの輪 ===== */
  function domino(x, b, k) {
    const i = b.i, u = U(b), cx = 360, cy = 610, fin = b.fin, list = [], grow = [1, fin < 0 ? back(seg(b.u, 4, 4.7)) : 1 - seg(fin, .66, .9), fin < 0 ? back(seg(b.u, 8, 8.8)) : 1 - seg(fin, .56, .8)];
    fill(x, '#0f5f73'); x.strokeStyle = '#ffffff14'; x.lineWidth = 60; for (let r = 90; r < 1100; r += 130) { x.beginPath(); x.ellipse(cx, cy, r, r * .78, 0, 0, TAU); x.stroke(); }
    [[1, 36], [1.42, 48], [1.86, 60]].forEach(([S, n], g) => { if (grow[g] < .02) return; for (let j = 0; j < n; j++) {
      const w = (j + .5) / n * 4, a = -Math.PI / 2 + w / 4 * TAU, d = ((u - w) % 4 + 4) % 4, fall = d < .3 ? into(d / .3) : d < 2 ? 1 : d < 2.45 ? 1 - back((d - 2) / .45) : 0, c = Math.cos(a), s = Math.sin(a); list.push({ X: cx + c * 268 * S, Y: cy + s * 212 * S, c, s, fall, q: Math.floor(w), z: grow[g] * (1 + g * .12), hit: d < .5 }); // 前から倒れ、半周おくれて立ち直る
    } });
    for (const o of list) { x.fillStyle = '#00000030'; x.beginPath(); x.ellipse(o.X + 10, o.Y + 6, 40 * o.z, 16 * o.z, 0, 0, TAU); x.fill(); }
    list.sort((p, q) => p.Y - q.Y).forEach(o => {
      const ph = o.fall * 1.34, h = 104 * o.z, w = 33 * o.z, vx = -o.s * Math.sin(ph) * h, vy = o.c * .78 * Math.sin(ph) * h - Math.cos(ph) * h, rx = o.c * w, ry = o.s * .78 * w, tx = o.s * 13 * o.z, ty = -o.c * 10 * o.z;
      const quad = (a, e, c) => { x.beginPath(); x.moveTo(o.X - rx + a, o.Y - ry + e); x.lineTo(o.X + rx + a, o.Y + ry + e); x.lineTo(o.X + rx + vx + a, o.Y + ry + vy + e); x.lineTo(o.X - rx + vx + a, o.Y - ry + vy + e); x.closePath(); x.fillStyle = c; x.fill(); x.stroke(); };
      x.strokeStyle = INK; x.lineWidth = 6; x.lineJoin = 'round'; const col = tone('#ffffff', k.K[o.q], cl(o.fall * 1.3)); quad(tx, ty, tone(k.K[o.q], INK, .25)); quad(0, 0, col); dot(x, o.X + vx * .5, o.Y + vy * .5, 7 * o.z, o.fall > .3 ? '#fff' : k.K[o.q]);
    });
    const s0 = b.k ? boing(seg(b.s, 0, .5 * root(b))) : 1; glyph(x, i, cx - 6, cy - 34, 300 * s0, { face: k.K[i], dx: 46, dy: 56, line: '#fff', lw: 60 }); glyph(x, i, cx - 6, cy - 34, 300 * s0, { face: k.K[i] });
    if (fin < 0) word(x, k.T[i], 360, 1160, 650, 180, { d: .1, move: jump(b.s, b.len) }); else words4(x, k, fin / .6, 1090, { gone: seg(fin, .8, .94) });
  }

  /* ===== 14. ペンキのかけ合い ===== */
  const SPOT = [[172, 270], [548, 270], [548, 985], [172, 985]];
  function splat(x, X, Y, r, c, seed, drip = 0) {
    dot(x, X, Y, r * .62, c); x.strokeStyle = c; x.lineCap = 'round';
    for (let j = 0; j < 13; j++) { const a = (j + rnd(j, seed) * .7) / 13 * TAU, R = r * (.62 + rnd(seed, j) * .55), e = r * (.05 + rnd(j, seed + 3) * .09); x.lineWidth = e * 1.5; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * R, Y + Math.sin(a) * R); x.stroke(); dot(x, X + Math.cos(a) * R, Y + Math.sin(a) * R, e * 1.35, c); if (j % 3 === 0) dot(x, X + Math.cos(a) * R * 1.35, Y + Math.sin(a) * R * 1.35, e * .8, c); }
    if (drip) for (let j = 0; j < 4; j++) { const dx = (j - 1.5) * r * .27, l = drip * r * (.7 + rnd(j, seed + 9) * .9); x.lineWidth = r * .085; x.beginPath(); x.moveTo(X + dx, Y + r * .3); x.lineTo(X + dx, Y + r * .35 + l); x.stroke(); dot(x, X + dx, Y + r * .35 + l, r * .06, c); }
  }
  function paint(x, b, k) {
    const i = b.i, n = (i + 1) % 4, fin = b.fin, size = [130, 200, 290];
    const scene = clean => {
      fill(x, '#f4f1ea'); x.strokeStyle = '#0d0d1212'; x.lineWidth = 4; x.beginPath(); for (let y = 0; y < H; y += 80) { x.moveTo(0, y); x.lineTo(W, y); for (let c = 0; c < 6; c++) { const X = c * 160 + (y / 80 % 2) * 80; x.moveTo(X, y); x.lineTo(X, y + 80); } } x.stroke();
      if (!clean) for (let m = 0; m < Math.min(12, b.k); m++) { const age = m === b.k - 1 ? b.s : 9, [X, Y] = SPOT[(m + 1) % 4], r = size[m >> 2] * back(seg(age, 0, .16)); splat(x, X + (rnd(m, 1) - .5) * 90, Y + (rnd(m, 2) - .5) * 90, r, k.K[m % 4], m, seg(b.k - m + b.f, .2, 4)); }
      for (let j = 0; j < 4; j++) {
        const [X, Y] = SPOT[j], hits = clean ? 0 : Math.floor((b.k - 1 - j + 4) / 4) + (j === 0 ? 0 : 1) - (j === 0 ? 0 : 1), me = !clean && fin < 0 && j === i, got = !clean && b.k && j === i ? seg(b.s, 0, .34 * root(b)) : 1, wind = me ? seg(b.f, .22, .5) : 0, go = me ? seg(b.f, .5, .62) : 0, c = k.K[(j + 3) % 4];
        const cover = clean ? 0 : [0, 1, 2, 3].filter(l => l * 4 + j <= b.k && l * 4 + j > 0).length, rot = (j === 0 || j === 3 ? 1 : -1) * (-.22 * ez(wind) + .5 * out(go) * (1 - seg(b.f, .7, .95)) - (1 - got) * .3);
        glyph(x, j, X, Y - Math.sin(go * Math.PI) * 26, 290 * (1 + .2 * (1 - boing(got))), { face: '#fff', dx: 36, dy: 44, rot, over: cover ? () => { x.save(); x.clip(SHAPE[j]); [[-120, -160, 330], [170, 140, 420], [0, 0, 760]].slice(0, cover).forEach(([a, e, r], q) => dot(x, a, e, r * (q === cover - 1 ? out(got) : 1), c)); x.restore(); } : null });
        const T = SPOT[(j + 1) % 4]; eyes(x, X, Y - 122 - Math.sin(go * Math.PI) * 26, 290, me ? Math.sign(T[0] - X) : 0, me ? Math.sign(T[1] - Y) : 0);
      }
    };
    if (fin < 0) {
      scene(false); const p = seg(b.f, .56, 1); if (p > 0) { const A = SPOT[i], B = SPOT[n], r = [34, 58, 92][b.lap]; for (let j = 5; j >= 0; j--) { const q = p - j * .035; if (q > 0) dot(x, mix(A[0], B[0], q), mix(A[1], B[1], q) - Math.sin(q * Math.PI) * 170 * (i % 2 ? .4 : 1), r * (1 - j * .14), j ? k.K[i] : k.K[i]); } dot(x, mix(A[0], B[0], p) - r * .3, mix(A[1], B[1], p) - Math.sin(p * Math.PI) * 170 * (i % 2 ? .4 : 1) - r * .3, r * .24, '#ffffffaa'); }
      word(x, k.T[i], 360, 640, 650, 190, { d: .12, side: tone(k.K[i], INK, .15), move: jump(b.s, b.len) });
    } else { // 画面がペンキで埋まり、ワイパーが右回りにふき取る
      const f = fin, wa = mix(-1.05, 1.05, ez(seg(f, .56, .93))), full = f > .2; if (!full) scene(false); else scene(true);
      if (f < .93) { x.save(); if (f > .56) { x.beginPath(); x.moveTo(360, 1500); x.lineTo(360 + Math.sin(wa) * 2600, 1500 - Math.cos(wa) * 2600); x.lineTo(360 + Math.sin(1.35) * 2600, 1500 - 2600); x.lineTo(360 + 2600, 1500); x.closePath(); x.clip(); }
        if (full) fill(x, k.K[3]); else splat(x, 360, 640, 1320 * out(seg(f, 0, .19)), k.K[3], 43); [[170, 230], [590, 330], [540, 1030]].forEach(([X, Y], j) => { const q = seg(f, .17 + j * .07, .29 + j * .07); if (q > 0) splat(x, X, Y, 560 * back(q), k.K[j], j + 40); });
        words4(x, k, (f - .34) / .26, 560, { gap: 150, size: 120 }); x.restore(); }
      if (f > .5 && f < .97) { const o = into(1 - seg(f, .5, .56)) + into(seg(f, .92, .97)); x.save(); x.translate(360, 1500 + o * 900); x.rotate(wa); box(x, -15, -1500, 30, 1500, 10, '#2b2b36', 6); box(x, -26, -1480, 52, 1130, 20, INK); x.fillStyle = '#ffffff55'; x.fillRect(-12, -1460, 8, 1080); x.restore(); }
    }
  }

  /* ===== 15. バトンリレー ===== */
  function baton(x, X, Y, S, rot, k) {
    const L = 140 * S, r = 19 * S; x.save(); x.translate(X, Y); x.rotate(rot); box(x, -L / 2, -r, L, r * 2, r * .5, '#fff', 8 + S * 2); x.save(); x.beginPath(); x.roundRect ? x.roundRect(-L / 2, -r, L, r * 2, r * .5) : x.rect(-L / 2, -r, L, r * 2); x.clip();
    for (let j = 0; j < 4; j++) { x.fillStyle = k.K[j]; x.beginPath(); const a = -L / 2 + (j + .25) * L / 4; x.moveTo(a, r); x.lineTo(a + r * .9, -r); x.lineTo(a + r * .9 + L / 8, -r); x.lineTo(a + L / 8, r); x.fill(); } x.fillStyle = '#ffffff66'; x.fillRect(-L / 2, -r * .7, L, r * .34); x.restore(); x.restore();
  }
  function relay(x, b, k) {
    const i = b.i, n = (i + 1) % 4, P = (i + 3) % 4, u = U(b), sc = u * 480, fin = b.fin, GY = 760, s = 320, hz = [2, 3, 4][b.lap];
    const g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, '#37b6ff'); g.addColorStop(1, '#c4efff'); x.fillStyle = g; x.fillRect(-60, -60, W + 120, 600);
    x.fillStyle = '#5b4b8a'; x.fillRect(-60, 330, W + 120, 380); for (let r = 0; r < 5; r++) { x.fillStyle = r % 2 ? '#6b5a9e' : '#7c6ab2'; x.fillRect(-60, 350 + r * 68, W + 120, 68); for (let c = -1; c < 13; c++) { const o = sc * .5, id = ((Math.floor(o / 60) + c) % 64 + 64) % 64, X = c * 60 - o % 60 + (r % 2) * 30, v = rnd(id, r), Y = 384 + r * 68 - Math.abs(Math.sin(b.t * TAU * 2 + v * 6)) * (8 + b.lap * 9); dot(x, X, Y + 30, 24, [...k.K, '#fff'][Math.floor(v * 5)]); dot(x, X, Y, 16, ['#ffdfc0', '#c98d62', '#f2b98a'][Math.floor(v * 97) % 3]); } } // 観客
    x.fillStyle = '#fff'; x.fillRect(-60, 690, W + 120, 60); for (let c = -1; c < 4; c++) word(x, 'PDCA', c * 320 - sc % 320 + 160, 720, 200, 44, { face: INK, lw: 0 });
    x.fillStyle = '#e8593b'; x.fillRect(-60, 750, W + 120, 600); x.fillStyle = '#d14a2f'; for (let c = -1; c < 6; c++) { const X = c * 240 - sc % 240; x.beginPath(); x.moveTo(X + 60, 750); x.lineTo(X + 130, 750); x.lineTo(X - 40, 1300); x.lineTo(X - 180, 1300); x.fill(); } x.fillStyle = '#ffffffcc'; for (const y of [800, 900, 1035, 1210]) x.fillRect(-60, y, W + 120, 8 + (y - 800) * .02);
    const S = fin < 0 ? [1, 2.2, 4.3][b.lap] : mix(4.3, 1, ez(seg(fin, .45, .85))), big = cl((S - 1) / 1.1), Xi = b.k ? mix(590, 350, out(seg(b.s, 0, .4 * root(b)))) : 350, wob = Math.sin(b.t * TAU * hz * 2), bounce = Math.abs(Math.sin(b.t * TAU * hz)) * 26;
    const run = (j, X, o = {}) => { const Y = GY - (o.still ? 0 : bounce) + (o.dy || 0); x.fillStyle = '#00000033'; x.beginPath(); x.ellipse(X, GY + s * .66, s * .4, 20, 0, 0, TAU); x.fill(); x.save(); if (o.rot) { x.translate(X, Y); x.rotate(o.rot); x.translate(-X, -Y); } legs(x, X, Y, s, b.t * TAU * hz + j * 2, o.still ? .35 : 1); glyph(x, j, X, Y, s, { face: k.K[j], dx: 40, dy: 48, rot: o.still ? 0 : .1 }); eyes(x, X + 10, Y - s * .37, s, o.look ?? 1); x.restore(); return Y; };
    if (b.k && b.s < .55 * root(b)) { const q = b.s / (.55 * root(b)), trip = fin >= 0; run(P, mix(350, -340, q), trip ? { rot: q * 7, dy: -Math.sin(q * Math.PI) * 220 } : { still: 1, rot: -.15 * q }); }
    const p = fin < 0 ? seg(b.f, .32, 1) : 0; if (p > 0) { const X = mix(960, 590, ez(p)); run(n, X, { still: p < .5, look: -1 }); }
    const Y = run(i, Xi), give = fin < 0 ? ez(seg(b.f, .78, 1)) : 0, take = b.k ? ez(seg(b.s, 0, .2 * root(b))) : 1, bx = mix(Xi + 175, Xi + 20, big) + give * mix(20, 120, big) - (1 - take) * mix(45, 125, big), by = mix(Y + 20, Y - s * .62 - 19 * S, big);
    x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = 24; for (const d of big > .5 ? [-90, 90] : [60]) { x.beginPath(); x.moveTo(Xi + d, Y - 20 + 40 * (1 - big)); x.quadraticCurveTo(Xi + d * 1.5, mix(Y + 50, Y - 120, big), mix(bx, Xi + d * 1.25, big), mix(by, by + 19 * S, big)); x.stroke(); } baton(x, bx, by, S, mix(-.6, .05 * wob, big), k);
    x.strokeStyle = '#ffffffcc'; for (let j = 0; j < 5 + b.lap * 6; j++) { const q = (rnd(j) + u * .75) % 1; x.lineWidth = 6; x.beginPath(); const X = 820 - q * 1100, yy = 260 + rnd(j, 2) * 900; x.moveTo(X, yy); x.lineTo(X + 90 + b.lap * 70, yy); x.stroke(); }
    if (fin < 0) word(x, k.T[i], 360, 165, 650, 195, { d: .1, move: jump(b.s, b.len) }); else { words4(x, k, fin / .6, 110, { gap: 118, face: j => k.K[j], gone: seg(fin, .8, .94) }); for (let j = 0; j < 40; j++) { const q = fin * 1.5 - rnd(j, 3) * .5; if (q > 0 && q < 1) { x.save(); x.translate(rnd(j) * W, -40 + q * 1350); x.rotate(j + q * 9); x.fillStyle = [...k.K, '#fff'][j % 5]; x.fillRect(-13, -8, 26, 16 * Math.cos(q * 20 + j)); x.restore(); } } }
  }

  /* ===== 16. シーソー大ジャンプ ===== */
  const LEVEL = [0, 2700, 5400], ARM = 215;
  function seesaw(x, b, k) {
    const i = b.i, n = (i + 1) % 4, P = (i + 3) % 4, fin = b.fin, side = b.k % 2 ? -1 : 1, lift = b.k > 0 && b.k % 4 === 0;
    const from = fin >= 0 ? LEVEL[2] : lift ? LEVEL[b.lap - 1] : LEVEL[b.lap], to = fin >= 0 ? 0 : LEVEL[b.lap], top = (fin >= 0 ? from : to) + 640, a = fin >= 0 ? .2 : lift ? .55 : .48, end = fin >= 0 ? .8 : 1;
    const h = b.f < a ? mix(from, top, 1 - (1 - b.f / a) ** 2) : b.f < end ? mix(top, to, ((b.f - a) / (end - a)) ** 2) : to, cam = Math.max(b.f < a ? from : to, h - 320), sy = v => 985 - (v - cam);
    const sky = cam < 2700 ? tone('#7fd4ff', '#4a63d9', cam / 2700) : tone('#4a63d9', '#150d38', (cam - 2700) / 2400); fill(x, sky);
    if (cam > 3000) { x.fillStyle = '#fff'; x.globalAlpha = seg(cam, 3000, 4800); for (let j = 0; j < 90; j++) { const Y = ((rnd(j, 2) * 1400 + cam * .3) % 1400 + 1400) % 1400 - 40, q = 2 + rnd(j, 3) * 5; x.fillRect(rnd(j, 1) * W, Y, q, q); } x.globalAlpha = 1; dot(x, 590, sy(5400 + 720), 84, '#3a8dff'); x.fillStyle = '#4ac77a'; x.beginPath(); x.ellipse(566, sy(5400 + 740), 38, 26, .5, 0, TAU); x.fill(); x.beginPath(); x.ellipse(620, sy(5400 + 690), 26, 18, -.4, 0, TAU); x.fill(); }
    const puff = (X, Y, s, c = '#fff') => { for (const [d, e, r] of [[-70, 8, 46], [-20, -22, 62], [44, -8, 52], [92, 14, 36]]) dot(x, X + d * s, Y + e * s, r * s, c); };
    for (let j = 0; j < 26; j++) { const v = 620 + j * 145, Y = sy(v); if (Y > -160 && Y < H + 160 && !(v > 2560 && v < 3300)) puff(j % 2 ? 40 + rnd(j) * 150 : 520 + rnd(j) * 170, Y, .7 + rnd(j, 2) * .9, '#ffffffd9'); }
    const speed = Math.abs(b.f < a ? 1 - b.f / a : (b.f - a) / (end - a)) * (lift || fin >= 0 ? 1 : .5); if (b.f < end && speed > .3) { x.strokeStyle = '#ffffffaa'; x.lineCap = 'round'; for (let j = 0; j < 12; j++) { x.lineWidth = 7; const X = rnd(j, 5) * W, Y = (rnd(j, 6) * 1500 + h * 1.3) % 1500 - 100; x.beginPath(); x.moveTo(X, Y); x.lineTo(X, Y + 150 * speed); x.stroke(); } }
    const letter = (j, X, Y, o = {}) => { glyph(x, j, X, Y, 232, { face: k.K[j], dx: 44, dy: 52, rot: o.rot || 0, sx: o.sx || 1, sy: o.sy || 1 }); if (!o.rot || Math.abs(Math.cos(o.rot)) > .97) eyes(x, X, Y - 92 * (o.sy || 1), 232, o.look || 0, o.up || 0); };
    const swap = seg(b.f, .3, .62), kick = seg(b.s, 0, .07), sq = b.k || b.f > 0 ? 1 - seg(b.s, 0, .22 * root(b)) : 0;
    LEVEL.forEach((v, l) => {
      const Y = sy(v); if (Y < -500 || Y > H + 700) return; const here = fin >= 0 ? (l === 2 ? 'old' : l === 0 ? 'new' : '') : l === b.lap ? (lift ? 'new' : 'same') : lift && l === b.lap - 1 ? 'old' : '';
      if (l === 0) { for (let j = 0; j < 9; j++) { const w = 92, X = j * 90 - 30, q = 170 + rnd(j, 4) * 330; x.fillStyle = j % 2 ? '#5b63b8' : '#474c9c'; x.fillRect(X, Y + 60 - q, w, q); x.fillStyle = '#ffe28a'; for (let r = 0; r < q / 46 - 1; r++) for (let c = 0; c < 3; c++) if (rnd(j * 9 + r, c) > .4) x.fillRect(X + 13 + c * 25, Y + 84 - q + r * 46, 14, 20); } x.fillStyle = INK; x.fillRect(-60, Y + 52, W + 120, 12); x.fillStyle = '#ff8f6b'; x.fillRect(-60, Y + 64, W + 120, 900); x.strokeStyle = '#e06d49'; x.lineWidth = 6; for (let r = 0; r < 9; r++) { x.beginPath(); x.moveTo(0, Y + 118 + r * 60); x.lineTo(W, Y + 118 + r * 60); x.stroke(); } }
      if (l === 1) { x.fillStyle = '#fff'; x.fillRect(-60, Y + 96, W + 120, 230); for (let j = 0; j < 6; j++) { puff(j * 150 - 10, Y + 104 + (j % 2) * 16, 1.25, '#fff'); puff(j * 150 + 40, Y + 320, 1.2, '#dfe9ff'); } }
      if (l === 2) { x.fillStyle = INK; x.beginPath(); x.ellipse(360, Y + 660, 900, 612, 0, 0, TAU); x.fill(); x.fillStyle = '#e9e4d2'; x.beginPath(); x.ellipse(360, Y + 672, 900, 612, 0, 0, TAU); x.fill(); x.fillStyle = '#cbc4ad'; for (const [X, e, r] of [[120, 190, 60], [560, 230, 84], [330, 300, 46], [650, 130, 34]]) { x.beginPath(); x.ellipse(X, Y + e, r, r * .42, 0, 0, TAU); x.fill(); } }
      let t = side * .3; // 正なら右が下
      if (here === 'same') t = mix(side * .3, -side * .3, kick); else if (here === 'old') t = mix(.3, -.3, kick); else if (here === 'new') t = fin >= 0 ? .3 * boing(seg(b.f, .8, .95)) - .3 * (1 - seg(b.f, .8, .82)) : side * .3 * (b.f > .97 ? 1 : -1); else if (l > b.lap) t = -.3;
      const pv = Y + 6, on = (j, d, o) => { const y = pv + Math.sin(t) * d * ARM - 132; letter(j, 360 + d * ARM * Math.cos(t) + (o && o.x || 0), y + (o && o.y || 0), o); };
      x.save(); x.fillStyle = '#ffd34d'; x.strokeStyle = INK; x.lineWidth = 10; x.lineJoin = 'round'; x.beginPath(); x.moveTo(360, pv); x.lineTo(290, Y + 62); x.lineTo(430, Y + 62); x.closePath(); x.fill(); x.stroke(); x.translate(360, pv); x.rotate(t); box(x, -ARM - 95, -20, ARM * 2 + 190, 32, 12, '#ff5d7a', 10); x.restore();
      const flat = 1 - .3 * sq;
      if (here === 'same') { if (b.k === 0 || swap < .5) on(P, -side, { x: -side * into(swap * 2) * 260, y: -Math.sin(Math.min(1, swap * 2) * Math.PI) * 60, sy: flat, sx: 2 - flat, up: -1 }); else on(n, -side, { x: -side * into(2 - swap * 2) * 260, y: -Math.sin((2 - swap * 2) * Math.PI) * 60, up: -1 }); }
      else if (here === 'old') on(P, -1, { sy: flat, sx: 2 - flat, up: -1 }); else if (here === 'new' && fin < 0) on(n, -side, { up: -1 });
      if (l === 0 && fin > .5) { const q = seg(fin, .5, 1), ya = sy(1700 * (1 - q * q)) - 132 - 66; letter(3, 360 - ARM * Math.cos(t), ya, { sy: 1.12, sx: .92, up: 1 }); }
    });
    const base = mix(-66, 66, b.f < a ? kick : fin >= 0 ? 1 - seg(b.f, .8, .84) : 1), st = b.f < end ? 1 + .22 * speed : 1 - .22 * (1 - seg(b.f, .8, .9)), spin = fin >= 0 && b.f < .8 ? ez(seg(b.f, .1, .74)) * -TAU * 2 : lift ? ez(seg(b.f, .05, .8)) * -TAU : 0;
    letter(i, 360 + side * ARM * Math.cos(.3), sy(h) + 6 - 132 - base, { sy: st, sx: 1 / Math.sqrt(st), rot: spin, up: b.f < a ? -1 : 1 });
    if (b.k) burst(x, 360 - side * ARM, sy(from) - 20, seg(b.s, 0, .34 * root(b)), { n: 12, r: 260, line: 1, size: 20, c: ['#fff', '#ffe14d'], seed: b.k });
    if (fin < 0) word(x, k.T[i], 360, 175, 650, 195, { d: .1, move: jump(b.s, b.len) }); else words4(x, k, fin / .55, 120, { gap: 122, gone: seg(fin, .74, .88) });
  }

  /* ===== 17. ネオンの街 ===== */
  const SIGN = [[190, 330], [530, 330], [530, 890], [190, 890]];
  function tube(x, i, cx, cy, s, c, on) { x.save(); x.translate(cx, cy); x.scale(s / 1000, s / 1000); x.lineJoin = 'round'; if (on < .06) { x.strokeStyle = '#4a4860'; x.lineWidth = 26; x.stroke(SHAPE[i]); } else for (const [w, a, q] of [[190, .07, c], [120, .13, c], [70, .3, c], [38, 1, tone(c, '#ffffff', .15)], [15, 1, '#ffffff']]) { x.globalAlpha = a === 1 ? .35 + .65 * on : a * on; x.strokeStyle = q; x.lineWidth = w; x.stroke(SHAPE[i]); } x.restore(); }
  function lamp(x, s, cx, cy, max, size, c, on, move) { word(x, s, cx, cy, max, size, { face: '#1c1930', line: '#4a4860', lw: .06 }); if (on < .06) return; x.save(); x.globalAlpha = .16 * on; word(x, s, cx, cy, max, size, { face: c, line: c, lw: .42, move }); x.globalAlpha = .35 + .65 * on; word(x, s, cx, cy, max, size, { face: tone(c, '#ffffff', .82), line: c, lw: .13, move }); x.restore(); }
  function neon(x, b, k) {
    const i = b.i, n = (i + 1) % 4, fin = b.fin, dark = fin >= 0 && fin < .74, go = ez(seg(b.f, .55, 1)), flick = b.k ? (b.s < .03 ? .3 : b.s < .06 * root(b) ? .1 : 1) : 1;
    let z, c; if (fin >= 0) { const q = ez(seg(fin, .5, .97)); z = mix(.6, 1.72, q); c = [mix(360, 190, q), mix(620, 375, q)]; } else if (b.lap === 0) { z = 1.72; c = i < 3 ? [mix(SIGN[i][0], SIGN[n][0], go), mix(SIGN[i][1], SIGN[n][1], go) + 45] : [190, 935]; if (i === 3) { const q = ez(seg(b.f, .5, 1)); z = mix(1.72, .98, q); c = [mix(190, 360, q), mix(935, 625, q)]; } } else { const q = b.lap === 1 ? ez(seg(b.u, 7.2, 8)) : 1; z = mix(.98, .6, q); c = [360, mix(625, 620, q)]; }
    fill(x, '#0b0820'); x.save(); x.translate(360, 640); x.scale(z, z); x.translate(-c[0], -c[1]);
    const city = fin >= 0 ? (dark ? 0 : 0) : seg(b.u, 7, 12), g = x.createLinearGradient(0, -500, 0, 1700); g.addColorStop(0, '#0b0820'); g.addColorStop(1, dark ? '#120d2a' : '#43206b'); x.fillStyle = g; x.fillRect(-400, -500, 1500, 2300);
    if (z < 1.05) for (const [X, w, top, seed] of [[-270, 230, -60, 1], [760, 240, -190, 2], [-120, 90, 220, 3], [735, 60, 260, 4]]) { x.fillStyle = seed > 2 ? '#1d1640' : '#17112f'; x.strokeStyle = '#2f2658'; x.lineWidth = 6; x.fillRect(X, top, w, 1800); x.strokeRect(X, top, w, 1800); for (let r = 0; r < 26; r++) for (let q = 0; q < Math.floor(w / 46); q++) { const v = rnd(r * 7 + q, seed); x.fillStyle = v < city ? [...k.K, '#ffe9a8'][Math.floor(v * 97) % 5] : '#241c47'; x.fillRect(X + 14 + q * 46, top + 26 + r * 62, 28, 36); } }
    x.fillStyle = '#1b1430'; x.strokeStyle = '#3a2d63'; x.lineWidth = 12; x.fillRect(0, 60, 720, 1300); x.strokeRect(0, 60, 720, 1300); x.strokeStyle = '#271d45'; x.lineWidth = 4; x.beginPath(); for (let y = 0; y < 27; y++) { x.moveTo(6, 100 + y * 48); x.lineTo(714, 100 + y * 48); for (let q = 0; q < 7; q++) { const X = q * 108 + (y % 2) * 54; if (X > 6 && X < 714) { x.moveTo(X, 100 + y * 48); x.lineTo(X, 148 + y * 48); } } } x.stroke();
    const all = fin >= 0 ? 0 : seg(b.u, 8, 9) ; if (z < 1) { box(x, 90, -170, 540, 190, 24, '#120d26', 10, '#3a2d63'); lamp(x, 'PDCA', 360, -75, 480, 150, tone(k.K[i], '#ffffff', .1), dark ? 0 : all * flick); }
    x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#0a0716'; x.lineWidth = 20; x.beginPath(); SIGN.forEach(([X, Y], j) => x[j ? 'lineTo' : 'moveTo'](X, Y)); x.closePath(); x.stroke(); x.strokeStyle = '#4a3f74'; x.lineWidth = 9; x.stroke();
    for (let j = 0; j < 4; j++) { // 看板。電気が来た順につき、番の文字がいちばん明るい
      const [X, Y] = SIGN[j], me = j === i, lit = fin >= 0 ? (j ? 0 : fin > .9 ? 1 : fin > .82 ? .15 : fin > .76 ? .8 : 0) : me ? flick : b.lap === 0 ? (j < i ? .55 : 0) : .5; const E = k.edge[j] || tone(k.K[j], '#0e0a1f', .3); // 看板の枠がフチ、看板の厚みが側面
      if (k.side[j]) for (let q = 5; q > 0; q--) box(x, X - 158 + q * 4, Y - 190 + q * 5, 316, 430, 30, tone(k.side[j], '#0e0a1f', lit > .1 ? .15 : .75)); box(x, X - 158, Y - 190, 316, 430, 30, '#0e0a1f', 9, lit > .1 ? E : '#3a2d63');
      if (lit > .3) { x.fillStyle = k.K[j]; x.globalAlpha = .1 * lit; x.fillRect(X - 150, Y - 182, 300, 414); x.globalAlpha = 1; } tube(x, j, X, Y - 34, 250, k.K[j], lit); lamp(x, k.T[j], X, Y + 178, 276, 84, k.K[j], fin >= 0 ? 0 : lit, me && b.lap === 0 ? m => ({ s: b.s > .06 + m * .05 ? 1 : 0 }) : null);
    }
    const run = fin >= 0 ? seg(fin, .5, .74) : seg(b.f, .5, 1), A = fin >= 0 ? 3 : i, B = (A + 1) % 4; if (run > 0 && run < 1) for (let j = 9; j >= 0; j--) { const q = cl(run - j * .03), X = mix(SIGN[A][0], SIGN[B][0], q), Y = mix(SIGN[A][1], SIGN[B][1], q); x.globalAlpha = 1 - j / 10; dot(x, X, Y, 34 - j * 2, k.K[A] + '55'); dot(x, X, Y, 15 - j, '#fff'); x.globalAlpha = 1; }
    if (b.k && fin < 0) burst(x, SIGN[i][0], SIGN[i][1] - 170, seg(b.s, 0, .4 * root(b)), { n: 12, r: 190, line: 1, size: 12, c: ['#fff', k.K[i]], seed: b.k });
    if (fin > .2 && fin < .6) for (const [a, e] of [[.2, .34], [.3, .46], [.42, .58]]) burst(x, SIGN[3][0] + 80, SIGN[3][1] - 150, seg(fin, a, e), { n: 14, r: 330, line: 1, size: 16, c: ['#fff', '#ffe14d', k.K[3]], seed: a * 99 });
    if (b.lap && fin < 0) { x.restore(); word(x, k.T[i], 360, mix(1100, 1202, cl((z - .6) / .38)), 640, 160, { face: tone(k.K[i], '#ffffff', .82), line: k.K[i], lw: .14, move: jump(b.s, b.len) }); return; }
    x.restore();
  }

  /* ===== 18. 万華鏡 ===== */
  const SHARD = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const a = c * 260 - 520, e = r * 210 - 420, w = 260, h = 210, up = (r + c) % 2; SHARD.push(up ? [[a, e], [a + w, e], [a, e + h]] : [[a, e], [a + w, e], [a + w, e + h]], up ? [[a + w, e], [a + w, e + h], [a, e + h]] : [[a, e], [a + w, e + h], [a, e + h]]); }
  function scope(x, b, k) {
    const i = b.i, fin = b.fin, m = fin > .62 ? 3 : [3, 5, 8][b.lap], al = Math.PI / m, hold = [.62, .5, .42][b.lap], e = fin < 0 ? ez(seg(b.f, hold, 1)) : 0, tw = fin < 0 ? b.k + e : 12 + 4 * ez(seg(fin, .06, .94)), w = b.t / 8 * TAU, cx = 360, cy = 560, open = fin < 0 ? 0 : Math.sin(seg(fin, .02, .9) * Math.PI) ** .7;
    const bg = fin < 0 ? i : 0; fill(x, tone(k.K[(bg + 2) % 4], '#120a26', .72));
    x.save(); x.translate(cx, cy); x.rotate(-tw * TAU / 4);
    for (let s = 0; s < m * 2; s++) { // くさび形1つ分の模様を、鏡写しに並べる
      x.save(); x.rotate(Math.floor(s / 2) * al * 2); if (s % 2) x.scale(1, -1); x.beginPath(); x.moveTo(0, 0); x.lineTo(1300, -2); x.lineTo(1300 * Math.cos(al), 1300 * Math.sin(al) + 2); x.closePath(); x.clip();
      const N = m === 8 ? 11 : 14; for (let j = 0; j < N; j++) { const r = 215 + j * (720 / N) + 40 * Math.sin(w * 3 + j), a = al * (.5 + .55 * Math.sin(w * (2 + j % 3) + j * 1.9)), q = 62 + (j * 53) % 80, t = w * (1 + j % 4) * (j % 2 ? 1 : -1) + j; { const h = k.K[(j + (j / 4 | 0) + bg) % 4]; x.fillStyle = j % 6 === 5 ? '#fff' : j % 3 === 0 ? tone(h, '#ffffff', .38) : h; } x.save(); x.translate(Math.cos(a) * r, Math.sin(a) * r); x.rotate(t); x.beginPath(); const c = 3 + j % 3; for (let v = 0; v < c; v++) x[v ? 'lineTo' : 'moveTo'](Math.cos(v / c * TAU) * q, Math.sin(v / c * TAU) * q * .72); x.closePath(); x.fill(); x.strokeStyle = INK; x.lineWidth = 6; x.lineJoin = 'round'; x.stroke(); x.restore(); } x.restore();
    }
    x.restore();
    const R = 262 + open * 74 + (fin < 0 ? 0 : 560 * ez(seg(fin, .4, .6)) * (1 - ez(seg(fin, .66, .92)))), pop = b.k && fin < 0 ? 1 + .07 * (1 - boing(seg(b.s, 0, .4 * root(b)))) : 1; dot(x, cx, cy, (R + 24) * pop, '#fff'); dot(x, cx, cy, (R + 10) * pop, INK); dot(x, cx, cy, R * pop, tone(k.K[bg], '#120a26', .62 * open));
    const bits = (j, q, turn) => { if (q >= 1) return; if (q <= .01) return glyph(x, j, cx, cy, 390, { dx: 34, dy: 42 }); for (let s = 0; s < SHARD.length; s++) { const T = SHARD[s], mx = (T[0][0] + T[1][0] + T[2][0]) / 3, my = (T[0][1] + T[1][1] + T[2][1]) / 3, A = Math.atan2(my, mx) - q * 2.4, D = Math.hypot(mx, my) + q * (560 + rnd(s, 4) * 700); x.save(); x.translate(cx, cy); x.scale(.39, .39); x.translate(Math.cos(A) * D, Math.sin(A) * D); x.rotate(-q * (3 + rnd(s) * 4) * turn); const z = 1 - q * .55; x.scale(z, z); x.translate(-mx, -my); x.beginPath(); T.forEach((v, h) => x[h ? 'lineTo' : 'moveTo'](...v)); x.closePath(); x.clip(); x.fillStyle = q > .1 ? tone('#ffffff', k.K[(s + j) % 4], q * 1.3) : '#fff'; x.fill(SHAPE[j]); x.strokeStyle = INK; x.lineWidth = 34; x.stroke(SHAPE[j]); x.fill(SHAPE[j]); x.restore(); } };
    if (fin < 0) { const inq = b.k ? 1 - out(seg(b.s, 0, .34 * root(b))) : 0, outq = into(seg(b.f, hold, 1)); bits(i, Math.max(inq, outq), 1); word(x, k.T[i], 360, 1085, 650, 200, { d: .1, move: jump(b.s, b.len) }); }
    else { // 4文字が輪になって左へ回り、かけらになって P に戻る
      const A0 = -Math.PI / 2 - ez(seg(fin, .06, .9)) * TAU; for (const j of [3, 2, 1, 0]) { const A = A0 + j * TAU / 4; if (open > .03) glyph(x, j, cx + Math.cos(A) * 196 * open, cy + Math.sin(A) * 196 * open, 230 * Math.min(1, open * 1.3), { face: k.K[j], dx: 40, dy: 48, line: '#fff', lw: 60, side: '#fff' }), glyph(x, j, cx + Math.cos(A) * 196 * open, cy + Math.sin(A) * 196 * open, 230 * Math.min(1, open * 1.3), { face: k.K[j] }); } bits(0, fin < .7 ? 1 : 1 - out(seg(fin, .74, .97)), 1); words4(x, k, fin / .6, 1030, { gap: 128, gone: seg(fin, .8, .94) });
    }
  }

  /* ===== 19. だまし絵の階段 ===== 左右の段数を変え、低くなるはずの分を段の高さで打ち消すと、登り続けて元に戻る */
  const FL = [7, 7, 3, 3], ST = [0, 7, 14, 17, 20], SL = 73, SX = SL * .866, SY = SL * .5, SH = SL * .2, GO = [[SX, SY], [-SX, SY], [-SX, -SY], [SX, -SY]];
  const STEP = (() => { const a = []; let X = 360 - 2 * SX, Y = 500; for (let q = 0; q < 4; q++) for (let j = 0; j < FL[q]; j++) { a.push([X, Y, q]); X += GO[q][0]; Y += GO[q][1] - SH; } return a; })();
  const place = u => { u = (u % 4 + 4) % 4; const q = Math.floor(u), v = ST[q] + (u - q) * FL[q], j = Math.floor(v) % 20, f = v - Math.floor(v), A = STEP[j], B = STEP[(j + 1) % 20], e = ez(seg(f, .15, .85)); return [mix(A[0], B[0], e), mix(A[1], B[1], e) - Math.sin(f * Math.PI) * 13, v, q]; };
  function climber(x, j, X, Y, s, ph, c, flip) { x.save(); x.translate(X, Y); if (flip) x.scale(-1, 1); legs(x, 0, -s * .62, s, ph, .9); x.restore(); glyph(x, j, X, Y - s * .62, s, { face: c, dx: 40, dy: 46 }); eyes(x, X + (flip ? -.04 : .04) * s, Y - s * .99, s, flip ? -1 : 1); }
  function stairs(x, b, k) {
    const i = b.i, fin = b.fin, u = U(b), me = place(u);
    const near = fin < 0 ? 1 - ez(seg(b.u, 3.1, 4.4)) : ez(seg(fin, .55, .98)), z = mix(.98, 1.62, near), cx = mix(360, me[0], near), cy = mix(650, me[1] - 40, near);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffd7e6'); g.addColorStop(1, '#ffb38a'); x.fillStyle = g; x.fillRect(-60, -60, W + 120, H + 120); for (let j = 0; j < 7; j++) { const X = ((rnd(j) * 1000 + b.t / 8 * 1000) % 1000) - 140, Y = 230 + j * 150; for (const [d, e, r] of [[-60, 8, 34], [-14, -16, 50], [44, 0, 40]]) dot(x, X + d, Y + e, r, '#ffffff80'); }
    x.save(); x.translate(360, 650); x.scale(z, z); x.translate(-cx, -cy);
    const list = STEP.map(([X, Y, q], j) => ({ y: Y, f: () => {
      const hot = q === i && fin < 0, c = k.K[q], T = tone(c, '#ffffff', hot ? .62 : .42), dn = 178; x.strokeStyle = INK; x.lineWidth = 4; x.lineJoin = 'round';
      const face = (a, col) => { x.beginPath(); a.forEach((v, h) => x[h ? 'lineTo' : 'moveTo'](...v)); x.closePath(); x.fillStyle = col; x.fill(); x.stroke(); };
      face([[X - SX, Y], [X, Y + SY], [X, Y + SY + dn], [X - SX, Y + dn]], c); face([[X + SX, Y], [X, Y + SY], [X, Y + SY + dn], [X + SX, Y + dn]], tone(c, INK, .34)); face([[X, Y - SY], [X + SX, Y], [X, Y + SY], [X - SX, Y]], T);
      if (q === 1 || q === 2) { x.fillStyle = '#ffffff30'; x.fillRect(X - SX * .72, Y + 62 + (q === 1 ? 14 : 20), SX * .34, 46); }
    } }));
    const crowd = fin < 0 ? [1, 4, 20][b.lap] : 20, size = [92, 88, 60], sz = fin < 0 ? size[b.lap] : mix(60, 92, ez(seg(fin, .5, .9)));
    for (let j = 0; j < crowd; j++) { const p = place(u - j * 4 / crowd), gone = fin < 0 ? (j && b.lap ? out(seg(b.u, b.lap * 4, b.lap * 4 + .7)) : 1) : j ? 1 - seg(fin, .5 + j * .015, .6 + j * .015) : 1; if (gone > .05) list.push({ y: p[1] + 14, f: () => climber(x, b.lap ? j % 4 : i, p[0], p[1] + 4, sz * gone * (fin < 0 && b.lap && j % 4 === i ? 1.25 : 1), u * Math.PI * FL[p[3]], k.K[b.lap ? j % 4 : i], p[3] === 1 || p[3] === 2) }); }
    list.sort((p, q) => p.y - q.y).forEach(o => o.f());
    [[590, 420], [610, 1010], [105, 985], [118, 392]].forEach(([X, Y], j) => { const hot = j === i && fin < 0, s = 168 * (hot ? 1 + .22 * (1 - seg(b.s, 0, .5 * root(b))) : 1); if (near < .97) glyph(x, j, X, Y, s * (1 - near), { face: k.K[j], dx: 44, dy: 52 }); });
    x.restore();
    if (fin < 0) word(x, k.T[i], 360, 165, 650, 195, { d: .1, move: jump(b.s, b.len) }); else words4(x, k, fin / .5, 110, { gap: 120, gone: seg(fin, .74, .9) });
  }

  /* ===== 20. パタパタ案内板 ===== */
  const ABC = 'QWERTYUIOPASDFGHJKLZXCVBNM', DARK = '#17171f';
  function flap(x, X, Y, w, h, p, from, to) { // 板が1枚めくれる。from と to は、中心を (0,0) として全面を描く
    const half = (top, fn, s = 1, shade = 0) => { x.save(); x.translate(X, Y); x.scale(1, s); x.beginPath(); x.rect(-w / 2, top ? -h / 2 : 0, w, h / 2); x.clip(); fn(); if (shade) { x.fillStyle = `rgba(0,0,0,${shade})`; x.fillRect(-w / 2, -h / 2, w, h); } x.restore(); };
    if (p <= 0 || p >= 1) { x.save(); x.translate(X, Y); (p >= 1 ? to : from)(); x.restore(); } else { half(true, to); half(false, from); const c = Math.cos(p * Math.PI); if (c > .01) half(true, from, c, .45 * p); else if (c < -.01) half(false, to, -c, .45 * (1 - p)); }
    x.fillStyle = '#000000aa'; x.fillRect(X - w / 2, Y - Math.max(1.5, h * .008), w, Math.max(3, h * .016));
  }
  function row(x, s, prev, cx, y, max, k, p, seed, n, ch = 1.5) { // 単語1つ分の板。途中で、でたらめな字をはさむ
    s = s.toUpperCase(); prev = prev.toUpperCase();
    const cw = Math.min(118, max / n), h = cw * ch, pad = Math.floor((n - s.length) / 2), q0 = Math.floor((n - prev.length) / 2);
    for (let c = 0; c < n; c++) { const a = prev[c - q0] || '', z = s[c - pad] || '', M = 4, e = cl(p * 1.5 - c / n * .5) * M, m = Math.floor(e), at = j => j <= 0 ? a : j >= M ? z : ABC[Math.floor(rnd(c + j * 7, seed) * 26)], X = cx + (c - (n - 1) / 2) * cw;
      const f = t => () => { box(x, -cw / 2 + 2, -h / 2, cw - 4, h, cw * .1, DARK); if (t) { const e = cw * (n > 8 ? 1.4 : 1.12); x.font = `400 ${e}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(t, 0, e * .36, cw * .84); } }; flap(x, X, y, cw, h, m >= M ? 1 : e - m, f(at(m)), f(at(m + 1))); }
  }
  const GC = 18, GR = 32; let MASK = null;
  function mask(x) { if (MASK) return MASK; const c = document.createElement('canvas').getContext('2d'); return MASK = SHAPE.map(p => { const a = []; for (let r = 0; r < GR; r++) for (let q = 0; q < GC; q++) a.push(c.isPointInPath(p, (q - (GC - 1) / 2) * 53, (r - 12.5) * 53)); return a; }); }
  function flaps(x, b, k) {
    const i = b.i, P = (i + 3) % 4, fin = b.fin, n = Math.max(5, ...k.T.map(s => s.length)), spin = seg(b.s, 0, .5 * root(b)), yel = '#ffd21f';
    const frame = () => { x.fillStyle = '#2b2b36'; x.fillRect(-60, -60, W + 120, H + 120); };
    const big = (now, prev, p, on, txt, was) => { frame(); for (let j = 0; j < 4; j++) { const X = 135 + j * 150; glyph(x, j, X, 92, 84, { face: j === on ? k.K[j] : '#55556a', lw: 0 }); if (j < 3) { x.fillStyle = '#77778c'; x.beginPath(); x.moveTo(X + 62, 72); x.lineTo(X + 92, 92); x.lineTo(X + 62, 112); x.fill(); } } const card = j => () => { box(x, -315, -340, 630, 680, 34, k.K[j]); glyph(x, j, 0, 0, 560, { dx: 0, dy: 0 }); }; flap(x, 360, 520, 640, 690, p, card(prev), card(now)); row(x, txt, was, 360, 1060, 672, k, spin, b.k, n, 1.7); };
    const table = () => { frame(); for (let j = 0; j < 4; j++) { const Y = 190 + j * 300, on = j === i, seen = j <= i; if (on) { x.fillStyle = yel; x.fillRect(0, Y - 136, W, 272); } const card = c => () => { box(x, -76, -108, 152, 216, 18, c ? k.K[j] : DARK); glyph(x, j, 0, 0, 132, { face: c ? '#fff' : '#55556a', lw: c ? 34 : 0 }); }; flap(x, 104, Y, 156, 220, on ? cl(spin * 1.8) : seen ? 1 : 0, card(false), card(true)); row(x, seen ? k.T[j] : '', '', 452, Y, 500, k, on ? spin : 1, j + 30, n, 1.9); } };
    const grid = () => { const M = mask(), was = b.lap < 2 || b.k === 8 ? null : M[P], now = M[i], c = W / GC, h = H / GR; x.fillStyle = INK; x.fillRect(0, 0, W, H); for (let r = 0; r < GR; r++) for (let q = 0; q < GC; q++) { const o = r * GC + q, a = was ? (was[o] ? '#ffffff' : k.K[P]) : DARK, z = now[o] ? '#ffffff' : k.K[i], p = seg(b.s, (r + q) / 50 * .13, (r + q) / 50 * .13 + .08), X = q * c, Y = r * h; x.fillStyle = z; x.fillRect(X + 1, Y + 1, c - 2, h / 2 - 1); x.fillStyle = p >= 1 ? z : a; x.fillRect(X + 1, Y + h / 2, c - 2, h / 2 - 1); if (p < 1) { const s = Math.cos(p * Math.PI); x.fillStyle = s > 0 ? a : z; x.fillRect(X + 1, s > 0 ? Y + h / 2 - (h / 2 - 1) * s : Y + h / 2, c - 2, (h / 2 - 1) * Math.abs(s)); } x.fillStyle = '#00000038'; x.fillRect(X, Y + h / 2 - 1, c, 2); } word(x, k.T[i], 360, 1075, 650, 190, { d: .1, move: jump(b.s, b.len) }); };
    const last = () => { frame(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, e], j) => { const p = seg(fin, .02 + j * .09, .2 + j * .09), f = c => () => { box(x, -172, -312, 344, 624, 26, c ? k.K[j] : DARK); if (c) { glyph(x, j, 0, -50, 320, { dx: 34, dy: 42 }); word(x, k.T[j], 0, 200, 316, 100, { d: .08 }); } }; flap(x, 360 + a * 177, 640 + e * 318, 348, 630, p, f(false), f(true)); }); };
    const start = () => big(0, 0, 1, 0, '', '');
    if (fin >= 0) { const p = ez(seg(fin, .72, .94)); if (p <= 0) last(); else flap(x, 360, 640, W, H, p, () => { x.translate(-360, -640); last(); }, () => { x.translate(-360, -640); start(); }); return; }
    if (b.lap === 0) return big(i, b.k ? P : 0, b.k ? cl(spin * 1.5) : 1, i, k.T[i], b.k ? k.T[P] : ''); if (b.lap === 1) return table(); grid();
  }

  const tick = (hiss, t, n, gap, a, v) => { for (let j = 0; j < n; j++) hiss('bandpass', a + j * 120, a * .7, t + j * gap, .03, v, 3); };
  Ideas.LIST.push(
    /* 11 やぶる紙：紙を破るたびに、下から次の文字が出る。Aを破ると、新しいPが出てくる。 */ { top: 1.267, draw: paper, wave: 'triangle', fx: (t, o, h) => { h('bandpass', 1400, 5200, t, .24, .9, 1.6); h('highpass', 2600, 6000, t + .05, .16, .35); } },
    /* 12 金太郎あめ：包丁で切るたびに、切り口がP・D・C・Aと変わる。切った輪は集まって、また1本のあめに戻る。 */ { top: 2.249, draw: candy, wave: 'sine', fx: (t, o, h) => { h('lowpass', 3200, 400, t, .07, .9); o('sine', 190, 90, t, .12, .8); o('triangle', 2400, 2300, t, .07, .15); } },
    /* 13 ドミノの輪：ドミノが右回りに倒れ、半周おくれて立ち直る。Aの最後の1枚がPを倒し、止まらずに回る。 */ { top: 1.673, draw: domino, wave: 'triangle', fx: (t, o, h) => { tick(h, t, 6, .035, 1500, .55); o('sine', 700, 480, t, .08, .5); } },
    /* 14 ペンキのかけ合い：ペンキを投げられた文字が、次の文字に投げ返す。画面が埋まるとワイパーがふき取り、またPから始まる。 */ { top: 1.743, draw: paint, wave: 'square', fx: (t, o, h) => { h('lowpass', 2400, 180, t, .2, 1); o('sine', 620, 90, t, .16, .6); } },
    /* 15 バトンリレー：4文字が走ってバトンを渡す。バトンは周ごとに大きくなり、Aが転びながらPへつなぐ。 */ { top: 1.487, draw: relay, wave: 'square', fx: (t, o, h) => { h('bandpass', 700, 2600, t, .14, .5); o('square', 880, 1320, t, .1, .22); } },
    /* 16 シーソー大ジャンプ：落ちてきた文字が、次の文字を打ち上げる。AがPを打ち上げるたびに、街、雲、月と高くなる。 */ { top: 2.3, draw: seesaw, wave: 'sine', fx: (t, o, h) => { o('sine', 140, 980, t, .3, .7); o('triangle', 280, 1500, t + .02, .22, .25); h('lowpass', 900, 200, t, .08, .7); } },
    /* 17 ネオンの街：電気が右回りに走り、看板が順に光る。一度停電し、Aの火花がPをまた灯す。 */ { top: 1.818, draw: neon, wave: 'sawtooth', fx: (t, o, h) => { o('sawtooth', 120, 118, t, .22, .3); h('highpass', 4200, 7000, t, .09, .6); o('sine', 1760, 1760, t, .3, .14); } },
    /* 18 万華鏡：色のかけらが集まって文字になり、左へ回すと次の文字に組み変わる。周ごとに模様が細かくなる。 */ { top: 1.586, draw: scope, wave: 'sine', fx: (t, o, h) => { [1318, 1568, 2093].forEach((m, j) => o('sine', m, m, t + j * .03, .45, .2)); h('highpass', 6000, 9000, t, .12, .2); } },
    /* 19 だまし絵の階段：ずっと登っているのに、Aの先はなぜか最初のP。登る人は周ごとに増える。 */ { top: 1.539, draw: stairs, wave: 'triangle', fx: (t, o, h) => { h('lowpass', 1500, 500, t, .06, .6); o('triangle', 440, 660, t, .14, .4); o('triangle', 660, 880, t + .07, .14, .3); } },
    /* 20 パタパタ案内板：昔の空港の案内板のように、板がめくれて単語が変わる。3周目は板の集まりが巨大な文字を描く。 */ { top: 1.305, draw: flaps, wave: 'square', fx: (t, o, h) => tick(h, t, 9, .024, 2100, .6) }
  );
  Object.assign(Ideas.kit, { root, words4, U, eyes, legs, grain, tick }); // ideas3.js〜ideas5.js（21〜50）でも使う
})();

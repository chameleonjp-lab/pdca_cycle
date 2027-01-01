/* 動画の構成 1〜10（11〜50 は ideas2.js〜ideas5.js）。どの案も P→D→C→A の循環が主役で、選んだ単語はその回の中身として出る。
   1本8秒：1周目4秒、2周目2秒、3周目1秒、締め1秒。t=8 の絵は t=0 と同じなので、くり返すとつながる。
   Ideas.draw(x, n, t, k) は n 番目の案の時刻 t の1枚を 720×1280 の座標で描く。k は Ideas.setup(単語, 色) が返すもの。
   名前は data/lang.js の d1〜d50、一覧の見出しは g1〜g5 にある。動画にするのは js/movie.js。 */
window.Ideas = (() => {
  const W = 720, H = 1280, TAU = Math.PI * 2, LEN = 8, INK = '#0d0d12';
  const FONT = '"Dela Gothic One","Hiragino Sans",sans-serif';
  // P・D・C・A の輪郭（Dela Gothic One、1000＝1文字の高さ、字の中央が 0,0）。hole は字の穴の範囲 [左,上,右,下]
  const GLYPH = [{"d":["M49.5 -362Q248.5 -362 326.5 -291.5Q404.5 -221 404.5 -93Q404.5 -5 373.5 56.5Q342.5 118 264.5 152.5Q186.5 187 49.5 187H-158.5V363H-404.5Q-396.5 169 -396.5 0Q-396.5 -169 -404.5 -363H-158.5V-362Z","M-20.5 -6Q62.5 -6 104 -12.5Q145.5 -19 162 -36Q178.5 -53 178.5 -86Q178.5 -119 163 -135.5Q147.5 -152 106 -158Q64.5 -164 -20.5 -164H-158.5V-6Z"],"hole":[-158,-164,178,-6]},{"d":["M406.5 0.5Q406.5 111.5 356.5 194.5Q306.5 277.5 206.5 323Q106.5 368.5 -39.5 368.5Q-128.5 368.5 -220.5 368.5Q-312.5 368.5 -406.5 367.5Q-398.5 170.5 -398.5 0.5Q-398.5 -171.5 -406.5 -358.5Q-287.5 -368.5 -86.5 -368.5Q101.5 -368.5 210.5 -323Q319.5 -277.5 363 -197Q406.5 -116.5 406.5 0.5Z","M-11.5 169.5Q81.5 169.5 112.5 124.5Q143.5 79.5 143.5 0.5Q143.5 -75.5 111 -122.5Q78.5 -169.5 -11.5 -169.5Q-108.5 -169.5 -156.5 -163.5V169.5Z"],"hole":[-156,-170,144,170]},{"d":["M-431.5 8.5Q-431.5 -170.5 -324.5 -274.5Q-217.5 -378.5 8.5 -378.5Q324.5 -378.5 431.5 -161.5Q341.5 -130.5 220.5 -68.5Q191.5 -124.5 129 -151.5Q66.5 -178.5 1.5 -178.5Q-94.5 -178.5 -141.5 -128Q-188.5 -77.5 -188.5 -3.5Q-188.5 76.5 -138 127Q-87.5 177.5 16.5 177.5Q99.5 177.5 148.5 150Q197.5 122.5 220.5 62.5Q302.5 106.5 430.5 161.5Q380.5 282.5 263.5 330.5Q146.5 378.5 8.5 378.5Q-217.5 378.5 -324.5 282.5Q-431.5 186.5 -431.5 8.5Z"],"hole":null},{"d":["M206 363Q187 306 155 220H-164L-214 363H-465L-185 -363H183L465 363Z","M98 64Q60 -41 20 -146L-4 -211Q-39 -120 -107 64Z"],"hole":[-107,-211,98,64]}];
  const SHAPE = GLYPH.map(g => new Path2D(g.d.join(''))), HOLE = GLYPH.map(g => g.d[1] ? new Path2D(g.d[1]) : null);

  /* ----- 時間 ----- */
  function beat(t) { // k：何拍目か（12は締め）、i：どの文字の番か、f：拍の中の進み、u：通しの拍数、lap：何周目か
    t = (t % LEN + LEN) % LEN; let k, f, len;
    if (t < 4) { len = 1; k = Math.floor(t); f = t - k; }
    else if (t < 6) { len = .5; const q = (t - 4) / len; k = 4 + Math.floor(q); f = q % 1; }
    else if (t < 7) { len = .25; const q = (t - 6) / len; k = 8 + Math.floor(q); f = q % 1; }
    else { len = 1; k = 12; f = t - 7; }
    return { t, k, f, len, i: k % 4, u: k + f, s: f * len, lap: Math.min(2, k >> 2), fin: k === 12 ? f : -1 };
  }
  const BEATS = [0, 1, 2, 3, 4, 4.5, 5, 5.5, 6, 6.25, 6.5, 6.75, 7]; // 各拍が始まる秒

  /* ----- 動きと色の道具 ----- */
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, p) => a + (b - a) * p, seg = (v, a, b) => cl((v - a) / (b - a));
  const ez = p => p * p * (3 - 2 * p), out = p => 1 - (1 - p) ** 3, into = p => p * p * p;
  const back = p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;                                       // 少し行き過ぎて戻る
  const boing = p => p >= 1 ? 1 : p <= 0 ? 0 : 1 - Math.cos(p * Math.PI * 3.2) * (1 - p) ** 2;          // ばね
  const rnd = (a, b = 0) => { const v = Math.sin(a * 91.7 + b * 47.3 + 11.1) * 43758.5; return v - Math.floor(v); };
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const tone = (a, b, p) => { const m = rgb(a), n = rgb(b); return '#' + m.map((v, j) => Math.round(mix(v, n[j], cl(p))).toString(16).padStart(2, '0')).join(''); };
  const far = (a, b) => { const m = rgb(a), n = rgb(b); return Math.hypot(...m.map((v, j) => v - n[j])) / 441; };
  const vivid = h => { const c = rgb(h), a = Math.max(...c), b = Math.min(...c); return a - b > 70 && a > 110; };

  /* 色。picks は文字ごとの { word, side, edge, shade }。選んでいないものは空にしておくと、案ごとの色になる。
     文字の色は場面の地の色にもなるので、まっ黒とまっ白だけは少し寄せて、白い単語と黒い線が埋もれないようにする */
  const SAMPLE = ['#ff4a3d', '#ffc91f', '#12b886', '#4263ff'];
  const light = h => { const c = rgb(h); return (.3 * c[0] + .59 * c[1] + .11 * c[2]) / 255; };
  const tame = h => { const l = light(h); return l < .26 ? tone(h, '#ffffff', (.26 - l) / (1 - l)) : l > .86 ? tone(h, '#000000', 1 - .86 / l) : h; };
  let EDGE = [], SIDE = []; // draw のたびに k のものへ入れかえる
  function setup(text, picks = []) {
    const P = SAMPLE.map((_, i) => picks[i] || {}), K = P.map((p, i) => p.word ? tame(p.word) : p.shade && vivid(p.shade) ? p.shade : SAMPLE[i]);
    // 同じ色が並ぶと次の文字が見分けられないので、明るさをずらす。元の色に近い順に試し、前の文字のどれからも離れたものを使う
    const gap = (i, c) => Math.min(...K.slice(0, i).map(o => far(o, c)));
    for (let i = 1; i < 4; i++) if (gap(i, K[i]) < .13) {
      const tries = Array.from({ length: 16 }, (_, j) => .16 + j * .04).flatMap(p => [tone(K[i], '#000000', p), tone(K[i], '#ffffff', p)]).filter(c => light(c) >= .2 && light(c) <= .9);
      K[i] = tries.find(c => gap(i, c) >= .13) || tries.sort((a, b) => gap(i, b) - gap(i, a))[0];
    }
    sizes.clear(); // 書体が届く前に測った幅を使い続けない
    return { T: text, K, edge: P.map(p => p.edge), side: P.map(p => p.side), cache: {} };
  }
  // 使い終わった絵を手放す
  function clear(k) { if (!k) return; for (const v of Object.values(k.cache)) { const c = v && (v.c || v); if (c && c.getContext) c.width = c.height = 0; } k.cache = {}; }

  /* 向きの決まり：P→D→C→A は右回りに並べ、矢印も右回り。文字の輪ごと回すときは左へ回す。
     こうすると、いつも P→D→C→A の順で上に来る（右へ回すと P→A→C→D と逆になる） */
  /* ----- 描く道具 ----- */
  const at = (x, cx, cy, rot, sx, sy, fn) => { x.save(); x.translate(cx, cy); if (rot) x.rotate(rot); x.scale(sx, sy); fn(); x.restore(); };
  const fill = (x, c) => { x.fillStyle = c; x.fillRect(-60, -60, W + 120, H + 120); };
  const dot = (x, cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, Math.max(0, r), 0, TAU); x.fill(); };
  const box = (x, a, b, w, h, r, c, lw, lc) => { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); if (c) { x.fillStyle = c; x.fill(); } if (lw) { x.lineWidth = lw; x.strokeStyle = lc || INK; x.stroke(); } };
  // 大きな1文字。dx,dy は奥行きの向きと長さ（1000＝1文字の高さ）
  function glyph(x, i, cx, cy, s, { face = '#fff', line = EDGE[i] || INK, side = SIDE[i] || INK, lw = 34, dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, over } = {}) {
    x.save(); x.translate(cx, cy); if (rot) x.rotate(rot); x.scale(s / 1000 * sx, s / 1000 * sy); x.lineJoin = 'round'; x.lineWidth = lw;
    if (dx || dy) { x.fillStyle = x.strokeStyle = side; const n = Math.ceil(Math.hypot(dx, dy) * s / 1000 / 5); for (let j = n; j > 0; j--) { x.save(); x.translate(dx * j / n, dy * j / n); if (lw) x.stroke(SHAPE[i]); x.fill(SHAPE[i]); x.restore(); } }
    if (lw) { x.strokeStyle = line; x.stroke(SHAPE[i]); }
    x.fillStyle = face; x.fill(SHAPE[i]); if (over) over(); x.restore();
  }
  const sizes = new Map();
  function span(x, s) { let m = sizes.get(s); if (!m) { x.save(); x.font = `400 100px ${FONT}`; const a = [0]; for (let j = 1; j <= s.length; j++) a.push(x.measureText(s.slice(0, j)).width); x.restore(); sizes.set(s, m = a); } return m; }
  // 単語。幅 max に収まる大きさまで自動で縮む。move(j) を渡すと1字ずつ {y,s,r,a} だけ動かす
  // 4つの単語は、いちばん長い単語が収まる大きさにそろえる。長いときは、4つとも同じだけ細身にして、高さを残す
  let team = [];
  function fit(x, s, max, size, extra) {
    const u = Math.max(...(team.includes(s) ? team : [s]).map(w => span(x, w)[w.length] / 100)), thin = cl(1.36 - u * .06, .78, 1);
    return [Math.min(size, max / (u * thin + extra)), thin];
  }
  function word(x, s, cx, cy, max, size, { face = '#fff', line = INK, lw = .16, d = 0, side = INK, rot = 0, move, hollow, z = 1 } = {}) { // max はふちと影も入れた幅。z は、大きさを決めたあとの拡大
    const m = span(x, s), [e, thin] = fit(x, s, max, size, lw + d), all = m[s.length] * e / 100;
    x.save(); x.translate(cx, cy); if (rot) x.rotate(rot); if (window.WORDLOG) WORDLOG(x, s, all * thin / 2 * z, e * z, thin); x.scale(thin * z, z); x.font = `400 ${e}px ${FONT}`; x.textBaseline = 'alphabetic'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = e * lw;
    const put = (c, X, Y) => {
      if (d) { x.fillStyle = x.strokeStyle = side; const n = Math.ceil(d * e / 5); for (let j = n; j > 0; j--) { const o = d * e * j / n; if (lw) x.strokeText(c, X + o, Y + o); x.fillText(c, X + o, Y + o); } }
      if (lw) { x.strokeStyle = line; x.strokeText(c, X, Y); } if (!hollow) { x.fillStyle = face; x.fillText(c, X, Y); }
    };
    if (!move) put(s, 0, e * .36);
    else for (let j = 0; j < s.length; j++) {
      const q = move(j, s.length); if (!q || q.s === 0) continue;
      x.save(); x.translate((m[j] + m[j + 1]) / 200 * e - all / 2, (q.y || 0) * e); if (q.r) x.rotate(q.r); if (q.s != null) x.scale(q.s, q.s * (q.t || 1)); if (q.a != null) x.globalAlpha = q.a; put(s[j], 0, e * .36); x.restore();
    }
    x.restore(); return e;
  }
  // 1字ずつ跳んで入ってくる動き。sec は始まってからの秒、len は拍の長さ
  const jump = (sec, len = 1) => (j, n) => { const p = seg(sec, j * .3 * len / n, j * .3 * len / n + .26 * Math.sqrt(len)); return { s: p ? back(p) : 0, y: (1 - out(p)) * .9, r: (1 - p) * -.35 }; };
  function rays(x, cx, cy, c, n, turn, r = 1500) { x.fillStyle = c; for (let j = 0; j < n; j++) { const a = j / n * TAU + turn; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, a, a + TAU / n / 2); x.fill(); } }
  function burst(x, cx, cy, p, { n = 16, r = 260, c = [INK], size = 16, seed = 1, line } = {}) { // 飛び散る粒、または線
    if (p <= 0 || p >= 1) return; const e = out(p);
    for (let j = 0; j < n; j++) {
      const a = (j + rnd(j, seed) * .8) / n * TAU, R = r * (.45 + rnd(seed, j) * .75), col = c[j % c.length];
      if (line) { x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = size * (1 - p); x.beginPath(); x.moveTo(cx + Math.cos(a) * R * (.35 + e * .5), cy + Math.sin(a) * R * (.35 + e * .5)); x.lineTo(cx + Math.cos(a) * R * (.35 + e * .8), cy + Math.sin(a) * R * (.35 + e * .8)); x.stroke(); }
      else dot(x, cx + Math.cos(a) * R * e, cy + Math.sin(a) * R * e + p * p * r * .35, size * (.4 + rnd(j, 7) * .8) * (1 - p), col);
    }
  }
  function wipe(x, cx, cy, p, c) { if (p >= 1) fill(x, c); else if (p > 0) dot(x, cx, cy, 1500 * p * p + 40 * p, c); }
  // 締めで使う形：4つの角に P→D→C→A を右回りに置き、下に単語を添える
  const CORNER = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  function corners(x, k, p, { turn = 0, gx = 178, gy = 250, em = 300, cy = H / 2, face = i => k.K[i], text = '#fff' } = {}) {
    CORNER.forEach(([a, b], i) => {
      const q = back(seg(p, i * .1, i * .1 + .45)); if (q <= 0) return; const A = Math.atan2(b * gy, a * gx) + turn, R = Math.hypot(gx, gy), X = W / 2 + Math.cos(A) * R, Y = cy + Math.sin(A) * R;
      glyph(x, i, X, Y - 30, em * q, { face: face(i), dx: 50, dy: 60 }); word(x, k.T[i], X, Y + em * .5 + 8, 325, 74, { face: text, z: q });
    });
  }

  /* ===== 1. 食べ合い ===== */
  const EAT = [300, 360, 440, 540];
  function chomper(x, i, cx, cy, s, open, c, { look = 0, sx = 1, sy = 1, blink } = {}) { const line = EDGE[i] || INK, side = SIDE[i] || INK; // 字を上下に割り、右はしを軸に口を開ける
    at(x, cx, cy, 0, s / 1000 * sx, s / 1000 * sy, () => {
      const hx = i === 2 ? 60 : 330, hy = 30, up = open * .95, dn = open * .38; x.lineJoin = 'round';
      if (open > .02) { // 口の中
        const R = hx + 420, a = Math.PI + up, b = Math.PI - dn; x.fillStyle = '#7d0a1c'; x.strokeStyle = INK; x.lineWidth = 34; x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + Math.cos(a) * R, hy + Math.sin(a) * R); x.quadraticCurveTo(hx - R * .9, hy, hx + Math.cos(b) * R, hy + Math.sin(b) * R); x.closePath(); x.stroke(); x.fill();
        x.fillStyle = '#ff6f8b'; x.beginPath(); x.ellipse(hx - 330, hy + 70 * open, 230, 62 * open + 14, -dn * .6, 0, TAU); x.fill();
      }
      const half = (top, rot) => { x.save(); x.translate(hx, hy); x.rotate(rot); x.translate(-hx, -hy); x.beginPath(); x.rect(-900, top ? -900 : hy, 1800, 900); x.clip();
        x.fillStyle = side; for (let j = 6; j > 0; j--) { x.save(); x.translate(j * 10, j * 12); x.fill(SHAPE[i]); x.strokeStyle = side; x.lineWidth = 36; x.stroke(SHAPE[i]); x.restore(); }
        x.strokeStyle = line; x.lineWidth = 36; x.stroke(SHAPE[i]); x.fillStyle = c; x.fill(SHAPE[i]); x.restore();
        if (open > .02) { x.save(); x.translate(hx, hy); x.rotate(rot); x.translate(-hx, -hy); x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 14; for (let j = 0; j < 6; j++) { const X = -400 + j * 104, h = (top ? 78 : -78) * cl(open * 2); x.beginPath(); x.moveTo(X, hy); x.lineTo(X + 52, hy + h); x.lineTo(X + 104, hy); x.closePath(); x.fill(); x.stroke(); } x.restore(); } };
      if (open > .02) { half(false, -dn); half(true, up); } else { x.fillStyle = x.strokeStyle = side; x.lineWidth = 36; for (let j = 6; j > 0; j--) { x.save(); x.translate(j * 10, j * 12); x.stroke(SHAPE[i]); x.fill(SHAPE[i]); x.restore(); } x.strokeStyle = line; x.stroke(SHAPE[i]); x.fillStyle = c; x.fill(SHAPE[i]); }
      x.save(); x.translate(hx, hy); x.rotate(up); x.translate(-hx, -hy); // 目
      for (const X of [-210, 10]) { x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 26; if (blink) { x.lineCap = 'round'; x.lineWidth = 34; x.beginPath(); x.arc(X, -400, 84, .35, Math.PI - .35); x.stroke(); continue; } x.beginPath(); x.ellipse(X, -350, 104, 118, 0, 0, TAU); x.fill(); x.stroke(); if (!blink) dot(x, X + look * 46, -338, 50, INK), dot(x, X + look * 46 + 16, -358, 16, '#fff'); }
      x.restore();
    });
  }
  function eat(x, b, k) {
    const i = b.i, n = (i + 1) % 4, bg = j => k.K[(j + 2) % 4], hold = [.5, .34, .16][b.lap], cy = 520;
    fill(x, bg(i)); rays(x, 360, cy, '#ffffff2e', 12, b.t * TAU / 8);
    if (b.fin < 0) {
      const p = seg(b.f, hold, 1), open = p < .62 ? out(p / .62) : p < .84 ? 1 : 1 - seg(p, .84, .94), big = n === 0 ? mix(170, 300, seg(p, .1, .9)) : EAT[n];
      const suck = into(seg(p, .56, .86)), s0 = b.k ? boing(seg(b.s, 0, .5 * Math.sqrt(b.len))) : 1, puff = 1 + .28 * (1 - s0), X0 = b.k ? mix(430, 360, out(seg(b.f, 0, .22))) : 360, eaterX = mix(W + 420, 430, out(seg(p, 0, .6)));
      if (b.f > .84) wipe(x, 430, cy, seg(p, .86, 1) * .3, bg(n));
      x.fillStyle = '#0000002e'; x.beginPath(); x.ellipse(mix(X0, 480, suck), cy + EAT[i] * .42, EAT[i] * .42 * (1 - suck), 22, 0, 0, TAU); x.fill();
      const shake = p > .2 ? Math.sin(b.t * 90) * 7 * p : 0, eater = () => chomper(x, n, eaterX, cy, big * (n === 0 ? 1 + 1.7 * open * seg(p, .1, .6) : 1 + .1 * open), open * (n === 0 ? .98 : .8), k.K[n], { look: -1 });
      if (p > 0) eater();
      if (suck < 1) chomper(x, i, mix(X0 + shake, eaterX + 10, suck), mix(cy, cy + 20, suck), EAT[i] * (1 - suck * .9), 0, k.K[i], { look: p > 0 ? 1 : .2, sx: puff, sy: 2 - puff > .7 ? 1 / puff ** .5 : .8, blink: p === 0 && b.f > .3 && b.f < .36 });
      if (p > .9) burst(x, 330, cy, seg(p, .88, 1.3), { n: 10, r: 330, line: 1, size: 20, c: ['#fff'] });
      word(x, k.T[i], 360, 985, 640, 190, { d: .1, move: jump(b.s, b.len), rot: -.04 });
      if (b.lap < 1 && p > .3) word(x, k.T[n], 360, 1170, 420, 60, { move: jump(b.s - .7, .6), face: k.K[n] });
    } else { // P が満腹になり、4つの単語をまとめて吐き出す
      const f = b.fin, belch = seg(f, .16, .3) * (1 - seg(f, .62, .74)), s = mix(2.05, 1, ez(seg(f, .2, .74))), px = mix(430, 360, out(seg(f, 0, .16))) + 150 * seg(f, .1, .25) * (1 - seg(f, .7, .95));
      chomper(x, 0, px, mix(cy, cy + 60, belch), EAT[0] * s * (f < .16 ? 1 + .14 * Math.sin(f / .16 * Math.PI) : 1), belch * .85, k.K[0], { look: -.4, blink: f < .14 });
      k.T.forEach((w, j) => { const q = seg(f, .22 + j * .055, .42 + j * .055), z = seg(f, .8 + j * .03, .93 + j * .02); if (q > 0 && z < 1) word(x, w, mix(260, 360, out(q)), mix(cy, 790 + j * 128, back(q)) + into(z) * 900, 600, 118, { z: out(q), face: k.K[j], d: .09, rot: (1 - q) * -1.2 + (j % 2 ? .03 : -.04) }); });
    }
  }

  /* ===== 2. 変身（1つのやわらかい玉が、P→D→C→A と形を変え続ける） ===== */
  function field(i, N) { // 字の内側までの距離。形と形のあいだをなめらかにつなぐのに使う
    const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.translate(N / 2, N / 2); x.scale(N / 1240, N / 1240); x.fill(SHAPE[i]);
    const px = x.getImageData(0, 0, N, N).data, edt = inside => {
      const g = new Float64Array(N * N), v = new Int32Array(N), z = new Float64Array(N + 1), f = new Float64Array(N), d = new Float64Array(N);
      for (let j = 0; j < N * N; j++) { const a = px[j * 4 + 3] / 255, q = inside ? a : 1 - a; g[j] = q > .5 ? 1e9 : 0; }
      const pass = (get, set) => { for (let q = 0; q < N; q++) f[q] = get(q); let r = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
        for (let q = 1; q < N; q++) { let s; do { s = ((f[q] + q * q) - (f[v[r]] + v[r] * v[r])) / (2 * q - 2 * v[r]); } while (s <= z[r] && --r > -1); r++; v[r] = q; z[r] = s; z[r + 1] = 1e9; }
        r = 0; for (let q = 0; q < N; q++) { while (z[r + 1] < q) r++; d[q] = (q - v[r]) ** 2 + f[v[r]]; } for (let q = 0; q < N; q++) set(q, d[q]); };
      for (let a = 0; a < N; a++) pass(q => g[q * N + a], (q, w) => { g[q * N + a] = w; }); for (let a = 0; a < N; a++) pass(q => g[a * N + q], (q, w) => { g[a * N + q] = w; }); return g; };
    const A = edt(true), B = edt(false), o = new Float32Array(N * N); for (let j = 0; j < o.length; j++) o[j] = (Math.sqrt(A[j]) - Math.sqrt(B[j])) / N; c.width = c.height = 0; return o; // 内側が＋
  }
  function jelly(k, N, slot = 0) { // 玉を描く小さな画面
    const q = k.cache['j' + N + slot]; if (q) return q; const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    return k.cache['j' + N + slot] = { c, x, im: x.createImageData(N, N), h: new Float32Array(N * N) };
  }
  function mold(k, N, slot, F, a, b, e, round, col, wob) { // 2つの形を混ぜ、光を当てて画面にする
    const J = jelly(k, N, slot), d = J.im.data, h = J.h, A = F[a], B = F[b], [r, g, bl] = rgb(col), [lr, lg, lb] = rgb(tone(EDGE[a] || INK, EDGE[b] || INK, e)), R = .085;
    for (let y = 0, j = 0; y < N; y++) for (let X = 0; X < N; X++, j++) {
      let v = A[j] + (B[j] - A[j]) * e; if (round > 0) { const u = X / N - .5, w = y / N - .5, an = Math.atan2(w, u); v += (.27 + .022 * Math.sin(an * 5 + wob) - Math.sqrt(u * u + w * w) - v) * round; } h[j] = v;
    }
    for (let n = 0; n < 2; n++) { const w = N > 200 ? 3 : 2, q = J.q || (J.q = new Float32Array(N * N)), z = 2 * w + 1; // ならして、しわを消す
      for (let y = 0; y < N; y++) { let a = 0; const o = y * N; for (let X = -w; X <= w; X++) a += h[o + Math.max(0, X)]; for (let X = 0; X < N; X++) { q[o + X] = a / z; a += h[o + Math.min(N - 1, X + w + 1)] - h[o + Math.max(0, X - w)]; } }
      for (let X = 0; X < N; X++) { let a = 0; for (let y = -w; y <= w; y++) a += q[Math.max(0, y) * N + X]; for (let y = 0; y < N; y++) { h[y * N + X] = a / z; a += q[Math.min(N - 1, y + w + 1) * N + X] - q[Math.max(0, y - w) * N + X]; } } }
    for (let y = 0, j = 0; y < N; y++) for (let X = 0; X < N; X++, j++) {
      const v = h[j], o = j * 4, al = (v + .024) * N * .8 + .5; if (al <= 0) { d[o + 3] = 0; continue; }
      const m = Math.max(0, 1 - Math.max(0, v) / R), nz = Math.sqrt(Math.max(.02, 1 - m * m)), L = h[j - 1] ?? v, Q = h[j + 1] ?? v, U = h[j - N] ?? v, D = h[j + N] ?? v, gx = Q - L, gy = D - U, gl = Math.hypot(gx, gy) || 1, nx = -gx / gl * m, ny = -gy / gl * m;
      const li = nx * -.45 + ny * -.62 + nz * .64, sp = Math.max(0, nx * -.32 + ny * -.5 + nz * .8) ** 26, rim = m ** 4 * Math.max(0, ny) * .55, s = .5 + .62 * Math.max(0, li), ink = cl(v * N * .8 + .5);
      d[o] = (r * s + 255 * (sp * .95 + rim)) * ink + lr * (1 - ink); d[o + 1] = (g * s + 255 * (sp * .95 + rim)) * ink + lg * (1 - ink); d[o + 2] = (bl * s + 255 * (sp * .95 + rim)) * ink + lb * (1 - ink); d[o + 3] = al >= 1 ? 255 : al * 255;
    }
    J.x.putImageData(J.im, 0, 0); return J.c;
  }
  function morph(x, b, k) {
    const N = k.fine ? 300 : 150, F = k.cache['f' + N] || (k.cache['f' + N] = [0, 1, 2, 3].map(i => field(i, N))), i = b.i, n = (i + 1) % 4, h = [.62, .5, .3][b.lap], p = b.fin < 0 ? ez(seg(b.f, h, 1)) : 0, base = tone(tone(k.K[i], k.K[n], p), INK, .74);
    fill(x, base);
    for (let r = 0; r < 9; r++) { // 単語が壁紙のように流れる
      const w = k.T[i], m = span(x, w)[w.length] * 1.5 + 60, dir = r % 2 ? 1 : -1, o = ((dir * b.t / 8 * (2 + r % 3) * m + r * 90) % m + m) % m; x.save(); x.font = `400 150px ${FONT}`; x.textAlign = 'left'; x.fillStyle = tone(base, k.K[i], .2); for (let X = o - m; X < W; X += m) x.fillText(w, X, 130 + r * 146); x.restore();
    }
    const cy = 540, put = (c, X, Y, s, sx = 1, sy = 1) => { x.imageSmoothingQuality = 'high'; x.drawImage(c, X - s * sx / 2, Y - s * sy / 2, s * sx, s * sy); };
    // 側面の色を選んだときだけ、同じ形をその色で塗って右下へ重ね、厚みにする
    const thick = (c, X, Y, s, col, sx = 1, sy = 1) => { if (!col) return; const o = k.cache.thick ||= document.createElement('canvas'); o.width = o.height = c.width; const y = o.getContext('2d'); y.drawImage(c, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = col; y.fillRect(0, 0, o.width, o.width); for (let j = 8; j > 0; j--) put(o, X + s * .007 * j, Y + s * .008 * j, s, sx, sy); };
    const solid = (c, X, Y, s, col, sx, sy) => { thick(c, X, Y, s, col, sx, sy); put(c, X, Y, s, sx, sy); };
    if (b.fin < 0) {
      const st = b.k ? boing(seg(b.s, 0, .55 * Math.sqrt(b.len))) : 1, sq = 1 + .16 * (1 - st), mid = Math.sin(p * Math.PI); burst(x, 360, cy, b.k ? seg(b.s, 0, .5) : 1, { n: 18, r: 430, size: 30, c: [k.K[i], '#fff', k.K[i]], seed: b.k });
      x.fillStyle = '#00000055'; x.beginPath(); x.ellipse(360, 900, 210 - mid * 60, 24, 0, 0, TAU); x.fill();
      solid(mold(k, N, 0, F, i, n, p, .85 * mid, tone(k.K[i], k.K[n], p), b.t * 9), 360, cy - mid * 50, 800, SIDE[i] || SIDE[n] ? tone(SIDE[i] || INK, SIDE[n] || INK, p) : '', sq * (1 - mid * .08), (2 - sq) * (1 + mid * .08));
      word(x, k.T[i], 360, 1050, 640, 180, { d: .09, move: jump(b.s, b.len), side: tone(k.K[i], INK, .35) });
    } else { // 4つに分かれて1周し、また1つに戻って P になる
      const f = b.fin, sp = ez(seg(f, .1, .34)) * (1 - ez(seg(f, .7, .92))), a = -Math.PI / 2 - ez(seg(f, .08, .94)) * TAU;
      if (sp < .02) { const r = f < .5 ? ez(seg(f, 0, .1)) : 1 - ez(seg(f, .92, 1)); solid(mold(k, N, 0, F, 0, 0, 0, r, k.K[0], b.t * 9), 360, cy, 800, SIDE[0]); }
      else { const M = N >> 1, G = k.cache['f' + M] || (k.cache['f' + M] = [0, 1, 2, 3].map(j => field(j, M))); [3, 2, 1, 0].forEach(j => { const A = a + j * TAU / 4; solid(mold(k, M, j, G, j, j, 0, 1 - cl(sp * 1.6), tone(k.K[0], k.K[j], sp * 2), b.t * 9 + j), 360 + Math.cos(A) * 215 * sp, cy + Math.sin(A) * 265 * sp, mix(800, 430, sp), SIDE[j]); }); }
      k.T.forEach((w, j) => { const q = seg(f, .16 + j * .1, .34 + j * .1), z = seg(f, .82, .96); if (q > 0 && z < 1) word(x, w, 192 + (j === 1 || j === 2 ? 336 : 0), 1040 + (j > 1 ? 116 : 0), 320, 92, { z: back(q) * (1 - z), face: k.K[j], d: .08 }); });
    }
  }

  /* ===== 3. 巨大な歯車（最後に引くと、機械まるごとが次の P の穴の中に入っている） ===== */
  const GP = [[-300, -300], [300, -300], [300, 300], [-300, 300]], TEETH = 16, NEST = .046;
  const cog = (() => { const p = new Path2D(), n = TEETH, s = TAU / n; for (let j = 0; j < n; j++) { const a = j * s; [[-.31, 268], [-.17, 330], [.17, 330], [.31, 268]].forEach(([o, r], q) => { const A = a + o * s; p[j || q ? 'lineTo' : 'moveTo'](Math.cos(A) * r, Math.sin(A) * r); }); } p.closePath(); return p; })();
  function machine(x, k, turn, live, sec, len, deep, tiny) {
    GP.forEach(([cx, cy], i) => {
      const dir = i % 2 ? -1 : 1, rot = dir * turn + (i % 2 ? TAU / TEETH / 2 : 0), hit = i === live ? 1 - seg(sec, 0, .5 * len) : 0;
      x.save(); x.translate(cx, cy); x.save(); x.rotate(rot); x.lineJoin = 'round';
      if (!tiny) { x.save(); x.rotate(-rot); x.translate(14, 20); x.rotate(rot); x.fillStyle = INK; x.fill(cog); x.restore(); }
      x.lineWidth = 14; x.strokeStyle = INK; x.fillStyle = k.K[i]; x.stroke(cog); x.fill(cog);
      if (!tiny) { for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; dot(x, Math.cos(a) * 243, Math.sin(a) * 243, 11, INK); } x.lineWidth = 6; x.strokeStyle = '#ffffff66'; x.beginPath(); x.arc(0, 0, 262, 0, TAU); x.stroke(); }
      x.restore(); dot(x, 0, 0, 222, INK); dot(x, 0, 0, 212, tone('#ffffff', k.K[i], .1 + hit * .5));
      const s = 300 * (1 + .16 * hit); glyph(x, i, 0, -48, s, { face: INK, lw: EDGE[i] ? 30 : 10, dx: SIDE[i] ? 44 : 0, dy: SIDE[i] ? 52 : 0 });
      if (tiny) { x.restore(); return; }
      if (i === 0) { x.save(); x.translate(0, -48); x.scale(s / 1000, s / 1000); x.fillStyle = '#20202b'; x.fill(HOLE[0]); x.restore(); }
      if (i === 0 && deep) { const q = s / 1000, h = GLYPH[0].hole, hx = (h[0] + h[2]) / 2 * q, hy = -48 + (h[1] + h[3]) / 2 * q; x.save(); x.translate(hx, hy); x.scale(NEST * .8, NEST * .8); machine(x, k, turn, -1, 0, 1, 0, 1); x.restore(); }
      x.save(); x.beginPath(); x.rect(-190, 78, 380, 92); x.restore(); word(x, k.T[i], 0, 128, 330, 92, { face: INK, lw: 0, move: i === live && len === 1 ? jump(sec, 1) : null });
      x.restore();
    });
  }
  const holeP = (() => { const h = GLYPH[0].hole, q = .3; return [GP[0][0] + (h[0] + h[2]) / 2 * q, GP[0][1] - 48 + (h[1] + h[3]) / 2 * q]; })();
  function gears(x, b, k) {
    const i = b.i, e = b.fin < 0 ? back(seg(b.f, 0, .45)) : 0, turn = (b.k + (b.fin < 0 ? e : ez(seg(b.fin, .05, .9)) * 4 + 0)) * TAU / 8, g = '#ffb703';
    fill(x, '#20202b'); x.strokeStyle = '#2d2d3c'; x.lineWidth = 3; x.beginPath(); for (let j = -1; j < 15; j++) { x.moveTo(j * 60, -60); x.lineTo(j * 60, H + 60); } for (let j = -1; j < 24; j++) { x.moveTo(-60, j * 60); x.lineTo(W + 60, j * 60); } x.stroke();
    for (const [X, Y, S, d] of [[60, 1130, 1.25, 1], [700, 1010, .8, -1], [690, 70, 1.1, 1], [90, 190, .7, -1]]) { x.save(); x.translate(X, Y); x.scale(S, S); x.rotate(d * b.t / 8 * TAU / 4); x.fillStyle = '#2b2b3a'; x.fill(cog); dot(x, 0, 0, 120, '#20202b'); x.restore(); }
    let z, cx, cy; const o = b.k ? (b.i + 3) % 4 : 0, m = ez(seg(b.f, 0, .3));
    const Z = [1.02, .72, .545], step = [1, .5, 0]; // 周を重ねるほど引いて、全体が見えてくる
    if (b.fin < 0) { const w = b.i === 0 && b.lap ? m : 1, pz = b.lap ? Z[b.lap - 1] : Z[0], ps = b.lap ? step[b.lap - 1] : 1; z = mix(pz, Z[b.lap], w); const fs = b.i === 0 ? ps : step[b.lap]; cx = mix(GP[o][0] * fs, GP[i][0] * step[b.lap], m); cy = mix(GP[o][1] * fs, GP[i][1] * step[b.lap], m); }
    const jolt = b.fin < 0 ? (1 - seg(b.s, 0, .16)) * 9 : 0, sx = Math.sin(b.t * 113) * jolt, sy = Math.cos(b.t * 97) * jolt;
    if (b.fin < 0) { x.save(); x.translate(360 + sx, 640 + sy); x.scale(z, z); x.translate(-cx, -cy); machine(x, k, turn, i, b.s, b.len, 1);
      const p = GP[o], q = GP[i]; if (b.k) burst(x, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, seg(b.s, 0, .38), { n: 18, r: 330, size: 22, c: [g, '#fff', '#ff7b00'], line: 1, seed: b.k }); x.restore(); if (b.lap) word(x, k.T[i], 360, b.lap > 1 ? 170 : 150, 640, 190, { d: .1, face: k.K[i], move: jump(b.s, b.len) }); if (b.lap > 1) word(x, 'PDCA', 360, 1130, 600, 170, { d: .1 }); }
    else { // 外側の機械の座標で、P の穴の中から引いていく
      const p = ez(seg(b.fin, .06, .88)), n = NEST * .8, z0 = Z[2] / n; z = z0 * (Z[0] / z0) ** p; const v = seg(1 / z, 1 / z0, 1 / Z[0]); cx = mix(holeP[0], GP[0][0], v); cy = mix(holeP[1], GP[0][1], v);
      x.save(); x.translate(360, 640); x.scale(z, z); x.translate(-cx, -cy); machine(x, k, turn, -1, 0, 1, 0); x.translate(...holeP); x.scale(n, n); machine(x, k, turn, -1, 0, 1, 0, z * n < .12); x.restore(); }
  }

  /* ===== 4. 玉の仕掛け ===== */
  const TOY = [[0, 0], [640, 420], [560, 1190], [-170, 1000]], TS = 420, BR = 40;
  function ballAt(u) { // 通しの拍数から玉の位置を決める。1周で元の場所に戻る
    u = (u % 12 + 12) % 12; const i = Math.floor(u) % 4, f = u % 1, p = seg(f, .36, 1), fly = (a, b, h) => [mix(a[0], b[0], p), mix(a[1], b[1], p) - 4 * h * p * (1 - p)];
    if (i === 0) { const q = into(seg(f, 0, .36)), a = [mix(-20, 178, q), mix(-196, -118, q)]; return p ? fly([178, -118], [604, 216], 90) : a; }
    if (i === 1) { const a = -Math.PI * .55 + Math.PI * .5 * ez(seg(f, 0, .36)); return p ? fly([640 + Math.cos(-Math.PI * .05) * 212, 420 + Math.sin(-Math.PI * .05) * 196], [735, 1170], -40) : [640 + Math.cos(a) * 212, 420 + Math.sin(a) * 196]; }
    if (i === 2) { const a = ez(seg(f, 0, .36)) * TAU; return p ? fly([735, 1170], [-172, 806], 300) : [650 + Math.cos(a) * 85, 1190 - 20 * Math.cos(a) + Math.sin(a) * 58]; }
    return p ? fly([-172, 806], [-20, -196], 420) : [-172, 806 + Math.sin(seg(f, 0, .36) * Math.PI) * 60];
  }
  function toy(x, b, k) {
    const i = b.i, Z = [1.22, .74, .54], mid = [235, 560], pull = [0, .5, 1];
    const view = (u, lap) => { const j = Math.floor(u) % 4, q = ez(seg(u % 1, .3, 1)), a = TOY[j], c = TOY[(j + 1) % 4], w = pull[lap]; return [mix(mix(a[0], c[0], q), mid[0], w), mix(mix(a[1], c[1], q) - 30, mid[1], w) - [0, 90, 60][lap], Z[lap]]; };
    let v; if (b.fin < 0) { v = view(b.u, b.lap); if (b.lap && b.i === 0) { const w = view(b.u, b.lap - 1), q = ez(seg(b.f, 0, .7)); v = v.map((c, j) => mix(w[j], c, q)); } } else { const q = ez(seg(b.fin, .5, 1)); v = view(8, 2).map((c, j) => mix(c, view(0, 0)[j], q)); }
    const pre = (i + 3) % 4, flo = b.k ? tone(tone(k.K[pre], '#ffffff', .62), tone(k.K[i], '#ffffff', .62), seg(b.s, 0, .25 * b.len)) : tone(k.K[0], '#ffffff', .62); fill(x, flo); x.fillStyle = tone(flo, '#ffffff', .45); const par = [-v[0] * .3, -v[1] * .3]; for (let r = 0; r < 14; r++) for (let c = 0; c < 9; c++) { x.beginPath(); x.arc(((c * 100 + (r % 2) * 50 + par[0]) % 900 + 900) % 900 - 60, ((r * 100 + par[1]) % 1400 + 1400) % 1400 - 40, 16, 0, TAU); x.fill(); }
    x.save(); x.translate(360, 640); x.scale(v[2], v[2]); x.translate(-v[0], -v[1]);
    x.strokeStyle = '#0d0d1255'; x.lineWidth = 9; x.setLineDash([2, 26]); x.lineCap = 'round'; x.beginPath(); for (let j = 0; j <= 160; j++) { const p = ballAt(j / 40); x[j ? 'lineTo' : 'moveTo'](...p); } x.stroke(); x.setLineDash([]); // 玉の通り道
    TOY.forEach(([cx, cy], j) => {
      const on = b.fin < 0 && j === i, s = on ? b.s : 9, hit = on ? 1 - seg(s, 0, .5 * Math.sqrt(b.len)) : 0, wob = Math.sin(hit * 13) * hit;
      x.strokeStyle = INK; x.lineWidth = 10; for (const q of [-200, 200]) { x.beginPath(); x.moveTo(cx + q, cy + 200); x.lineTo(cx + q * .8, cy + 330); x.stroke(); }
      const y = cy + 152, D = { face: k.K[j], dx: 70, dy: 80 }; x.save(); x.translate(cx, y);
      if (j === 0) x.rotate(on ? Math.sin(seg(b.f, 0, .7) * Math.PI) * .26 : 0); if (j === 1) x.rotate(wob * .16); if (j === 2) x.rotate(on ? -Math.sin(seg(b.f, 0, .7) * TAU) * .14 : 0); if (j === 3) { const q = on ? Math.sin(seg(b.f, 0, .36) * Math.PI) * .3 - (b.f > .36 ? wob * .1 : 0) : 0; x.scale(1 + q * .5, 1 - q); }
      glyph(x, j, 0, -152, TS, D); x.restore();
      box(x, cx - 240, y + 14 + hit * 14, 480, 116, 18, INK); if (b.fin < 0 || b.fin > .6) { x.fillStyle = k.K[j]; x.fillRect(cx - 190, y + 64 + hit * 14, 380, 16); } else word(x, k.T[j], cx, y + 72 + hit * 14, 430, 92, { lw: 0, face: k.K[j], z: Math.min(1, back(seg(b.fin, 0, .14))) * (1 - seg(b.fin, .48, .6)) + .01 });
      if (on) burst(x, ...ballAt(b.k), seg(s, 0, .45), { n: 14, r: 210, size: 20, line: 1, c: ['#fff', k.K[j]], seed: b.k });
    });
    const bounce = b.fin < 0 ? 0 : Math.abs(Math.sin(b.fin * Math.PI * 3)) * mix(330, 60, b.fin), now = b.fin < 0 ? ballAt(b.u) : [-20, -196 - bounce];
    if (b.fin < 0) for (let j = 12; j > 0; j--) { const p = ballAt(b.u - j * .035 * (1 + b.lap)); x.globalAlpha = .5 * (1 - j / 13); dot(x, ...p, BR * (1 - j / 15), '#ff5a36'); } x.globalAlpha = 1;
    dot(x, now[0], now[1], BR + 7, INK); dot(x, now[0], now[1], BR, '#ff5a36'); dot(x, now[0] - 13, now[1] - 15, 11, '#fff');
    x.restore(); if (b.fin < 0) word(x, k.T[i], 360, 150, 650, 190, { d: .1, move: jump(b.s, b.len) });
    if (b.fin >= 0) [[150, 260, .02], [560, 430, .14], [180, 900, .26], [560, 1040, .38]].forEach(([X, Y, d], j) => burst(x, X, Y, seg(b.fin, d, d + .45), { n: 26, r: 300, size: 24, c: [k.K[j], '#fff', INK], seed: j + 3 }));
  }

  /* ===== 5. 終わらない穴 ===== */
  const TE = 760, TY = 520, C0 = [360, 640];
  const PORT = GLYPH.map((g, i) => { const h = g.hole || [-150, -150, 150, 150], q = TE / 1000, w = (h[2] - h[0]) * q, v = (h[3] - h[1]) * q; return { q: [360 + (h[0] + h[2]) / 2 * q, TY + (h[1] + h[3]) / 2 * q + (i === 3 ? v * .14 : 0)], s: Math.min(w / W, v / H) * (i === 3 ? .5 : .8) }; });
  function world(x, i, k, c, d) { // それぞれの世界の床の模様
    x.fillStyle = c; x.fillRect(-2600, -1600, 5920, 4480); x.fillStyle = x.strokeStyle = d;
    if (i === 0) for (let r = -7; r < 20; r++) for (let q = -11; q < 17; q++) { x.beginPath(); x.arc(q * 130 + (r % 2 ? 65 : 0), r * 112, 24, 0, TAU); x.fill(); }
    if (i === 1) rays(x, 360, TY, d, 14, 0, 3200);
    if (i === 2) { x.lineWidth = 54; for (let r = 1; r < 15; r++) { x.beginPath(); x.arc(360, TY, r * 130 + 200, 0, TAU); x.stroke(); } }
    if (i === 3) { x.lineWidth = 46; for (let r = -9; r < 19; r++) { x.beginPath(); for (let q = -10; q < 15; q++) x.lineTo(q * 130, r * 140 + (q % 2 ? 46 : -46)); x.stroke(); } }
  }
  function hall(x, i, k, b, deep, main) {
    const c = k.K[i], w = PORT[i]; world(x, i, k, c, tone(c, '#ffffff', .2));
    glyph(x, i, 360, TY, TE, { lw: 40, dx: 60, dy: 70 });
    if (i === 2) { dot(x, ...w.q, 150 * TE / 1000 + 16, INK); }
    if (deep) { x.save(); x.translate(360, TY); x.scale(TE / 1000, TE / 1000); if (HOLE[i]) x.clip(HOLE[i]); else { const p = new Path2D(); p.arc(0, 0, 150, 0, TAU); x.clip(p); } x.scale(1000 / TE, 1000 / TE); x.translate(-360, -TY);
      x.translate(...w.q); x.scale(w.s, w.s); x.translate(-C0[0], -C0[1]); hall(x, (i + 1) % 4, k, b, 0); x.restore();
      if (HOLE[i]) { x.save(); x.translate(360, TY); x.scale(TE / 1000, TE / 1000); x.lineWidth = 22; x.strokeStyle = INK; x.stroke(HOLE[i]); x.restore(); } }
    if (!main) word(x, k.T[i], 360, 1040, 650, 200, { d: .1 });
  }
  function hole(x, b, k) {
    const i = b.i, w = PORT[i], h = [.42, .22, .06][b.lap], p = b.fin < 0 ? seg(b.f, h, 1) : 0, e = p < .5 ? 2 * p * p * (1 - p * .3) / .85 : 1 - (1 - p) ** 2 * 1.4, Q = cl(mix(ez(p), p, .35)), z = w.s ** -Q, fx = [0, 1].map(j => (w.q[j] - w.s * C0[j]) / (1 - w.s));
    x.save(); x.translate(fx[0], fx[1]); x.rotate(Math.sin(p * Math.PI) * .1); x.scale(z, z); x.translate(-fx[0], -fx[1]);
    hall(x, i, k, b, 1, true); x.restore();
    if (b.fin < 0 && p < .8) word(x, k.T[i], 360, 1040, 650, 200, { d: .1, z: 1.001 - into(seg(p, .2, .8)), move: b.k ? null : jump(b.s, 1) });
    if (p > .1 && p < .95) { x.globalAlpha = Math.sin(p * Math.PI) * .7; for (let j = 0; j < 26; j++) { const a = rnd(j, b.k) * TAU, r = 330 + 460 * ((rnd(j, 5) + p * 2) % 1), l = 40 + 160 * p; x.strokeStyle = '#fff'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(360 + Math.cos(a) * r, 640 + Math.sin(a) * r); x.lineTo(360 + Math.cos(a) * (r + l), 640 + Math.sin(a) * (r + l)); x.stroke(); } x.globalAlpha = 1; }
    if (b.fin >= 0) { // P のまわりを4つの単語が1周する
      const f = b.fin, q = back(seg(f, 0, .22)) * (1 - into(seg(f, .82, .98))), a = -ez(seg(f, .05, .95)) * TAU;
      [2, 1, 3, 0].forEach(j => { const A = a - Math.PI / 2 + j * TAU / 4; word(x, k.T[j], 360 + Math.cos(A) * 168 * q, 640 + Math.sin(A) * 500 * q, 330, 128, { z: q, face: '#fff', side: tone(k.K[j], INK, .1), lw: .2, d: .1 }); });
    }
  }

  /* ===== 6. 登り続ける塔（1周で1階上がる。いちばん上は、次の1階につながる） ===== */
  const TA = 225, TF = 640, TD = TF / 4, SKY = [['#ff9a5a', '#ffe0a0'], ['#2fa8ff', '#c9efff'], ['#7ad0ff', '#ffffff'], ['#0a0a2a', '#3a2a86'], ['#ff9a5a', '#ffe0a0']];
  function person(x, X, Y, s, step, c) { // 塔を駆け上がる人
    x.save(); x.translate(X, Y); x.scale(s, s); x.lineCap = x.lineJoin = 'round'; const a = Math.sin(step) * .9, limb = (x0, y0, r, l) => { x.moveTo(x0, y0); x.lineTo(x0 + Math.sin(r) * l, y0 + Math.cos(r) * l); };
    const all = () => { x.beginPath(); limb(0, -44, a, 40); limb(0, -44, -a, 40); limb(4, -82, -a * 1.2 + .3, 34); limb(4, -82, a * 1.2 + .3, 34); x.moveTo(0, -46); x.lineTo(6, -84); x.stroke(); };
    x.strokeStyle = INK; x.lineWidth = 30; all(); dot(x, 10, -112, 30, INK); x.strokeStyle = c; x.lineWidth = 15; all(); dot(x, 10, -112, 22, c); x.restore();
  }
  function tower(x, b, k) {
    const hold = [.38, .2, 0][b.lap], e = ez(seg(b.f, hold, 1)), U = b.fin < 0 ? b.k + e : 12 + 8 * ez(seg(b.fin, 0, .96)), th = U * TAU / 4, Y0 = 860, tilt = .2;
    const ST = [0, 4.5, 8, 11, 20.01], a = [3, 2, 1, 0].find(j => U >= ST[j]), q = seg(U, ST[a] + (a === 3 ? 4 : 0), ST[a + 1]), sky = [0, 1].map(j => tone(SKY[a][j], SKY[a + 1][j], q)), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const Y = h => Y0 - (h - U) * TD, bgY = (h, p) => 1000 - (h - U) * TD * p; // h は拍を単位にした高さ
    if (U > 7) { x.fillStyle = '#fff'; x.globalAlpha = seg(U, 7.5, 10) * (1 - seg(U, 16, 19)); for (let j = 0; j < 70; j++) x.fillRect(rnd(j, 1) * W, (rnd(j, 2) * H + U * 14 * (1 + j % 3)) % H, 3 + j % 4, 3 + j % 4); x.globalAlpha = 1; const m = bgY(12.6, .6); dot(x, 590, m, 92, '#ffe9a8'); dot(x, 562, m - 22, 16, '#f0cf7d'); dot(x, 622, m + 26, 22, '#f0cf7d'); }
    for (let n = 0; n < 32; n++) { const j = n % 16, y = bgY((n > 15 ? 20 : 0) + 3 + j * .34, .8), X = (rnd(j, 4) * 900 + b.t / 8 * 960 * (j % 2 ? 1 : -1) + 1920) % 960 - 120, r = 46 + rnd(j) * 40; if (y > -150 && y < H + 150) { x.fillStyle = '#ffffffe0'; x.beginPath(); x.arc(X, y, r, 0, TAU); x.arc(X + r, y - r * .5, r * .9, 0, TAU); x.arc(X + r * 1.9, y, r * .8, 0, TAU); x.fill(); x.fillRect(X, y, r * 1.9, r * .8); } }
    const ground = base => { const y = Y(base) + 70; if (y < -900 || y > H + 700) return; // 街と地面。塔は地面を突き抜けている
      for (let r = 0; r < 2; r++) for (let j = 0; j < 9; j++) { const h = 120 + rnd(j, r + base) * (r ? 230 : 400), X = j * 92 - 40 + r * 40; x.fillStyle = r ? '#5b2a5e' : '#a4506a'; x.fillRect(X, y - h, 80, h + 20); x.fillStyle = '#ffd97a'; for (let w = 0; w < h / 44 - 1; w++) for (let c = 0; c < 2; c++) if (rnd(j * 9 + w, c + r) > .4) x.fillRect(X + 16 + c * 30, y - h + 20 + w * 44, 16, 22); } };
    ground(0); ground(20);
    for (let j = 0; j < 4; j++) { // 見えている面だけ描く
      const ph = j * TAU / 4 - th, c = Math.cos(ph), s = Math.sin(ph); if (c < .015) continue;
      for (let m = j - 8; m < U + 9; m += 4) { const top = Y(m + 4), bot = Y(m); if (bot < -260 || top > H + 260) continue; const i = ((m % 4) + 4) % 4, lit = Math.abs(m - U) < .5 && b.fin < 0;
        x.save(); x.transform(c, -s * tilt, 0, 1, 360 + TA * s, bot + TA * c * tilt); // 面の左右が x、上下が y
        x.fillStyle = tone(k.K[i], INK, (1 - c) * .45); x.fillRect(-TA - 1, -TF, TA * 2 + 2, TF + 1); x.strokeStyle = INK; x.lineWidth = 12; x.strokeRect(-TA, -TF, TA * 2, TF);
        x.fillStyle = '#ffffff30'; for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) x.fillRect(q ? TA - 74 : -TA + 30, -TF + 40 + r * 190, 44, 110);
        glyph(x, i, 0, -TF * .55, 440 * (lit && b.k ? mix(1.18, 1, boing(seg(b.s, 0, .5))) : 1), { dx: 50, dy: 60 });
        x.lineCap = 'butt'; x.lineWidth = 40; x.strokeStyle = INK; x.beginPath(); x.moveTo(-TA - 16, TD * .5); x.lineTo(TA + 16, -TD * .5); x.stroke(); x.lineWidth = 22; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(-TA - 16, TD * .5); x.lineTo(TA + 16, -TD * .5); x.stroke(); x.restore(); }
    }
    person(x, 360, Y0 + TA * tilt - 20, 1.25, U * TAU * 1.5, '#fff');
    for (const base of [0, 20]) { const y = Y(base) + 150; if (y > -900 && y < H + 100) { x.fillStyle = '#2f9e57'; x.beginPath(); x.ellipse(360, y, 700, 60, 0, Math.PI, 0); x.lineTo(1060, y + 40); x.lineTo(-340, y + 40); x.fill(); x.fillStyle = '#6b4226'; x.fillRect(0, y + 30, W, 300); x.fillStyle = '#543019'; for (let j = 0; j < 14; j++) x.fillRect(rnd(j, 8) * W, y + 60 + rnd(j, 9) * 230, 50, 18); x.fillStyle = sky[0]; } }
    if (b.fin < 0) { word(x, k.T[b.i], 360, 170, 650, 200, { d: .1, face: '#fff', move: jump(b.s, b.len), side: tone(k.K[b.i], INK, .3) }); }
  }

  /* ===== 7. 1日がめぐる ===== */
  const DAY = [['#ff9db0', '#ffe3a1'], ['#1ea7ff', '#c8f0ff'], ['#ff5a36', '#ffc24d'], ['#0c1040', '#46309a']];
  function planet(x, b, k) {
    const i = b.i, n = (i + 1) % 4, e = b.fin < 0 ? ez(seg(b.f, [.45, .25, 0][b.lap], 1)) : 0, U = b.fin < 0 ? b.k + e : 12 + 4 * ez(seg(b.fin, .05, .92)), rot = -U * TAU / 4, cx = 360, cy = 1010, R = 300;
    const P = ((U % 4) + 4) % 4, a = Math.floor(P) % 4, q = P - Math.floor(P), sky = [0, 1].map(j => tone(DAY[a][j], DAY[(a + 1) % 4][j], q)), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, sky[0]); g.addColorStop(.85, sky[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const night = a === 3 ? 1 - q : a === 2 ? q : 0;
    if (night > 0) { x.globalAlpha = night; x.fillStyle = '#fff'; for (let j = 0; j < 60; j++) { const s = 3 + (j % 3) * 2 * (.6 + .4 * Math.sin(b.t * TAU + j)); x.fillRect(rnd(j, 1) * W, rnd(j, 2) * 900, s, s); } x.globalAlpha = 1; }
    const orbit = (A, d) => [cx + Math.sin(A) * 430, cy - Math.cos(A) * 800, d]; // 太陽は朝→昼→夕、月は夜に、左から右へ
    { const Q = P > 3.3 ? P - 4 : P, s = orbit(((Q + .5) / 3 * Math.PI - Math.PI / 2) * .47, 0), al = P > 3.3 ? seg(P, 3.3, 3.8) : 1 - seg(P, 2.3, 2.9); if (al > 0) { x.globalAlpha = .25 * al; dot(x, s[0], s[1] + 70, 125, '#fff6c9'); x.globalAlpha = al; dot(x, s[0], s[1] + 70, 92, Q > 0 ? tone('#ffe14d', '#ff3d2e', seg(Q, 1, 2)) : '#ffe14d'); x.globalAlpha = 1; } }
    if (P > 2.35 && P < 3.95) { const s = orbit(((P - 3) * 1.1) * .62, 0); x.globalAlpha = seg(P, 2.35, 2.8) * (1 - seg(P, 3.6, 3.95)); dot(x, s[0], s[1] + 80, 86, '#fff3c4'); dot(x, s[0] + 34, s[1] + 62, 72, tone(sky[0], sky[1], .15)); x.globalAlpha = 1; }
    x.save(); x.translate(cx, cy); x.scale(1 + .04 * (b.k ? 1 - boing(seg(b.s, 0, .5)) : 0), 1); x.rotate(rot);
    const grown = b.fin < 0 ? U / 12 : 1 - seg(b.fin, .3, .62);
    for (let j = 0; j < 36; j++) { // 周を重ねるほど街が育つ。4つの文字のまわりは空けておく
      const A = (j + .5) / 36 * TAU, near = Math.abs(((A / (TAU / 4) + .5) % 1) - .5), born = rnd(j, 3) * .8; if (near < .16) continue; const h = (70 + rnd(j, 6) * 175) * back(seg(grown, born, born + .1)); if (h < 4) continue;
      x.save(); x.rotate(A); box(x, -22, -R - h, 44, h + 20, 5, ['#fff', '#ffe9c9', '#dfe7ff'][j % 3], 6); x.fillStyle = night > .4 ? '#ffb300' : '#0d0d1255'; for (let w = 0; w < h / 26 - 1; w++) for (const q of [-13, 3]) x.fillRect(q, -R - h + 14 + w * 26, 10, 13); x.restore();
    }
    dot(x, 0, 0, R + 8, INK); dot(x, 0, 0, R, '#2b8cff'); x.save(); x.beginPath(); x.arc(0, 0, R, 0, TAU); x.clip(); for (const [X, Y, r] of [[-150, -170, 90], [-80, -210, 80], [-190, -80, 70], [-120, -110, 60], [140, -60, 85], [200, 10, 90], [130, 60, 60], [-60, 160, 90], [20, 210, 80], [-130, 220, 70], [110, -240, 55], [30, -40, 34]]) dot(x, X, Y, r, '#38b868'); x.rotate(-rot); x.globalAlpha = .22; dot(x, 70, 130, 330, '#062b4a'); x.globalAlpha = 1; x.restore();
    for (let j = 0; j < 4; j++) { const on = b.fin < 0 && j === i, s = on && b.k ? mix(1.25, 1, boing(seg(b.s, 0, .5 * Math.sqrt(b.len)))) : 1; x.save(); x.rotate(j * TAU / 4); glyph(x, j, 0, -R - 128 * s, 330 * s, { face: k.K[j], dx: 40, dy: 45 }); x.restore(); }
    x.restore();
    if (b.fin < 0) word(x, k.T[i], 360, 205, 650, 200, { d: .1, move: jump(b.s, b.len) });
    else { const j = Math.floor(P) % 4, z = Math.max(0, 1 - seg(b.fin, .84, .93)); word(x, k.T[j], 360, 205, 650, 200 * z || 1, { d: .1, face: z ? '#fff' : 'transparent', lw: z ? .16 : 0 });
      [[170, 420, .3], [560, 330, .42], [350, 520, .54]].forEach(([X, Y, d], c) => burst(x, X, Y, seg(b.fin, d, d + .36), { n: 26, r: 280, size: 20, c: [k.K[c], '#fff', k.K[c + 1]], seed: c + 2 })); }
  }

  /* ===== 8. 回るレコード ===== */
  function record(x, b, k) {
    const i = b.i, e = b.fin < 0 ? ez(seg(b.f, [.3, .15, 0][b.lap], 1)) : 0, U = b.fin < 0 ? b.k + e : 12 + 4 * ez(seg(b.fin, 0, .94)), rot = -U * TAU / 4, cx = 360, cy = 590, R = 430, bg = j => tone(k.K[(j + 2) % 4], '#ffffff', .12), kick = 1 - seg(b.s, 0, .4 * Math.sqrt(b.len));
    fill(x, bg((i + 3) % 4)); if (b.k && b.fin < 0) wipe(x, cx, cy, seg(b.s, 0, .34 * Math.sqrt(b.len)), bg(i)); else fill(x, bg(i));
    x.fillStyle = '#ffffff24'; for (let r = 0; r < 13; r++) for (let c = 0; c < 8; c++) { const d = Math.hypot(c * 100 - cx, r * 105 - cy), s = 10 + 16 * Math.max(0, Math.sin(d / 90 - b.t * TAU * 1)) + kick * 8; x.beginPath(); x.arc(c * 100 + (r % 2) * 50 - 20, r * 105, s, 0, TAU); x.fill(); }
    const lv = b.fin >= 0 ? 2 * (1 - ez(seg(b.fin, .5, .97))) : b.lap, S = 1 + kick * .035 + (b.fin >= 0 ? .06 * Math.sin(b.fin * Math.PI) : 0);
    x.save(); x.translate(cx, cy); x.scale(S, S);
    for (let j = 0; j < 72; j++) { const a = j / 72 * TAU, v = Math.abs(Math.sin(j * 1.7 + b.t * TAU * 1.5) * Math.sin(j * .6 + b.t * TAU)) * (40 + lv * 45) + kick * 46; x.strokeStyle = j % 2 ? INK : '#fff'; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); x.moveTo(Math.sin(a) * (R * .86), -Math.cos(a) * (R * .86)); x.lineTo(Math.sin(a) * (R * .9 + v), -Math.cos(a) * (R * .9 + v)); x.stroke(); }
    dot(x, 14, 20, R * .87, '#00000044'); dot(x, 0, 0, R * .87, INK); x.rotate(rot);
    for (let j = 0; j < 4; j++) { const A = -Math.PI / 2 + j * TAU / 4; x.fillStyle = k.K[j]; x.beginPath(); x.arc(0, 0, R * .83, A - TAU / 8 + .02, A + TAU / 8 - .02); x.arc(0, 0, 118, A + TAU / 8 - .05, A - TAU / 8 + .05, true); x.fill(); }
    x.strokeStyle = '#0d0d1222'; x.lineWidth = 3; for (let r = 130; r < R * .82; r += 13) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); }
    for (let j = 0; j < 4; j++) { const on = b.fin < 0 && j === i; x.save(); x.rotate(j * TAU / 4); glyph(x, j, 0, -238, 250 * (on ? 1 + .2 * kick : 1), { dx: 45, dy: 50 }); x.restore(); }
    dot(x, 0, 0, 108, INK); dot(x, 0, 0, 96, '#fff'); for (let j = 0; j < 4; j++) { x.save(); x.rotate(j * TAU / 4); glyph(x, j, 0, -54, 52, { face: INK, lw: 0 }); x.restore(); } dot(x, 0, 0, 14, INK); x.rotate(-rot);
    x.globalAlpha = .13; x.fillStyle = '#fff'; for (const A of [-.95, 2.2]) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R * .83, A - .22, A + .22); x.fill(); } x.globalAlpha = 1; x.restore();
    if (b.k || b.s) for (let r = 0; r < 2; r++) { const p = seg(b.s, r * .1 * b.len, .5 * b.len + r * .1 * b.len); if (p > 0 && p < 1) { x.strokeStyle = '#fff'; x.lineWidth = 16 * (1 - p); x.beginPath(); x.arc(cx, cy, R * .87 + p * 330, 0, TAU); x.stroke(); } }
    if (lv) for (let j = 0; j < 20; j++) { const big = cl(lv * 10 - j); if (!big) continue; const p = (rnd(j) + b.t / 8 * 6) % 1, X = rnd(j, 2) * W, Y = 1150 - p * 1150; const z = Math.min(1, Math.sin(p * Math.PI) * 2.5) * 1.35 * big; if (z < .02) continue; x.save(); x.translate((j % 2 ? 30 + X * .16 : 690 - X * .16) + Math.sin(p * 9 + j) * 18, Y); x.scale(z, z); x.lineWidth = 11; x.strokeStyle = INK; x.beginPath(); x.ellipse(0, 0, 17, 13, -.4, 0, TAU); x.fillStyle = '#fff'; x.moveTo(15, -4); x.lineTo(15, -58); x.quadraticCurveTo(36, -46, 34, -24); x.stroke(); x.beginPath(); x.ellipse(0, 0, 15, 11, -.4, 0, TAU); x.fill(); x.restore(); } // 周が進むと音符が増える
    x.save(); x.translate(660, 92); x.rotate(.02 * Math.sin(b.t * TAU * 2)); x.lineCap = x.lineJoin = 'round'; for (const [c, w] of [[INK, 38], ['#f1f1f1', 22]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(0, 0); x.lineTo(-150, 20); x.lineTo(-268, 128); x.stroke(); } box(x, -318, 112, 74, 74, 10, INK); dot(x, 0, 0, 58, INK); dot(x, 0, 0, 40, '#f1f1f1'); dot(x, 0, 0, 15, INK); x.restore(); // 針
    if (b.fin < 0) word(x, k.T[i], 360, 1120, 650, 190, { d: .1, move: jump(b.s, b.len) });
    else k.T.forEach((w, j) => { const q = seg(b.fin, j * .15, j * .15 + .14), z = seg(b.fin, .86, .98); if (q > 0 && z < 1) word(x, w, j === 1 || j === 2 ? 534 : 186, 1060 + (j > 1) * 125, 300, 100, { z: back(q) * (1 - z), face: '#fff', d: .1 }); });
  }

  /* ===== 9. 地味な図の暴走 ===== */
  const DULL = ['#5b9bd5', '#a5a5a5', '#8faadc', '#7f8fa9'], PLAIN = 'Arial,"Helvetica Neue",Helvetica,sans-serif';
  function slide(x, b, k, c, spin, loose) { // c：派手さ（0〜1）、spin：図の向き、loose(j)：部品 j がどれだけ吸いこまれたか
    const cx = 360, cy = 640, r = 178 * (1 + c * .55), i = b.i, fly = (j, X, Y, fn) => { const q = loose(j); if (q >= 1) return; const e = q * q, A = Math.atan2(Y - cy, X - cx) - e * 7, R = Math.hypot(X - cx, Y - cy) * (1 - e); at(x, cx + Math.cos(A) * R, cy + Math.sin(A) * R, -e * 9 + Math.sin(b.t * 60 + j) * .05 * seg(q, 0, .1), 1 - e, 1 - e, fn); };
    const label = (s, size, col, al = 'center', w = 400) => { x.font = `${w} ${size}px ${PLAIN}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(s, 0, 0); };
    fly(0, 60, 120, () => label('PDCA Cycle', 56, '#44546a', 'left')); fly(1, 360, 178, () => { x.fillStyle = '#5b9bd5'; x.fillRect(-300, -3, 600, 5); });
    for (let j = 0; j < 4; j++) fly(2 + j, 70, 1010 + j * 48, () => { dot(x, 0, 0, 6, '#44546a'); x.fillStyle = '#c9ced6'; x.fillRect(24, -8, 330 + rnd(j, 5) * 220, 16); });
    fly(6, 660, 1236, () => label('12', 24, '#8a8f98')); fly(7, 60, 1236, () => { x.fillStyle = '#dfe3e8'; x.fillRect(0, -8, 190, 16); });
    x.save(); x.translate(cx, cy); x.rotate(spin); x.lineWidth = mix(20, 58, c); for (let j = 0; j < 4; j++) { const A = j * TAU / 4 - Math.PI / 2 + (c ? 0 : 0), a0 = A + .5, a1 = A + TAU / 4 - .56, col = tone('#bdd7ee', k.K[j], c * 1.4), hw = mix(26, 62, c); if (c > .3) { x.strokeStyle = INK; x.lineWidth += 14; x.beginPath(); x.arc(0, 0, r, a0, a1); x.stroke(); x.lineWidth -= 14; } x.strokeStyle = x.fillStyle = col; x.beginPath(); x.arc(0, 0, r, a0, a1); x.stroke(); x.beginPath(); x.moveTo(Math.cos(a1) * (r - hw), Math.sin(a1) * (r - hw)); x.lineTo(Math.cos(a1) * (r + hw), Math.sin(a1) * (r + hw)); x.lineTo(Math.cos(a1 + .26) * r, Math.sin(a1 + .26) * r); x.closePath(); x.fill(); } x.restore();
    for (let j = 0; j < 4; j++) { const A = j * TAU / 4 - Math.PI / 2 + spin, on = j === i && b.fin < 0, X = cx + Math.cos(A) * r, Y = cy + Math.sin(A) * r, s = mix(1, 1.45, c) * (on ? 1 + .12 * (1 - seg(b.s, 0, .4)) : 1), col = tone(DULL[j], k.K[j], c * 1.4);
      if (c < .28) { dot(x, X, Y, 66 * s, col); if (on && b.f > .02) { x.strokeStyle = '#ffc000'; x.lineWidth = 6; x.beginPath(); x.arc(X, Y, 70 * s, 0, TAU); x.stroke(); } x.save(); x.translate(X, Y + 2); label('PDCA'[j], 64 * s, '#fff', 'center', 700); x.restore(); }
      else glyph(x, j, X, Y, 250 * s * mix(.8, 1.15, c), { face: k.K[j], dx: 45, dy: 50, rot: Math.sin(b.t * 30 + j) * .16 * c }); }
  }
  function dull(x, b, k) {
    if (b.fin < 0) {
      const v = Math.max(0, b.u - 1.9), c = seg(b.u, 2.6, 8.4), spin = -TAU / 4 * (b.u < 8 ? 8 * (v / 6.1) ** 1.6 : b.u), sh = seg(b.u, 1.6, 7) * 13, cx = 360, cy = 640; fill(x, '#fff');
      const wild = seg(b.u, 5.8, 6.6); for (let j = 0; j < 15; j++) { const p = (b.u - 5.2 - j * .46) / 1.5; if (p > 0) wipe(x, cx, cy, cl(p), k.K[j % 4]); } // 白い資料が、色の波に食われていく
      if (c > .1) { x.save(); x.translate(cx, cy); x.rotate(spin); x.lineCap = 'round'; for (let j = 0; j < 34; j++) { const p = (rnd(j) + b.u * .33) % 1, r = 780 * (1 - p), a = rnd(j, 2) * TAU - p * 3; x.strokeStyle = wild > .5 ? '#ffffffcc' : k.K[j % 4]; x.lineWidth = 5 + 9 * (1 - p); x.beginPath(); x.arc(0, 0, r, a, a + .35 * c + .05); x.stroke(); } x.restore(); }
      x.save(); x.translate(Math.sin(b.t * 71) * sh, Math.cos(b.t * 83) * sh); slide(x, b, k, c, spin, j => seg(b.u, 2.1 + j * .3, 3.7 + j * .3)); x.restore();
      if (b.k < 3) { x.fillStyle = '#44546a'; x.font = `400 44px ${PLAIN}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k.T[b.i], 360, 930); } else word(x, k.T[b.i], 360, 1120, 650, mix(110, 210, c), { d: .1 * c, face: tone('#44546a', '#ffffff', c * 2), lw: .16, line: c < .3 ? '#ffffff' : INK, move: jump(b.s, b.len), rot: Math.sin(b.t * 40) * .04 * c });
    } else { // 大爆発のあと、何事もなかったように元の資料へ戻る
      const f = b.fin; fill(x, INK); rays(x, 360, 640, '#ffffff22', 14, f * 1.5); burst(x, 360, 640, seg(f, 0, .6), { n: 60, r: 620, size: 40, c: [...k.K, '#fff'], seed: 4 });
      k.T.forEach((w, j) => { const q = seg(f, .04 + j * .09, .16 + j * .09); if (q > 0) word(x, w, 360, 230 + j * 270, 640, 230, { z: mix(1.08, 1, out(q)), face: k.K[j], d: .12, rot: j % 2 ? .05 : -.05 }); });
      const d = seg(f, .7, .86); if (d > 0) { x.save(); x.translate(0, -(1 - into(d)) * 1400 - (d === 1 ? Math.sin(seg(f, .86, .95) * Math.PI) * 16 : 0)); x.fillStyle = '#00000066'; x.fillRect(0, H, W, 26); fill(x, '#fff'); x.beginPath(); x.rect(-60, -60, W + 120, H + 120); x.clip(); slide(x, b, k, 0, 0, () => 0); x.restore(); }
    }
  }

  /* ===== 10. ボブスレー ===== */
  function bob(x, b, k) {
    const i = b.i, n = (i + 1) % 4, F = b.fin, U = F < 0 ? b.u : 12 + 4 * F, run = U * 4.8, air = F < 0 ? 0 : Math.sin(seg(F, .06, .94) * Math.PI), sky = tone(k.K[(i + 1) % 4], '#ffffff', .1), hor = 430 + air * 260, cam = 2.05 + air * 3.4, fo = 560, R = 2.3;
    const gr = x.createLinearGradient(0, 0, 0, 760); gr.addColorStop(0, '#16124a'); gr.addColorStop(1, '#5fc6ff'); x.fillStyle = gr; x.fillRect(-60, -60, W + 120, H + 120);
    const sway = .035 + .012 * Math.sin(b.t / 8 * TAU * 2), bend = z => sway * z * z, px = (X, z) => 360 + (X + bend(z)) * fo / z, py = (Y, z) => hor + (cam - Y) * fo / z;
    x.save(); x.translate(360, 640); x.rotate(-.075 - .03 * b.lap * (F < 0 ? 1 : 0)); x.scale(1.14, 1.14); x.translate(-360, -640);
    for (let j = 0; j < 9; j++) { const X = ((j * 170 - U * 95.625) % 1530 + 1530) % 1530 - 350, h = 150 + rnd(j) * 210; x.fillStyle = j % 2 ? '#dff3ff' : '#b9e2ff'; x.beginPath(); x.moveTo(X - 190, hor + 90); x.lineTo(X, hor + 90 - h); x.lineTo(X + 190, hor + 90); x.fill(); } // 雪山
    x.fillStyle = '#eaf7ff'; x.fillRect(-300, hor + 60, W + 600, H);
    const N = 9, arcs = []; for (let j = 0; j <= N; j++) { const a = mix(-1.45, 1.45, j / N); arcs.push([Math.sin(a) * R, (1 - Math.cos(a)) * R]); }
    const st = .8, off = run % st; for (let j = 30; j >= 0; j--) { // 遠くから手前へ、溝を1枚ずつ重ねる
      const z0 = Math.max(.42, .3 + j * st - off + st * .3), z1 = Math.max(.42, .3 + (j + 1) * st - off + st * .3); if (z1 <= z0) continue; const id = Math.floor(run / st) + j, c = ((id % 8) + 8) % 8, col = c === 0 ? k.K[((Math.floor(id / 8) % 4) + 4) % 4] : c % 2 ? '#bfe4ff' : '#a7d6fb';
      for (let q = 0; q < N; q++) { const [A, B] = [arcs[q], arcs[q + 1]]; x.fillStyle = tone(col, '#0b2a5c', Math.abs(q - 3.4) / N * .5 + j / 90); x.beginPath(); x.moveTo(px(A[0], z0), py(A[1], z0)); x.lineTo(px(B[0], z0), py(B[1], z0)); x.lineTo(px(B[0], z1), py(B[1], z1) - 1); x.lineTo(px(A[0], z1), py(A[1], z1) - 1); x.fill(); }
      for (const s of [0, N]) { const A = arcs[s]; x.strokeStyle = c % 2 ? '#fff' : '#ff3d4f'; x.lineWidth = 40 / z0; x.beginPath(); x.moveTo(px(A[0], z0), py(A[1], z0)); x.lineTo(px(A[0], z1), py(A[1], z1)); x.stroke(); }
    }
    const rider = (j, z, a, o = {}) => { const X = Math.sin(a) * R * .8, Y = (1 - Math.cos(a)) * R * .8, s = 1000 / z, cx = px(X, z), cy = py(Y, z) - s * .33 - air * 330 * (o.fly ? 1 : 0); x.fillStyle = '#06214a55'; x.beginPath(); x.ellipse(px(X, z), py(Y, z), s * .36, s * .06, a, 0, TAU); x.fill(); glyph(x, j, cx, cy, s, { face: k.K[j], dx: 45, dy: 55, rot: a * .7 + (o.rot || 0), sx: o.sx || 1, sy: o.sy || 1 }); return [cx, cy]; };
    if (F < 0) { // 次の文字が後ろから追いつき、前の文字を押し出す
      const p = seg(b.f, .5, 1), hit = b.k ? 1 - seg(b.s, 0, .35) : 0, z = 3.1, prev = (i + 3) % 4, g = seg(b.f, 0, .62); if (b.k && g < 1) rider(prev, mix(4.5, 26, into(g) * .8 + g * .2), .5 * g, { rot: g * 5 });
      const a = Math.sin(b.t * TAU * .75) * .12 * (1 - hit) + .1, q = [0, 0]; const c = rider(i, z + hit * -.25, a, { sx: 1 + hit * .16, sy: 1 - hit * .14 }); if (b.k) burst(x, c[0], c[1] - 40, seg(b.s, 0, .4), { n: 18, r: 420, size: 26, line: 1, c: ['#fff', '#ffe14d'], seed: b.k });
      if (p > 0) rider(n, mix(1.15, 2.75, ez(p)), mix(-.7, a, ez(p)), { rot: (1 - p) * -.4 });
    } else for (const j of [3, 2, 1, 0]) { const q = seg(F, 0, .22), z = seg(F, .74, .98), A = -Math.PI / 2 + j * TAU / 4 - ez(seg(F, .05, .9)) * TAU, w = Math.sin(seg(F, .02, .94) * Math.PI) ** .7, [bx, by] = [360, 720]; if (j && w < .03) continue; // ジャンプ台から飛び、空中で輪になる
      const g0 = [px(Math.sin(.1) * R * .8, 3.1), py((1 - Math.cos(.1)) * R * .8, 3.1) - 1000 / 3.1 * .33], X = mix(j ? bx : g0[0], bx + Math.cos(A) * 172, w), Y = mix(j ? by : py(0, 3.1) - 100, 560 + Math.sin(A) * 285, w); glyph(x, j, X, Y, (j ? 0 : 322) * (1 - w) + 270 * w, { face: k.K[j], dx: 45, dy: 55, rot: j ? 0 : .07 * (1 - w) }); word(x, k.T[j], X, Y + 150 * w, 270, 74, { z: w || .01, move: () => ({ s: w > .3 ? 1 : 0 }) }); }
    x.restore();
    x.strokeStyle = '#ffffffb0'; x.lineCap = 'round'; for (let j = 0; j < 14 + b.lap * 12; j++) { const p = (rnd(j, 3) + U * .5) % 1, a = rnd(j, 1) * TAU, r = 380 + p * 560; x.lineWidth = 3 + p * 8; x.globalAlpha = p * .7; x.beginPath(); x.moveTo(360 + Math.cos(a) * r, 560 + Math.sin(a) * r); x.lineTo(360 + Math.cos(a) * (r + 60 + 150 * p), 560 + Math.sin(a) * (r + 60 + 150 * p)); x.stroke(); } x.globalAlpha = 1;
    if (F < 0) word(x, k.T[i], 360, 190, 650, 200, { d: .1, rot: -.05, move: jump(b.s, b.len), side: tone(k.K[i], INK, .35) });
  }

  /* ----- 一覧。sfx は拍ごとの効果音の種類 ----- */
  // top は、その案の音をまとめたときの最大の大きさ（測った値）。音割れしないように割り戻す
  const LIST = [
    /* 1 食べ合い：次の文字が前の文字を食べて大きくなる。最後は小さなPが巨大なAを丸のみし、吐き出してまた始まる。 */ { music: 'toy', draw: eat, sfx: 'bite' },
    /* 2 変身：1つのやわらかい玉が、P・D・C・Aと形を変え続ける。最後は4つに分かれて1周し、Pに戻る。 */ { music: 'sky', draw: morph, sfx: 'pop' },
    /* 3 巨大な歯車：1文字が次の文字を回し、AがPを回す。最後に引くと、機械まるごとが次のPの穴の中にある。 */ { music: 'machine', draw: gears, sfx: 'clank' },
    /* 4 玉の仕掛け：1つの玉がP・D・C・Aを順に動かし、Aに打ち上げられてPへ戻る。 */ { music: 'toy', draw: toy, sfx: 'wood' },
    /* 5 終わらない穴：Pの穴の奥にD、その奥にC、Aと世界が続く。Aを抜けると、またPの前に出る。 */ { music: 'neon', draw: hole, sfx: 'whoosh' },
    /* 6 登り続ける塔：塔の4つの面がP・D・C・A。1周で1階上がり、街から宇宙へ。その上は、また1階の街。 */ { music: 'chase', draw: tower, sfx: 'step' },
    /* 7 1日がめぐる：Pは朝、Dは昼、Cは夕方、Aは夜。1日ごとに街が育ち、夜が明けるとPに戻る。 */ { music: 'sky', draw: planet, sfx: 'bell' },
    /* 8 回るレコード：針がP・D・C・Aを通るたびに音が鳴る。1周ごとに楽器が増え、曲になる。 */ { music: 'swing', draw: record, sfx: 'scratch' },
    /* 9 地味な図の暴走：よくあるPDCAの図が加速し、資料を巻きこんで爆発する。何事もなかったように元へ戻る。 */ { music: 'machine', draw: dull, sfx: 'glitch' },
    /* 10 ボブスレー：次の文字が後ろから追いつき、前の文字を押し出す。最後は4文字で飛んで輪になり、着地する。 */ { music: 'chase', draw: bob, sfx: 'whoosh' }
  ];
  function draw(x, n, t, k) { x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.globalAlpha = 1; team = k.T; EDGE = k.edge; SIDE = k.side; LIST[n].draw(x, beat(t), k); x.restore(); }

  // 同じ8秒でも絵の動きに合わせて和声、旋律、楽器と拍の取り方を変える。
  // 左から4つの低音、各文字の主音、主音に応える音、楽器。
  const SCORES = {
    toy:      [[36,41,43,36], [72,69,71,76], [79,72,74,72], 'wood'],
    machine:  [[38,38,41,36], [62,69,65,67], [74,72,69,64], 'pluck'],
    chase:    [[40,36,43,38], [67,72,71,69], [76,79,74,78], 'reed'],
    sky:      [[41,40,38,36], [69,67,65,64], [76,74,72,67], 'glass'],
    swing:    [[38,43,36,45], [65,71,64,67], [69,65,71,73], 'key'],
    neon:     [[33,41,36,43], [72,69,67,71], [76,72,76,74], 'pluck'],
    parade:   [[38,43,45,38], [74,71,69,66], [69,67,73,74], 'reed'],
    festival: [[38,41,43,36], [62,65,67,72], [69,72,74,79], 'pluck'],
    cafe:     [[41,43,40,45], [64,62,67,64], [69,71,71,72], 'key'],
    ink:      [[38,34,36,38], [62,65,67,69], [69,70,72,74], 'pluck']
  };
  function music(ac, bus, style, t, j, len) {
    const { note, chord, drum, rim, hat } = Tune.band(ac, bus, LEN);
    const [roots, line, reply, instrument] = SCORES[style];
    const i = j % 4, lap = j >> 2, root = roots[i], key = line[i], answer = reply[i];
    if (j === 12) {
      drum(t, style === 'cafe' || style === 'sky' ? .5 : 1);
      chord(t, [root,root+12,key,answer], .16, .84, instrument, .045);
      return;
    }
    const play = (offset, k, v, d, sound = instrument) => note(t + offset*len, k, v, d*len, sound);
    const bass = () => play(0, root, .32, .76, 'bass');
    switch (style) {
      case 'sky': // 水、空、光。長く重なる音と、少し遅れるきらめき
        chord(t, [root+12,key-12,answer-12], .092, len*1.45, 'pad', .03);
        play(0, key, .17, 1.21); play(.5, answer, .116, .93);
        if (lap) play(.75, key+12, .08, .65);
        break;
      case 'ink': // 筆の音や砂の隙間に低い太鼓と爪弾き
        drum(t, .96); play(0, root+12, .145, 1.5, 'pad');
        play(.08, key, .21, .84);
        if (i%2 || lap) play(.64, answer, .15, .45);
        break;
      case 'swing': case 'cafe': // レコードは周ごとに演奏者を足す。ラテは静かな鍵盤
        bass(); play(0, key, .16, .67);
        if (style === 'cafe' || lap) {
          chord(t+len/3, [root+19,key,answer], .074, len*.42, 'key');
          play(2/3, answer, .125, .42, style === 'swing' ? 'reed' : 'key');
        }
        if (style === 'swing') { drum(t,.83); if (lap) rim(t+len*.5,.9); }
        else if (!lap) hat(t+len*.5,.45);
        if (lap < 2) play(.5, root+7, .18, .34, 'bass');
        break;
      case 'toy': case 'parade': // 木のおもちゃは弾ませ、回転木馬には三拍子
        bass(); play(0, key, .17, .52);
        if (style === 'toy') {
          rim(t+len*.5, .57); play(.35, answer, .144, .35);
          play(.75, key-12, .125, .24);
        } else {
          drum(t,.88);
          for (const f of [1/3,2/3]) chord(t+len*f,[answer-12,key],.087,len*.28,'wood');
        }
        if (lap) play(.5, key+12, .08, .34, 'glass');
        break;
      case 'festival':
        drum(t,1.12); play(0, root+12, .25, .72, 'bass');
        play(.06,key,.18,.6); play(.58,answer,.155,.49);
        rim(t+len*.75,.9);
        if (!lap || j%2) { drum(t+len*.375,.73); play(.38,key+12,.09,.32,'wood'); }
        break;
      case 'machine': case 'neon': case 'chase': {
        const hard = style === 'machine', run = style === 'chase';
        drum(t, 1.05); play(0, root, .34, .51, 'bass');
        play(.5, root+(hard ? 0 : 12), .24, .41, 'bass');
        play(0, key, .177, .54);
        if (hard) { rim(t+len*.5); play(.75, answer-12,.16,.22,'wood'); }
        else if (run) { drum(t+len*.625,.88); play(.375, answer,.147,.37); rim(t+len*.75,.86); }
        else { chord(t,[key-12,answer-12],.1,len,'pad'); play(.5,answer,.145,.41); }
        if (lap < 2) for (const q of [.25,.75]) hat(t+q*len,.85);
        if (lap || !hard) play(.75, key+12,.088,.25,'glass');
        break;
      }
    }
  }

  // 声は曲・効果音と別に送る。最後の一語の長さに合わせ、伴奏だけを先に下げる。
  function sound(n, OAC, { voice, rate = Tune.SR } = {}) {
    const L = LIST[n], ac = new OAC(1, LEN * rate, rate);
    const end = Tune.output(ac, ac.destination, true);
    const bed = ac.createGain(), bus = ac.createGain();
    bed.connect(end); bus.gain.value = .48; bus.connect(bed);
    const nb = ac.createBuffer(1, rate, rate), nd = Float32Array.from({ length: rate }, (_, j) => rnd(j, 3) * 2 - 1); nb.copyToChannel(nd, 0);
    const amp = (t, v, l) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + l); g.gain.linearRampToValueAtTime(0, t + l + .002); g.connect(bus); return g; };
    const osc = (type, a, z, t, l, v, slide = l) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t); if (z !== a) o.frequency.exponentialRampToValueAtTime(z, t + slide); o.connect(amp(t, v, l)); o.start(t); o.stop(t + l + .02); };
    const hiss = (type, a, z, t, l, v, Q = 1) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = nb; f.type = type; f.Q.value = Q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(z, t + l); s.connect(f); f.connect(amp(t, v, l)); s.start(t); s.stop(t + l + .02); };
    const FX = L.fx ? t => L.fx(t, osc, hiss) : {
      bite: t => { hiss('lowpass', 2600, 300, t, .12, .8); osc('square', 210, 60, t, .13, .35); osc('sine', 300, 90, t + .07, .2, .4); },
      pop: t => { osc('sine', 180, 900, t, .14, .6); osc('sine', 1400, 500, t + .05, .12, .2); },
      clank: t => { for (const m of [1, 2.76, 5.4]) osc('square', 190 * m, 188 * m, t, .22 / m + .05, .22 / m); hiss('highpass', 5200, 2500, t, .08, .4); },
      wood: t => { osc('sine', 820, 540, t, .09, .7); hiss('bandpass', 1900, 900, t, .05, .6, 3); },
      whoosh: t => { hiss('bandpass', 400, 4200, t, .32, .6, 1.2); osc('sine', 130, 48, t, .25, .5); },
      step: t => { hiss('lowpass', 1500, 500, t, .07, .5); osc('triangle', 520, 780, t, .1, .3); },
      bell: t => { for (const [m, v] of [[1, .35], [2.01, .16], [3.9, .08]]) osc('sine', 784 * m, 784 * m, t, .8 / m, v); },
      scratch: t => { hiss('bandpass', 900, 3400, t, .08, .7, 4); hiss('bandpass', 3400, 800, t + .08, .1, .6, 4); },
      glitch: t => { osc('sawtooth', 90, 340, t, .16, .32); hiss('highpass', 3000, 6000, t, .06, .35); }
    }[L.sfx];
    BEATS.forEach((t, j) => {
      // 資料の図が暴走する前だけ、静かな電子音にする。
      if (L.draw === dull && j < 2) { osc('sine', 880, 880, t, .14, .21); return; }
      FX(t);
      music(ac, bed, L.music, t, j, (BEATS[j+1] || LEN)-t);
    });
    bed.gain.setValueAtTime(1, 0);
    if (voice) {
      const s = ac.createBufferSource(), g = ac.createGain(), t = Math.max(0, LEN - voice.duration - .04);
      s.buffer = voice; g.gain.value = 1.28; s.connect(g); g.connect(end); s.start(t);
      bed.gain.setValueAtTime(1, Math.max(0,t-.09));
      bed.gain.linearRampToValueAtTime(.32, t);
    }
    bed.gain.setValueAtTime(voice ? .32 : 1, LEN-.14);
    bed.gain.linearRampToValueAtTime(0, LEN-.02);
    return Tune.render(ac);
  }

  /* ===== 横長 =====
     案の絵は縦長なので、まん中に置く。両わきは4つに分け、単語を右回り（左上 P、右上 D、右下 C、左下 A）に置いて、番が来たら光らせる */
  const WIDE = 1280, MID = 405; // 720 の高さに縮めた、縦長の絵の幅
  function wide(x, t, k) { // 1280×720 の座標で、両わきだけを描く
    const b = beat(t), w = (WIDE - MID) / 2; team = k.T; EDGE = k.edge; SIDE = k.side;
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([c, r], i) => {
      const X = c * (w + MID), Y = r * 360, on = b.fin >= 0 ? 1 - seg(b.fin, .9, 1) * (i ? 1 : 0) : i === b.i ? 1 : 0, hit = b.fin >= 0 ? boing(seg(b.fin, i * .08, i * .08 + .4)) : i === b.i ? boing(seg(b.s, 0, .5 * Math.sqrt(b.len))) : 1;
      x.save(); x.beginPath(); x.rect(X, Y, w, 360); x.clip(); x.fillStyle = tone(tone(k.K[i], INK, .8), k.K[i], on); x.fillRect(X, Y, w, 360);
      x.globalAlpha = .13 + .09 * on; glyph(x, i, X + w / 2, Y + 180, 400, { face: '#fff', lw: 0 }); x.globalAlpha = 1;
      word(x, k.T[i], X + w / 2, Y + 180, w - 44, 150, { face: on > .5 ? '#fff' : tone(k.K[i], '#ffffff', .35), d: .09, z: .9 + .1 * hit * (on > .5 ? 1 : .8) }); x.restore();
    });
    x.fillStyle = INK; x.fillRect(0, 355, w, 10); x.fillRect(w + MID, 355, w, 10); x.fillRect(w - 10, 0, 10, 720); x.fillRect(w + MID, 0, 10, 720);
  }
  const kit = { W, H, TAU, LEN, INK, FONT, GLYPH, SHAPE, cl, mix, seg, ez, out, into, back, boing, rnd, tone, at, fill, dot, box, glyph, word, jump, rays, burst, wipe, corners }; // ideas2.js〜ideas5.js（11〜50）でも使う
  return { LIST, LEN, W, H, WIDE, MID, BEATS, setup, clear, draw, wide, sound, kit };
})();

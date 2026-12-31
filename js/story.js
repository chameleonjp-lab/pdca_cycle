/* ===== 会話 =====
   「PDCAで事業拡大」の、社長や責任者との会話。上に絵、下に文とボタンを出す。
   play([{ who, name, text, art, ... }], [選択肢]) は、最後のページで選んだ番号を返す。文の「/」は、切ってよいところ */
const Story = (() => {
  const $ = id => document.getElementById(id), { word, put, person, letter, fitted, width } = Actor, TAU = Math.PI * 2, K = '#0b0b0d', W0 = '#f6f3ec', R = '#e2281e', R2 = '#b8180f', G = '#1d1d22';
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, p) => a + (b - a) * p, seg = (v, a, b) => cl((v - a) / (b - a)), ez = p => p * p * (3 - 2 * p), out = p => 1 - (1 - p) ** 3, slam = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 + .9 * (1 - out(p)), rnd = (a, b = 0) => { const v = Math.sin(a * 91.7 + b * 47.3 + 11.1) * 43758.5; return v - Math.floor(v); };
  let x = null, W = 720, H = 720, calm = false, raf = 0, page = null, t0 = 0, now = 0, done = null, list = [], at = 0, ask = null, io = null, knocked = 0;

  /* ----- 絵の部品：下の中央が足もと ----- */
  function rays(cx, cy, t, a, b) { x.fillStyle = a; x.fillRect(0, 0, W, H); x.fillStyle = b; const r = W + H, w = calm ? 0 : -t * .1; for (let i = 0; i < 16; i++) { const q = w + i / 16 * TAU; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(q) * r, cy + Math.sin(q) * r); x.lineTo(cx + Math.cos(q + TAU / 32) * r, cy + Math.sin(q + TAU / 32) * r); x.fill(); } }
  const size = (k = 1) => Math.min(H / 390, 1.9) * k, talking = t => t > page.wait && t < page.wait + (page.say && io.seconds(page.say) || page.text.length * .046) - .15;
  function man(t, o = {}, X = W / 2, s = size(), y = H + 10) { put(X, y, s, s, 0, () => person(page.who, t, { boss: page.who === '¥', talk: talking(t), look: [0, 0], ...o })); }
  function confetti(t, n) { for (let i = 0; i < n; i++) put(rnd(i) * W, (rnd(i, 7) * H + t * (150 + rnd(i, 3) * 190)) % (H + 60) - 30, 1, Math.cos(t * (3 + rnd(i, 1) * 4) + i), i + t, () => { x.fillStyle = i % 3 ? W0 : i % 2 ? R : '#8f8f94'; x.fillRect(-9, -13, 18, 26); }); }
  const disc = (X, Y, r, fn) => { x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fillStyle = W0; x.fill(); x.lineWidth = 7; x.strokeStyle = K; x.stroke(); x.save(); x.translate(X, Y); x.scale(r / 90, r / 90); x.lineJoin = x.lineCap = 'round'; x.lineWidth = 8; x.strokeStyle = K; fn(); x.restore(); };
  const path = (p, fill) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); if (fill) { x.closePath(); x.fillStyle = fill; x.fill(); } x.stroke(); };
  const ICON = {
    box() { path([[-50, -22], [0, -48], [50, -22], [50, 34], [0, 58], [-50, 34]], R); path([[-50, -22], [0, 4], [50, -22]]); path([[0, 4], [0, 58]]); word('?', -26, 26, 34, W0, 0); },
    shop() { path([[-48, 0], [-48, 50], [48, 50], [48, 0]], '#fff'); path([[-58, -44], [58, -44], [66, 0], [-66, 0]], R); for (const v of [-33, 0, 33]) path([[v * .9, -44], [v, 0]]); path([[-14, 50], [-14, 18], [18, 18], [18, 50]], K); },
    truck() { path([[-62, -34], [14, -34], [14, 28], [-62, 28]], R); path([[14, -14], [42, -14], [62, 8], [62, 28], [14, 28]], '#fff'); for (const v of [-34, 36]) { x.beginPath(); x.arc(v, 34, 15, 0, TAU); x.fillStyle = K; x.fill(); x.stroke(); } },
    foe(t) { letter('X', 0, 4, 116, [Math.sin(t * 3), 0], t); },
    season(t) { path([[-52, 44], [-52, 6], [-24, 6], [-24, 44]], '#fff'); path([[-14, 44], [-14, -46], [14, -46], [14, 44]], R); path([[24, 44], [24, 20], [52, 20], [52, 44]], '#fff'); },
    rail(t) { const a = calm ? .5 : .35 + Math.sin(t * 4) * .15; for (const v of [-54, -18]) path([[v, 46], [v, -30]]); path([[-64, -14], [-8, -14]]); path([[-64, 14], [-8, 14]]); x.save(); x.translate(8, 46); x.rotate(a); x.strokeStyle = R; path([[0, 0], [0, -76]]); path([[-8, -60], [48, -60]]); path([[-8, -30], [48, -30]]); x.restore(); },
    press(t) { path([[-56, -24], [-26, -24], [-16, -42], [18, -42], [28, -24], [56, -24], [56, 42], [-56, 42]], K); x.beginPath(); x.arc(0, 8, 25, 0, TAU); x.fillStyle = W0; x.fill(); x.beginPath(); x.arc(0, 8, 12, 0, TAU); x.fillStyle = R; x.fill(); if (!calm && t % 1.4 < .14) { x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.arc(0, 0, 200, 0, TAU); x.fill(); } },
    wind(t) { for (const [y, w, d] of [[-34, 88, 0], [0, 112, 1], [34, 76, 2]]) { const q = calm ? 0 : Math.sin(t * 3 + d) * 10; x.strokeStyle = d === 1 ? R : K; x.beginPath(); x.moveTo(-58 + q, y); x.lineTo(-58 + w * .8 + q, y); x.quadraticCurveTo(-30 + w + q, y, -34 + w + q, y - 18); x.stroke(); } }
  };
  const EVENT = { B: 'foe', C: 'season', D: 'rail', E: 'press', F: 'wind' };
  // 責任者のうしろに見える、事業のしるし
  function emblem(k, t) {
    const cx = W / 2, cy = H * .36, w = calm ? 0 : t; x.save(); x.globalAlpha = .5; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = W0;
    if (k === 'B') { x.beginPath(); for (let i = 0; i < 9; i++) x[i ? 'lineTo' : 'moveTo'](cx - 330 + i * 84, cy + 130 - i * 34 + (i % 2 ? 46 : -20)); x.stroke(); }
    else if (k === 'C') for (let i = 0; i < 7; i++) { x.beginPath(); for (let j = 0; j <= 24; j++) x[j ? 'lineTo' : 'moveTo'](j / 24 * W, cy - 130 + i * 40 + Math.sin(j * .7 + w * 1.6 + i * .6) * 16); x.strokeStyle = i % 2 ? R : W0; x.stroke(); }
    else if (k === 'D') { x.beginPath(); x.ellipse(cx, cy + 40, 310, 84, 0, 0, TAU); x.stroke(); x.beginPath(); x.arc(cx + Math.cos(w * .7) * 250, cy - 110, 40, 0, TAU); x.fillStyle = R; x.fill(); }
    else if (k === 'E') for (let i = 0; i < 6; i++) { const y = cy - 150 + i * 56; x.beginPath(); x.moveTo(0, y); x.lineTo(cx - 210 + i % 2 * 60, y); x.lineTo(cx - 160 + i % 2 * 60, y + 34); x.moveTo(W, y); x.lineTo(cx + 210 - i % 2 * 60, y); x.lineTo(cx + 160 - i % 2 * 60, y + 34); x.stroke(); }
    else for (let i = 0; i < 5; i++) { const q = ((w * .5 + i / 5) % 1); x.globalAlpha = .6 * (1 - q); x.beginPath(); x.arc(cx, cy + 30, 60 + q * 380, 0, TAU); x.stroke(); }
    x.restore();
  }
  // 円いコースと4文字。u＝周の数、worn＝ヒビの深さ
  function ring(cx, cy, a, b, u, worn, n, look) {
    for (const [w, c, d] of [[n * .92, K, []], [n * .86, W0, [18, 18]], [n * .66, '#d9d6cf', []]]) { x.beginPath(); x.ellipse(cx, cy, a, b, 0, 0, TAU); x.setLineDash(d); x.lineWidth = w; x.strokeStyle = c; x.stroke(); } x.setLineDash([]);
    [0, 1, 2, 3].map(i => { const q = (u - i / 4) * TAU; return { i, X: cx - Math.sin(q) * a, Y: cy + Math.cos(q) * b }; }).sort((p, q) => p.Y - q.Y).forEach(o => { put(o.X, o.Y - n * .1, 1, 1, 0, () => {
      letter('PDCA'[o.i], 0, 0, n, look, now); x.lineWidth = n * .05; x.strokeStyle = K; x.lineJoin = 'round';
      for (let j = 0; j < 5; j++) if (worn > j / 5) { const r = rnd(o.i, j) * TAU, l = n * .42 * cl((worn - j / 5) * 5); x.beginPath(); x.moveTo(Math.cos(r) * n * .08, Math.sin(r) * n * .08); x.lineTo(Math.cos(r + .3) * l * .6, Math.sin(r + .3) * l * .6); x.lineTo(Math.cos(r) * l, Math.sin(r) * l); x.stroke(); }
    }); });
  }

  /* ----- 場面 ----- */
  const ART = {
    door(t) { // 戸をたたく音 → 戸が開き、光の中から社長が入ってくる
      const cx = W / 2, fy = H - 70, h = Math.min(H * .74, 620), w = h * .56, p = ez(seg(t, 1.3, 2)), walk = ez(seg(t, 1.8, 3.2)), kn = [.35, .6, .85].some(k => t > k && t < k + .1) && !calm ? 6 : 0;
      if (knocked < 3 && t > [.35, .6, .85][knocked]) { knocked++; io.fx('tap'); }
      x.fillStyle = '#17171b'; x.fillRect(0, 0, W, H); x.fillStyle = '#2b2b31'; x.fillRect(0, fy, W, 80);
      if (p) { x.fillStyle = `rgba(246,243,236,${.2 * p})`; x.beginPath(); x.moveTo(cx - w / 2, fy); x.lineTo(cx + w / 2, fy); x.lineTo(cx + w * 1.3, H); x.lineTo(cx - w * 1.3, H); x.fill(); }
      x.fillStyle = W0; x.fillRect(cx - w / 2 - 16, fy - h - 16, w + 32, h + 16); x.fillStyle = p ? '#f3e3bf' : K; x.fillRect(cx - w / 2, fy - h, w, h);
      if (t > 1.7) { const s = mix(h / 420, size(), walk); x.save(); if (walk < .35) { x.beginPath(); x.rect(cx - w / 2, fy - h, w, h + 80); x.clip(); } put(cx, mix(fy, H + 10, walk) - (calm ? 0 : Math.abs(Math.sin(walk * 13)) * 12 * (1 - walk)), s, s, 0, () => person('¥', t, { boss: true, look: [0, 0] })); x.restore(); }
      if (p < 1) { const d = w * (1 - p * .86); x.fillStyle = '#3a3a42'; x.fillRect(cx - w / 2 + kn, fy - h, d, h); x.strokeStyle = K; x.lineWidth = 8; x.strokeRect(cx - w / 2 + kn, fy - h, d, h); x.strokeRect(cx - w / 2 + kn + d * .16, fy - h * .9, d * .68, h * .34); x.strokeRect(cx - w / 2 + kn + d * .16, fy - h * .46, d * .68, h * .36); x.beginPath(); x.arc(cx - w / 2 + kn + d * .88, fy - h * .48, 13, 0, TAU); x.fillStyle = R; x.fill(); }
      if (kn) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const a = d * (.5 + i * .4); x.strokeStyle = W0; x.lineWidth = 9; x.beginPath(); x.moveTo(cx + Math.sin(a) * w * .72, fy - h * .6 - Math.cos(a) * w * .3); x.lineTo(cx + Math.sin(a) * w * .92, fy - h * .6 - Math.cos(a) * w * .42); x.stroke(); }
    },
    talk(t) { rays(W / 2, H * .5, now, K, G); man(t, { look: [Math.sin(t * .8) * .4, 0], fist: seg(t, .3, .5) * (1 - seg(t, 1.3, 1.6)) * .5 }); },
    goods(t) { rays(W / 2, H * .5, now, K, G); man(t, { look: [0, -.8], fist: .8 }, W / 2, size(.72)); const r = Math.min(98, H * .13); ['box', 'shop', 'truck'].forEach((k, i) => { const p = slam(seg(t, .4 + i * .75, .58 + i * .75)); if (p) put(W / 2 + (i - 1) * 226, Math.max(r + 14, H * .24) + (i === 1 ? -8 : 10), p, p, 0, () => disc(0, 0, r, () => ICON[k](t))); }); },
    stuck(t) { rays(W / 2, H * .5, now, K, '#19191d'); const n = Math.min(96, H * .12), u = .2 + (t < 1.6 ? t * .32 - t * t * .1 : .256) + (calm || t < 1.6 ? 0 : Math.sin(t * 24) * .003); ring(W / 2, H * .25, 235, H * .12, u, 0, n, t > 1.6 ? [0, .9] : [0, 0]); man(t, { bow: .2 * seg(t, .8, 1.4), look: [0, .8] }, W / 2, size(.72)); },
    lend(t) { rays(W / 2, H * .5, now, '#26262c', '#303037'); man(t, { fist: ez(seg(t, .2, .7)) * .62, look: [0, 0] }, W / 2, size(mix(1, 1.12, ez(seg(t, 0, 1.4))))); },
    go(t) { rays(W / 2, H * .5, now, R, R2); confetti(now, 40); man(t, { fist: out(seg(t, .1, .3)), look: [0, 0] }); },
    sad(t) { rays(W / 2, H * .5, now, K, '#151518'); const q = ez(seg(t, 1.4, 4)); man(t, { bow: .28 * seg(t, .1, .7), look: [0, 1] }, W / 2 + q * W * .22, size(mix(1, .55, q)), H + 10 - q * H * .1); },
    hi(t) { rays(W / 2, H * .5, now, K, G); emblem(page.who, now); const i = out(seg(t, 0, .45)); man(t, { bow: Math.sin(seg(t, .55, 1.2) * Math.PI) * .34, wave: seg(t, 1.2, 1.4) * (1 - seg(t, 2.8, 3.1)) }, W / 2 + (1 - i) * W * .1); },
    thanks(t) { // 前の事業の責任者が、回り続けるPDCAの下で何度も頭を下げる。輪は、動きを減らす設定でも回す
      rays(W / 2, H * .5, now, R, R2); confetti(now, 46); const n = Math.min(92, H * .12); ring(W / 2, H * .24, 235, H * .11, now * .3, 0, n, [0, 0]); man(t, { bow: Math.sin(cl(seg(t, .3, 1)) * Math.PI) * .4 + Math.sin(seg(t, 1.3, 2) * Math.PI) * .4, tie: W0, look: [0, 0] }, W / 2, size(.76));
    },
    send(t) { // 手を振る責任者と4文字が、だんだん遠ざかる
      const q = ez(seg(t, .5, 4.2)), hy = H * .56, s = mix(1, .4, q), y = mix(H + 10, hy + H * .12, q); x.fillStyle = '#17171b'; x.fillRect(0, 0, W, H); x.beginPath(); x.arc(W / 2, hy, Math.min(W * .4, H * .42), 0, TAU); x.fillStyle = R; x.fill();
      x.fillStyle = '#2b2b31'; x.fillRect(0, hy, W, H); x.fillStyle = W0; for (let i = 0; i < 7; i++) { const f = ((i + (calm ? 0 : t * .5)) / 7) % 1, z = 1 - f, Y = hy + (H - hy) * z * z, w = 26 * z * z + 2; x.fillRect(W / 2 - w / 2, Y, w, 44 * z * z + 2); }
      [0, 1, 2, 3].forEach(i => { const d = i - 1.5; letter('PDCA'[i], W / 2 + d * mix(120, 92, q) + Math.sign(d) * mix(130, 66, q), y - size(mix(.36, .16, q)) * 120 - (calm ? 0 : Math.abs(Math.sin(t * 5 + i)) * 20 * s), Math.min(110, H * .15) * mix(1, .56, q), [0, 0], now, calm ? 0 : Math.sin(t * 5 + i) * .12); });
      man(t, { wave: 1, look: [0, 0] }, W / 2, size(s * .86), y);
    },
    rely(t) { // 次の責任者が駆けよってくる。うしろでは、4文字が倒れたまま止まっている
      rays(W / 2, H * .5, now, K, G); const n = Math.min(96, H * .13), cy = H * .22; for (const [w, c, d] of [[n * .92, K, []], [n * .86, W0, [18, 18]], [n * .66, '#8f8f94', []]]) { x.beginPath(); x.ellipse(W / 2, cy, 235, H * .1, 0, 0, TAU); x.setLineDash(d); x.lineWidth = w; x.strokeStyle = c; x.stroke(); } x.setLineDash([]);
      [[-215, -.05, -1.4], [-75, .1, 1.7], [85, -.1, -1.8], [220, .06, 1.3]].forEach(([a, b, r], i) => letter('PDCA'[i], W / 2 + a, cy + H * b, n, [Math.sin(now * 2 + i) * .4, .9], now, r));
      const p = out(seg(t, 0, .7)), k = seg(t, .9, 1.5), hop = calm ? 0 : Math.abs(Math.sin(t * 16)) * 26 * (1 - p); man(t, { fist: .62 * out(seg(t, .7, .9)), bow: Math.sin(k * Math.PI) * .42 + Math.sin(seg(t, 1.8, 2.4) * Math.PI) * .42, look: [0, .1] }, W / 2 + (1 - p) * W * .5, size(mix(.35, .88, p)), H + 10 - (1 - p) * H * .12 - hop);
      if (!calm) for (let i = 0; i < 3; i++) { const f = (t * 1.1 + i / 3) % 1; x.globalAlpha = 1 - f; x.fillStyle = W0; x.beginPath(); x.ellipse(W / 2 + [-150, 165, 190][i] * (1 + f * .3), H * .62 + f * 90, 10, 17, 0, 0, TAU); x.fill(); } x.globalAlpha = 1;
    },
    coin(t) { rays(W / 2, H * .5, now, K, G); man(t, { look: [0, -.9], fist: .8 }, W / 2, size(.76)); for (let i = 0; i < 9; i++) { const p = seg(t, .1 + i * .07, .4 + i * .07), X = W / 2 + (i % 3 - 1) * 128 + (Math.floor(i / 3) % 2 ? 22 : 0), Y = mix(-60, H * .3 - Math.floor(i / 3) * 30, p * p); if (p) { x.beginPath(); x.ellipse(X, Y, 60, 22, 0, 0, TAU); x.fillStyle = W0; x.fill(); x.lineWidth = 7; x.strokeStyle = K; x.stroke(); } } const p = slam(seg(t, .75, .95)); if (p) put(W / 2, H * .2, p, p, 0, () => word(page.big, 0, 0, 124, W0, 22, R, W - 70)); },
    event(t) { rays(W / 2, H * .5, now, K, G); man(t, { look: [.2, -.9], fist: .55 }, W / 2, size(.76)); const r = Math.min(150, H * .19), p = slam(seg(t, .25, .43)); if (p) put(W / 2, Math.max(r + 12, H * .26), p, p, 0, () => { x.save(); x.beginPath(); x.arc(0, 0, r + 5, 0, TAU); x.clip(); disc(0, 0, r, () => ICON[EVENT[page.who]](t)); x.restore(); }); },
    leave(t) { rays(W / 2, H * .5, now, R, R2); man(t, { fist: out(seg(t, .15, .35)), bow: Math.sin(seg(t, .8, 1.5) * Math.PI) * .3, tie: W0 }); },
    level(t) { // いま進む場合と、上げてから進む場合の、自動売上のちがい
      rays(W / 2, H * .5, now, K, '#17171b'); man(t, { look: [0, -.8], fist: .3 }, W / 2, size(.62)); const w = W - 90, y = H * .06, h = Math.min(74, H * .1), g = h * 1.95, [lo, hi] = page.bars, p = page.go ? 1 : out(seg(t, .3, 1.2));
      [lo, hi].forEach((b, i) => { const Y = y + i * g + h * .55; word(b.name, W / 2, Y, Math.min(34, h * .5), W0, 0, '', w); x.fillStyle = '#34343b'; x.fillRect(45, Y + h * .36, w, h); x.fillStyle = i ? W0 : R; x.fillRect(45, Y + h * .36, w * b.v / hi.v * p, h); word(b.text, W / 2, Y + h * .86, h * .56, i ? K : W0, i ? 0 : h * .12, K, w - 30); });
    },
  };

  const WAIT = { door: 1.1, rely: .6, hi: .4, send: .3, thanks: .3 }; // 声が出るまでの秒

  /* ----- 流す ----- */
  function fit() { const c = $('sc'), a = $('sa'), w = a.clientWidth, h = a.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !h) return false; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const s = Math.min(w / 720, h / 640); W = w / s; H = h / s; x = c.getContext('2d', { alpha: false }); x.setTransform(s * d, 0, 0, s * d, 0, 0); return true; }
  function draw() { if (!page || !fit()) return; Actor.use(x, calm, getComputedStyle(document.documentElement).getPropertyValue('--big').trim()); x.save(); ART[page.art](now - t0); x.restore(); x.globalAlpha = 1; }
  let last = 0; function frame(ms) { raf = requestAnimationFrame(frame); const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; if (document.hidden) return; now += dt; draw(); }
  const parts = s => s.split('/').map((q, i) => `<span style="animation-delay:${.12 + i * .22}s">${q}</span>`).join(Lang.gap);
  function go(i) {
    at = i; page = list[i]; page.wait = WAIT[page.art] || .2; t0 = now; io.speak(page.say, page.wait); const end = i === list.length - 1, b = end && ask ? ask : [page.next || msg('t_nx')];
    $('sn').textContent = page.name || ''; $('sn').hidden = !page.name; $('ss').hidden = !!ask || end || list.length < 5; $('sp').innerHTML = parts(page.text); $('sb').innerHTML = b.map((q, j) => `<button data-c="${j}"${j ? '' : ' class="main"'}>${q}</button>`).join(''); $('sb').firstChild.focus({ preventScroll: true }); draw();
  }
  function pick(c) { if (!page) return; if (at < list.length - 1) return go(at + 1); const f = done; close(); f(c); }
  function close() { cancelAnimationFrame(raf); raf = 0; page = null; done = null; io.speak(''); $('sy').hidden = true; $('sc').width = $('sc').height = 0; }
  function init(hooks) { io = hooks; $('sy').onclick = e => { const b = e.target.closest('button'); if (b && b.id === 'storySound') return void setTimeout(() => io.speak(page?.say, 0)); /* 音を入れ直したら、いまのセリフから */ if (b && b.id === 'ss') { const f = done; close(); return f(0); } if (b) return pick(+b.dataset.c); if (now - t0 > .5 && !(ask && at === list.length - 1)) pick(0); }; } // 文や絵に触れても、次へ進む
  function play(pages, choices) {
    if (done) { const f = done; close(); f(-1); } calm = matchMedia('(prefers-reduced-motion:reduce)').matches; list = pages; ask = choices || null; now = knocked = 0; $('sy').hidden = false; last = performance.now();
    document.fonts?.load('400 90px "Dela Gothic One"', 'PDCABCDEFX¥?'); document.fonts?.load(`400 90px ${getComputedStyle(document.documentElement).getPropertyValue('--big').trim()}`, pages.map(q => (q.big || '') + (q.bars || []).map(b => b.name + b.text).join('')).join('') + '0'); return new Promise(ok => { done = ok; go(0); raf = requestAnimationFrame(frame); });
  }

  /* ----- 台本 ----- */
  // say は声の鍵（data/talk-*.js）。どの言語でも、声は日本語
  const boss = (key, art, o) => ({ who: '¥', name: msg('z_boss'), text: msg(key), art, say: 'P:' + key, ...o });
  const first = async () => { // 社長がはじめて訪ねてくる。手伝うなら true
    if (await play([boss('t_1', 'door', { name: '' }), boss('t_2', 'talk'), boss('t_3', 'goods'), boss('t_4', 'stuck'), boss('t_5', 'lend')], [msg('t_yes'), msg('t_no')]) !== 0) { await play([boss('t_7', 'sad', { next: msg('home') })]); return false; }
    io.good(); await play([boss('t_6', 'go', { next: msg('go') })]); return true;
  };
  const again = () => play([boss('t_8', 'talk', { next: msg('go') })]);
  // 新しい事業：前の責任者が感謝して送り出し、次の責任者に頼られて、指揮を引き受ける
  const manager = (k, cash) => { const i = 'BCDEF'.indexOf(k), q = (key, art, o) => ({ who: k, name: msg('z_c2', k), text: Lang.list(key)[i], art, say: `${k}:${key}`, ...o }), prev = 'ABCDE'[i], old = { who: prev, name: msg('z_c2', 'ABCDE'[i]) }; return play([{ ...q('t_d', 'thanks'), ...old, say: prev + ':t_d' }, { ...old, text: msg('t_e'), art: 'send', say: prev + ':t_e' }, { ...q('t_r', 'rely'), text: msg('t_r') }, q('t_a', 'hi'), { ...q('t_bg', 'coin'), text: msg('t_bg', Lang.largeYen(cash)), big: Lang.largeYen(cash) }, q('t_b', 'event'), q('t_c', 'leave', { next: msg('go') })]); };
  const level = async v => { const bars = [{ name: msg('t_l3'), v: v.now, text: msg('t_l5', v.every, '+' + Lang.largeYen(v.now)) }, { name: msg('t_l4', v.max), v: v.best, text: msg('t_l5', v.every, '+' + Lang.largeYen(v.best)) }]; return await play([boss('t_l2', 'level', { bars }), boss('t_l1', 'level', { bars, go: 1, text: msg('t_l1', v.lv), say: 'P:t_l1' + v.lv })], [msg('t_ly'), msg('t_ln')]) === 0; };
  return { init, first, again, manager, level, close, get open() { return !!page; }, at: t => { cancelAnimationFrame(raf); now = t0 + t; draw(); } };
})();

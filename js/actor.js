/* ===== 登場人物 =====
   頭が文字の人と、ふちつきの文字を描く。会話（js/story.js）と上場の式典（js/ending.js）で使う。描く前に use で相手の画面を渡す */
const Actor = (() => {
  const TAU = Math.PI * 2, K = '#0b0b0d', W0 = '#f6f3ec', R = '#e2281e', FACE = '"Dela Gothic One",sans-serif', mix = (a, b, p) => a + (b - a) * p;
  let x = null, calm = false, BIG = 'sans-serif';
  const font = (s, f = BIG) => { x.font = `400 ${s}px ${f}`; }, width = (s, n, f) => { font(100, f); return x.measureText(s).width * n / 100; };
  const fitted = (s, max, n, f) => Math.min(n, n * max / width(s, n, f));
  function word(s, cx, cy, n, c, line, lc, max = 664, f = BIG) { const n0 = n; n = fitted(s, max, n, f); if (line) line = Math.max(5, line * n / n0); font(n, f); x.textAlign = 'center'; x.textBaseline = 'middle'; if (line) { x.lineJoin = 'round'; x.lineWidth = line; x.strokeStyle = lc; x.strokeText(s, cx, cy + n * .04); } x.fillStyle = c; x.fillText(s, cx, cy + n * .04); return n; }
  function put(cx, cy, sx, sy, rot, fn) { x.save(); x.translate(cx, cy); if (rot) x.rotate(rot); x.scale(sx, sy); fn(); x.restore(); }
  function eyes(cx, cy, r, gap, lx, ly, spin, t) { // 目。spin が1に近づくと、うずまきになる
    for (const d of [-1, 1]) {
      const X = cx + d * gap; x.beginPath(); x.arc(X, cy, r, 0, TAU); x.fillStyle = '#fff'; x.fill(); x.lineWidth = r * .24; x.strokeStyle = K; x.stroke();
      if (spin > .5) { x.beginPath(); const w = calm ? 0 : -t * 5; for (let i = 0; i <= 26; i++) { const q = i / 26, a = w + q * TAU * 2, e = q * r * .84; x[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * e, cy + Math.sin(a) * e); } x.lineWidth = r * .2; x.stroke(); }
      else { x.beginPath(); x.arc(X + lx * r * .42, cy + ly * r * .42, r * .46, 0, TAU); x.fillStyle = K; x.fill(); }
    }
  }
  /* 頭が文字の社員。足元が 0,0、高さは約 300。fist＝こぶしを上げる量、look＝目の向き */
  function person(ch, t, { fist = 0, look = [0, 0], spin = 0, tie = R, bow = 0, line = W0, wave = 0, boss = false, talk = 0 } = {}) { // boss＝社長（たすきとひげ）、wave＝手を振る、talk＝話している
    x.lineJoin = x.lineCap = 'round';
    const arm = (d, up) => { const sx = d * 62, sy = -138, hx = mix(d * 84, d * 78, up) + (d > 0 && !calm ? Math.sin(t * 9) * 34 * wave : 0), hy = mix(-46, -292, up), ex = mix(d * 92, d * 112, up), ey = mix(-92, -196, up); for (const [w, c] of [[40, line], [30, K]]) { x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(ex, ey, hx, hy); x.lineWidth = w; x.strokeStyle = c; x.stroke(); } x.beginPath(); x.arc(hx, hy, 19, 0, TAU); x.fillStyle = W0; x.fill(); x.lineWidth = 5; x.strokeStyle = K; x.stroke(); };
    arm(-1, 0); x.beginPath(); x.moveTo(-70, 6); x.lineTo(-78, -132); x.quadraticCurveTo(-74, -164, -34, -168); x.lineTo(34, -168); x.quadraticCurveTo(74, -164, 78, -132); x.lineTo(70, 6); x.closePath(); x.lineWidth = 6; x.strokeStyle = line; x.stroke(); x.fillStyle = K; x.fill();
    x.beginPath(); x.moveTo(-28, -168); x.lineTo(28, -168); x.lineTo(0, -92); x.fillStyle = W0; x.fill(); x.beginPath(); x.moveTo(-9, -166); x.lineTo(9, -166); x.lineTo(13, -104); x.lineTo(0, -86); x.lineTo(-13, -104); x.fillStyle = tie; x.fill();
    if (boss) { x.beginPath(); x.moveTo(-66, -160); x.lineTo(-34, -168); x.lineTo(74, -22); x.lineTo(71, 6); x.lineTo(48, 6); x.closePath(); x.fillStyle = R; x.fill(); x.lineWidth = 4; x.strokeStyle = W0; x.stroke(); }
    arm(1, Math.max(fist, wave));
    x.save(); x.translate(0, -170); x.rotate(bow); font(190, FACE); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineWidth = 18; x.strokeStyle = K; x.strokeText(ch, 0, 8); x.fillStyle = W0; x.fillText(ch, 0, 8); eyes(0, -72 - (boss ? 14 : 0), 25, 31, look[0], look[1], spin, t);
    if (boss) { const m = talk && !calm ? Math.abs(Math.sin(t * 11)) * 7 : 0; x.beginPath(); x.moveTo(0, -46 - m); x.bezierCurveTo(24, -62 - m, 52, -46 - m, 62, -22 - m * .4); x.bezierCurveTo(40, -26 - m, 18, -20 - m, 0, -32 - m); x.bezierCurveTo(-18, -20 - m, -40, -26 - m, -62, -22 - m * .4); x.bezierCurveTo(-52, -46 - m, -24, -62 - m, 0, -46 - m); x.closePath(); x.fillStyle = K; x.lineWidth = 7; x.strokeStyle = W0; x.stroke(); x.fill(); }
    x.restore();
  }
  function letter(ch, X, Y, n, look, t, rot = 0) { put(X, Y, 1, 1, rot, () => { font(n, FACE); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = n * .17; x.strokeStyle = W0; x.strokeText(ch, 0, n * .04); x.fillStyle = R; x.fillText(ch, 0, n * .04); eyes(0, -n * .12, n * .14, n * .17, look[0], look[1], 0, t); }); }
  return { use(c, still, big) { x = c; calm = still; BIG = big; }, font, width, fitted, word, put, eyes, person, letter };
})();

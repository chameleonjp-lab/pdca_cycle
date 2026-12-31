/* ===== 差し込みの演出 =====
   漫画のコマのような2枚の絵を、盤面の端に1.5秒だけ重ねる。ゲームは止めず、押す操作もじゃましない。
   show(文, { ch: 頭の文字, mood: '' / 'bad' / 'gold' })。文の「/」は行の分け目。any(鍵) は、一覧から直前と違うものを選ぶ */
const Koma = (() => {
  const LONG = 1.5, K = '#0b0b0d', W0 = '#f6f3ec', R = '#e2281e', R2 = '#b8180f', Y = '#ffc400', last = {};
  let c = null, x = null, w = 0, h = 0, now = null, id = 0;
  const cl = v => Math.max(0, Math.min(1, v)), out = p => 1 - (1 - p) ** 3;
  const any = key => { const l = Lang.list(key), n = l.length; let i = Math.floor(Math.random() * n); if (n > 1 && i === last[key]) i = (i + 1) % n; last[key] = i; return l[i]; };
  function place() { // 上のボタンにかからない所に置く。盤面が低いときは、ボタンの間
    const s = c.parentElement, sw = s.clientWidth, sh = s.clientHeight, low = sh < 120, auto = document.body.classList.contains('auto'), sz = document.getElementById('sz');
    h = Math.round(low ? sh - 6 : Math.max(72, auto ? Math.min(124, sh * .46) : Math.min(96, sh * .26))); const l = low ? 62 : 6, r = low ? sz.offsetWidth + 18 : 6; w = Math.min(430, sw - l - r);
    const d = Math.min(2, devicePixelRatio || 1); c.width = w * d; c.height = h * d; Object.assign(c.style, { width: w + 'px', height: h + 'px', left: l + (sw - l - r - w) / 2 + 'px', top: (low ? 3 : auto ? sh - h - 3 : 54) + 'px' }); x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
  }
  function panel(ps, fill, fn) { x.save(); x.beginPath(); ps.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.closePath(); x.lineJoin = 'round'; x.lineWidth = 7; x.strokeStyle = '#fff'; x.stroke(); x.lineWidth = 3; x.strokeStyle = K; x.stroke(); x.clip(); x.fillStyle = fill; x.fillRect(-20, -20, w + 40, h + 40); fn(); x.restore(); }
  function rays(cx, cy, n, col, wide, hole) { x.fillStyle = col; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .2, b = a + Math.PI / n * wide, q = hole * (1 + (i * 37 % 7) / 9); x.beginPath(); x.moveTo(cx + Math.cos((a + b) / 2) * q, cy + Math.sin((a + b) / 2) * q * .6); x.lineTo(cx + Math.cos(a) * 700, cy + Math.sin(a) * 700); x.lineTo(cx + Math.cos(b) * 700, cy + Math.sin(b) * 700); x.fill(); } }
  function draw(t) {
    x.clearRect(0, 0, w, h); const a = out(cl(t / .18)), b = out(cl((t - .06) / .18)), z = cl((t - LONG + .16) / .16), m = 5, H = h - m * 2, cw = Math.min(H * 1.12, w * .34), s = 9, bad = now.mood === 'bad', gold = now.mood === 'gold';
    Actor.use(x, false, getComputedStyle(document.documentElement).getPropertyValue('--big').trim()); x.globalAlpha = 1 - z;
    x.save(); x.translate(m - (1 - a) * w * .5, m); panel([[0, 0], [cw + s, 0], [cw - s, H], [0, H]], bad ? '#3a3a40' : gold ? Y : R, () => { rays(cw / 2, H * .5, 14, bad ? '#26262b' : gold ? '#e29a00' : R2, 1, 0); const k = H / 200; Actor.put(cw * .47, H + 146 * k + Math.abs(Math.sin(t * 9)) * -4, k, k, bad ? .08 : 0, () => Actor.person(now.ch, t, { fist: bad ? 0 : 1, look: [bad ? 0 : .5, bad ? .8 : -.2], spin: now.spin ? 1 : 0, talk: 1 })); }); x.restore();
    x.save(); x.translate(m + (1 - b) * w * .7, m); const l = cw + 7, W = w - m * 2, cx = (l + W) / 2; panel([[l + s, 0], [W, 0], [W, H], [l - s, H]], bad ? K : '#fff', () => {
      rays(cx, H / 2, 40, bad ? '#33333a' : gold ? '#ffe28a' : '#dedede', .5, W * .34);
      const T = now.text.split('/'), max = W - l - s * 2 - 8; let n = Math.min(34, (H - 8) / T.length / 1.16); for (const q of T) n = Math.min(n, Actor.fitted(q, max, n)); const pop = 1 + .22 * (1 - cl((t - .16) / .14));
      T.forEach((q, i) => Actor.put(cx, H / 2 + (i - (T.length - 1) / 2) * n * 1.16, pop, pop, 0, () => Actor.word(q, 0, 0, n, bad ? '#fff' : K, 6, bad ? K : '#fff', max))); }); x.restore(); x.globalAlpha = 1;
  }
  function hide() { id++; now = null; if (c) c.hidden = true; }
  function show(text, { ch = 'PDCA'[Math.floor(Math.random() * 4)], mood = '', spin = false } = {}) {
    c ||= document.getElementById('km'); const my = ++id; now = { text, ch, mood, spin }; c.hidden = false; place(); const t0 = performance.now(), big = getComputedStyle(document.documentElement).getPropertyValue('--big').trim();
    document.fonts?.load(`400 30px ${big}`, text); document.fonts?.load('400 30px "Dela Gothic One"', 'ABCDEFPX');
    const step = q => { if (my !== id) return; const t = Math.max(0, (q - t0) / 1000); if (t >= LONG) return hide(); draw(t); requestAnimationFrame(step); }; draw(0); requestAnimationFrame(step);
  }
  return { show, any, hide, get on() { return !!now; }, get text() { return now ? now.text : ''; } };
})();

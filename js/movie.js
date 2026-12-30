/* 動画づくり。白い紙に Plan→Do→Check→Action を叩きつけ、サイクルの印を回し、まん中から PDCA を生やす。
   Movie.draw(…) は時刻 t の1枚を描くだけ。Movie.record(…) がそれを流しながら録画し、できた Blob を返す。
   col = { word:[4色], shade:[4色], side:[4色か空], course, rimB, rimW, edge:[4色], text:[4つの単語] } */
window.Movie = (() => {
  const WORDS = ['Plan', 'Do', 'Check', 'Action'], LET = ['P', 'D', 'C', 'A'], FONT = '"Dela Gothic One","Hiragino Sans",sans-serif', TAU = Math.PI * 2;
  const HIT = [.55, 1.35, 2.15, 2.95], RING = 3.75, GROW = 4.95, STEP = .22, VOICE = 6.6; // それぞれが始まる秒
  const BEAT = .19, TURN = .52, WAVE = 1.05, REST = 1; // 波：文字ごとのずれ、1文字が跳んで回る長さ、次の波までの間、最後に待つ秒
  const LAG = .045, JUMP = .42, TAIL = Math.max(TURN, LAG * 5 + JUMP); // 単語の波：1字ごとのずれ、1字が跳ぶ長さ、いちばん長い Action が終わるまで
  const SLAM = .15; // 紙に当たるまでの秒
  const clamp = x => Math.max(0, Math.min(1, x));
  const light = h => { const n = parseInt(h.slice(1), 16); return (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) / 255; };
  const apart = (a, b) => { const [m, n] = [a, b].map(h => parseInt(h.slice(1), 16)); return Math.hypot(...[16, 8, 0].map(s => ((m >> s & 255) - (n >> s & 255)) / 255)) / Math.sqrt(3); }; // 2つの色の遠さ（0〜1）
  const SIZE = { wide: [1280, 720], tall: [720, 1280] };

  // 画面の形ごとの置き場所。上から右回りに Plan→Do→Check→Action
  function plan(W, H) {
    return W > H
      ? { cx: 640, cy: 360, rx: 222, ry: 138, em: 100, size: [1.12, 1.6, 1.05, .98], at: [[640, 100], [1062, 360], [640, 614], [206, 360]], tilt: [-.04, .05, -.03, .04], fit: 320, cap: [1.2, 1.6, 1.1, 1.5], max: [620, 335, 620, 335] }
      : { cx: 360, cy: 640, rx: 290, ry: 176, em: 132, size: [1.08, 1.3, .95, .98], at: [[244, 170], [508, 346], [420, 934], [330, 1108]], tilt: [-.05, .05, -.04, .04], fit: 540, cap: [1.15, 1.3, 1.05, 1.05], max: [590, 590, 590, 590] };
  }

  // 文字を1つの絵にしておく（影→白いふち→面）。毎回描き直さないので軽い
  function sprite(text, em, face, shade, side, edge, part) { // edge＝ふちの色。part：'back'＝影と側面だけ、'front'＝面とふちだけ
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = `400 ${em}px ${FONT}`, d = Math.round(em * .11), dd = side ? Math.round(em * .18) : d; // 側面の色があるときは、側面のさらに奥に影を出す
    x.font = f; const w = Math.ceil(x.measureText(text).width), pad = Math.ceil(em * .16);
    c.width = w + pad * 2 + dd; c.height = Math.ceil(em * 1.12) + pad * 2 + dd;
    x.font = f; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
    const X = pad, Y = pad + em * .92;
    x.lineWidth = em * .07;
    if (part !== 'front') for (let k = dd; k > 0; k -= 1.5) { x.fillStyle = x.strokeStyle = side && k <= d ? side : shade; x.strokeText(text, X + k, Y + k); x.fillText(text, X + k, Y + k); }
    if (part === 'back') return { c, w, X, Y, mx: X + w / 2, my: Y - em * .37 };
    // ふちと面の色が近いときは、細い反対色の線で文字の形をはっきりさせる
    const E = edge, O = light(E) < .5 ? '#fff' : '#111', near = apart(face, E) < .18;
    const line = (c, w) => { x.strokeStyle = c; x.lineWidth = em * w; x.strokeText(text, X, Y); };
    if (near) line(O, .1); line(E, .07); if (near) line(O, .025);
    x.fillStyle = face; x.fillText(text, X, Y);
    return { c, w, X, Y, mx: X + w / 2, my: Y - em * .37 };
  }
  function prepare(shape, col, lite) { // lite：1枚だけ見せるときは、波のための1字ずつの絵を作らない
    const [W, H] = SIZE[shape], L = plan(W, H), x = document.createElement('canvas').getContext('2d');
    x.font = `400 ${L.em}px ${FONT}`; const wide = Math.max(...WORDS.map(w => x.measureText(w).width)), em = Math.floor(L.em * Math.min(1, L.fit / wide));
    const g = Math.floor(L.rx * .37), text = col.text || WORDS;
    // 単語ごとの大きさ。選んだ単語が長ければ枠に入るまで縮め、画面の端からはみ出さないように寄せる
    x.font = `400 100px ${FONT}`; const unit = text.map(w => x.measureText(w).width / 100), tall = H > W, tail = w => /[gjpqy]/.test(w.slice(1));
    // 横長で左右の単語が長いときは、小さくなりすぎないように四隅へ置く（左上 P →右上 D →右下 C →左下 A の右回り）
    if (!tall && [1, 3].some(i => text[i] !== WORDS[i] && L.max[i] / unit[i] < 62)) Object.assign(L, { corner: true, at: [[322, 104], [958, 104], [958, 618], [322, 618]], max: [570, 570, 570, 570], cap: [1.1, 1.1, 1.1, 1.1], tilt: [-.03, .03, -.03, .03] });
    const size = text.map((w, i) => {
      if (w === WORDS[i] && !L.corner) return Math.floor(em * L.size[i]);
      const low = tall && i < 2 && tail(w), e = Math.floor(Math.min(em * (low ? 1 : L.cap[i]), L.max[i] / unit[i])), half = unit[i] * e / 2 + e * .06; // 縦長の上2つは、g や y の下が次の段に当たらない大きさにして少し上げる
      if (low) L.at[i][1] -= i ? e * .14 : e * .2;
      L.at[i][0] = Math.min(Math.max(L.at[i][0], 14 + half), W - 14 - e * .18 - half); return e;
    });
    // 波のときに使う、単語を1字ずつに分けた絵。影と側面を先に全部置き、その上に面を置くと、1枚絵のときと同じ見た目になる
    const split = (word, i) => { const e = size[i], a = [col.word[i], col.shade[i], col.side && col.side[i], col.edge[i]]; x.font = `400 ${e}px ${FONT}`; return [...word].map((ch, j) => ({ off: x.measureText(word.slice(0, j + 1)).width - x.measureText(ch).width, back: sprite(ch, e, ...a, 'back'), front: sprite(ch, e, ...a, 'front') })); };
    return { W, H, L, col, em, chars: lite ? [] : text.map(split), words: text.map((w, i) => sprite(w, size[i], col.word[i], col.shade[i], col.side && col.side[i], col.edge[i])), lets: LET.map((w, i) => sprite(w, g, col.word[i], col.shade[i], col.side && col.side[i], col.edge[i])) };
  }
  function clear(k) { if (k) [...k.words, ...k.lets, ...k.chars.flat().flatMap(l => [l.back, l.front])].forEach(s => { s.c.width = s.c.height = 0; }); }

  // 決まった乱数（毎回同じ飛び散り方にする）
  const rnd = (i, j) => { const v = Math.sin(i * 91.7 + j * 47.3) * 43758.5; return v - Math.floor(v); };

  function impact(x, k, i, t) { // 当たった瞬間の輪、線、土ぼこり
    const [cx, cy] = k.L.at[i], p = clamp(t / .5), e = 1 - (1 - p) ** 3; if (t < 0 || p >= 1) return;
    const w = k.words[i].w / 2, h = k.em * .5;
    x.save(); x.translate(cx, cy); x.globalAlpha = 1 - p; x.strokeStyle = '#111'; x.fillStyle = '#111'; x.lineCap = 'round';
    for (let j = 0; j < 18; j++) {
      const a = (j + rnd(i, j) * .6) / 18 * TAU, r0 = 1.12 + e * .35, r1 = r0 + (.12 + rnd(j, i) * .3) * (1 - p);
      x.lineWidth = 3 + 5 * rnd(i + 4, j) * (1 - p); x.beginPath(); x.moveTo(Math.cos(a) * (w + 20) * r0, Math.sin(a) * (h + 26) * r0); x.lineTo(Math.cos(a) * (w + 20) * r1, Math.sin(a) * (h + 26) * r1); x.stroke();
      const q = 1.05 + e * (.4 + rnd(j + 9, i) * .8); x.beginPath(); x.arc(Math.cos(a + .2) * (w + 14) * q, Math.sin(a + .2) * (h + 20) * q + p * p * 40, 2 + 5 * rnd(j, i + 7) * (1 - p), 0, TAU); x.fill();
    }
    x.restore();
  }
  function ring(x, k, t) {
    if (t <= 0) return;
    const { cx, cy, rx, ry } = k.L, { course, rimB, rimW } = k.col, open = 1 - (1 - clamp(t / .55)) ** 3, turn = -Math.PI / 2 + t * 1.9, th = Math.round(rx * .15);
    const arc = (dy, w, c, a0 = -Math.PI / 2, a1 = a0 + open * TAU) => { x.beginPath(); x.ellipse(cx, cy + dy, rx, ry, 0, a0, a1); x.lineWidth = w; x.strokeStyle = c; x.stroke(); };
    x.save(); x.lineCap = 'butt';
    arc(th * .35, th + 8, '#00000022'); arc(0, th + 8, rimB); arc(0, th, course);
    if (open === 1 || t > .2) {
      x.globalAlpha = clamp((t - .2) / .3);
      const P = (a, o) => { const c = Math.cos(a), s = Math.sin(a), n = Math.hypot(ry * c, rx * s); return [cx + rx * c + o * ry * c / n, cy + ry * s + o * rx * s / n]; };
      for (let i = 0; i < 4; i++) { // 右回りに進む4本の矢印
        const a = turn + i * TAU / 4, tail = a - .62, neck = a + .12, tip = a + .44, b = th * .27, hw = th * .62; x.beginPath();
        for (let j = 0; j <= 14; j++) x.lineTo(...P(tail + (neck - tail) * j / 14, b));
        x.lineTo(...P(neck, hw)); x.lineTo(...P(tip, 0)); x.lineTo(...P(neck, -hw));
        for (let j = 14; j >= 0; j--) x.lineTo(...P(tail + (neck - tail) * j / 14, -b));
        x.closePath(); x.lineJoin = 'round'; x.lineWidth = 7; x.strokeStyle = rimW; x.stroke(); x.fillStyle = rimB; x.fill();
      }
    }
    x.restore();
  }
  // 声のあと、P→D→C→A の順に跳んで1回転する。これを2回くり返す。k.wave＝波が始まる時刻
  function hop(k, i, t) {
    for (let n = 0; n < 2; n++) { const p = (t - k.wave - n * WAVE - i * BEAT) / TURN; if (p > 0 && p < 1) return p; }
    return 0;
  }
  // 単語 i の j 字目がどれだけ跳んでいるか（0〜1）。まん中の P・D・C・A と同じ拍で、Plan・Do・Check・Action の順
  function lift(k, i, j, t) {
    for (let n = 0; n < 2; n++) { const p = (t - k.wave - n * WAVE - i * BEAT - j * Math.min(LAG, LAG * 5 / (k.chars[i].length - 1))) / JUMP; if (p > 0 && p < 1) return Math.sin(p * Math.PI); }
    return 0;
  }
  function grow(x, k, t) { // まん中の地面から、下を固定したまま伸びる
    if (t <= 0) return;
    const { cx, cy } = k.L, gap = k.lets[0].w * .06, all = k.lets.reduce((s, l) => s + l.w, 0) + gap * 3, base = cy + k.L.rx * .37 * .4; let X = cx - all / 2;
    k.lets.forEach((l, i) => {
      const p = clamp((t - i * STEP) / .5);
      if (p > 0) {
        const s = p === 1 ? 1 : 1 - Math.cos(p * Math.PI * 2.6) * (1 - p) ** 1.6, w = .55 + .45 * clamp(p * 2.2); // 少し伸びすぎてから戻る
        x.save(); x.globalAlpha = 1 - p; x.fillStyle = '#111'; for (let j = 0; j < 7; j++) { const a = Math.PI * (1.1 + .8 * rnd(i, j)), r = l.w * (.2 + p * (.4 + rnd(j, i) * .5)); x.beginPath(); x.arc(X + l.w / 2 + Math.cos(a) * r, base + Math.sin(a) * r * .5, 3 * (1 - p) + 1, 0, TAU); x.fill(); } x.restore();
        const q = k.wave ? hop(k, i, t + GROW) : 0, up = Math.sin(q * Math.PI), ease = q * q * (3 - 2 * q), c = q ? Math.cos(ease * TAU) : 1;
        if (q) { x.save(); x.globalAlpha = .16 * (1 - up * .5); x.fillStyle = '#000'; x.beginPath(); x.ellipse(X + l.w / 2, base + 6, l.w * .42 * (1 - up * .35), 6, 0, 0, TAU); x.fill(); x.restore(); }
        x.save(); x.translate(X + l.w / 2, base - up * k.L.ry * .42); x.scale(w * (Math.abs(c) < .06 ? .06 : c) * (1 + up * .12), Math.max(.001, s) * (1 + up * .12)); x.drawImage(l.c, -l.mx, -l.Y); x.restore();
      }
      X += l.w + gap;
    });
  }
  function draw(x, k, t) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect(0, 0, k.W, k.H);
    ring(x, k, t - RING); grow(x, k, t - GROW);
    k.words.forEach((s, i) => {
      const q = t - HIT[i]; impact(x, k, i, q - SLAM); if (q <= 0) return;
      const p = clamp(q / SLAM), z = 1 + (1 - p * p) * 3.4; // 大きいまま落ちてきて、当たったらもう動かない
      x.save(); x.translate(...k.L.at[i]); x.rotate(k.L.tilt[i] * (1 + (1 - p) * 5)); x.scale(z, z); x.globalAlpha = clamp(p * 1.6);
      const ups = k.wave ? k.chars[i].map((_, j) => lift(k, i, j, t)) : [];
      if (ups.some(u => u)) for (const side of ['back', 'front']) k.chars[i].forEach((l, j) => {
        const g = l[side], u = ups[j], X = l.off - s.mx + s.X + g.w / 2, Y = s.Y - s.my; // 字の下の中央を軸に、少し縦に伸びながら跳ぶ
        x.save(); x.translate(X, Y - u * k.em * (k.W > k.H ? .42 : .3)); x.scale(1 - u * .04, 1 + u * .1); x.drawImage(g.c, -g.mx, -g.Y); x.restore();
      });
      else x.drawImage(s.c, -s.mx, -s.my);
      x.restore();
    });
  }

  // 音も先に1本へまとめておく（録画中にずれたり途切れたりしない）
  async function track(o, voice, len, wave) {
    const SR = 44100, c = new o.OAC(1, Math.ceil(len * SR), SR), end = c.createDynamicsCompressor(); end.threshold.value = -6; end.connect(c.destination);
    const nb = c.createBuffer(1, SR * .5, SR), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const amp = (v, t, l) => { const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + l); g.connect(end); return g; };
    HIT.forEach(h => {
      const t = h + SLAM, s = c.createOscillator(), n = c.createBufferSource(), f = c.createBiquadFilter();
      s.frequency.setValueAtTime(170, t); s.frequency.exponentialRampToValueAtTime(42, t + .16); s.connect(amp(.95, t, .42)); s.start(t); s.stop(t + .45);
      n.buffer = nb; f.type = 'lowpass'; f.frequency.setValueAtTime(3800, t); f.frequency.exponentialRampToValueAtTime(200, t + .2); n.connect(f); f.connect(amp(.7, t, .22)); n.start(t); n.stop(t + .3);
    });
    LET.forEach((_, i) => { const t = GROW + i * STEP, s = c.createOscillator(); s.type = 'triangle'; s.frequency.setValueAtTime(260 + i * 70, t); s.frequency.exponentialRampToValueAtTime(620 + i * 160, t + .16); s.connect(amp(.32, t, .24)); s.start(t); s.stop(t + .26); });
    for (let n = 0; n < 2; n++) LET.forEach((_, i) => { // 波の効果音：跳ぶ「ヒュッ」と、P→D→C→A で上がる鐘の音。2回目は少し高い
      const t = wave + n * WAVE + i * BEAT, w = c.createBufferSource(), f = c.createBiquadFilter(), hz = [523.25, 659.25, 783.99, 1046.5][i] * (n ? 1.122 : 1);
      w.buffer = nb; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3600, t + .2); w.connect(f); f.connect(amp(.5, t, .24)); w.start(t); w.stop(t + .26);
      for (const [k, v] of [[1, .34], [2.01, .12], [3.02, .06]]) { const s = c.createOscillator(); s.frequency.value = hz * k; s.connect(amp(v, t + .05, .6 / k + .1)); s.start(t + .05); s.stop(t + .85); }
    });
    const m = c.createGain(); m.connect(end); m.gain.setValueAtTime(0, 0); m.gain.setValueAtTime(0, RING); m.gain.linearRampToValueAtTime(.34, RING + .3); m.gain.setValueAtTime(.34, VOICE - .12); m.gain.linearRampToValueAtTime(.02, VOICE); m.gain.setValueAtTime(.02, wave - .1); m.gain.linearRampToValueAtTime(.2, wave + .1); m.gain.setValueAtTime(.2, len - REST);  m.gain.linearRampToValueAtTime(0, len - .15);
    for (const y of o.parts) { const b = c.createBuffer(1, y.length, o.sr), s = c.createBufferSource(); b.getChannelData(0).set(y); s.buffer = b; s.loop = true; s.connect(m); s.start(RING); }
    if (voice) { const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 1.5; s.buffer = voice; s.connect(g); g.connect(end); s.start(VOICE); }
    const all = await new Promise((ok, ng) => { c.oncomplete = e => ok(e.renderedBuffer); const p = c.startRendering(); p && p.then && p.then(ok, ng); });
    const y = all.getChannelData(0); let top = 0; for (let i = 0; i < y.length; i++) top = Math.max(top, Math.abs(y[i])); // 音割れしない大きさにそろえる
    for (let i = 0; i < y.length; i++) y[i] *= .85 / (top || 1);
    return all;
  }

  const KINDS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const kind = () => window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? KINDS.find(k => MediaRecorder.isTypeSupported(k)) : null;

  /* o = { canvas, shape, col, ac（押した瞬間に作った AudioContext）, OAC, parts, sr, voice, speak, tick(0〜1), alive() } */
  async function record(o) {
    const type = kind(); if (!type) throw new Error('unsupported');
    const wave = VOICE + (o.voice ? o.voice.duration : 1) + .1, len = wave + WAVE + BEAT * 3 + TAIL + REST, sound = await track(o, o.voice, len, wave);
    const k = prepare(o.shape, o.col); k.wave = wave; const cv = o.canvas; cv.width = k.W; cv.height = k.H;
    const x = cv.getContext('2d', { alpha: false }); draw(x, k, 0);
    const dest = o.ac.createMediaStreamDestination(), src = o.ac.createBufferSource(); src.buffer = sound; src.connect(dest); if (o.speak) src.connect(o.ac.destination);
    const pic = cv.captureStream(30), rec = new MediaRecorder(new MediaStream([...pic.getVideoTracks(), ...dest.stream.getAudioTracks()]), { mimeType: type, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128000 });
    const bits = []; rec.ondataavailable = e => { if (e.data && e.data.size) bits.push(e.data); };
    const done = new Promise((ok, ng) => { rec.onstop = ok; rec.onerror = e => ng(e.error || new Error('record')); });
    try {
      rec.start(); src.start(o.ac.currentTime + .1);
      const t0 = performance.now() + 100; let ok = true;
      await new Promise(r => { const f = () => { if (!o.alive()) { ok = false; return r(); } const t = (performance.now() - t0) / 1000; draw(x, k, Math.max(0, Math.min(len, t))); o.tick(clamp(t / len)); t < len ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
      if (rec.state !== 'inactive') rec.stop(); await done;
      if (!ok) return null;
      const t = type.split(';')[0]; return { blob: new Blob(bits, { type: t }), ext: t.slice(6) };
    } finally { // 録画に使ったものは、うまくいってもいかなくても必ず手放す
      try { src.stop(); } catch (e) {} src.disconnect(); src.buffer = null; bits.length = 0;
      pic.getTracks().forEach(t => t.stop()); dest.stream.getTracks().forEach(t => t.stop()); clear(k);
    }
  }
  // 作る前に見せる、できあがりの1枚
  function still(cv, shape, col) { const k = prepare(shape, col, true); cv.width = k.W; cv.height = k.H; draw(cv.getContext('2d', { alpha: false }), k, VOICE); clear(k); }
  return { draw, prepare, clear, record, still, kind, SIZE };
})();

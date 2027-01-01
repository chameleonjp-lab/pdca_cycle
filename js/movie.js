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

  // 位置・動きは720p基準で共通にし、描画先と文字の解像度だけを変える。
  const outputs = {
    gif: {width:256, height:144, density:1},
    240: {width:426, height:240, density:1, bitrate:700000},
    360: {width:640, height:360, density:1, bitrate:1.5e6},
    480: {width:854, height:480, density:1, bitrate:3e6},
    720: {width:1280, height:720, density:1, bitrate:6e6},
    1080: {width:1920, height:1080, density:1.5, bitrate:12e6}
  };
  const levels = Object.keys(outputs).filter(value => value !== 'gif').sort((a,b) => a-b);
  function autoQuality() {
    const short = Math.min(innerWidth, innerHeight);
    return levels.filter(value => Number(value) <= short).pop() || levels[0];
  }
  function setOutput(canvas, shape, {width,height}) {
    canvas.width = shape === 'tall' ? height : width;
    canvas.height = shape === 'tall' ? width : height;
    // 見本と録画は同じキャンバスを使う。最初から連続した読み取りに合わせ、1080pでの録画の遅れを抑える。
    return canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  }

  // 画面の形ごとの置き場所。上から右回りに Plan→Do→Check→Action
  function plan(W, H) {
    return W > H
      ? { cx: 640, cy: 360, rx: 222, ry: 138, em: 100, size: [1.12, 1.6, 1.05, .98], at: [[640, 100], [1062, 360], [640, 614], [206, 360]], tilt: [-.04, .05, -.03, .04], fit: 320, max: [620, 300, 620, 300] }
      : { cx: 360, cy: 664, rx: 290, ry: 146, em: 132, size: [1.08, 1.3, .95, .98], at: [[244, 114], [508, 334], [420, 954], [330, 1162]], tilt: [-.05, .05, -.04, .04], fit: 540, max: [590, 590, 590, 590] };
  }

  // 文字を1つの絵にしておく（影→白いふち→面）。毎回描き直さないので軽い
  function sprite(text, em, face, shade, side, edge, part, density) { // edge＝ふちの色。part：'back'＝影と側面だけ、'front'＝面とふちだけ
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = `400 ${em}px ${FONT}`, d = Math.round(em * .11), dd = side ? Math.round(em * .18) : d; // 側面の色があるときは、側面のさらに奥に影を出す
    x.font = f; const w = Math.ceil(x.measureText(text).width), pad = Math.ceil(em * .16);
    c.width = Math.ceil((w + pad * 2 + dd) * density);
    c.height = Math.ceil((Math.ceil(em * 1.12) + pad * 2 + dd) * density);
    x.scale(density,density);
    x.font = f; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
    const X = pad, Y = pad + em * .92;
    x.lineWidth = em * .07;
    if (part !== 'front') for (let k = dd; k > 0; k -= 1.5) { x.fillStyle = x.strokeStyle = side && k <= d ? side : shade; x.strokeText(text, X + k, Y + k); x.fillText(text, X + k, Y + k); }
    if (part === 'back') return { c, w, X, Y, mx: X + w / 2, my: Y - em * .37, density };
    // ふちと面の色が近いときは、細い反対色の線で文字の形をはっきりさせる
    const E = edge, O = light(E) < .5 ? '#fff' : '#111', near = apart(face, E) < .18;
    const line = (c, w) => { x.strokeStyle = c; x.lineWidth = em * w; x.strokeText(text, X, Y); };
    if (near) line(O, .1); line(E, .07); if (near) line(O, .025);
    x.fillStyle = face; x.fillText(text, X, Y);
    return { c, w, X, Y, mx: X + w / 2, my: Y - em * .37, density };
  }
  // 先頭だけ15%大きく保つ。横幅を超えるときは2字目以降だけ縮める。
  const INITIAL = 1.15;
  function layout(shape, text) {
    const [W,H] = SIZE[shape], L = plan(W,H), x = document.createElement('canvas').getContext('2d');
    x.font = '400 100px ' + FONT;
    const unit = word => [...word].reduce((n, ch) => n + x.measureText(ch).width, 0) / 100;
    const em = Math.floor(Math.min(L.em, L.fit / Math.max(...WORDS.map(unit))));
    const tall = H > W;
    // 先頭の大きさは基本の4語と画面の向きだけで決める。配置が変わっても同じ。
    const sizes = L.size.map(scale => Math.floor(em * scale));
    const cramped = i => {
      const room = L.max[i] - unit(text[i][0]) * sizes[i] * INITIAL;
      return text[i] !== WORDS[i] && room < unit(text[i].slice(1)) * sizes[i] * .68;
    };
    if (!tall && [1,3].some(cramped)) {
      Object.assign(L, { corner:true, cy:380, ry:112, at:[[322,104],[958,122],[958,608],[322,608]],
        max:[555,555,555,555], tilt:[-.03,.03,-.03,.03] });
    }
    // 矢印や隣の単語に重ならない縦の範囲。影とジャンプもここに収める。
    const rows = tall ? [[7,202],[210,465],[862,1056],[1064,1273]] :
      L.corner ? [[7,230],[7,230],[532,713],[532,713]] :
      [[7,188],[7,713],[535,713],[7,713]];
    const words = text.map((word, i) => {
      const e = sizes[i], initial = e * INITIAL, baseline = e * .42;
      const [top,bottom] = rows[i], at = L.at[i], tilt = L.tilt[i];
      const sin = Math.sin(tilt), cos = Math.cos(tilt);
      // 登録単語は1文字ずつ描くので、文字幅と影を実測して合計する。
      function measure(rest) {
        let w = 0;
        const glyphs = [...word].map((ch,j) => {
          const size = j ? rest : initial, off = w;
          x.font = '400 ' + size + 'px ' + FONT;
          const m = x.measureText(ch), edge = size * .05 + 1, shade = size * .18 + 1;
          w += m.width;
          return { ch, size, off, left:off - m.actualBoundingBoxLeft - edge,
            right:off + m.actualBoundingBoxRight + edge + shade,
            up:m.actualBoundingBoxAscent + edge, down:m.actualBoundingBoxDescent + edge + shade };
        });
        let y0 = Infinity, y1 = -Infinity;
        for (const g of glyphs) {
          const a = (g.left - w/2) * sin, b = (g.right - w/2) * sin;
          y0 = Math.min(y0, Math.min(a,b) + (baseline - g.up * 1.1) * cos);
          y1 = Math.max(y1, Math.max(a,b) + (baseline + g.down) * cos);
        }
        return {glyphs,w,baseline,initial,rest,e,y0,y1};
      }
      const fits = m => m.w <= L.max[i] && m.y1 - m.y0 + 5 <= bottom - top;
      let result = measure(e);
      if (!fits(result)) {
        let lo = 1, hi = e;
        while (hi - lo > 1) {
          const mid = Math.floor((lo + hi) / 2);
          if (fits(measure(mid))) lo = mid; else hi = mid;
        }
        result = measure(lo);
      }
      const pad = initial * .11 + 12, half = result.w / 2;
      at[0] = Math.max(pad + half, Math.min(at[0], W - pad - half - initial * .18));
      at[1] = Math.min(bottom - result.y1, Math.max(at[1], top - result.y0 + 12));
      result.jump = Math.max(0, Math.min(em * (tall ? .30 : .42), at[1] + result.y0 - top - 1));
      return result;
    });
    x.canvas.width = x.canvas.height = 0;
    return {W,H,L,em,words};
  }
  function drawWord(x, word, chars, lifts) {
    for (const side of ['back','front']) chars.forEach((l, j) => {
      const g = l[side], u = lifts?.[j] || 0;
      x.save();
      x.translate(l.off - word.w / 2 + g.w / 2, word.baseline - u * word.jump);
      x.scale(1 - u * .04, 1 + u * .1);
      x.drawImage(g.c, -g.mx, -g.Y, g.c.width / g.density, g.c.height / g.density);
      x.restore();
    });
  }
  function prepare(shape, col, lite, density = 1) {
    const k = layout(shape, col.text || WORDS);
    k.col = col;
    k.lets = LET.map((w,i) => sprite(w, Math.floor(k.L.rx * .37), col.word[i], col.shade[i], col.side?.[i], col.edge[i], null, density));
    k.chars = k.words.map((word,i) => {
      const colors = [col.word[i], col.shade[i], col.side?.[i], col.edge[i]];
      const chars = word.glyphs.map(({ch,size,off}) => ({ off,
        back:sprite(ch,size,...colors,'back',density), front:sprite(ch,size,...colors,'front',density) }));
      // 静止画もジャンプも同一の文字・基準線を使う。
      const c = word.c = document.createElement('canvas'), ctx = c.getContext('2d');
      word.mx = Math.ceil(word.w / 2 + word.initial * .45);
      word.my = Math.ceil(word.initial);
      c.width = word.mx * 2 * density; c.height = word.my * 2 * density;
      ctx.scale(density,density);
      ctx.translate(word.mx,word.my);
      drawWord(ctx,word,chars);
      if (!lite) return chars;
      for (const l of chars) for (const g of [l.back,l.front]) g.c.width = g.c.height = 0;
      return [];
    });
    return k;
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
        x.save(); x.translate(X + l.w / 2, base - up * k.L.ry * .42); x.scale(w * (Math.abs(c) < .06 ? .06 : c) * (1 + up * .12), Math.max(.001, s) * (1 + up * .12)); x.drawImage(l.c, -l.mx, -l.Y, l.c.width / l.density, l.c.height / l.density); x.restore();
      }
      X += l.w + gap;
    });
  }
  // 登場中も傾きと影を含めて画面に収め、着地したら指定位置を保つ。
  function placeWord(x,k,i,p) {
    let [cx,cy] = k.L.at[i], zoom = 1;
    const angle = k.L.tilt[i] * (1 + (1 - p) * 5);
    if (p < 1) {
      const word = k.words[i], cos = Math.cos(angle), sin = Math.sin(angle);
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      for (const g of word.glyphs) {
        for (const a of [g.left - word.w/2, g.right - word.w/2]) {
          for (const b of [word.baseline - g.up, word.baseline + g.down]) {
            const u = a * cos - b * sin, v = a * sin + b * cos;
            left = Math.min(left,u); right = Math.max(right,u);
            top = Math.min(top,v); bottom = Math.max(bottom,v);
          }
        }
      }
      zoom = Math.min(1 + (1 - p*p) * 3.4, (k.W - 8)/(right - left), (k.H - 8)/(bottom - top));
      cx = Math.max(4 - left * zoom, Math.min(cx, k.W - 4 - right * zoom));
      cy = Math.max(4 - top * zoom, Math.min(cy, k.H - 4 - bottom * zoom));
    }
    x.translate(cx,cy); x.rotate(angle); x.scale(zoom,zoom);
  }
  function draw(x, k, t) {
    x.setTransform(x.canvas.width / k.W, 0, 0, x.canvas.height / k.H, 0, 0); x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect(0, 0, k.W, k.H);
    ring(x, k, t - RING); grow(x, k, t - GROW);
    k.words.forEach((s, i) => {
      const q = t - HIT[i]; impact(x, k, i, q - SLAM); if (q <= 0) return;
      const p = clamp(q / SLAM);
      x.save(); placeWord(x,k,i,p); x.globalAlpha = clamp(p * 1.6);
      const ups = k.wave ? k.chars[i].map((_, j) => lift(k, i, j, t)) : [];
      if (ups.some(Boolean)) drawWord(x, s, k.chars[i], ups);
      else x.drawImage(s.c, -s.mx, -s.my, s.mx * 2, s.my * 2);
      x.restore();
    });
  }

  /* 1本分の絵。design が 0 なら基本の動画、1〜50 は js/ideas.js〜ideas5.js の構成。
     { W, H, len, draw(x, t), clear } を返す。draw は canvas の大きさに合わせて描く */
  function scene({ design = 0, shape, col, wave = waveStart() }, density = 1, lite = false) {
    if (!design) {
      const k = prepare(shape, col, lite, density); k.wave = wave;
      return { len: wave + WAVE + BEAT * 3 + TAIL + REST, draw: (x, t) => draw(x, k, t), clear: () => clear(k) };
    }
    // 選んでいない色は空のまま渡し、案ごとの色を使う
    const k = Ideas.setup(col.text, LET.map((_, i) => ({ word: col.own.word[i], edge: col.own.edge[i], side: col.side[i], shade: col.shade[i] })));
    k.fine = lite ? 0 : 1; let mid = null; // 横長のときに、縦長の絵を1枚にまとめておく所
    const tall = (x, t) => { const c = x.canvas; x.setTransform(c.width / Ideas.W, 0, 0, c.height / Ideas.H, 0, 0); Ideas.draw(x, design - 1, t, k); };
    return {
      len: Ideas.LEN, colors: k.K,
      draw(x, t) {
        t = Math.max(0, t) % Ideas.LEN; if (shape === 'tall') return tall(x, t);
        const c = x.canvas, s = c.height / 720, w = Math.round(Ideas.MID * s); mid ||= document.createElement('canvas').getContext('2d', { alpha: false });
        if (mid.canvas.width !== w) { mid.canvas.width = w; mid.canvas.height = c.height; }
        tall(mid, t); x.setTransform(c.width / Ideas.WIDE, 0, 0, s, 0, 0); x.globalAlpha = 1; Ideas.wide(x, t, k); x.drawImage(mid.canvas, (Ideas.WIDE - Ideas.MID) / 2, 0, Ideas.MID, 720);
      },
      clear() { Ideas.clear(k); if (mid) mid.canvas.width = mid.canvas.height = 0; mid = null; }
    };
  }

  // 文字が紙に着く間隔は0.8秒。スタンプ、回転、飛び出し、声、2回の波に同じ時計を使う。
  function track(o, voice, len, wave) {
    const sr = Tune.SR, c = new o.OAC(1, Math.ceil(len * sr), sr);
    const end = Tune.output(c, c.destination, true);
    const m = c.createGain(); m.connect(end);
    const { note, chord, drum, rim, hat } = Tune.band(c, m, len);
    const letters = [62,66,69,74], roots = [38,35,31,33];
    HIT.forEach((h,i) => {
      const t = h + SLAM;
      Tune.effect(c, end, 'stamp', t, i);
      note(t, roots[i], .32, .56, 'bass');
      note(t + .4, letters[i] - 12, .19, .27, 'wood');
      if (i) rim(t + .4, .7);
      if (i > 1) hat(t + .2);
    });
    // 輪が回ると音も巡り、文字が生えるときに4音を積む。
    [62,66,69,73,69,66].forEach((k,i) => note(RING + i*.2, k, .17, .38, 'pluck'));
    [0,.4,.8].forEach((d,i) => { drum(RING+d, .78); note(RING+d, [38,45,50][i], .26, .42, 'bass'); });
    letters.forEach((k,i) => {
      const t = GROW+i*STEP;
      Tune.effect(c, end, 'rise', t, i);
      note(t, k, .17, 1.22-i*STEP, 'reed');
      hat(t);
    });
    chord(GROW + 4*STEP, [50,57,62,66], .145, .92, 'pad');
    if (voice) {
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = voice; g.gain.value = 1.28; s.connect(g); g.connect(end); s.start(VOICE);
      m.gain.setValueAtTime(1, VOICE-.18); m.gain.linearRampToValueAtTime(.18, VOICE);
      m.gain.setValueAtTime(.18, wave-.1); m.gain.linearRampToValueAtTime(1, wave);
    }
    for (let n=0; n<2; n++) {
      const t = wave+n*WAVE;
      drum(t, .88); note(t, 36+n*2, .32, .88, 'bass');
      LET.forEach((_,i) => {
        Tune.effect(c,end,'wave',t+i*BEAT,n*4+i);
        note(t+i*BEAT, letters[i]-14+n*2, .13, .36, 'pluck');
      });
    }
    const land = len - REST;
    drum(land, .9); chord(land, [38,57,62,66,74], .17, .87, 'key', .018);
    return Tune.render(c);
  }

  const KINDS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  function kind(quality) {
    if (!window.MediaRecorder?.isTypeSupported || !HTMLCanvasElement.prototype.captureStream) return null;
    const types = Number(quality) === 1080 ? KINDS.map(t => t.replace('42E01F','42E028')) : KINDS;
    return types.find(t => MediaRecorder.isTypeSupported(t));
  }

  const waveStart = voice => VOICE + (voice ? voice.duration : 1) + .1;
  function soundtrack(o) {
    const wave = waveStart(o.voice);
    return o.design ? Ideas.sound(o.design - 1, o.OAC, { voice: o.voice })
      : track(o, o.voice, wave + WAVE + BEAT * 3 + TAIL + REST, wave);
  }

  /* o = { canvas, design, shape, col, ac（押した瞬間に作った AudioContext）, OAC, voice, speak, tick(0〜1), alive() } */
  async function record(o) {
    const output = outputs[o.quality] || outputs[720];
    const type = kind(o.quality); if (!type) throw new Error('unsupported');
    const wave = waveStart(o.voice);
    // 録画を始める前に音の合成が止まっても、作成画面へ戻れるようにする。
    if (!o.alive()) return null;
    let sound, timeout, poll;
    try {
      const mix = soundtrack(o);
      sound = await Promise.race([mix, new Promise((resolve, reject) => {
        timeout = setTimeout(() => reject(new Error('Audio mix timeout')), 8000);
        poll = setInterval(() => { if (!o.alive()) resolve(null); }, 100);
      })]);
    } finally {
      clearTimeout(timeout); clearInterval(poll);
    }
    if (!o.alive()) return null;
    if (!sound) throw new Error('Missing audio mix');
    const k = scene({ ...o, wave }, output.density), len = k.len, cv = o.canvas, bits = [];
    let src, dest, pic, rec, timer, animation, cancel;
    try {
      const x = setOutput(cv, o.shape, output);
      k.draw(x, 0);
      dest = o.ac.createMediaStreamDestination();
      src = o.ac.createBufferSource(); src.buffer = sound; src.connect(dest); if (o.speak) src.connect(o.ac.destination);
      pic = cv.captureStream(30);
      const tracks = [pic.getVideoTracks()[0], dest.stream.getAudioTracks()[0]];
      const live = () => tracks.every(track => track?.readyState === 'live');
      if (!live()) throw new Error('Missing recording track');
      rec = new MediaRecorder(new MediaStream(tracks), { mimeType: type, videoBitsPerSecond: output.bitrate, audioBitsPerSecond: 128000 });
      rec.ondataavailable = e => { if (e.data && e.data.size) bits.push(e.data); };
      const ok = await new Promise((resolve, reject) => {
        let complete = false;
        cancel = () => { if (!o.alive()) resolve(false); };
        document.addEventListener('visibilitychange', cancel);
        rec.onstop = () => {
          if (!o.alive()) resolve(false);
          else if (!complete || !live()) reject(new Error('Recording interrupted'));
          else resolve(true);
        };
        rec.onerror = e => reject(e.error || new Error('record'));
        timer = setTimeout(() => reject(new Error('Recording timeout')), (len+8)*1000);
        rec.start();
        // 描画が遅れても音の末尾を切らない。音声と同じ時計で進め、最後の無音まで記録する。
        const t0 = o.ac.currentTime + .1;
        src.start(t0);
        let lastFrame = -1;
        const frame = () => {
          if (!o.alive()) return resolve(false);
          try {
            if (!live()) throw new Error('Recording track ended');
            const t = o.ac.currentTime - t0;
            // 録画は毎秒30枚。高リフレッシュレート端末でも余分に描き直さない。
            const index = Math.floor(t * 30);
            if (index > lastFrame) {
              k.draw(x,Math.max(0,Math.min(len,t))); o.tick(clamp(t/len));
              lastFrame = index;
            }
            if (t < sound.duration + (o.design ? .06 : .16)) animation = requestAnimationFrame(frame);
            else { complete = true; rec.stop(); }
          } catch (e) { reject(e); }
        };
        animation = requestAnimationFrame(frame);
      });
      if (!ok || !o.alive()) return null;
      if (!bits.length) throw new Error('Empty movie');
      const t = type.split(';')[0]; return { blob:new Blob(bits, {type:t}), ext:t.slice(6) };
    } finally {
      clearTimeout(timer); cancelAnimationFrame(animation);
      if (cancel) document.removeEventListener('visibilitychange', cancel);
      if (rec) {
        rec.onstop = rec.onerror = rec.ondataavailable = null;
        try { if (rec.state !== 'inactive') rec.stop(); } catch {}
      }
      try { src?.stop(); } catch {}
      src?.disconnect();
      pic?.getTracks().forEach(t => t.stop());
      dest?.stream.getTracks().forEach(t => t.stop());
      k.clear();
    }
  }
  // 動く見本。画面に見せるだけなので、480p より細かくしない
  function live(cv, o, quality) {
    const s = scene({ ...o, wave: waveStart(o.voice) }, 1, true), q = Number(quality) || 240;
    const x = setOutput(cv, o.shape, outputs[Math.min(q, 480)] || outputs[480]);
    return { len: s.len, colors: s.colors, draw: t => s.draw(x, t), clear: s.clear };
  }
  // 作る前に見せる、できあがりの1枚
  function still(cv, shape, col, quality) {
    const output = outputs[quality] || outputs[720], k = prepare(shape, col, true, output.density);
    try {
      draw(setOutput(cv, shape, output), k, VOICE);
    } finally { clear(k); }
  }
  // 音声や録画機能がない端末でも、動画と同じ演出を一定の時間刻みで生成する。
  async function gif({design=0,shape,col,tick,alive}) {
    const k=scene({design,shape,col,wave:VOICE+1.1}), cv=document.createElement('canvas');
    const width=shape==='tall' ? outputs.gif.height : outputs.gif.width;
    const height=shape==='tall' ? outputs.gif.width : outputs.gif.height;
    try {
      cv.width=width*3; cv.height=height*3;
      const x=cv.getContext('2d',{alpha:false,willReadFrequently:true});
      const seconds=k.len;
      const render=t=>{
        // 動画冒頭の無音の白紙部分には完成形を見せ、投稿の先頭画像も読めるようにする。
        k.draw(x,!design && t < HIT[0] ? seconds+t : t);
        return cv;
      };
      // 1〜50 は場面ごとに色が変わるので、色表の見本を1本の全体から取る
      const own=design && {word:k.colors,shade:[],edge:[]}, shots=design ? Array.from({length:14},(_,i)=>(i+.4)/14) : undefined;
      return await PdcaGif.encode({width,height,col:own || col,render,seconds,alive,tick,shots});
    } finally { k.clear(); cv.width=cv.height=0; }
  }
  return { draw, layout, prepare, clear, scene, soundtrack, record, still, live, kind, gif, levels, autoQuality, SIZE };
})();

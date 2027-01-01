/* ===== 上場の式典 =====
   画面の文は選んでいる言語で出す。声は、どの言語でも日本語。文は data/modes.js の z_ で始まるもの。
   資産が10兆円に届いたときの、約2分半の結末と、専用の結果。社長のあいさつ → 6人の表彰 → 君への表彰状 → 新しい事業の発表。
   発表の途中から画面が遠ざかり、写真の手（data/hand.js）がスマホで動かしていたと分かる。開いたときだけ読み込む。
   絵は時刻 t だけで決まる。曲とセリフは先に1本の音にまとめて流し、絵の時計に合わせる */
window.Ending = (() => {
  const $ = id => document.getElementById(id), TAU = Math.PI * 2, K = '#0b0b0d', W0 = '#f6f3ec', R = '#e2281e', R2 = '#b8180f', G = '#1d1d22';
  let BIG = 'sans-serif'; const FACE = '"Dela Gothic One",sans-serif'; /* 顔のある文字は、どの言語でも同じ形 */ const D = window.CERE, len = k => D[k][0];
  // 文は言語で変わるので、開くたびに作る。PJ＝[記号, 表向きの名前, 中身（1行ずつ）]
  const GO = ['A', 'B', 'C', 'D', 'E', 'F']; let PJ = [], CRY = [], TELL = [], TX = {};
  const said1 = i => PJ[i][2].join(Lang.ja ? i < 3 ? '・' : '' : Lang.gap).replace('の・', 'の'); // 1行で書くとき
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, p) => a + (b - a) * p, seg = (v, a, b) => cl((v - a) / (b - a)), ez = p => p * p * (3 - 2 * p), out = p => 1 - (1 - p) ** 3;
  const back = p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2, slam = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 + 1.6 * (1 - out(p)), rnd = (a, b = 0) => { const v = Math.sin(a * 91.7 + b * 47.3 + 11.1) * 43758.5; return v - Math.floor(v); };

  /* ----- 何秒に何が起きるか。セリフの長さから決める ----- */
  const T = (() => {
    const V = [], S = [], A = []; let t = 3.7; const say = (k, at, gap) => { V.push([k, at]); return at + len(k) + gap; };
    for (const k of ['s0', 's1', 's2', 's3']) { A.push(t); t = say(k, t, k === 's3' ? .7 : .5); } // 社長のあいさつ
    GO.forEach((_, i) => { const k = 'abcdef'[i], a = t + .3, b = say(k + 0, a, .35), c = say(k + 1, b, .15), e = say('k' + i, c, .4); S.push({ t, b, c, e }); t = e; });
    const quiet = t, h0 = quiet + 2.1, h1 = say('h0', h0, .6), h2 = say('h1', h1, .35), h3 = say('h2', h2, .7), low = h3 + len('h3') * .6, real = say('h3', h3, .5);
    const q0 = real + .4, q1 = say('q0', q0, .7), q2 = say('q1', q1, .3), q3 = say('q2', q2, .35), q4 = say('q3', q3, .4), k6 = say('q4', q4, .4), hand = say('k6', k6, .45), flick = hand + 1.5, fan = flick + 4.4;
    return { V, S, A, quiet, h0, h1, h2, h3, low, real, q0, q1, q2, q3, q4, k6, hand, flick, fan, far: q2 - .4, end: fan + 3.8 }; // far＝画面が遠ざかり始める時刻。k6 で止まる
  })();

  // 発表の6行が出る時刻
  const LINE = [T.q1, T.q1 + len('q1') * .57, T.q2, T.q2 + len('q2') * .47, T.q2 + len('q2') * .72, T.q3];

  /* ----- 音：曲とセリフを、6秒ずつに分けて作る -----
     1本で作ると、まだ鳴っていない音まで毎回数えることになり、とても遅い。その区間で始まる音だけを入れ、余韻のぶんだけ長くして重ねる */
  const CUT = 6;
  async function score(clips, parts, id) {
    const list = [];
    for (let a = 0; a < T.end; a += CUT*2) {
      if (id !== job) return null;
      const starts = [a, a+CUT].filter(v => v < T.end);
      list.push(...await Promise.all(starts.map(async at => ({ at, buf: await piece(clips, parts, at) }))));
    }
    return list;
  }
  function piece(clips, parts, A) {
    const Z = A + CUT, now = t => t >= A && t < Z;
    // 発表の低音は最長6.4秒。小節の端で音が切れないように、この場面だけ余韻を長く取る。
    const tail = Z > T.q1 - .3 && A < T.hand ? 6.5 : 4.4;
    const long = Math.max(tail, ...T.V.filter(([, t]) => now(t)).map(([k,t]) => t + len(k) - Z + .05));
    const SR = Tune.SR, ac = new Tune.OAC(1, Math.ceil((CUT + long) * SR), SR), band = ac.createGain(), hz = m => 440 * 2 ** ((m - 69) / 12); band.connect(ac.destination);
    const nb = ac.createBuffer(1, SR, SR);
    nb.copyToChannel(Float32Array.from({length: SR}, (_,i) => rnd(i,A) * 2 - 1), 0);
    const tone = (type, f, t, d, v, cut, to, dest = band, att = .012) => {
      if (!now(t)) return; t -= A;
      const o = ac.createOscillator(), g = ac.createGain(); let n = o; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d * .8);
      if (cut) { n = ac.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = cut; o.connect(n); }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.setValueAtTime(v, t + Math.max(att, d * .55)); g.gain.linearRampToValueAtTime(0, t + d); n.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .01);
    };
    const hiss = (t, d, v, f, type = 'highpass') => { if (!now(t)) return; t -= A; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t+.003); g.gain.exponentialRampToValueAtTime(.0001, t + d - .002); g.gain.linearRampToValueAtTime(0,t+d); s.connect(q); q.connect(g); g.connect(band); s.start(t, t * 7 % .9); s.stop(t + d); };
    const drum = (t, v = .55) => { tone('sine', 128, t, .3, v, 0, 43, band, .003); hiss(t, .05, v * .16, 900, 'bandpass'); }, brass = (ks, t, d, v) => ks.forEach(k => { tone('triangle', hz(k), t, d, v, 1400); tone('sawtooth', hz(k) * 1.004, t, d, v * .64, d > 1 ? 1050 : 1700); });
    const bell = b => now(b) && [[1, .3, 2.6], [2.01, .14, 1.9], [2.76, .12, 1.4], [5.4, .05, .7]].forEach(([m, v, d]) => { const t = b - A, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 294 * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0006, t + d); g.gain.linearRampToValueAtTime(0, t + d + .02); o.connect(g); g.connect(band); o.start(t); o.stop(t + d + .03); });
    // 鐘と、おごそかな前ぶれ
    [.25, 1.05].forEach(bell); brass([43, 55, 59, 62], .9, 2.4, .035); drum(.9, .7); drum(3.3, .6);
    // あいさつの間：ゆっくり進む、おごそかな和音。立役者の6人が出るところは小太鼓
    const near = [[43, 55, 59, 62], [40, 55, 59, 64], [45, 57, 60, 64], [38, 54, 57, 62]]; for (let j = 0, t = 3.4; t < T.S[0].t - 1; j++, t += 2.2) { brass(near[j % 4].slice(1), t, 2.3, .017); tone('triangle', hz(near[j % 4][0]), t, 2.1, .24, 500); }
    for (let i = 0; i < 6; i++) drum(T.A[3] + .3 + i * .34, .3 + i * .05);
    // 行進：1人進むたびに半音ずつ上がり、太鼓が増える
    T.S.forEach((s, i) => {
      const key = 45 + i, chord = [0, 7, 12, 15], B = .5, n = Math.floor((s.b - s.t) / B), m = Math.floor((s.e - s.b) / B); drum(s.t, .6);
      for (let j = 0; j < n + m; j++) { // 名前の間は静かに、正体が出たら重く
        const hot = j >= n, t = hot ? s.b + (j - n) * B : s.t + j * B; if (t > s.e - .2) break;
        if (hot || j % 2 === 0) drum(t, hot ? .62 : .4); tone('triangle', hz(key + (j % 4 === 3 ? 7 : 0)), t, .34, .3, 700); [.25, .375].slice(0, i > 2 ? 2 : 1).forEach(q => hiss(t + q, .06, .1 + .016 * i, 2600));
        if (j % 2) brass(chord.slice(1).map(c => key + c), t, .2, hot ? .05 : .026);
      }
      brass([key - 12, key, key + 3, key + 6, key + 12], s.b, .9, .06); hiss(s.b, .8, .24, 3000); drum(s.c, .85); drum(s.c + .16, .6);
      if (i > 1) tone('sine', hz(key + 24), s.b, s.e - s.b, .02 + .008 * i, 0, hz(key + 24) * 1.03);
    });
    // 音が消え、時計だけが鳴る。続いて、低くうなる音の上でセリフ
    drum(T.quiet, .9); [.6, 1.1, 1.6].forEach(q => { tone('sine', 1900, T.quiet + q, .03, .1); tone('sine', 240, T.quiet + q, .05, .12); });
    // 君への言葉：やさしい分散和音。わずかに音程をずらして、少しだけ不安にする
    const kind = [[48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [41, 53, 57, 60, 65], [43, 55, 59, 62, 67]]; for (let j = 0, t = T.h0 - .3; t < T.low - .2; j++, t += .32) { const c = kind[Math.floor(j / 8) % 4], k = [0, 1, 2, 3, 4, 3, 2, 1][j % 8]; tone('triangle', hz(c[k] + 12), t, 1.1, .15, 1500); tone('sine', hz(c[k] + 12) * 1.012, t, .9, .04); if (j % 8 === 0) tone('triangle', hz(c[0]), t, 2.5, .22, 420); }
    hiss(T.h1 + .2, .7, .12, 2600); drum(T.h1 + 1.45, .4); bell(T.h1 + 1.5); hiss(T.low, .5, .1, 1800);
    // 発表：低くうなる音の上で、世界の正体が出る
    drum(T.real, .9); drum(T.q0, .8); for (let t = T.q1 - .3; t < T.hand; t += 3.4) [55, 55.7, 82.4].forEach(f => tone('sawtooth', f, t, Math.min(6.4, T.hand + 1 - t), .075, 260, 0, band, 1.4));
    LINE.forEach(q => drum(q, .5)); for (let j = 0, t = LINE[3]; t < T.q4; j++, t += .11) if (rnd(j, 4) > .35) tone('square', 700 + Math.floor(rnd(j, 6) * 9) * 180, t, .035, .02, 4000);
    drum(T.q3, .95); hiss(T.q3, .7, .26, 2000); tone('sawtooth', 880, T.q3, .5, .05, 3000, 110); drum(T.q4, .8); drum(T.q4 + len('q4') * .66, .95); drum(T.k6, .9); brass([48, 55, 60, 63, 67], T.k6, 1.5, .05); hiss(T.k6, 1.2, .18, 2400);
    if (now(T.flick)) Tune.effect(ac, ac.destination, 'launch', T.flick - A, 0); drum(T.flick, .8);
    // 2周する間は、ゲームで滑っているときの曲
    const go = T.flick + .1 - A, stop = T.fan - A; if (now(T.flick + .1)) parts.forEach((b, i) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.setValueAtTime(.62, go); g.gain.setValueAtTime(.62, stop - .12); g.gain.linearRampToValueAtTime(0, stop); s.connect(g); g.connect(band); s.start(go); s.stop(stop + .01); });
    if (now(T.flick + 2.6)) Tune.effect(ac, ac.destination, 'cycle', T.flick + 2.6 - A, 0);
    // ファンファーレ
    [[0, .16, [67, 71, 74]], [.2, .16, [67, 71, 74]], [.4, .16, [67, 71, 74]], [.6, .5, [72, 76, 79]], [1.15, .3, [70, 74, 77]], [1.5, 1.95, [60, 67, 72, 76, 84]]].forEach(([q, d, ks]) => { brass(ks, T.fan + q, d, .075); tone('triangle', hz(ks[0] - 24), T.fan + q, d, .3, 500); drum(T.fan + q, .6); });
    for (let j = 0; j < 9; j++) drum(T.fan + 1.15 + j * .04, .16 + j * .03); hiss(T.fan + .6, 1.3, .22, 4200); hiss(T.fan + 1.5, 1.9, .3, 3800); bell(T.fan + 1.5);
    // セリフの間は曲を下げる
    const inside = T.V.find(([k, t]) => t - .03 < A && t + len(k) - .04 > A), low = k => k[0] === 'k' ? .5 : .3; band.gain.setValueAtTime(inside ? low(inside[0]) : .8, 0);
    T.V.forEach(([k, t]) => { if (t - .03 >= A) band.gain.setTargetAtTime(low(k), t - .03 - A, .02); if (t + len(k) - .04 >= A) band.gain.setTargetAtTime(.8, t + len(k) - .04 - A, .06); });
    T.V.forEach(([k, t]) => { if (!clips[k] || !now(t)) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = clips[k]; g.gain.value = 1.5; s.connect(g); g.connect(ac.destination); s.start(t - A); });
    return Tune.render(ac);
  }

  /* ----- 絵の部品 ----- */
  let x = null, W = 720, H = 1280, low = 60, tall = true, calm = false;
  const { font, width, fitted, word, put, eyes, person, letter } = Actor; // 登場人物と文字（js/actor.js）
  function rays(cx, cy, t, a, b, n = 16) { // 放射状の光。左へゆっくり回る
    x.fillStyle = a; x.fillRect(-40, -40, W + 80, H + 80); x.fillStyle = b; const r = W + H, w = calm ? 0 : -t * .11;
    for (let i = 0; i < n; i++) { const q = w + i / n * TAU; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(q) * r, cy + Math.sin(q) * r); x.lineTo(cx + Math.cos(q + TAU / n / 2) * r, cy + Math.sin(q + TAU / n / 2) * r); x.fill(); }
  }
  // 「/」で分けた文を、同じ大きさの行で出す。at から1行ずつ、dur の間に出そろう。cy は全体の中心
  function lines(s, t, at, dur, cx, cy, n, max, room, c = W0, lc = K) {
    const L = s.split('/'), m = Math.min(n, room / L.length / 1.24, ...L.map(q => fitted(q, max, n)));
    L.forEach((q, i) => { const p = seg(t, at + i / L.length * dur, at + i / L.length * dur + .16); if (p > 0) { const z = 1 + .25 * (1 - out(p)); x.globalAlpha = p; put(cx, cy + (i - (L.length - 1) / 2) * m * 1.24, z, z, 0, () => word(q, 0, 0, m, c, m * .2, lc, max)); x.globalAlpha = 1; } });
  }
  const during = (t, k) => { const v = T.V.find(q => q[0] === k); return t >= v[1] && t < v[1] + len(k) - .1; };
  const roam = (i, t) => [Math.sin(t * (1.1 + rnd(i) * .9) + i * 2.4), Math.cos(t * (.8 + rnd(i, 2) * .8) + i * 1.7) * .7];
  // 会場の社員。進むほど動きと目がそろっていく
  function crowd(t, same, { fist = 0, look = [0, -1], spin = 0 } = {}) {
    const s = tall ? .42 : .4, step = 104, n = Math.ceil(W / step) + 2;
    for (const row of [0, 1]) for (let i = 0; i < n; i++) {
      const id = row * 40 + i, own = rnd(id, 5), beat = calm ? 0 : Math.abs(Math.sin((t * 2 + own * (1 - same)) * Math.PI)), l = roam(id, t), X = (i - (row ? .5 : 0)) * step + (W - (n - 2) * step) / 2, up = cl(fist * (1 + (1 - same) * .6) - own * (1 - same) * .8);
      put(X, H - 14 + row * 62 - beat * (10 + same * 8), s, s, mix((own - .5) * .16, 0, same), () => person('PDCA'[(i + row) % 4], t, { fist: up, look: [mix(l[0], look[0], same), mix(l[1], look[1], same)], spin }));
    }
  }
  function confetti(t, n, power = 1) { for (let i = 0; i < n; i++) { const a = rnd(i, 1), sp = 150 + rnd(i, 3) * 190, y = (rnd(i, 7) * H + t * sp) % (H + 60) - 30; if (rnd(i, 9) > power) continue; put(a * W + Math.sin(t * 2 + i) * 26, y, 1, Math.cos(t * (3 + a * 4) + i), a * 6 + t, () => { x.fillStyle = i % 3 ? W0 : i % 2 ? R : '#8f8f94'; x.fillRect(-9, -13, 18, 26); }); } }
  const shake = (t, at, p = 14) => { if (calm) return; const q = t - at; if (q > 0 && q < .3) x.translate(Math.sin(q * 90) * p * (1 - q / .3), Math.cos(q * 77) * p * (1 - q / .3)); };

  /* ----- 場面 ----- */
  function opening(t) {
    const cx = W / 2, cy = H * .3; rays(cx, cy, t, K, G); crowd(t, .15, { fist: seg(t, 1.1, 1.4), look: [0, -1] }); if (t > .9) confetti(t, tall ? 46 : 60);
    [.25, 1.05].forEach(b => { const q = t - b; if (q > 0 && q < 1.1) { x.beginPath(); x.arc(cx, cy, 120 + q * 520, 0, TAU); x.lineWidth = 14 * (1 - q / 1.1); x.strokeStyle = W0; x.stroke(); } });
    const w = Math.cos((t - .25) / .8 * Math.PI) * .36 * (calm ? 0 : 1), up = ez(seg(t, .75, 1.05)); // 鐘
    put(cx, cy - (tall ? 190 : 130), mix(1.5, .62, up), mix(1.5, .62, up), w, () => { x.beginPath(); x.moveTo(-20, 0); x.bezierCurveTo(-120, 40, -70, 170, -140, 220); x.lineTo(140, 220); x.bezierCurveTo(70, 170, 120, 40, 20, 0); x.closePath(); x.fillStyle = W0; x.fill(); x.lineWidth = 10; x.strokeStyle = K; x.stroke(); x.beginPath(); x.arc(-w * 90, 238, 30, 0, TAU); x.fillStyle = R; x.fill(); x.stroke(); });
    if (t > .9) { shake(t, .9); const q = slam((t - .9) / .22); put(cx, cy + 90, q, q, 0, () => word(TX.ipo, 0, 0, tall ? 210 : 190, W0, 26, R, W - 56)); word(TX.ten, cx, cy + (tall ? 240 : 226), 52, W0, 12, K, W - 56); }
  }
  function stand(X, Y, w, s) { x.fillStyle = W0; x.fillRect(X - w / 2 - 12, Y, w + 24, H - Y + 40); x.fillStyle = K; x.fillRect(X - w / 2, Y + 12, w, H - Y + 40); if (s) word(s, X, Y + 56, 48, W0, 0, '', w - 40); } // 演台
  function address(t) { // 社長が全員に感謝し、立役者の表彰を告げる
    const inn = out(seg(t, 3.3, 3.75)), j = T.A.filter(a => t >= a).length - 1, k = 's' + Math.max(0, j), px = tall ? W / 2 : W * .22, py = tall ? H * .76 : H * .84, s = tall ? Math.min(1.5, H / 860) : 1.35, thank = j === 1 ? Math.sin(seg(t, T.A[1] + len('s1') * .55, T.A[1] + len('s1')) * Math.PI) : 0;
    rays(px, py - 260, t, K, G); if (j < 1) confetti(t, 40, 1 - seg(t, 3.3, 8));
    stand(px, py - 60 * s, 330, tall ? msg('z_boss') : '');
    x.save(); x.beginPath(); x.rect(-40, -40, W + 80, py - 60 * s + 40); x.clip(); put(px, py + (1 - inn) * 420, s, s, 0, () => person('¥', t, { boss: true, talk: during(t, k), look: [Math.sin(t * .9) * .8, .5], bow: thank * .42, fist: j === 3 ? back(seg(t, T.A[3], T.A[3] + .2)) : 0 })); x.restore();
    crowd(t, .2, { look: [0, -1], fist: j === 0 ? seg(t, T.A[0] + 3.2, T.A[0] + 3.5) : 0 });
    const top = tall ? 112 : 100, foot = py - 300 * s - 60, cx = tall ? W / 2 : W * .66, max = tall ? W - 60 : W * .6, six = j === 3, room = tall ? foot - top - (six ? 150 : 0) : H * (six ? .36 : .5);
    if (j >= 0) lines(msg('z_v' + j), t, T.A[j], len(k) * .75, cx, tall ? top + room / 2 : six ? H * .33 : H * .4, 92, max, room);
    if (six) GO.forEach((c, i) => { const p = seg(t, T.A[3] + .3 + i * .34, T.A[3] + .46 + i * .34); if (p > 0) { const z = slam(p), g = Math.min(114, max / 6); put(cx + (i - 2.5) * g, tall ? foot - 50 : H * .6, z, z, 0, () => letter(c, 0, 0, g * .95, [0, 1], t)); } });
  }
  const dept = n => Lang.ja ? n.replace(/事業$/, '') + '事業部' : n;
  function card(i, w, h, open) { // 表彰状。open で裏返り、中身が出る
    const [ch, , body] = PJ[i], name = dept(PJ[i][1]), b = open > 0; x.fillStyle = b ? K : W0; x.fillRect(-w / 2, -h / 2, w, h); x.lineWidth = 8; x.strokeStyle = b ? W0 : K; x.strokeRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28); x.lineWidth = 3; x.strokeRect(-w / 2 + 26, -h / 2 + 26, w - 52, h - 52);
    if (!b) { word(msg('z_c1'), 0, -h * .27, 58, R, 0, '', w - 90); word(name, 0, h * .03, 90, K, 0, '', w - 90); word(msg('z_c2', ch), 0, h * .29, 36, K, 0, '', w - 90); return; }
    const n = body.length, top = -h / 2 + 88, room = h - 116; word(msg('z_c4'), 0, -h / 2 + 60, 34, W0, 0, '', w - 90);
    body.forEach((s, j) => { const p = seg(open, j / n * .8, j / n * .8 + .12); if (p > 0) { const q = slam(p), y = top + room * (j + .5) / n; put(0, y, q, q, 0, () => word(s, 0, 0, Math.min(100, room / n * .86), j === n - 1 ? R : W0, 0, '', w - 84)); } });
  }
  function award(i, t) {
    const s = T.S[i], q = t - s.t, hot = t >= s.b, cry = t >= s.c, same = i / 5, cx = W / 2, px = tall ? cx : W * .23, py = tall ? H * .72 : H * .8, inn = out(seg(q, 0, .35)), go = i < 5 ? ez(seg(t, s.e - .22, s.e)) : 0;
    shake(t, s.b, 18); rays(px, py - 260, t + i * 3, hot ? R : K, hot ? R2 : G);
    const fist = cry ? back(seg(t, s.c, s.c + .16)) * (1 - seg(t, s.e - .18, s.e)) : 0, look = tall ? [0, -.9] : [.9, -.3], spin = i >= 4 && hot ? 1 : i === 3 && cry ? 1 : 0;
    stand(px + (1 - inn) * W * .9 - go * W * .9, py, 312, tall ? msg('z_c3') : '');
    const l = roam(i + 90, t * 1.6), k = hot ? 1 : same, P = tall ? Math.min(1.4, H / 1280 * 1.4) : 1.25;
    put(px + (1 - inn) * W * .9 - go * W * .9, py, P, P, 0, () => person(PJ[i][0], t, { fist, look: [mix(l[0], look[0], k), mix(l[1], look[1], k)], spin, bow: hot ? 0 : Math.sin(seg(q, .45, 1.1) * Math.PI) * .3, tie: hot ? W0 : R }));
    crowd(t, .3 + same * .7, { fist, look: [0, -1], spin });
    const w = tall ? 640 : Math.min(680, W * .54), h = tall ? Math.min(390, H * .3) : 340, f = seg(t, s.b - .14, s.b + .12), flip = Math.abs(Math.cos(f * Math.PI)), kx = tall ? cx : W * .66, ky = 112 + h / 2;
    put(kx, ky - (1 - inn) * (h + 160) - go * (h + 160), Math.max(.02, flip), 1, calm ? 0 : Math.sin(t * 1.4) * .012, () => card(i, w, h, f > .5 ? Math.max(.001, (t - s.b) / len('abcdef'[i] + 1)) : 0));
    if (cry && !go) { const z = slam((t - s.c) / .16); put(tall ? cx : kx, tall ? H * .85 : ky + h / 2 + 84, z, z, -.05, () => word(CRY[i], 0, 0, tall ? 118 : 100, W0, 26, K, tall ? W - 60 : W * .56)); }
  }
  function row(t, look, spin, wire) { // 6人の責任者が並ぶ
    const n = tall ? 3 : 6, s = tall ? .98 : .8; PJ.forEach((p, i) => { const r = Math.floor(i / n), X = W / 2 + ((i % n) - (n - 1) / 2) * (tall ? 226 : Math.min(196, (W - 60) / 6)), Y = tall ? H * .64 + r * 330 : H * .93; put(X, Y, s, s, 0, () => { x.globalAlpha = wire ? .55 + .45 * Math.round(rnd(i, Math.floor(t * 9))) : 1; person(p[0], t, { look: look(i), spin, line: '#8f8f94' }); }); }); x.globalAlpha = 1;
  }
  function quiet(t) { // 音が消え、全員の目がいっせいにこちらを向く
    const q = t - T.quiet; x.fillStyle = K; x.fillRect(-40, -40, W + 80, H + 80); if (q < .12) return;
    row(t, i => q < .7 ? roam(i, t * 1.5) : [0, 0], 0);
  }
  function honor(w) { // 君への表彰状。結果の数字が入る。大きさは 600×780 で描き、幅 w に合わせる
    const f = facts(), h = 780; x.save(); x.scale(w / 600, w / 600); x.fillStyle = W0; x.fillRect(-300, -h / 2, 600, h); x.strokeStyle = R; x.lineWidth = 9; x.strokeRect(-284, -h / 2 + 16, 568, h - 32); x.strokeStyle = K; x.lineWidth = 3; x.strokeRect(-270, -h / 2 + 30, 540, h - 60);
    word(msg('z_c1'), 0, -302, 74, R, 0, '', 480); word(msg('z_you'), 0, -224, 40, K, 0, '', 480); word(msg('z_k1'), 0, -160, 25, '#55555c', 0, '', 480); word(f.title, 0, -102, 66, K, 0, '', 500);
    const n = f.rows.length, g = Math.min(74, 264 / n); f.rows.forEach(([k, v], i) => { const y = -14 + i * g; font(28); const kw = Math.min(260, x.measureText(k).width), vm = 496 - kw - 24; x.textBaseline = 'middle'; x.fillStyle = K; x.textAlign = 'left'; font(Math.min(28, fitted(k, 260, 28))); x.fillText(k, -248, y); font(fitted(v, vm, 42)); x.textAlign = 'right'; x.fillStyle = R; x.fillText(v, 248, y); x.fillStyle = '#c9c5bb'; x.fillRect(-248, y + g / 2 - 2, 496, 2); });
    word(msg('z_boss'), -42, 300, 34, K, 0, '', 170); x.save(); x.translate(98, 296); x.rotate(-.12); x.lineWidth = 6; x.strokeStyle = R; x.strokeRect(-34, -34, 68, 68); word('¥', 0, 0, 54, R, 0, '', 60, FACE); x.restore(); x.restore();
  }
  // 表彰状を持つ、自分の両手（白い手袋）。原点は紙のふち、d＝1 が右手。紙の裏に回る4本の指 → 紙 → 手前から押さえる親指と腕、の順に重ねる
  const LINE_W = 6.5, SHADE = '#cfc9bd', PURE = '#fbf9f4', solid = (path, dx, dy) => { path(); x.fillStyle = SHADE; x.fill(); x.save(); path(); x.clip(); x.translate(dx, dy); path(); x.fillStyle = PURE; x.fill(); x.restore(); path(); x.stroke(); }; // 白い地に、片側だけはっきりした影
  function fingers(d, X, Y, s) {
    put(X, Y, s * d, s, 0, () => { x.lineJoin = x.lineCap = 'round'; x.strokeStyle = K; x.lineWidth = LINE_W;
      [[-92, 40, 19], [-55, 53, 21], [-15, 57, 21.5], [24, 52, 20]].forEach(([y, r, w], i) => { solid(() => { x.beginPath(); x.moveTo(-70, y - w - 7); x.lineTo(r - w, y - w); x.bezierCurveTo(r + 6, y - w, r + 8, y + w, r - w, y + w); x.lineTo(-70, y + w - 7); x.closePath(); }, -4, -9); });
    });
  }
  function hand(d, X, Y, s) {
    put(X, Y, s * d, s, 0, () => { x.lineJoin = x.lineCap = 'round'; x.strokeStyle = K; x.lineWidth = LINE_W;
      // 腕：袖、シャツのそで口、ボタン。画面の下の角へ伸びる
      x.save(); x.translate(80, 150); x.rotate(-.2);
      x.beginPath(); x.moveTo(-64, 52); x.bezierCurveTo(-78, 260, -96, 420, -104, 900); x.lineTo(190, 900); x.bezierCurveTo(150, 420, 92, 240, 68, 52); x.closePath(); const c = x.createLinearGradient(-90, 0, 110, 0); c.addColorStop(0, '#0c0c0f'); c.addColorStop(.45, '#2c2c34'); c.addColorStop(1, '#0c0c0f'); x.fillStyle = c; x.fill(); x.lineWidth = 5; x.strokeStyle = '#4a4a54'; x.stroke();
      x.lineWidth = 4; x.strokeStyle = '#45454f'; for (const [a, b, e, f] of [[-60, 128, -8, 146], [84, 176, 30, 206], [-70, 262, 0, 288]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + e) / 2, f + 4, e, f); x.stroke(); }
      x.fillStyle = '#8f8f98'; for (const v of [78, 104]) { x.beginPath(); x.arc(-42, v, 5.5, 0, TAU); x.fill(); }
      x.strokeStyle = K; x.lineWidth = LINE_W; solid(() => { x.beginPath(); x.moveTo(-60, 18); x.quadraticCurveTo(0, 32, 62, 18); x.lineTo(70, 56); x.quadraticCurveTo(2, 74, -67, 56); x.closePath(); }, -14, -8); x.restore();
      // 紙に落ちる親指の影
      const thumb = () => { x.beginPath(); x.moveTo(34, -46); x.bezierCurveTo(6, -52, -40, -72, -78, -74); x.bezierCurveTo(-114, -75, -120, -32, -86, -25); x.bezierCurveTo(-54, -18, -30, 0, -16, 34); x.bezierCurveTo(-4, 74, 8, 116, 24, 172); x.quadraticCurveTo(84, 190, 144, 158); x.bezierCurveTo(140, 96, 118, 34, 84, -8); x.bezierCurveTo(70, -28, 54, -42, 34, -46); x.closePath(); };
      x.save(); x.beginPath(); x.rect(-400, -400, 400, 900); x.clip(); x.translate(-3, 13); thumb(); x.fillStyle = 'rgba(20,16,10,.26)'; x.fill(); x.restore();
      solid(thumb, -17, -9);
      // 関節のしわ、親指のつけ根、手首のしわ
      x.lineWidth = 4; x.strokeStyle = '#3a3833'; for (const q of [[-52, -58, -45, -47, -48, -33], [-40, -55, -34, -46, -36, -34], [46, -14, 62, 14, 62, 50], [36, 146, 72, 158, 116, 142]]) { x.beginPath(); x.moveTo(q[0], q[1]); x.quadraticCurveTo(q[2], q[3], q[4], q[5]); x.stroke(); }
    });
  }
  // 縦長の画面での表彰状の大きさと場所。上はセリフ2行ぶん、下はただし書きを空けて、そのあいだの真ん中に置く
  const SAY = 250; function paper() { const top = 108 + SAY + 10, end = H - low - 30, w = Math.min(536, (end - top) / 1.3); return { w, Y: (top + end) / 2 }; }
  function thanks(t) { // 社長がこちらへ手を振り、表彰状を渡す
    const inn = out(seg(t, T.h0 - .5, T.h0)), give = ez(seg(t, T.h1 + .2, T.h1 + 1.5)), down = ez(seg(t, T.low, T.low + .8)), hold = give * (1 - down), foc = ez(seg(t, T.low + .1, T.real)), px = tall ? W / 2 : W * mix(.19, .27, foc), s = (tall ? Math.min(1.85, H / 700) : 1.35) * (1 + foc * .28), py = (tall ? H * .93 + hold * 90 : H * .98) + foc * 40;
    const k = t < T.h1 ? 'h0' : t < T.h2 ? 'h1' : t < T.h3 ? 'h2' : 'h3', wave = seg(t, T.h0 - .1, T.h0 + .25) * (1 - seg(t, T.h1 - .2, T.h1 + .1)), take = 1 - give;
    rays(px, py - 300 * s, t, foc > .5 ? K : G, foc > .5 ? '#141417' : '#26262c'); row2(t);
    x.save(); const g = x.createRadialGradient(px, py - 200 * s, 60, px, py - 200 * s, 520 * s); g.addColorStop(0, 'rgba(246,243,236,.34)'); g.addColorStop(1, 'rgba(246,243,236,0)'); x.fillStyle = g; x.fillRect(-40, -40, W + 80, H + 80); x.restore();
    put(px, py + (1 - inn) * 700, s, s, 0, () => person('¥', t, { boss: true, wave, talk: during(t, k), look: [0, tall && hold > .4 ? .3 : 0], fist: give > 0 && give < 1 ? Math.sin(give * Math.PI) * .5 : 0 }));
    if (give > 0 && down < 1) { // 奥の手元から、目の前へ
      const pp = paper(), w = tall ? pp.w : 400, h = w * 1.3, X = tall ? W / 2 : W * .82, Y = tall ? pp.Y : H * .54, z = mix(.16, 1, give), cx = mix(px + 78 * s, X, give), cy = mix(py - 170 * s, Y, give) + down * (H + 200), sway = calm ? 0 : Math.sin(t * 1.3) * .01;
      const gr = ez(seg(t, T.h1 + .9, T.h1 + 1.5)), gy = cy + h * .4 + (1 - gr) * 700, hs = tall ? 1.02 : .74, grip = f => { for (const d of [-1, 1]) f(d, cx + d * (w / 2 - 2), gy + d * sway * w / 2, hs); };
      if (gr > 0) grip(fingers); put(cx, cy, z, z, mix(.3, sway, give), () => honor(w)); if (gr > 0) grip(hand);
    }
    const top = tall ? 108 : 96, head = tall ? mix(py - 320 * s, 108 + SAY + 16, hold > 0 && t < T.low ? 1 : 0) : H * .78, room = Math.max(120, head - top - 16);
    lines(msg('z_v' + (4 + +k[1])), t, T[k], len(k) * .7, tall ? px : W * (k === 'h0' ? .64 : k === 'h3' && down ? .66 : .5), top + room / 2, 88, tall ? W - 50 : W * (k === 'h0' ? .6 : k === 'h3' && down ? .5 : .32), room);
  }
  function row2(t) { const n = tall ? 6 : 10, g = W / n; for (let i = 0; i < n; i++) put((i + .5) * g, H * (tall ? .62 : .7), .5, .5, 0, () => { x.globalAlpha = .38; person(GO[i % 6], t, { look: [0, 0], line: '#8f8f94' }); }); x.globalAlpha = 1; } // 後ろで、6人がじっとこちらを見ている
  /* 新しい事業の発表。6行と図が、1つの画面の中に少しずつそろう。a＝横長の割合、z＝画面が遠ざかった割合 */
  function reveal(t, z) {
    const a = cl((W / H - .62) / .73), cx = mix(W * .5, W * .32, a), max = mix(W - 56, W * .58, a), y0 = mix(mix(150, H * .062, z), 118, a), gap = mix(Math.min(86, H * mix(.056, .0475, z)), 68, a), L = Lang.list('z_q');
    x.fillStyle = K; x.fillRect(-40, -40, W + 80, H + 80);
    const code = seg(t, LINE[3], LINE[3] + 1.2), sim = t >= T.q3, R0 = mix(Math.min(200, H * .14), 165, a), gx = mix(mix(W * .5, W * .33, z), W * .79, a), gy = mix(H * .985 - R0, H * .78, a), ps = mix(Math.min(.8, H / 1800), .92, a) * mix(mix(1.9, 1.35, a), 1, ez(seg(t, T.q1 - .1, LINE[1])));
    if (code) { // プログラムの文字が降る
      x.textAlign = 'center'; x.textBaseline = 'middle'; font(26, 'ui-monospace,Menlo,monospace'); const n = Math.ceil(W / 44); for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) { const v = 130 + rnd(i, 2) * 230, y = (rnd(i, 8) * 900 + (calm ? 0 : t * v) + j * 34) % (H + 320) - 40; x.fillStyle = j === 8 ? '#e9e6df' : R; x.globalAlpha = code * (j === 8 ? .5 : .05 + j * .035); x.fillText('01PDCA{}=;→'[Math.floor(rnd(i * 9 + j, Math.floor(t * 4 + rnd(i, j))) * 11)], (i + .5) * 44, y); } x.globalAlpha = 1;
    }
    // 世界：格子の球が、線を引くように現れる
    const make = ez(seg(t, LINE[1] - .3, LINE[1] + 1.6)), w = calm ? 0 : t * .5; x.save(); x.lineWidth = 4; x.strokeStyle = sim ? R : W0;
    if (make) { x.beginPath(); x.arc(gx, gy, R0, -Math.PI / 2, -Math.PI / 2 + TAU * make); x.fillStyle = K; x.fill(); x.stroke(); x.lineWidth = 2; for (let i = 0; i < 6; i++) { const q = Math.cos(w + i / 6 * Math.PI); x.beginPath(); x.ellipse(gx, gy, Math.abs(q) * R0, R0, 0, 0, TAU * make); x.stroke(); } for (let i = 1; i < 6; i++) { const v = -1 + i / 3; x.beginPath(); x.ellipse(gx, gy + v * R0, Math.sqrt(1 - v * v) * R0, Math.sqrt(1 - v * v) * R0 * .16, 0, 0, TAU * make); x.stroke(); } }
    // 上位存在につながる糸。画面の上の外から、社長と世界をつっている
    const pull = seg(t, LINE[0] + .7, LINE[0] + 1.7), foot = gy - R0 * .98, base = make ? foot : mix(H * .985, H * .95, a), py = mix(mix(H * .985, H * .95, a), foot, make), swing = calm ? 0 : Math.sin(t * 2) * 6;
    if (pull) { x.lineWidth = 2.5; x.strokeStyle = 'rgba(246,243,236,.55)'; for (const [dx, dy] of [[-84, -46], [78, -230], [0, -315]]) { const X = gx + dx * ps, Y = py + dy * ps; x.beginPath(); x.moveTo(X + swing + dx * .4, -20); x.lineTo(mix(X + dx * .4, X, pull), mix(-20, Y, out(pull))); x.stroke(); } if (make) for (const d of [-1, 1]) { x.beginPath(); x.moveTo(gx + d * R0 * 1.02 + swing, -20); x.lineTo(gx + d * R0 * .8, gy - R0 * .6); x.globalAlpha = make; x.stroke(); } }
    x.restore();
    const wire = t >= LINE[2] && !calm ? .5 + .5 * Math.round(rnd(3, Math.floor(t * 11))) : 1; x.globalAlpha = sim ? 1 : wire;
    put(gx, py, ps, ps, 0, () => person('¥', t, { boss: true, talk: ['q0', 'q1', 'q2', 'q3', 'q4'].some(k => during(t, k)), look: t < LINE[2] && t > T.q1 ? [0, -1] : [0, 0], fist: t >= T.q3 ? back(seg(t, T.q3, T.q3 + .2)) : pull * .7, spin: +sim })); x.globalAlpha = 1;
    // 「私たち含めて」：6人も、球のまわりで糸につられて浮いている
    if (t >= LINE[2]) GO.forEach((c, i) => { const p = seg(t, LINE[2] + i * .13, LINE[2] + .2 + i * .13), q = i / 6 * TAU - w * .9, X = gx + Math.cos(q) * R0 * 1.18, Y = gy + Math.sin(q) * R0 * .5; if (p) { x.globalAlpha = p; put(X, Y, 1, 1, 0, () => letter(c, 0, 0, mix(64, 60, a) * slam(p), [0, -1], t)); x.globalAlpha = 1; } });
    // 文
    if (t < T.q1 + .3) { const p = slam((t - T.q0) / .18), o = 1 - seg(t, T.q1 - .1, T.q1 + .3); if (p) { x.globalAlpha = o; put(cx, mix(H * .34, H * .42, a), p, p, 0, () => word(msg('z_v8'), 0, 0, mix(190, 170, a), W0, 0, '', max)); x.globalAlpha = 1; } }
    const nn = Math.min(gap * .86, ...L.slice(0, 5).map(q => fitted(q, max, gap * .86)));
    L.forEach((q, i) => { const p = slam((t - LINE[i]) / .16), y = y0 + gap * (i + (i === 5 ? .22 : 0)); if (!p) return; const last = i === 5, cur = i === LINE.filter(v => t >= v).length - 1, jog = last && !calm && t < T.q3 + .8 ? Math.sin(t * 70) * 9 : 0;
      put(cx, y, p, p, 0, () => { if (last) { const m = gap * 1.16; if (jog) { x.globalAlpha = .6; word(q, jog, 3, m, '#7fd6ff', 0, '', max); x.globalAlpha = 1; } word(q, -jog, 0, m, R, m * .16, W0, max); } else word(q, 0, 0, nn, cur || sim ? W0 : '#a9a6a0', 8, K, max); }); });
    if (t >= T.q4) TX.theme.forEach((q, i) => { const p = slam((t - T.q4 - i * len('q4') * .66) / .16), m = Math.min(gap * 1.05, fitted(q, max - 50, gap * 1.05)); if (p) { const wd = width(q, m) + 44; put(cx, y0 + gap * (6.75 + i * 1.22), p, p, -.025, () => { x.fillStyle = W0; x.fillRect(-wd / 2, -m * .6, wd, m * 1.2); word(q, 0, 0, m, i ? R : K, 0, '', max); }); } });
    if (sim && !calm) { x.fillStyle = 'rgba(246,243,236,.06)'; for (let i = 0; i < 5; i++) if (rnd(i, Math.floor(t * 14)) > .6) x.fillRect(-20, rnd(i + 5, Math.floor(t * 14)) * H, W + 40, 6 + rnd(i, 3) * 22); }
  }
  function vow(t) { // 全員で「事業を創るぞ！」
    const cx = W / 2; shake(t, T.k6, 26); rays(cx, H * .5, t, R, R2); crowd(t, 1, { fist: back(seg(t, T.k6, T.k6 + .15)), spin: 1 }); const k = 1.02 + .03 * Math.sin((t - T.k6) * 16) * (calm ? 0 : 1);
    TX.go.forEach((q, i) => { const p = slam((t - T.k6 - i * .5) / .16) * k; if (p) put(cx, H * (tall ? [.2, .38] : [.24, .53])[i], p, p, -.04, () => word(q, 0, 0, tall ? 210 + i * 30 : 170 + i * 40, W0, 30, K, W - 110)); });
  }
  const run = (q, i) => { const p = q / 4.4, u = p <= 0 ? 0 : 2.75 * (p < .2 ? p * p * 2.5 : .1 + (p - .2) * 1.125), g = mix(.092, .25, ez(seg(p, .05, .75))); return u - g * i; };
  // 通常モードの画面を、同じ並び・同じ文で描く。大きさはスマホの画面と同じ数（幅393）で考え、最後に拡大する
  const UI = { white: '#fff', line: '#3a3a3a', off: '#9a9a9a', dim: '#4a4a4a' };
  function small(s, X, Y, n, c = UI.white, align = 'center', max = 999, big = 0) { // 1行の文。入りきらなければ縮める
    const face = big ? BIG : getComputedStyle(document.documentElement).getPropertyValue('--txt'), set = v => { x.font = `${big ? 400 : 700} ${v}px ${face}`; }; set(n); const w = x.measureText(s).width; if (w > max) set(n * max / w);
    x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = c; x.fillText(s, X, Y); return Math.min(w, max);
  }
  function box(l, t, w, h, line = UI.white, fill = K, r = 6) { x.beginPath(); x.roundRect ? x.roundRect(l + 1, t + 1, w - 2, h - 2, r) : x.rect(l + 1, t + 1, w - 2, h - 2); x.fillStyle = fill; x.fill(); x.lineWidth = 2; x.strokeStyle = line; x.stroke(); }
  function screen(q, hh) {
    const go = q > .02, b = hh - 24, pw = b - 46, li = pw - 92, sale = li - 24, tl = sale - 66, top = 26, laps = [0, 1, 2, 3].map(i => Math.max(0, Math.floor(run(q, i) + 1e-6))), v = i => Math.max(0, run(q + .02, i) - run(q - .02, i)) / .04 * TAU * Core.R;
    const us = [0, 1, 2, 3].map(i => ({ th: -run(q, i) * TAU, ph: Math.min(1.12, Math.atan(v(i) ** 2 / 9.8 / Core.R)) })); // 速いほど外の壁をのぼる
    const m = x.getTransform(), px = Math.hypot(m.a, m.b), size = Math.min(393, tl - top - 44), n = Math.max(64, Math.round(size * px)), pic = io.game.draw(n, n, us, go ? Math.min(2, laps[3]) : ''), at = o => { const [X, Y] = io.game.spot(o); return [L0 + X / px, Y0 + Y / px]; }, L0 = (393 - size) / 2;
    let Y0 = 0; const foot = io.game.spot({ th: 0, ph: 0 })[1] / px; Y0 = Math.max(top + 34, Math.min(tl - 6 - foot - 24, hh * .5 - foot)); // 出発線が、親指の先に来る高さ
    x.fillStyle = K; x.fillRect(-2, -2, 397, hh + 4); x.drawImage(pic, L0, Y0, size, size);
    box(16, top, 72, 44); small(msg('home'), 52, top + 22, 14, UI.white, 'center', 62); box(302, top, 75, 44); small(msg('again'), 339.5, top + 22, 14, UI.white, 'center', 65); box(222, top, 72, 44, UI.white, UI.white); small(msg('on'), 258, top + 22, 14, K, 'center', 62);
    box(12, top + 48, 44, 44); small('？', 34, top + 70, 18); box(298, top + 48, 83, 44); x.lineWidth = 2; x.strokeStyle = UI.white; x.strokeRect(310, top + 62, 14, 14); x.fillStyle = UI.white; x.fillRect(312, top + 69, 5, 5); small(msg('n_small'), 330, top + 70, 13, UI.white, 'left', 44);
    [['ff', 65], ['sk', 200.5]].forEach(([k, X]) => { box(X, tl, 127.5, 44, go ? UI.white : UI.dim); small(msg(k), X + 64, tl + 22, 14, go ? UI.white : UI.off, 'center', 116); });
    const sold = Array.from({ length: laps[1] }, (_, i) => Core.SALE * (i + 1)).reduce((a, c) => a + c, 0), [num, unit] = Lang.money(sold), a = msg('u_c');
    x.font = `400 32px ${BIG}`; const wn = x.measureText(num).width; x.font = '700 16px sans-serif'; const wa = Math.min(130, x.measureText(a).width * 1.06), wu = unit ? x.measureText(unit).width + 8 : 0, l = (393 - wa - 8 - wn - wu) / 2; small(a, l, sale + 4, 16, UI.white, 'left', wa); small(num, l + wa + 8, sale, 32, UI.white, 'left', 300, 1); if (unit) small(unit, l + wa + 16 + wn, sale + 4, 16, UI.white, 'left');
    for (let i = 0; i < 4; i++) { // P・D・C・A の枠
      const X = 16 + i * 91.75, on = !go && !i, c = on ? K : UI.white; box(X, li, 85.75, 84, on || go ? UI.white : UI.line, on ? UI.white : K, 8); small('PDCA'[i], X + 9, li + 20, 20, c, 'left', 40, 1); const e = Lang.ja ? 12 : 0; if (e) small('周', X + 77, li + 22, 11, c, 'right'); small(String(laps[i]), X + 77 - e, li + 20, 16, c, 'right', 40, 1);
      small(msg(go ? 'run' : i ? 'wait' : 'nxt'), X + 9, li + 44, 12, c, 'left', 68); x.fillStyle = on ? '#ddd' : UI.line; x.fillRect(X + 9, li + 66, 68, 5); x.fillStyle = UI.white; if (go) x.fillRect(X + 9, li + 66, 68 * Math.min(1, v(i) / Core.VMAX), 5);
    }
    let X = 16; io.game.pay(go ? sold : 0).forEach(([name, cost, ok], i) => { const w = [107.4, 107.4, 134.2][i]; box(X, pw, w, 46, ok ? UI.white : UI.dim); small(name, X + w / 2, pw + 15, 14, ok ? UI.white : UI.off, 'center', w - 10); small(cost, X + w / 2, pw + 33, 12, ok ? UI.white : UI.off, 'center', w - 10); X += w + 6; });
    for (let i = 0; i < 4; i++) { const k = run(q, i), d = (k - Math.floor(k)) / Math.max(.05, run(q + .5, i) - k) * .5; if (laps[i] && d < .55) { const [A, B] = at({ th: 0, ph: 0 }); x.globalAlpha = 1 - Math.max(0, d - .3) / .25; word(io.game.names[i], A, B - 46 - d * 30, 25, W0, 7, K, 200); x.globalAlpha = 1; } } // 1周したときの読み
    const g = 1 - seg(q, -.06, .1); if (g > 0) { // 盤面いっぱいの「左へスワイプ」
      const cy = Y0 + size * .36, d = calm ? 0 : Math.sin(q * 4.8) * 14; x.globalAlpha = g; put(196 + d, cy - 26, .88, .88, 0, () => { x.beginPath(); [[-144, 0], [-54, -67], [-54, -31], [144, -31], [144, 31], [-54, 31], [-54, 67]].forEach(([A, B], i) => x[i ? 'lineTo' : 'moveTo'](A, B)); x.closePath(); x.lineJoin = 'round'; x.lineWidth = 11; x.strokeStyle = K; x.stroke(); x.fillStyle = W0; x.fill(); small('P', 32, 2, 58, K, 'center', 99, 1); }); word(msg('h_go'), 196, cy + 56, 44, W0, 10, K, 320); x.globalAlpha = 1;
    }
  }
  function god(t) { // 写真の親指がPを左へはじき、つづけて4文字が2周する。画面は、ゲームの通常モードと同じ
    const q = t - T.flick, w = tall ? W : H * .54, k = w / 393; if (!tall) rays(W / 2, H * .5, t, K, G);
    x.save(); x.translate((W - w) / 2, 0); x.scale(k, k); if (!tall) { x.beginPath(); x.rect(0, 0, 393, H / k); x.clip(); } screen(q, H / k); x.restore();
    if (q > .1 && !tall) for (const d of [-1, 1]) word(msg('z_run'), W / 2 + d * (w + W) / 4, H / 2, 92, W0, 18, R, (W - w) / 2 - 40);
  }
  function fanfare(t) {
    const q = t - T.fan, cx = W / 2, cy = H * (tall ? .34 : .36), n = tall ? 178 : 200, gap = tall ? 164 : 190; shake(t, T.fan, 20); rays(cx, cy, t, R, R2); crowd(t, 1, { fist: 1, spin: 1 }); confetti(t, tall ? 70 : 90);
    for (let i = 0; i < 4; i++) { const p = seg(q, i * .2, i * .2 + .2); if (p > 0) { const z = slam(p), hop = calm ? 0 : -Math.abs(Math.sin(Math.max(0, q - .9) * 4.2 - i * .5)) * 24; put(cx + (i - 1.5) * gap, cy + hop, z, z, 0, () => { word('PDCA'[i], 0, 0, n, W0, 30, K, W - 56, FACE); eyes(0, -n * .1, n * .13, n * .165, 0, 0, 1, t); }); } }
    if (q > 1.5) { const z = slam((q - 1.5) / .18); put(cx, cy + (tall ? 220 : 178), z, z, 0, () => word(msg('z_fin'), 0, 0, tall ? 104 : 92, W0, 22, K)); }
  }
  /* ----- 画面の外 ----- 遠ざかると、写真の手がスマホでこの式典を動かしている */
  let photo = null, desk = null;
  async function hold() { if (photo) return; const get = src => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(new Error('hand')); i.src = src; }); const [base, thumb] = await Promise.all([get(window.HAND.base), get(window.HAND.thumb)]); photo = { base, thumb }; }
  function room() { // ぼけた部屋。小さく描いて引きのばす
    if (!desk) { desk = document.createElement('canvas'); desk.width = desk.height = 200; const c = desk.getContext('2d'), g = c.createLinearGradient(0, 0, 60, 200); g.addColorStop(0, '#4a3c31'); g.addColorStop(.55, '#2b2420'); g.addColorStop(1, '#15110f'); c.fillStyle = g; c.fillRect(0, 0, 200, 200); for (const [X, Y, r, col] of [[26, 30, 34, '255,205,140,.55'], [150, 20, 46, '255,186,120,.42'], [98, 66, 26, '255,226,180,.3'], [186, 92, 34, '190,205,255,.2'], [14, 120, 30, '255,190,130,.2']]) { const q = c.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, `rgba(${col})`); q.addColorStop(.6, `rgba(${col.replace(/[\d.]+$/, v => v * .7)})`); q.addColorStop(1, `rgba(${col.replace(/[\d.]+$/, '0')})`); c.fillStyle = q; c.fillRect(0, 0, 200, 200); } }
    x.drawImage(desk, -40, -40, W + 80, H + 80);
  }
  const thumbAt = t => { const q = t - T.flick, f = window.HAND.rest; if (q < -.75) return f; if (q < -.12) return f * (1 - ez(seg(q, -.75, -.2))); if (q < .1) return 13 * seg(q, -.12, .1); return mix(13, f, ez(seg(q, .35, 1.1))); }; // いったん右へ寄せて、左へはらう
  function world(t, z) { if (t < T.k6) reveal(t, z); else if (t < T.hand) vow(t); else if (t < T.fan) god(t); else fanfare(Math.min(t, T.end)); }
  function outside(t) {
    const z = ez(seg(t, T.far, T.k6)), M = window.HAND, [sx, sy, ex, ey] = M.screen, OW = W, OH = H, OT = tall; if (!photo || z <= 0) return world(t, 0);
    room(); const top = OT ? 96 : 14, s1 = OT ? Math.min(Math.max(OW / M.size[0], .76), (OH - top) / 1500) : (OH + 20) / 1400, s0 = Math.max(OW / (ex - sx - 90), OH / (ey - sy - 90)), s = s0 * (s1 / s0) ** z, live = calm ? 0 : z, mx = (sx + ex) / 2, my = (sy + ey) / 2;
    // 写真の右と下は切れているので、画面の右下にそろえる
    const fx = OW - M.size[0] * s1 + (OT ? 0 : 4) + 14, fy = OT ? Math.max(OH - M.size[1] * s1 + 14, Math.min(top, OH - M.size[1] * s1 + 40)) : -8, X = mix(OW / 2, fx + mx * s1, z) + Math.sin(t * .9) * 4 * live, Y = mix(OH / 2, fy + my * s1, z) + Math.sin(t * 1.3) * 5 * live, px = X - mx * s, py = Y - my * s;
    const e = 9 * s, l = Math.max(-1, px + sx * s - e), u = Math.max(-1, py + sy * s - e), rr = Math.min(OW + 1, px + ex * s + e), b = Math.min(OH + 1, py + ey * s + e), w = rr - l, h = b - u;
    x.save(); x.beginPath(); x.roundRect && z > .02 ? x.roundRect(l, u, w, h, Math.min(78 * s, w / 3) * seg(z, .02, .3)) : x.rect(l, u, w, h); x.clip(); x.translate(l, u);
    tall = h >= w * 1.05; const k = tall ? Math.min(w / 720, h / 1080) : Math.min(h / 720, w / 1100); W = w / k; H = h / k; x.scale(k, k); world(t, z); x.restore(); W = OW; H = OH; tall = OT; x.globalAlpha = 1;
    const [bx, by, bw, bh] = M.box, j = Math.round(thumbAt(t)), T0 = photo.thumb, cw = T0.width / M.cols, ch = T0.height / 2;
    x.drawImage(photo.base, px, py, M.size[0] * s, M.size[1] * s); x.drawImage(T0, (j % M.cols) * cw, Math.floor(j / M.cols) * ch, cw, ch, px + bx * s, py + by * s, bw * s, bh * s);
    const o = seg(t, T.k6 + .2, T.k6 + .6); if (o) { x.globalAlpha = o; if (OT) word(msg('z_god'), 178, 58, 62, W0, 14, K, 320); else word(msg('z_god'), (px + 90 * s) / 2, OH * .5, 120, W0, 22, K, px + 90 * s - 70); x.globalAlpha = 1; }
  }
  function draw(t) {
    Actor.use(x, calm, BIG); x.save(); if (t < 3.3) opening(t); else if (t < T.S[0].t) address(t); else if (t < T.quiet) award(T.S.findIndex(s => t < s.e), t); else if (t < T.h0 - .5) quiet(t); else if (t < T.real) thanks(t); else outside(t); x.restore();
    const f = Math.max(1 - seg(t, 0, .35), seg(t, T.end - .35, T.end)); if (f > 0) { x.globalAlpha = f; x.fillStyle = K; x.fillRect(-40, -40, W + 80, H + 80); x.globalAlpha = 1; }
  }

  /* ----- 流す ----- */
  let io = null, raf = 0, now = 0, last = 0, reel = null, tried = 0, sound = null, said = -1, job = 0, slow = 0, dense = 2;
  function fit() { const c = $('ec'), w = innerWidth, h = innerHeight, d = Math.min(dense, devicePixelRatio || 1, Math.sqrt(2.6e6 / (w * h))); c.width = Math.round(w * d); c.height = Math.round(h * d); tall = h >= w * 1.05; const s = tall ? Math.min(w / 720, h / 1080) : Math.min(h / 720, w / 1100); W = w / s; H = h / s; low = $('en').offsetHeight / s; x = c.getContext('2d', { alpha: false }); x.setTransform(s * d, 0, 0, s * d, 0, 0); }
  // 画面を見られない人のために、同じ内容を文でも知らせる
  function texts() {
    const L = Lang.list, names = L('c_pj'), g = Lang.gap, TEN = Lang.largeYen(1e9); PJ = L('z_b').map((b, i) => [GO[i], names[i], b.split('/')]); CRY = L('z_cry');
    TX = { ten: msg('c_cash', TEN), ipo: msg('z_o1'), theme: L('z_qt'), go: L('z_go') }; const say = k => msg(k).split('/').join(g);
    const end = Lang.ja ? '。' : '. ';
    TELL = [[.9, TX.ipo + end + TX.ten], ...T.A.map((a, i) => [a, say('z_v' + i)]), ...PJ.flatMap(([k, n], i) => [[T.S[i].t, msg('c_prj', k) + end + dept(n)], [T.S[i].b, msg('z_c4') + end + said1(i)], [T.S[i].c, CRY[i]]]), [T.quiet, msg('z_t4')], [T.h0, say('z_v4')], [T.h1, say('z_v5') + end + msg('z_t5')], [T.h2, say('z_v6')], [T.h3, say('z_v7')], [T.q0, msg('z_v8')], [T.q1, L('z_q').join(g)], [T.q4, TX.theme.join(g)], [T.k6, TX.go.join(g)], [T.hand, msg('z_t7')], [T.fan, msg('z_fin')]];
  }
  function hush() { if (reel) reel.stop(); reel = null; }
  function frame(ms) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; if (document.hidden) return; now += dt;
    if (!io.snd.on) hush(); else if (sound && !reel && ms - tried > 400) { tried = ms; reel = io.snd.reel(sound, now); }
    if (reel && reel.live()) { const d = reel.at() - now; if (Math.abs(d) > .3) { hush(); tried = 0; } else now += d * .2; } // 絵の時計を、音に合わせる
    slow = dt > .045 ? slow + 1 : Math.max(0, slow - .25); if (slow > 14 && dense > .8) { slow = 0; dense = Math.max(.8, Math.min(dense, devicePixelRatio || 1) * .72); fit(); } // 重い端末では、絵を粗くする
    if (now >= T.end) return finish(); draw(now); $('end').classList.toggle('far', !!photo && now >= T.q2 + 3);
    let n = -1; while (n + 1 < TELL.length && now >= TELL[n + 1][0]) n++; if (n !== said) { said = n; $('es').textContent = n < 0 ? '' : TELL[n][1]; }
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; hush(); }
  function finish() { stop(); io.game.end(); $('ec').hidden = true; $('ek').hidden = true; $('es').textContent = ''; report(); $('er').hidden = false; $('er').scrollTop = 0; $('ev').focus({ preventScroll: true }); io.snd.room('result'); io.snd.fx('finish'); }
  const RANK = (p, n, part) => !n ? part ? 5 : 4 : p >= 75 ? 0 : p >= 50 ? 1 : p >= 25 ? 2 : 3;
  const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? msg('z_hm', h, m) : msg('z_ms', m, s % 60); };
  function facts() { // 表彰状と報告書に出す結果
    const e = io.stat, p = e.asks ? Math.round(e.bold / e.asks * 100) : 0, r = RANK(p, e.asks, e.part), over = t => e.part ? msg('z_ov', t) : t;
    return { r, title: Lang.list('z_r')[r], rows: [[msg('z_k2'), e.part && !e.time ? msg('z_no') : over(clock(e.time))], [msg('z_k3'), over(Lang.num(e.cyc) + Lang.unit(1))], ...(e.lost === undefined ? [] : [[msg('z_k4'), over(Lang.num(e.lost) + (Lang.ja ? '個' : ''))]]), [msg('z_k5'), e.part && !e.asks ? msg('z_no') : Lang.pct(p)]] };
  }
  function report() {
    const e = io.stat, { r, title, rows } = facts();
    $('ef').innerHTML = `<p class="rk"><span>${msg('z_k1')}</span><b>${title}</b><span>${Lang.list('z_rl')[r]}</span></p><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><p class="sm">${msg('z_p1', e.asks, e.bold)}${e.part ? Lang.gap + msg('z_p2') : ''}${e.sample ? '<br>' + msg('z_p3') : ''}</p>
      <h3>${msg('z_k6')}</h3><ul>${PJ.map(([k, n], i) => `<li><i>${k}</i><s>${n}</s><b>${Lang.ja ? said1(i).replace(/[^の・]+$/, t => `<span>${t}</span>`) : said1(i)}</b></li>`).join('')}</ul>`;
    $('zv').textContent = msg('z_vo');
  }
  async function play() {
    const id = ++job; calm = matchMedia('(prefers-reduced-motion:reduce)').matches; $('er').hidden = true; $('ec').hidden = false; $('ek').hidden = false; stop(); io.snd.tidy(); now = 0; said = -1; slow = 0; fit(); x.fillStyle = K; x.fillRect(0, 0, W, H); $('end').classList.remove('far');
    $('ew').hidden = false; $('ek').focus({ preventScroll: true });
    try { await Promise.race([Promise.all([document.fonts?.load(`400 90px ${FACE}`, 'ABCDEFPX¥'), document.fonts?.load(`400 90px ${BIG}`, [PJ, CRY, TX.ten, TX.ipo, TX.theme, TX.go, facts().title, facts().rows, '事業部PDCA0123456789¥', ...['z_c1', 'z_c2', 'z_c3', 'z_c4', 'z_god', 'z_run', 'z_fin', 'cyc2', 'z_q', 'z_you', 'z_boss', 'z_k1', 'h_go', ...Array.from({ length: 9 }, (_, i) => 'z_v' + i)].map(k => msg(k))].flat(3).join('') + io.game.names.join(''))]), new Promise(ok => setTimeout(ok, 5000))]); } catch (e) {}
    try { await hold(); } catch (e) { console.warn('ending', e); } if (id !== job) return; // 写真が出せないときは、遠ざからずに続ける
    if (!sound && io.snd.supported) try {
      const clips = {};
      for (const k in D) {
        if (id !== job) return;
        clips[k] = await io.snd.decode(D[k][1]);
      }
      const prepared = await score(clips, io.snd.parts, id);
      if (id !== job) return;
      sound = prepared;
    } catch (e) { console.warn('ending', e); }
    if (id !== job) return; $('ew').hidden = true; last = performance.now(); tried = 0; raf = requestAnimationFrame(frame);
  }
  const resize = () => { if (!$('ec').hidden && x) { fit(); if (raf) draw(now); } };
  function open(hooks) { io = hooks; texts(); BIG = getComputedStyle(document.documentElement).getPropertyValue('--big').trim(); $('end').hidden = false; $('en').textContent = msg('z_note'); dense = 2; addEventListener('resize', resize); $('ek').onclick = () => { job++; $('ew').hidden = true; finish(); }; $('ev').onclick = play; return play(); }
  function close() { job++; stop(); io.game.end(); sound = photo = desk = null; removeEventListener('resize', resize); $('ec').width = $('ec').height = 0; x = null; $('end').hidden = true; $('ef').innerHTML = ''; } // 使った音と絵を手放す
  return { open, close, T, get sound() { return sound; }, at: t => { stop(); now = t; draw(t); $('end').classList.toggle('far', !!photo && t >= T.q2 + 3); }, get now() { return now; }, get synced() { return reel ? reel.at() - now : null; } };
})();

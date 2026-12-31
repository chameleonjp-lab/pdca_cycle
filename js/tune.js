/* ===== 滑走中の曲（自作。音源ファイルは使わず、その場で音を作る） =====
   遊ぶ前に4つのパートを丸ごと作っておき、同時にくり返し流す。滑っている文字が増えるほどパートが増える */
const Tune = (() => {
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const ROOT = [41, 43, 40, 45, 41, 43, 48, 43];
  const CH = [[65, 69, 72], [67, 71, 74], [64, 67, 71], [69, 72, 76], [65, 69, 72], [67, 71, 74], [67, 72, 76], [67, 71, 74]];
  const LEAD = [[69, 0, 72, 0, 74, 72, 69, 72], [71, 0, 74, 0, 76, 74, 71, 74], [79, 0, 76, 0, 74, 76, 0, 71], [72, 0, 76, 0, 81, 0, 79, 76],
    [77, 0, 76, 77, 0, 72, 0, 77], [79, 0, 77, 79, 0, 74, 0, 79], [84, 0, 83, 79, 0, 76, 0, 79], [83, 0, 79, 0, 86, 83, 79, 74]];
  function make(ac, bus, noise) {
    function tone(type, f, t, len, vol, cut) {
      const o = ac.createOscillator(), g = ac.createGain(); let n = o;
      o.type = type; o.frequency.value = f;
      if (cut) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = cut; o.connect(q); n = q; }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.setValueAtTime(vol, t + len * .5); g.gain.linearRampToValueAtTime(0, t + len);
      n.connect(g); g.connect(bus); o.start(t); o.stop(t + len + .01); return o;
    }
    function hiss(t, len, vol, type, f) {
      const n = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = noise; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
      n.connect(q); q.connect(g); g.connect(bus); n.start(t, (t * 7) % 1); n.stop(t + len);
    }
    function step(i, t, n, len) { // n＝パート番号（0 太鼓・低音、1 和音、2 旋律、3 飾り）、len＝1きざみの秒数
      const bar = (i >> 4) % 8, k = i % 16, c = CH[bar];
      if (n === 0) {
        if (k % 4 === 0) { const o = tone('sine', 150, t, .16, .75); o.frequency.exponentialRampToValueAtTime(45, t + .12); }
        if (k === 4 || k === 12) { hiss(t, .16, .34, 'highpass', 1400); tone('triangle', 190, t, .08, .25); }
        if (bar === 7 && k > 11) hiss(t, .09, .14 + (k - 12) * .06, 'highpass', 1400);
        if (k % 2 === 0) hiss(t, k % 4 === 2 ? .09 : .03, k % 4 === 2 ? .15 : .07, 'highpass', 7500);
        if (k % 2 === 0) tone('sawtooth', hz(ROOT[bar] + (k % 4 === 2 ? 12 : 0)), t, len * 1.7, .26, 700);
        tone('square', hz(c[[0, 1, 2, 1][k % 4]] + (k % 8 > 3 ? 12 : 0)), t, len * .8, .055, 3200);
      }
      if (n === 1 && (k === 0 || k === 3 || k === 6 || k === 10 || k === 12)) c.forEach(m => tone('sawtooth', hz(m), t, len * 1.6, .06, 2200));
      const m = k % 2 === 0 && LEAD[bar][k / 2];
      if (n === 2 && m) { tone('square', hz(m), t, len * 1.9, .12, 4200); tone('sawtooth', hz(m) * 1.006, t, len * 1.9, .07, 4200); }
      if (n === 3) {
        if (m) tone('triangle', hz(m + 12), t, len * 1.7, .1);
        if (k % 2) hiss(t, .03, .07, 'highpass', 7500);
        if (k === 0 && bar % 4 === 0) hiss(t, .9, .2, 'highpass', 5000);
      }
    }
    return { step };
  }
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, SR = 44100, LEN = 15 / 150, STEPS = 128;
  function render(ac) {
    return new Promise((ok,ng) => {
      ac.oncomplete = e => ok(e.renderedBuffer);
      ac.startRendering()?.then(ok,ng);
    });
  }
  // 1パート8小節。末尾の音は小節内で消える。合成した波形を読み出さず、そのまま再生する。
  async function part(n) {
    const N = Math.round(STEPS * LEN * SR), ac = new OAC(1, N, SR), nb = ac.createBuffer(1, SR * 2, SR), d = new Float32Array(nb.length);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nb.copyToChannel(d,0);
    const t = make(ac, ac.destination, nb); for (let i = 0; i < STEPS; i++) t.step(i, i * LEN, n, LEN);
    return render(ac);
  }

  // 再生と保存の共通出口。ピークをなだらかに丸め、録音後の圧縮にも余裕を残す。
  const ceiling = Float32Array.from({length:2049}, (_, i) => {
    const x = i / 1024 - 1;
    return Math.abs(x) <= .62 ? x : Math.sign(x) * (.62 + .16 * Math.tanh((Math.abs(x) - .62) / .16));
  });
  function output(ac, destination, movie = false) {
    const limiter = ac.createDynamicsCompressor(), level = ac.createGain(), soft = ac.createWaveShaper();
    limiter.threshold.value = movie ? -6 : -9;
    limiter.attack.value = .003; limiter.release.value = .16;
    level.gain.value = movie ? .6 : .72;
    soft.curve = ceiling;
    limiter.connect(level); level.connect(soft); soft.connect(destination);
    return limiter;
  }

  // 打音の立ち上がり・余韻と、短い音程変化。すべてゼロから始めてゼロで終える。
  function strike(ac, dest, t, freq, vol, duration, to = freq, type = 'sine', attack = .005) {
    const o = ac.createOscillator(), g = ac.createGain(), end = t + duration;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + duration * .76);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, end - .004);
    g.gain.linearRampToValueAtTime(0, end);
    o.connect(g); g.connect(dest); o.start(t); o.stop(end);
  }
  function effect(ac, dest, kind, t, index = 0) {
    const hit = (d, f, v, l, to, type, a) => strike(ac, dest, t + d, f, v, l, to, type, a);
    const bell = (d, f, v, l) => {
      hit(d, f, v, l); hit(d, f * 2.012, v * .26, l * .47);
    };
    switch (kind) {
      case 'launch': {
        const f = [294,370,440,587][index];
        hit(0, f * .47, .17, .19, f * 1.65, 'triangle', .012);
        bell(.046, f, .105, .24); break;
      }
      case 'pass': hit(0, 440, .055, .17, 880, 'sine', .045); break;
      case 'beat': case 'just': { // 続けるほど、音が高くなる
        const f = 392 * 2 ** (([0,2,4,7,9][index % 5] + 12 * Math.floor(index / 5)) / 12);
        bell(0, f, .13, .22); if (kind === 'just') bell(.05, f * 1.5, .12, .3); break;
      }
      case 'stop': hit(0, 186, .086, .15, 114); break;
      case 'hit': case 'break': case 'stamp': {
        const heavy = kind !== 'hit';
        hit(0, heavy ? 196 : 312, heavy ? .41 : .24, .22, heavy ? 62 : 144, 'sine', .002);
        hit(.003, heavy ? 498 : 738, .12, .092, 350, 'triangle', .003);
        hit(.014, 1032, .07, .065, 840);
        if (kind === 'break') [1568,1175,880,523].forEach((f,i) => bell(.026 + .039*i, f, .096 - .013*i, .19));
        if (kind === 'stamp') bell(.034, [294,370,440,587][index], .22, .48);
        break;
      }
      case 'cash': bell(0, 988, .105, .24); bell(.075, 1319, .108, .34); break;
      case 'cycle': [659,784,1047].forEach((f,i) => bell(.077*i, f, .118, .51)); break;
      case 'finish': [392,494,587,784,988].forEach((f,i) => {
        bell(i*.088, f, .15, .66); hit(i*.088, f/2, .126, .56);
      }); break;
      case 'wave': {
        const f = [523,659,784,1047][index%4] * (index < 4 ? 1 : 1.122);
        hit(0, f*.45, .09, .2, f*1.4, 'sine', .052); bell(.048, f, .25, .6); break;
      }
      case 'rise': hit(0, 210+index*56, .21, .29, 540+index*84, 'triangle', .028); break;
      case 'back': hit(0, 620, .082, .116, 330); break;
      case 'confirm': bell(0, 523, .09, .17); bell(.064, 784, .08, .21); break;
      case 'tap': hit(0, 485, .085, .095, 390); hit(.004, 970, .032, .07); break;
    }
  }

  // ホームはゆったりした鍵盤、結果は跳ねる木琴。8小節を1つの音として準備する。
  function theme(name) {
    const win = name === 'result', beat = 60 / (win ? 120 : 96);
    const ac = new OAC(1, Math.round(32 * beat * SR), SR);
    const chords = win
      ? [[43,59,62,67],[47,59,62,66],[48,60,64,67],[50,57,62,66],[40,59,64,67],[45,60,64,69],[48,59,64,67],[38,57,62,66]]
      : [[41,57,60,64],[40,55,60,64],[45,55,60,64],[43,57,59,62],[41,57,60,64],[40,55,59,62],[38,53,57,60],[43,55,59,62]];
    const line = win
      ? [[71,74,79,76],[74,71,0,69],[72,76,79,81],[78,74,0,69],[71,76,79,83],[81,76,72,0],[76,79,74,71],[69,74,78,0]]
      : [[69,72,0,76],[67,0,64,67],[69,76,72,0],[71,0,69,67],[64,69,72,74],[71,67,0,64],[65,69,0,72],[67,62,0,0]];
    const note = (pos, key, vol, length, type, attack) => {
      const len = Math.min(length, (32-pos)*beat - .025);
      if (len > .08) strike(ac, ac.destination, pos*beat, hz(key), vol, len, undefined, type, attack);
    };
    chords.forEach(([root,...chord], bar) => {
      const at = bar*4;
      // 薄く伸ばした和音で鍵盤の間をつなぐ。切り替わる前に必ず消音する。
      chord.forEach((k,i) => {
        const t = at * beat, end = t + 4*beat;
        const pad = ac.createOscillator(), g = ac.createGain();
        pad.frequency.value = hz(k) * (i === 1 ? 1.002 : 1);
        g.gain.setValueAtTime(0,t);
        g.gain.linearRampToValueAtTime(win ? .027 : .044,t+.13);
        g.gain.linearRampToValueAtTime(.021,end-.28);
        g.gain.linearRampToValueAtTime(0,end-.018);
        pad.connect(g); g.connect(ac.destination); pad.start(t); pad.stop(end);
      });
      for (const i of [0,2]) {
        note(at+i, root, .23, 1.14, 'sine', .016);
        note(at+i, root+12, .056, .41, 'triangle', .017);
        strike(ac, ac.destination, (at+i)*beat, 124, win ? .18 : .11, .17, 52);
        strike(ac, ac.destination, (at+i+1)*beat, win ? 744 : 630, .065, .09, 376, 'triangle');
      }
      if (win) note(at+3.5, root+7, .115, .39);
      for (const i of (win ? [.5,1.5,2.5,3.5] : [.02,1.54,2.54])) {
        chord.forEach((k,j) => note(at+i+j*.017,k,.068,win ? .46 : .87,'triangle',.019));
      }
      line[bar].forEach((k,j) => {
        if (!k) return;
        const pos = at + (win ? [0,.76,1.5,2.75] : [0,.55,1.53,2.55])[j];
        note(pos,k,.146,win ? .67 : 1.04,'sine',.009);
        note(pos,k+12,.038,.27,'sine',.006);
        note(pos+.52,k,.029,.56);
      });
    });
    return render(ac);
  }
  return { part, theme, effect, output, render, SR, OAC };
})();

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
  // 1パート8小節ぶんを作る。最後の余韻は先頭に重ね、つなぎ目が切れないようにする
  async function part(n) {
    const N = Math.round(STEPS * LEN * SR), ac = new OAC(1, N + SR, SR), nb = ac.createBuffer(1, SR * 2, SR), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const t = make(ac, ac.destination, nb); for (let i = 0; i < STEPS; i++) t.step(i, i * LEN, n, LEN);
    const x = await new Promise((ok, ng) => { ac.oncomplete = e => ok(e.renderedBuffer); const p = ac.startRendering(); p && p.catch && p.catch(ng); });
    const y = x.getChannelData(0).slice(0, N), z = x.getChannelData(0); for (let i = 0; i < SR; i++) y[i] += z[N + i];
    return y;
  }
  return { part, SR, OAC };
})();

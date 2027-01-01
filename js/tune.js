/* ゲームと動画の音。合成後に波形を読み出さず、AudioBuffer のまま再生する。 */
const Tune = (() => {
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, SR = 44100;
  function render(ac) {
    return new Promise((ok, ng) => {
      ac.oncomplete = e => ok(e.renderedBuffer);
      ac.startRendering()?.then(ok, ng);
    });
  }

  // 短い打音や風。同じ条件で録画した時に音が変わらないようにする。
  const noises = new WeakMap();
  function brush(ac, dest, t, dur, from, to, vol, attack = .003) {
    if (!noises.has(ac)) {
      const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      let seed = 381;
      noise.copyToChannel(Float32Array.from({length: noise.length}, () => {
        seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
        return seed / 2147483648 - 1;
      }), 0);
      noises.set(ac, noise);
    }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noises.get(ac); s.loop = true; f.type = 'bandpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur - .002); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, (t * 11) % 1); s.stop(t + dur);
  }

  // 鍵盤には丸い余韻、木琴には短い打音を付ける。倍音は別に減衰させる。
  function band(ac, dest, end) {
    function note(t, key, volume, length, timbre = 'key') {
      const d = Math.min(end - t - .002, length);
      if (d < .035) return;
      const f = hz(key);
      const partial = (ratio, level, decay, type = 'sine') => {
        const o = ac.createOscillator(), g = ac.createGain(), l = d * decay;
        o.type = type; o.frequency.value = f * ratio;
        const a = Math.min(timbre === 'pad' ? .09 : timbre === 'reed' ? .024 : .006, l * .16);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume * level, t + a);
        g.gain.exponentialRampToValueAtTime(volume * level * (timbre === 'pad' ? .68 : .23), t + l * .60);
        g.gain.linearRampToValueAtTime(0, t + l);
        o.connect(g); g.connect(dest); o.start(t); o.stop(t + l);
      };
      switch (timbre) {
        case 'bass': partial(1, 1, 1, 'triangle'); partial(2, .33, .74); break;
        case 'wood': partial(1, 1, 1); partial(3.93, .28, .22); break;
        case 'glass': partial(1, 1, 1); partial(2.008, .34, .55); partial(4.12, .12, .24); break;
        case 'pluck': partial(1, 1, 1, 'triangle'); partial(2, .39, .29); partial(3.01, .14, .2); break;
        case 'reed': partial(1, 1, 1, 'triangle'); partial(1.004, .35, 1); partial(3, .19, .74); break;
        case 'pad': partial(1, 1, 1); partial(.996, .45, 1, 'triangle'); break;
        default: partial(1, 1, 1); partial(2.001, .3, .52); partial(3, .12, .19);
      }
    }
    function chord(t, keys, v, len, voice, rake = .009) {
      keys.forEach((k, i) => note(t + i * rake, k, v, len, voice));
    }
    function drum(t, v = 1) {
      strike(ac, dest, t, 146, .48 * v, .22, 48, 'sine', .004);
      strike(ac, dest, t, 245, .14 * v, .09, 105, 'triangle', .002);
    }
    function rim(t, v = 1) {
      brush(ac, dest, t, .14, 4300, 1400, .26 * v);
      strike(ac, dest, t, 410, .15 * v, .13, 250, 'triangle', .002);
    }
    const hat = (t, v = 1) => brush(ac, dest, t, .095, 7600, 5300, .14 * v);
    return { note, chord, drum, rim, hat };
  }

  // 通常プレイ。1文字でドラムとベース、2文字で裏拍、3文字で主旋律、4文字で合いの手。
  function part(n) {
    const beat = .4, end = beat * 32, ac = new OAC(1, Math.round(end * SR), SR);
    const { note, chord, drum, rim, hat } = band(ac, ac.destination, end);
    const score = [
      [38, 57, 60, 65], [41, 57, 60, 64], [43, 59, 62, 67], [45, 57, 61, 67],
      [38, 57, 60, 65], [36, 55, 60, 64], [34, 53, 57, 62], [33, 55, 57, 61]
    ];
    const melody = [
      [69, 72, 74, 0, 0, 69, 77, 76], [0, 72, 69, 0, 67, 0, 69, 72],
      [71, 74, 79, 0, 0, 74, 71, 69], [73, 0, 0, 76, 0, 73, 69, 0],
      [0, 69, 72, 74, 0, 77, 76, 72], [67, 0, 64, 67, 0, 72, 0, 76],
      [77, 0, 74, 0, 70, 69, 65, 0], [64, 0, 69, 0, 73, 0, 0, 0]
    ];
    score.forEach(([root, ...keys], bar) => {
      const at = i => (bar * 4 + i) * beat;
      if (n === 0) {
        [0, 1.5, 2.5].forEach((i,j) => drum(at(i), j ? .8 : 1));
        [1, 3].forEach(i => rim(at(i)));
        [0, .75, 1.5, 2.5, 3.5].forEach((i,j) => note(at(i), root + [0,12,7,0,12][j], .35, j === 0 ? .32 : .22, 'bass'));
        note(at(2), keys[1], .115, .28, 'pluck');
        if (bar % 2) note(at(2.75), keys[2], .1, .18, 'pluck');
      } else if (n === 1) {
        [.5, 1.75, 2.5, 3.25].forEach(i => chord(at(i), keys, .09, .21, 'pluck'));
        [.5, 1.5, 2.5, 3.5].forEach(i => hat(at(i), .83));
      } else if (n === 2) {
        melody[bar].forEach((k,i) => {
          if (k) note(at(i / 2), k, .14, melody[bar][i+1] ? .19 : .39, 'reed');
        });
      } else {
        [0, .75, 1.25, 2, 2.75, 3.25, 3.75].forEach((x,i) =>
          note(at(x), keys[[0,1,2,1,0,1,2][i]] + 12, .066, .16, 'glass'));
        if (bar % 4 === 3) [3, 3.25, 3.5, 3.75].forEach((i,j) => rim(at(i), .35 + .12*j));
      }
    });
    return render(ac);
  }

  // 事業拡大。通常の1周が4小節。加速とフィーバーは同じ拍の上に別々に重ねる。
  function business(layer, lap) {
    const beat = lap / 16, end = lap * 2, rate = 24000;
    const ac = new OAC(1, Math.round(rate * end), rate);
    const { note, chord, drum, rim, hat } = band(ac, ac.destination, end);
    const score = [[36,55,59,64],[40,55,59,62],[41,57,60,64],[43,57,60,62],
      [45,55,60,64],[38,53,57,60],[41,55,57,60],[43,55,59,62]];
    score.forEach(([root,...keys], b) => {
      const at = i => (b * 4 + i) * beat;
      if (layer === 0) {
        drum(at(0), .83); rim(at(1), .6); drum(at(2), .65); rim(at(3), .6);
        [0,1.5,2.75].forEach((i,j) => note(at(i), root + [0,7,12][j], .3, j ? .35 : .58, 'bass'));
        [.58,2,3.58].forEach(i => chord(at(i), keys, .082, .43, 'key', .016));
        note(at(b%2 ? 1.5 : 0), keys[2]+12, .1, .33, 'wood');
      } else if (layer === 1) {
        [.5,1.5,2.5,3.5].forEach(i => { hat(at(i)); note(at(i), keys[i === 2.5 ? 2 : 0], .115, .16, 'pluck'); });
        drum(at(1.75), .65); rim(at(3.75), .6);
      } else {
        const hook = b % 2 ? [2,1,0,1,2] : [0,1,2,1,0];
        [0, .5, 1.5, 2.5, 3].forEach((i,j) => note(at(i), keys[hook[j]]+12, .13, j%2 ? .31 : .21, 'reed'));
        [1,3].forEach(i => chord(at(i), keys, .08, .24, 'wood'));
        hat(at(.75)); hat(at(2.75));
      }
    });
    return render(ac);
  }

  // ホームは鍵盤とゆるい裏拍、買い物は木琴、会話・説明は低い弦、結果は弾む三連のリズム。
  function theme(name) {
    const win = name === 'result', shop = name === 'shop', story = name === 'story';
    const beat = 60 / (win ? 120 : shop ? 112 : story ? 80 : 96);
    const rate = shop || story ? 24000 : SR, bars = story || shop ? 4 : 8;
    const end = bars * 4 * beat, ac = new OAC(1, Math.round(end * rate), rate);
    const { note, chord, drum, rim, hat } = band(ac, ac.destination, end);
    const score = win
      ? [[43,59,62,67],[47,59,62,66],[48,60,64,67],[50,57,62,66],[40,59,64,67],[45,60,64,69],[48,59,64,67],[38,57,62,66]]
      : story ? [[38,53,57,60],[43,55,59,62],[40,55,59,64],[45,55,60,64]]
      : shop ? [[41,57,60,64],[43,55,59,62],[40,55,59,64],[45,55,60,64]]
      : [[41,57,60,64],[40,55,60,64],[45,55,60,64],[43,57,59,62],[41,57,60,64],[40,55,59,62],[38,53,57,60],[43,55,59,62]];
    const line = win
      ? [[71,74,79,76],[74,71,0,69],[72,76,79,81],[78,74,0,69],[71,76,79,83],[81,76,72,0],[76,79,74,71],[69,74,78,0]]
      : [[69,72,0,76],[67,0,64,67],[69,76,72,0],[71,0,69,67],[64,69,72,74],[71,67,0,64],[65,69,0,72],[67,62,0,0]];
    score.forEach(([root,...keys], b) => {
      const at = i => (b * 4 + i) * beat;
      if (story) {
        chord(at(0), keys, .049, 2.9, 'pad', .028);
        note(at(0), root, .16, 1.65, 'bass');
        [1.5, 2.5].forEach((i,j) => note(at(i), keys[j+b%2], .078, .6, 'wood'));
        return;
      }
      note(at(0), root, .24, .68, 'bass'); note(at(2), root + (b%2 ? 7 : 12), .2, .52, 'bass');
      if (shop) {
        [0, .5, 1.75, 2.5, 3.5].forEach((i,j) => note(at(i), keys[[1,2,0,1,2][j]] + (j%2 ? 0 : 12), .16, .25, 'wood'));
        [1,3].forEach(i => { chord(at(i), keys, .058, .31); rim(at(i), .4); });
        return;
      }
      drum(at(0), .4); rim(at(1), .44); rim(at(3), .46);
      if (win) {
        drum(at(2), .37);
        [2/3, 1+2/3, 2+2/3, 3+2/3].forEach(i => { hat(at(i), .62); chord(at(i), keys, .065, .23, 'pluck'); });
      } else {
        chord(at(.05), keys, .038, 2.35, 'pad');
        [.58, 1.58, 3.58].forEach(i => { hat(at(i), .47); chord(at(i), keys, .067, .42); });
      }
      line[b].forEach((k,j) => {
        if (!k) return;
        const t = at((win ? [0, 2/3, 1+2/3, 2+2/3] : [0,.58,1.58,2.58])[j]);
        note(t, k, .14, win ? .37 : .78, win ? 'reed' : 'key');
        note(t + beat * .5, k, .027, .34, 'glass');
      });
    });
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
    const air = (d, len, from, to, v, a) => brush(ac, dest, t + d, len, from, to, v, a);
    const keys = band(ac, dest, t + 2);
    switch (kind) {
      case 'launch': {
        const f = [294,370,440,587][index];
        air(0, .23, 550, 3700, .24, .052);
        hit(0, f * .47, .17, .19, f * 1.65, 'triangle', .012);
        bell(.046, f, .105, .24); break;
      }
      case 'pass': air(0, .3, 470, 4400, .27, .085); hit(0, 340, .055, .22, 840, 'sine', .06); break;
      case 'boost':
        air(0, .47, 260, 6400, .34, .095);
        [220,330,440].forEach((f,i) => hit(i*.046, f, .13, .33, f*2, 'triangle', .032)); break;
      case 'heal':
        [60,67,76].forEach((k,i) => keys.note(t + .09*i, k, .14, .53, 'glass')); break;
      case 'level':
        keys.drum(t, .52);
        [62,66,69,74].forEach((k,i) => keys.note(t + i*.063, k, .16, .36, 'reed'));
        keys.chord(t + .32, [66,69,78], .097, .68, 'glass'); break;
      case 'miss': hit(0, 248, .14, .22, 149, 'triangle'); break;
      case 'loss':
        [62,57,50].forEach((k,i) => keys.note(t + i*.073, k, .18, .25, 'wood')); break;
      case 'ask': keys.note(t, 67, .145, .31); keys.note(t+.115, 74, .16, .46); break;
      case 'knock': keys.note(t, 51, .21, .17, 'wood'); air(0, .06, 1530, 770, .29); break;
      case 'record':
        keys.drum(t, .65); keys.chord(t, [55,62,71], .14, .4, 'reed');
        [71,74,79,83,86].forEach((k,i) => keys.note(t+.085*i, k, .146, .5, 'glass')); break;
      case 'beat': case 'just': { // 続けるほど、音が高くなる
        const k = [55,57,59,60,62,64,65,67,69,71,72,74,76,77,79,81][Math.min(15,index)];
        keys.note(t, k, .175, .22, 'wood');
        if (kind === 'just') keys.note(t+.04, k+7, .1, .32, 'glass');
        break;
      }
      case 'stop': air(0,.17,1230,300,.18); hit(0, 186, .086, .15, 114); break;
      case 'hit': case 'break': case 'stamp': {
        const heavy = kind !== 'hit';
        air(0, kind === 'stamp' ? .09 : .15, heavy ? 2400 : 1750, 460, heavy ? .53 : .3);
        if (kind === 'break') [0, .035, .09].forEach(d => air(d, .125, 5800, 1900, .26));
        hit(0, heavy ? 196 : 312, heavy ? .41 : .24, .22, heavy ? 62 : 144, 'sine', .002);
        hit(.003, heavy ? 498 : 738, .12, .092, 350, 'triangle', .003);
        hit(.014, 1032, .07, .065, 840);
        if (kind === 'break') [1568,1175,880,523].forEach((f,i) => bell(.026 + .039*i, f, .096 - .013*i, .19));
        if (kind === 'stamp') bell(.034, [294,370,440,587][index], .22, .48);
        break;
      }
      case 'cash': keys.note(t, 76, .108, .18, 'glass'); keys.note(t+.074, 83, .096, .33, 'glass'); break;
      case 'cycle': [64,67,72].forEach((k,i) => keys.note(t + .077*i, k, .128, .39, 'pluck')); break;
      case 'finish': [392,494,587,784,988].forEach((f,i) => {
        bell(i*.088, f, .15, .66); hit(i*.088, f/2, .126, .56);
      }); break;
      case 'wave': {
        const f = hz([72,76,79,84][index%4] + (index < 4 ? 0 : 2));
        hit(0, f*.45, .09, .2, f*1.4, 'sine', .052); bell(.048, f, .25, .6); break;
      }
      case 'rise': hit(0, 210+index*56, .21, .29, 540+index*84, 'triangle', .028); break;
      case 'back': keys.note(t, 64, .113, .12, 'wood'); keys.note(t+.05, 57, .096, .12, 'wood'); break;
      case 'confirm': keys.note(t, 67, .124, .15, 'pluck'); keys.note(t+.058, 72, .104, .23); break;
      case 'tap': keys.note(t, 66, .105, .074, 'wood'); break;
    }
  }


  return { part, theme, business, effect, band, output, render, SR, OAC };
})();

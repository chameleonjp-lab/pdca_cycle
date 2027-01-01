{
const $ = id => document.getElementById(id);
const stage = $('stage'), CH = ['P', 'D', 'C', 'A'], WORD = ['Plan', 'Do', 'Check', 'Act'], YOMI = ['プラン', 'ドゥー', 'チェック', 'アクション'];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let S = Core.make(), home = true;

// 画質はこの端末の設定。ゲームの進行状況や貯金と別に保存する。
const QUALITY_KEY = 'pdca-quality-v1';
const quality = { game:'auto', video:'720' };
function pixelRatio(w, h) {
  const auto = Math.min(devicePixelRatio || 1, 2);
  const ratio = {auto, low:1, normal:1.5, high:3}[quality.game];
  // 大画面でバッファが過大にならないようにする。
  return Math.min(ratio, Math.sqrt(4e6 / (w * h)), 4096 / Math.max(w,h));
}

/* ----- 貯金と、買った色 -----
   earn＝これまでに稼いだ合計（万円）、used＝遊んでいる間のボタンに使った合計、own＝買ったもの {id:{c:色, t:変えた時刻}}。残りは「合計 − ボタン − 買った数×値段」で出す。earn と used は増えるだけにする。
   この形なら、端末の中と、ログインした人専用の保存場所（db）のどちらが古くても、大きいほう・新しいほうを合わせるだけで済む */
const PRICE = 850;
const ITEMS = [...CH.map((_, i) => ['f' + i, '#080808']), ...CH.map((_, i) => ['e' + i, '#ffffff']), ...CH.map((_, i) => ['s' + i, '#a6a6a6']), ['course', '#ffffff'], ['rimB', '#0c0c0c'], ['rimW', '#ffffff'], ['logo', '#ffffff'], ['disc', '#1b1b1b'], ['ring', '#ffffff']];
const label = id => /^[fes]\d$/.test(id) ? msg('i' + id[0].toUpperCase(), CH[id[1]]) : msg(id);
const Bank = (() => {
  const KEY = 'pdca-save', d = { earn: 0, used: 0, own: {}, corp: null, auto: null, fin: null, best: 0 }; let paint = () => {}, doc = null, timer = 0, busy = false, again = false;
  const story = f => !!f && [f.t, f.time, f.cyc, f.bold, f.asks, f.part].every(v => Number.isFinite(v) && v >= 0) && f.bold <= f.asks;
  function merge(x) {
    if (!x || typeof x !== 'object') return;
    if (Number.isSafeInteger(x.earn) && x.earn > d.earn) d.earn = Math.floor(x.earn);
    if (Number.isSafeInteger(x.used) && x.used > d.used) d.used = x.used;
    if (Number.isSafeInteger(x.best) && x.best > d.best) d.best = x.best; // 「PDCAを回す」の、1回の最高額
    if (Number.isSafeInteger(x.corp?.rev) && (!d.corp || x.corp.rev > d.corp.rev)) d.corp = JSON.parse(JSON.stringify(x.corp)); // 前にあった「会社をつくる」の記録。もう使わないが、消さずに残す
    if (Rule.valid(x.auto) && (!d.auto || x.auto.rev > d.auto.rev)) d.auto = JSON.parse(JSON.stringify(x.auto)); // 事業拡大の記録
    if (story(x.fin) && (!d.fin || x.fin.t > d.fin.t)) d.fin = { ...x.fin }; // 最後に見たエンディングの結果。「最初から」にしても残す
    for (const [id] of ITEMS) { const o = x.own && x.own[id]; if (o && typeof o.c === 'string' && /^#[0-9a-f]{6}$/i.test(o.c) && Number.isFinite(o.t) && (!d.own[id] || o.t > d.own[id].t)) d.own[id] = { c: o.c, t: o.t }; }
  }
  try { merge(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  const plain = () => JSON.parse(JSON.stringify(d));
  async function push() { // 先に読んで合わせてから書く。同時に書くのは1つだけ
    if (!doc) return; if (busy) { again = true; return; } busy = true;
    try { const q = await doc.get(); if (!(q.metadata && q.metadata.fromCache)) { if (q.exists) merge(q.data()); if (!q.exists || JSON.stringify(q.data()) !== JSON.stringify(d)) await doc.set(plain()); } } catch (e) { console.warn('save', e); }
    busy = false; if (again) { again = false; push(); }
  }
  let later = false;
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };
  function save(wait = 1200) { keep(); clearTimeout(timer); timer = setTimeout(push, wait); }
  async function cloud() {
    if (!window.claude || !window.claude.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); const id = db && user && await user.id(); if (!id) return;
    doc = db.doc(`data/users/${id}/save`); await push(); keep(); paint();
  }
  const left = () => Math.max(0, d.earn - d.used - PRICE * Object.keys(d.own).length);
  return {
    left, cloud, onpaint(f) { paint = f; }, has: id => !!d.own[id], col: id => d.own[id] ? d.own[id].c : ITEMS.find(x => x[0] === id)[1],
    // 同じ売上を2度数えない。滑っている間は端末の中にだけ書き、通信は結果が出てからにする
    met: () => !!(d.auto?.met || d.corp?.met), fin: () => d.fin, ended(e) { const f = { t: Date.now(), time: e.time, cyc: e.cyc, bold: e.bold, asks: e.asks, part: e.part }; if (story(f)) { d.fin = f; save(); } }, auto: () => d.auto, setAuto(c, send) { d.auto = c; send ? save() : keep(); },
    deposit(send) { const v = S.sales - (S.banked || 0), u = S.spent - (S.paid || 0); if (v > 0 || u > 0) { S.banked = S.sales; S.paid = S.spent; d.earn += v; d.used += u; later = true; keep(); } if (send && later) { later = false; save(); } },
    record(v) { const was = d.best; if (v > was) { d.best = v; later = true; keep(); } return was; }, // 前の自己ベストを返す
    buy(id) { if (d.own[id] || left() < PRICE) return false; d.own[id] = { c: this.col(id), t: Date.now() }; save(200); paint(); return true; },
    set(id, c) { if (!d.own[id]) return; d.own[id] = { c, t: Date.now() }; save(); paint(); }
  };
})();
/* ----- 途中の記録 -----
   端末がページを読み直しても続きから遊べるように、滑っている間は3秒ごとに今の状態を控える。ホームへ戻ったときも残し、次に「PDCAを回す」を押すと続きから始まる */
function validRun(s) {
  if (!s || s.ver !== 7 || !Array.isArray(s.rs) || !s.rs.length || s.rs.length > 4 ||
      s.next !== s.rs.length || typeof s.over !== 'boolean' ||
      ![s.sales, s.lost, s.spent, s.boost, s.heal, s.fix, s.banked ?? 0, s.paid ?? 0].every(n => Number.isSafeInteger(n) && n >= 0) ||
      (s.banked ?? 0) > s.sales || s.spent > s.sales || (s.paid ?? 0) > s.spent || !Array.isArray(s.lv) || s.lv.length !== 4 || !s.lv.every(n => [0, 1, 2].includes(n)) || !s.touch || !s.flip ||
      typeof s.touch !== 'object' || typeof s.flip !== 'object') return false;
  if (Object.keys(s.flip).some(k => !['1>0','2>0','2>1','3>0','3>1','3>2'].includes(k))) return false;
  return s.rs.every((o,i) => o && o.c === i && ['stop','run','gone'].includes(o.st) &&
    [o.th,o.home,o.ph,o.wp,o.w].every(Number.isFinite) && Math.abs(o.ph) <= Core.LOUT &&
    Math.abs(o.w) <= 10 && Math.abs(o.wp) <= 30 && [-1,1].includes(o.dir) &&
    [o.give,o.take,o.laps].every(n => Number.isSafeInteger(n) && n >= 0));
}
/* 控えは1件だけで、数字を並べた250字ほどの短い文字にする。同じ中身は書き直さない。
   [形式, 保存した時刻(秒), 1＝遊んでいる途中・0＝ホームに戻った, 売上…, レベル, 接触, 入れ替わり, 文字ごとの列…] */
const Run = (() => {
  const KEY = 'pdca-run', NUM = ['sales', 'spent', 'lost', 'banked', 'paid', 'boost', 'heal', 'fix'], ST = ['run', 'stop', 'gone'], r4 = v => Math.round(v * 1e4) / 1e4; let last = '';
  const pack = (S, on) => [1, Math.floor(Date.now() / 1000), on, ...NUM.map(k => S[k] || 0), S.lv.join(''), Object.keys(S.touch).join(), Object.keys(S.flip).join(),
    ...S.rs.map(o => [r4(o.th - o.home), Math.round(o.home / Core.TAU), r4(o.ph), r4(o.wp), r4(o.w), o.dir, o.laps, ST.indexOf(o.st), o.give, o.take])];
  const set = s => Object.fromEntries(s ? s.split(',').map(k => [k, 1]) : []);
  function open(a) {
    if (!Array.isArray(a) || a[0] !== 1 || a.length < 15 || ![11, 12, 13].every(i => typeof a[i] === 'string') || !a.slice(14).every(o => Array.isArray(o) && o.length === 10 && o.every(Number.isFinite))) return null;
    const S = Core.make(); NUM.forEach((k, i) => S[k] = a[3 + i]); S.lv = [...a[11]].map(Number); S.touch = set(a[12]); S.flip = set(a[13]);
    S.rs = a.slice(14).map(([d, n, ph, wp, w, dir, laps, st, give, take], c) => ({ c, th: n * Core.TAU + d, home: n * Core.TAU, dir, give, take, w, ph, wp, laps, st: ST[st] })); S.next = S.rs.length;
    return validRun(S) ? { S, on: a[2] === 1, age: Date.now() / 1000 - a[1] } : null;
  }
  const drop = () => { last = ''; try { localStorage.removeItem(KEY); } catch (e) {} };
  function save(on = 1) { // まだ1文字も流していないときは、前の控えに触らない
    if (S.over) return drop(); if (!S.rs.length) return;
    const a = pack(S, on), same = JSON.stringify([on, a.slice(3)]); if (same === last) return;
    try { localStorage.setItem(KEY, JSON.stringify(a)); last = same; } catch (e) {}
  }
  function load() { // { S, on, age（秒） }。なければ null
    try { const o = sessionStorage.getItem(KEY); if (o) { sessionStorage.removeItem(KEY); const d = JSON.parse(o); if (d && validRun(d.S) && !d.S.over) return { S: d.S, on: true, age: (Date.now() - d.t) / 1000 }; } } catch (e) {} // 前の版の控え
    try { const o = localStorage.getItem(KEY); if (!o) return null; const d = open(JSON.parse(o)); if (d) return d; } catch (e) {}
    drop(); return null;
  }
  return { save, load, drop };
})();
addEventListener('pagehide', () => { Bank.deposit(true); Run.save(); });

/* ----- 音 ----- */
const VS = [['nemoF', 'v1'], ['kurono', 'v2'], ['nemoM', 'v3']];
const Snd = (() => {
  let ac, master, out, bus, src = null, gains = [], on = true, who = 'nemoF';
  let seen = 0, seenAt = 0, stuck = false, told = 0, low = 0, mode = 'home';
  let preview = 0, voices = [], yell = [], reactionEnd = 0, nextWord = 0;
  const recent = new Map(), parts = [], business = [], reactions = [], themes = {}, said = {};
  let supported = !!(Tune.OAC && (window.AudioContext || window.webkitAudioContext));
  try { const w = localStorage.getItem('pdca-voice'); if (VS.some(v => v[0] === w)) who = w; } catch {}
  function decode(context, code) {
    const bytes = Uint8Array.from(atob(code), c => c.charCodeAt(0));
    return new Promise(ok => {
      const fail = () => ok(null);
      context.decodeAudioData(bytes.buffer, ok, fail)?.then(ok, fail);
    });
  }
  async function prepare(report) {
    if (!supported) { on = false; report(1); return; }
    let completed = 0;
    const screens = ['home','result','shop','story'];
    const total = VS.length * CH.length + window.LINES.length + 4 + 3 + screens.length;
    const advance = () => report(++completed / total);
    const o = new Tune.OAC(1, 1, Tune.SR);
    for (const [w] of VS) for (const k of CH) {
      said[w+k] = await decode(o,VOICE[w][k]); advance();
    }
    for (const code of window.LINES) {
      const clip = await decode(o,code);
      if (clip) reactions.push(clip);
      advance();
    }
    // 合成後の波形をJSに読み出すと、端末によっては雑音が混ざる。音声バッファをそのまま共有。
    for (let n=0; n<4; n++) { parts[n] = await Tune.part(n); advance(); }
    for (let n=0; n<3; n++) { business[n] = await Tune.business(n, Rule.LAP); advance(); }
    for (const key of screens) { themes[key] = await Tune.theme(key); advance(); }
  }

  // 曲・声・効果音を画面ごとにまとめる。遷移時は予約中の音も含めて短くフェードする。
  function stop() {
    preview++; recent.clear(); low = nextWord = reactionEnd = 0;
    voices = []; yell = []; line = []; turn++;
    if (!out) return;
    const old = out, t = ac.currentTime;
    old.gain.setTargetAtTime(0, t, .012);
    if (src) src.forEach(s => s.stop(t + .09));
    setTimeout(() => old.disconnect(), 150);
    out = bus = src = null; gains = [];
  }
  const musicLevel = () => mode === 'play' ? .79 : mode === 'story' ? .64 : .88;
  function connect() {
    if (!on || !ac || out || mode === 'movie') return;
    out = ac.createGain(); out.connect(master);
    bus = ac.createGain(); bus.connect(out);
    bus.gain.value = musicLevel();
    if (themes[mode]) {
      const s = ac.createBufferSource();
      s.buffer = themes[mode]; s.loop = true; s.connect(bus);
      s.start(ac.currentTime + (mode === 'result' ? .55 : .06)); src = [s];
    }
  }
  function room(name) { stop(); mode = name; connect(); }
  function wake() {
    if (!supported || !on || document.body.classList.contains('booting')) return;
    try {
      if (ac && (stuck || ac.state === 'closed')) {
        stop(); ac.onstatechange = null; ac.close().catch(() => {}); ac = null;
      }
      if (!ac) {
        const A = window.AudioContext || window.webkitAudioContext;
        ac = new A(); master = Tune.output(ac, ac.destination);
        ac.onstatechange = () => {
          if (on && !document.hidden && ac.state === 'interrupted') ac.resume().catch(() => {});
        };
        seenAt = performance.now(); seen = ac.currentTime; stuck = false;
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
      connect();
    } catch { stuck = true; }
  }
  function fx(kind, i=0, delay=0) {
    if (!out || !on || document.hidden) return;
    const t = ac.currentTime;
    // 一度の衝突や早送りで同じ音が何重にも鳴らないようにする。
    if (t - (recent.get(kind) ?? -1) < (kind === 'pass' ? .22 : .065)) return;
    recent.set(kind,t);
    Tune.effect(ac,out,kind,t+delay,i);
  }
  function duck(d) {
    if (!bus) return;
    const g = bus.gain, t = ac.currentTime, level = musicLevel();
    low = Math.max(low, t + d);
    const v = g.value;
    g.cancelScheduledValues(t); g.setValueAtTime(v,t);
    g.setTargetAtTime(level * (mode === 'story' ? .28 : .45),t,.018); g.setTargetAtTime(level,low,.12);
  }
  function fadeVoice(o) {
    const t = ac.currentTime;
    o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0,t,.009); o.s.stop(t+.06);
  }
  function voice(b, pool, volume, delay = 0) {
    if (!out || !b || document.hidden) return;
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + delay, o = { s,g };
    s.buffer = b;
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(volume,t+.004);
    g.gain.setValueAtTime(volume,t+Math.max(.004,b.duration-.016));
    g.gain.linearRampToValueAtTime(0,t+b.duration);
    s.connect(g); g.connect(out); s.start(t); duck(delay+b.duration); pool.push(o);
    s.onended = () => { const i=pool.indexOf(o); if (i>=0) pool.splice(i,1); };
  }
  function say(i, w = who) {
    if (!out || !said[w+CH[i]]) return;
    // ほぼ同時にゴールした単語は順に発声。早送り時も待ち行列を伸ばし続けない。
    const b = said[w+CH[i]], t = ac.currentTime;
    const delay = Math.min(.96, Math.max(0, nextWord - t));
    nextWord = t + delay + Math.min(.35,b.duration*.83);
    if (voices.length >= 4) fadeVoice(voices.shift());
    voice(b,voices,.84,delay);
  }
  function crash(big) {
    fx(big ? 'break' : 'hit');
    // 1回の衝突で吹き出しが2つ出ても声は1回。連続衝突中も発声を途中で切らない。
    if (!out || mode !== 'play' || document.hidden || !reactions.length ||
        yell.length || (reactionEnd && ac.currentTime < reactionEnd + .24)) return;
    const b = reactions[big && reactions.length > 1 ? 1 : 0];
    reactionEnd = ac.currentTime + .04 + b.duration;
    voice(b,yell,.84,.04);
  }
  // 会話の声。前のセリフは消してから、次を鳴らす。用意しているあいだにページが進んだら鳴らさない
  let line = [], turn = 0;
  function quiet() { turn++; line.forEach(fadeVoice); line = []; }
  async function talk(code, delay) { quiet(); if (!out || !on) return; const my = turn, o = out, b = await decode(ac, code); if (my === turn && o === out) voice(b, line, .95, delay); }
  function shut() { yell.forEach(fadeVoice); yell = []; }
  function pick(w) {
    who = w;
    try { localStorage.setItem('pdca-voice', w); } catch {}
    const token = ++preview;
    voices.forEach(fadeVoice); voices = []; nextWord = 0;
    CH.forEach((_,i) => setTimeout(() => {
      if (preview === token && mode === 'home') say(i,w);
    },i*680));
  }
  function play(n, v, fast, phase) {
    if (!on || !ac || !out || mode !== 'play') return;
    const now = performance.now();
    if (ac.currentTime !== seen) { seen = ac.currentTime; seenAt = now; stuck = false; }
    else if (seenAt && now - seenAt > 1500 && !document.hidden) { stuck = true; seenAt = now; ac.resume().catch(() => {}); }
    if (!document.hidden && ac.currentTime === seen && now - seenAt > 700) ac.resume().catch(() => {});
    const auto = phase !== undefined;
    if (!src) {
      const t = ac.currentTime + .03, offset = auto ? (phase % 2) * Rule.LAP : 0;
      src = (auto ? business : parts).map((b, i) => {
        const s = ac.createBufferSource(), g = ac.createGain();
        s.buffer = b; s.loop = true; g.gain.value = i ? 0 : 1;
        s.connect(g); g.connect(bus);
        if (!i && offset) { g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(1,t+.024); }
        s.start(t, offset); gains.push({ g, v: i ? 0 : 1 }); return s;
      });
    }
    gains.forEach((e, i) => { const w = !i || n > i ? 1 : 0; if (w !== e.v) { e.v = w; e.g.gain.setTargetAtTime(w, ac.currentTime, .06); } });
    if (auto) return; // 加速時は刻みを増やし、音程は保つ
    const r = 1 + Math.round(Math.min(1, v / 20) * 8 + (fast ? 5 : 0)) / 100;
    if (src.r !== r) { src.r = r; src.forEach(s => s.playbackRate.setTargetAtTime(r, ac.currentTime, .3)); }
  }
  function lost() { if (!supported || !on || told > 1 || document.hidden || !(stuck || !ac && Tune.OAC)) return false; told++; return true; }
  return {
    async prepare(report) {
      try { await prepare(report); }
      catch (error) {
        console.warn('Audio unavailable', error);
        on = supported = false; report(1);
      }
    },
    get supported() { return supported; }, talk, quiet, lost, fresh() { told=0; }, wake, say, crash, shut, play, room, pick, fx,
    cash() { fx('cash',0,.06); }, chime() { fx('cycle',0,.23); },
    // 最後の衝突で全員が砕けた場合も、語尾まで鳴らしてから結果に切り替える。
    get reactionLeft() { return ac && yell.length ? Math.max(0,reactionEnd - ac.currentTime) : 0; },
    finish(record) { room('result'); fx(record ? 'record' : 'finish'); },
    get who() { return who; }, get on() { return on; }, get started() { return !!ac; },
    get parts() { return parts.slice(); },
    cycle() { return decode(new Tune.OAC(1,1,Tune.SR),VOICE[who].L); },
    tidy() { room('movie'); }, room, decode: code => decode(new Tune.OAC(1,1,Tune.SR), code),
    // 分けて作った音 [{at, buf}] を、from 秒目からつなげて流す（上場の式典）
    reel(list, from) {
      if (!on || !ac || !list) return null;
      const g = ac.createGain(), t = ac.currentTime + .06; g.connect(master);
      const all = list.filter(e => e.at + e.buf.duration > from).map(e => { const s = ac.createBufferSource(); s.buffer = e.buf; s.connect(g); s.start(t + Math.max(0, e.at - from), Math.max(0, from - e.at)); return s; });
      return { at: () => ac.currentTime - t + from, live: () => ac.state === 'running', stop() { g.gain.setTargetAtTime(0, ac.currentTime, .012); all.forEach(s => s.stop(ac.currentTime + .09)); setTimeout(() => g.disconnect(), 200); } };
    },
    // 動画のプレビューの音を、from 秒目からくり返す
    loop(buf, from) {
      if (!on || !ac || !buf) return null;
      const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + .05; s.buffer = buf; s.loop = true; from %= buf.duration;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.8, t + .03); s.connect(g); g.connect(master); s.start(t, from);
      return { at: () => ac.currentTime - t + from, live: () => ac.state === 'running', stop() { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ac.currentTime, .012); s.stop(ac.currentTime + .09); setTimeout(() => g.disconnect(), 200); } };
    },
    toggle() { on = !on; if (on) wake(); else stop(); return on; },
    pause(p) {
      preview++;
      if (!ac) return;
      seenAt = performance.now();
      if (p) ac.suspend().catch(() => {});
      else if (on) ac.resume().catch(() => {});
    }
  };
})();

/* ----- 画面の部品 ----- */
$('slots').innerHTML = CH.map((c, i) => `<li><b>${c}</b><span class="n"><span>0</span><small></small></span><p></p><q></q><u><s></s></u></li>`).join('');
const slot = [...$('slots').children].map(li => ({ li, q: li.querySelector('q'), n: li.querySelector('.n span'), u: li.querySelector('small'), p: li.querySelector('p'), s: li.querySelector('s') }));
// 滑っている間に使うボタン。どれも、砕けていない文字すべてに、まとめて効く
const POWER = [['boost', 'u_b'], ['heal', 'u_h'], ['level', 'u_l']];
$('pw').innerHTML = POWER.map(([k]) => `<button data-p="${k}" disabled><span></span><small></small></button>`).join('');
const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
// 途中でホームへ戻って商品を買った場合、同じ売上を二度使わせない。旧記録の未精算分も含める。
const spendable = () => Bank.left() + (S.sales - (S.banked || 0)) - (S.spent - (S.paid || 0));
function powers() {
  const all = S.next > 3 && !S.over;
  for (const b of $('pw').children) {
    const k = b.dataset.p, v = Core.price(S, k);
    put(b.firstChild, msg(POWER.find(x => x[0] === k)[1]) + (k === 'level' && S.lv[0] ? ' ' + S.lv[0] : '')); put(b.lastChild, v ? `${yen(v)} ×${Core.left(S, k)}` : msg('u_max'));
    b.disabled = !all || v > spendable() || !!Core.deny(S, k); b.classList.toggle('hot', k === 'heal' && !b.disabled && Core.risk(S)); // 次にぶつかると砕けそうなときは、回復を光らせる
  }
}
let note = '', noteT = 0, noteK = ''; // noteK＝案内の種類（追い越しなら 'pass'）
function hint(t, sec = 1.8, kind = '') { note = t; noteT = sec; noteK = kind; ui(); }
const { rate: rate10 } = Lang;
const yen = v => Lang.yen(v);
function cash(n, u, v) { const [a, b] = Lang.money(v); if ($(n).textContent !== a) $(n).textContent = a; if ($(u).textContent !== b) $(u).textContent = b; } // 金額を、数と単位に分けて入れる
let shown = 0;
// 改行してよい場所（<wbr>）を入れる。iPhoneは言葉の切れ目で改行する機能がないので、自分で決める。
// 「ひらがなの直後に、漢字・カタカナ・数字・英字が来るところ」で切る。1つの言葉になっているものは切らない
const ONE = /追い越|入れ替|組み直|立て直|見直|くり返|抜き返|増え方|やり方|たどり着|か所|話にならない/g;
// 文の終わり（。）ごとに .sn でくるむ。結果では1文ずつ改行、案内文では入りきらないときだけ改行する。
// 1文が長いときは、まず「、」の後ろ（.cl の境目）で切る
const phrase = t => !Lang.ja ? `<span class="sn">${t}</span>` : (t.match(/[^。]+。?/g) || []).map(x => `<span class="sn">${(x.match(/^(ただ|まず|次は)、[^、]+、?|[^、]+、?/g) || []).map(y => `<span class="cl">${words(y)}</span>`).join('')}</span>`).join('');
const words = t => { const no = new Set(); for (const m of t.matchAll(ONE)) for (let k = 1; k < m[0].length; k++) no.add(m.index + k);
  let o = ''; for (let k = 0; k < t.length; k++) { if (k && !no.has(k) && cut(t, k)) o += '<wbr>'; o += t[k]; } return o; };
const cut = (t, k) => /[ぁ-ん]/.test(t[k - 1]) && /[^ぁ-んー、。・]/.test(t[k]) || /[もにくがて]/.test(t[k - 1]) && /^(つぶれ|しないうち|ためこ|そろって|まわ)/.test(t.slice(k));
/* 4文字とも流れたら、画面とは別に最後まで先に計算しておく。1コマに少しずつ進めるので、動きは詰まらない。
   計算が終わったらスキップを押せる。物理は毎回同じ答えになるので、待って見た結果と変わらない */
const Ahead = {
  of: null, end: null,
  ready() { return this.of === S && !S.over && this.end.over; },
  work() {
    if (S.next < 4 || S.over) return;
    if (this.of !== S) { this.of = S; this.end = JSON.parse(JSON.stringify(S)); }
    for (let i = 0; i < 1500 && !this.end.over; i++) Core.step(this.end);
  },
  take() { this.end.banked = S.banked; this.end.paid = S.paid; S = this.end; this.of = this.end = null; } // 貯金に入れ終わった分は、今の値を引きつぐ
};
function ui() {
  const q = Core.share(S); $('sr').hidden = q >= 10; if (q < 10) $('sr').textContent = msg('rt', rate10(q));
  const m = Core.net(S); if (shown !== m) { shown = m < shown ? m : Math.min(m, shown + Math.max(5, Math.ceil((m - shown) * .12))); cash('sv', 'su', shown); }
  powers();
  slot.forEach((e, i) => {
    const o = S.rs.find(o => o.c === i);
    const c = o ? (o.st === 'run' ? 'run' : o.st === 'gone' ? 'gone' : 'stop') : i === S.next ? 'next' : '';
    if (e.li.className !== c) e.li.className = c;
    const t = o ? msg(o.st === 'gone' ? 'broken' : ['', 'c1', 'c2'][o.give + o.take] || (o.st === 'run' ? 'run' : 'stop')) : msg(i === S.next ? 'nxt' : 'wait');
    if (e.p.textContent !== t) e.p.textContent = t;
    const n = String(o ? o.laps : 0);
    if (e.n.textContent !== n) e.n.textContent = n;
  });
  const wait = S.next < 4;
  const t = noteT > 0 ? note : '';
  if ($('ht').textContent !== t) $('ht').innerHTML = phrase(t);
  put($('gl'), CH[S.next] || ''); $('goal').hidden = home || spin || !wait || S.over; // 盤面いっぱいの「左へ」の合図
  $('tl').hidden = S.over || home; $('ff').disabled = wait; $('sk').disabled = !Ahead.ready();
    $('sk').classList.toggle('call', S.next > 3 && !S.over && !$('sk').disabled && (S.rs.filter(o => o.st === 'run').length < 2 || S.rs[1].st === 'gone')); // 動いているのが残り1文字か、売上を生むDoが砕けたら、点滅で知らせる
}
// 盤面を見なくても進められるように、次の売上・いまの順番・前の文字までの距離を数字で出す。読みやすいように、1秒に4回だけ変える
let told = 0;
function numbers(t) {
  if (!document.body.classList.contains('nums') || t - told < 250) return; told = t;
  put($('n1'), String(Core.cycles(S))); put($('n2'), '+' + yen(Core.next(S))); put($('n3'), S.rs.filter(o => o.st !== 'gone').sort((a, b) => Core.far(b) - Core.far(a)).map(o => CH[o.c]).join('→') || '−');
  slot.forEach((e, i) => {
    const o = S.rs[i], T = Core.TAU, a = o && o.st !== 'gone' ? S.rs.filter(q => q !== o && q.st !== 'gone').map(q => [q.c, (((q.th - o.th) * o.dir) % T + T) % T / T]).sort((x, y) => x[1] - y[1])[0] : null;
    put(e.q, a ? (Lang.ja ? `${CH[a[0]]}まで${Math.round(a[1] * 100)}%` : `→${CH[a[0]]} ${Math.round(a[1] * 100)}%`) : '−');
  });
}
function result() {
  const n = [0, 0, 0, 0];
  S.rs.forEach(o => n[o.c] = o.laps);
  const m = Math.max(1, ...n);
  $('rc').textContent = Core.cycles(S); cash('rs', 'rm2', S.sales); $('rd').hidden = !S.lost; $('rd').textContent = msg('loss', yen(S.lost)); $('rx').hidden = !S.spent; $('rx').textContent = msg('u_sp', yen(S.spent)); shown = Core.net(S); cash('sv', 'su', shown);
  $('rl').innerHTML = WORD.map((w, i) => `<dt>${w}</dt><dd class="b"><span style="width:${n[i] / m * 100}%"></span></dd><dd class="v">${n[i]}<em>${Lang.unit(0)}</em></dd>`).join('');
  $('cm').innerHTML = remark(n, S.rs.filter(o => o.st === 'gone').map(o => o.c), S.sales, Object.keys(S.flip), S.lost, yen).map(t => `<span>${phrase(t)}</span>`).join('');
  const top = Bank.record(S.sales); $('bs').hidden = !top; $('bt').textContent = S.sales > top ? msg('f_new') : msg('f_to', yen(top - S.sales)); $('bs').querySelector('s').style.width = Math.min(100, S.sales / Math.max(1, top) * 100) + '%'; $('bs').classList.toggle('new', S.sales > top); // どれだけ近かったか
  Bank.deposit(true); Run.save(); $('rb').textContent = msg('sav', yen(Bank.left()));
  $('res').hidden = false; Snd.finish(top > 0 && S.sales > top);
  $('retry').focus({ preventScroll: true });
}

let spin = false; // 「PDCAで事業拡大」（4文字が自動で回る）の間
let reel3 = null; // 結末の映像に盤面を貸している間の { w, h, n }＝大きさ（画素）と、真ん中の回数
const area = () => reel3 || { w: stage.clientWidth, h: stage.clientHeight };
const rounds = () => reel3 ? reel3.n : spin ? Auto.cycles() : S.next < 4 ? '' : Core.cycles(S); // 盤面の真ん中に出す回数。流している間は、上に合図が出るので空ける
function create3DView(canvas, context) {
  const T = THREE, { R, r, LIN, LOUT, TAU } = Core;
  const ren = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  ren.outputEncoding = T.sRGBEncoding;
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
  let pr, slow = 0, autoLimit = Infinity;
  ren.domElement.setAttribute('role', 'img');
  ren.domElement.setAttribute('aria-label', document.title);

  const sc = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 1, 200);
  sc.add(new T.HemisphereLight(0xffffff, 0x444444, .4));
  const sun = new T.DirectionalLight(0xffffff, .62);
  sun.position.set(-9, 17, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 4, far: 40 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  sc.add(sun);

  /* コース：溝の面 */
  const pt = (th, ph, k = r) => new T.Vector3((R + k * Math.sin(ph)) * Math.sin(th), r - k * Math.cos(ph), (R + k * Math.sin(ph)) * Math.cos(th));
  function shell(k) {
    const NU = 180, NV = 28, p = [], uv = [], ix = [];
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      p.push(...pt(i / NU * TAU, LIN + (LOUT - LIN) * j / NV, k).toArray()); uv.push(i / NU, j / NV);
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j, b = a + NV + 1; ix.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix); g.computeVertexNormals();
    return g;
  }
  const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 256;
  { const x = cv.getContext('2d'), Y = ph => 256 * (1 - (ph - LIN) / (LOUT - LIN)), PX = 4096 / (TAU * R);
    x.fillStyle = '#fff'; x.fillRect(0, 0, 4096, 256);
    x.fillStyle = '#d2d2d2'; for (const a of [-.62, -.2, .2, .62, 1.05]) x.fillRect(0, Y(a) - 1.5, 4096, 3);
    x.fillStyle = '#c4c4c4'; for (let i = 0; i < 36; i++) x.fillRect(i * 4096 / 36, 0, 3, 256);
    x.fillStyle = '#111'; // 出発線の市松模様
    for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) if ((i + j) % 2) x.fillRect(((i - 2) * 16 + 4096) % 4096, j * 16, 16, 16);
    x.strokeStyle = '#9a9a9a'; x.lineWidth = 11; // 進む向き
    for (let q = 0; q < 4; q++) for (let k = 0; k < 3; k++) {
      const X = q * 1024 + 1.9 * PX + k * 36; x.beginPath(); x.moveTo(X + 26, Y(.34)); x.lineTo(X, Y(0)); x.lineTo(X + 26, Y(-.34)); x.stroke();
    }
  }
  const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; tx.wrapS = T.RepeatWrapping; tx.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy());
  const trough = new T.Mesh(shell(r), new T.MeshStandardMaterial({ map: tx, roughness: .6 }));
  trough.receiveShadow = true; sc.add(trough);
  /* 影の色：影になっている点から太陽の方向をたどり、いちばん近い文字の影の色を混ぜる。買っていない文字は a=0 で元のまま */
  const tint = { uP: { value: CH.map(() => new T.Vector3(0, 99, 0)) }, uC: { value: CH.map(() => new T.Vector4()) }, uL: { value: sun.position.clone().normalize() }, uE: { value: new T.Vector2() } };
  // 影の色を1つも買っていないときは、この計算をまるごと省く
  const shaded = () => CH.some((_, i) => Bank.has('s' + i));
  trough.material.customProgramCacheKey = () => shaded() ? 'tint' : 'plain';
  trough.material.onBeforeCompile = h => {
    if (!shaded()) return;
    Object.assign(h.uniforms, tint);
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uP[4]; uniform vec4 uC[4]; uniform vec3 uL; uniform vec2 uE;')
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <tonemapping_fragment>', `float sm = 1. - getShadowMask(), bd = 1.2; vec4 bc = vec4(0.);
        vec2 rp = vWp.xz + uL.xz * (uE.y - vWp.y) / uL.y; sm *= 1. - smoothstep(uE.x - .3, uE.x - .05, length(rp));
        for (int i = 0; i < 4; i++) { vec3 d = uP[i] - vWp; float a = dot(d, uL), q = length(d - uL * a); if (a > -.8 && q < bd) { bd = q; bc = uC[i]; } }
        gl_FragColor.rgb = mix(gl_FragColor.rgb, bc.rgb, sm * bc.a * .9);
        #include <tonemapping_fragment>`);
  };
  // 裏側は透かして、手前の壁に文字が隠れないようにする
  sc.add(new T.Mesh(shell(r + .1), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .1, side: T.BackSide, depthWrite: false })));

  /* 縁：白黒のしま */
  const st = document.createElement('canvas'); st.width = 64; st.height = 4;
  const rims = [];
  for (const [ph, n] of [[LIN, 20], [LOUT, 36]]) {
    const t = new T.CanvasTexture(st); t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; t.repeat.set(n, 1); rims.push(t);
    const c = pt(0, ph), m = new T.Mesh(new T.TorusGeometry(c.z, .13, 10, 180), new T.MeshStandardMaterial({ map: t, roughness: .5 }));
    m.rotation.x = Math.PI / 2; m.position.y = c.y; m.castShadow = true; sc.add(m); if (c.z > tint.uE.value.x) tint.uE.value.set(c.z, c.y);
  }
  /* 柱 */
  const post = new T.MeshStandardMaterial({ color: 0x777777, roughness: .7 });
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) / 12 * TAU, m = new T.Mesh(new T.CylinderGeometry(.1, .1, 3, 10), post);
    m.position.set((R + 1.1) * Math.sin(a), -1.4, (R + 1.1) * Math.cos(a)); sc.add(m);
  }
  /* 中央の盤：サイクル数 */
  const dc = document.createElement('canvas'); dc.width = dc.height = 768;
  const dt = new T.CanvasTexture(dc); dt.encoding = T.sRGBEncoding; dt.anisotropy = 4;
  const disc = new T.Mesh(new T.CylinderGeometry(3.75, 3.75, .3, 96), [new T.MeshStandardMaterial({ color: 0x666666 }), new T.MeshStandardMaterial({ map: dt, roughness: .8 }), new T.MeshBasicMaterial({ color: 0 })]);
  disc.rotation.y = Math.PI / 2; disc.position.y = -.1; disc.receiveShadow = true; sc.add(disc);
  function board() {
    const x = dc.getContext('2d'), n = rounds();
    x.save(); x.translate(384, 384); x.rotate(0);
    x.fillStyle = Bank.col('disc'); x.fillRect(-384, -384, 768, 768);
    x.strokeStyle = Bank.col('ring'); x.lineWidth = Bank.has('ring') ? 18 : 10; x.beginPath(); x.arc(0, 0, Bank.has('ring') ? 370 : 366, 0, TAU); x.stroke();
    x.fillStyle = Bank.col('logo'); x.textAlign = 'center'; x.textBaseline = 'middle';
    disc.material[0].color.set(Bank.has('ring') ? Bank.col('ring') : '#666666'); if (Bank.has('ring')) disc.material[0].color.convertSRGBToLinear();
    if (home && !reel3) { x.font = '400 170px "Dela Gothic One","Hiragino Sans",sans-serif'; x.fillText('PDCA', 0, 6); x.restore(); dt.needsUpdate = true; return; }
    if (n === '') { x.restore(); dt.needsUpdate = true; return; }
    x.font = '400 250px "Dela Gothic One","Hiragino Sans","Noto Sans JP",sans-serif'; x.fillText(n, 0, -40);
    const big = getComputedStyle(document.documentElement).getPropertyValue('--big'), w = msg('cyc2'); x.font = `400 64px ${big}`; const k = Math.min(1, 520 / x.measureText(w).width); x.font = `400 ${64 * k}px ${big}`; x.fillText(w, 0, 130);
    x.restore(); dt.needsUpdate = true;
  }

  /* 立体文字 */
  function glyph(c) {
    const s = new T.Shape(), h = new T.Path(), pi = Math.PI, poly = (o, a) => a.forEach((p, i) => i ? o.lineTo(...p) : o.moveTo(...p));
    if (c === 'P') {
      poly(s, [[0, 0], [.32, 0], [.32, .4], [.52, .4]]); s.absarc(.52, .8, .4, -pi / 2, pi / 2, false); s.lineTo(0, 1.2); s.lineTo(0, 0);
      poly(h, [[.32, .67], [.32, .93], [.5, .93]]); h.absarc(.5, .8, .13, pi / 2, -pi / 2, true); h.lineTo(.32, .67); s.holes.push(h);
    } else if (c === 'D') {
      poly(s, [[0, 0], [.38, 0]]); s.absarc(.38, .6, .6, -pi / 2, pi / 2, false); s.lineTo(0, 1.2); s.lineTo(0, 0);
      poly(h, [[.32, .3], [.32, .9], [.38, .9]]); h.absarc(.38, .6, .3, pi / 2, -pi / 2, true); h.lineTo(.32, .3); s.holes.push(h);
    } else if (c === 'X') {
      poly(s, [[0, 0], [.36, 0], [.58, .36], [.8, 0], [1.16, 0], [.77, .6], [1.16, 1.2], [.8, 1.2], [.58, .84], [.36, 1.2], [0, 1.2], [.39, .6], [0, 0]]);
    } else if (c === 'C') {
      const a = .72; s.absarc(.6, .6, .62, a, TAU - a, false); s.absarc(.6, .6, .29, TAU - a, a, true); s.closePath();
    } else {
      poly(s, [[0, 0], [.32, 0], [.4, .25], [.76, .25], [.84, 0], [1.16, 0], [.77, 1.2], [.39, 1.2], [0, 0]]);
      poly(h, [[.48, .5], [.58, .84], [.68, .5], [.48, .5]]); s.holes.push(h);
    }
    const g = new T.ExtrudeGeometry(s, { depth: .42, bevelEnabled: true, bevelThickness: .05, bevelSize: .04, bevelSegments: 1, curveSegments: 12 });
    g.computeBoundingBox(); const b = g.boundingBox;
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - b.min.x) / (b.max.x - b.min.x), (uv.getY(i) - b.min.y) / (b.max.y - b.min.y)); // ヒビの絵を文字の幅に合わせる
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(1.22, 1.22, 1.22);
    return g;
  }
  const edge = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .5, emissive: 0x333333 });
  const runM = new T.MeshStandardMaterial({ color: 0xdddddd, roughness: .4 });
  // ヒビの絵。1＝ぶつけた側（前から）、2＝ぶつけられた側（後ろから）、3＝両方で、いちばん大きい
  function cracks(bg, ink, kind) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.strokeStyle = ink; x.lineJoin = 'bevel';
    let sd = 7 + kind * 13; const rd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const run = (px, py, a, len, w) => {
      while (len > 0 && w > .8) {
        const l = 12 + rd() * 16, b = a + (rd() - .5) * 1.3, qx = px + Math.cos(b) * l, qy = py + Math.sin(b) * l;
        x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke();
        if (rd() < .38) run(qx, qy, b + (rd() < .5 ? -1 : 1) * (.6 + rd() * .5), len * .45, w * .65);
        px = qx; py = qy; len -= l; w *= .93;
      }
    };
    if (kind === 1) for (const [y, a] of [[60, .5], [205, -.45]]) run(0, y, a, 130, 9);
    if (kind === 2) for (const [y, a] of [[70, 2.7], [205, 3.5]]) run(256, y, a, 130, 9);
    if (kind === 3) {
      for (const [px, py, a] of [[0, 60, .5], [0, 205, -.45], [256, 70, 2.7], [256, 205, 3.5]]) run(px, py, a, 185, 13);
      x.fillStyle = ink; for (const [a, b] of [[30, 66], [220, 90], [60, 200], [200, 214]]) { x.beginPath(); x.moveTo(a - 13, b - 6); x.lineTo(a + 11, b - 11); x.lineTo(a + 5, b + 13); x.fill(); }
    }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  // skin[文字][ヒビの段階] = [面, 横]。面の色は文字ごとに変えられる。ヒビは、明るい面なら黒、暗い面なら白で描く
  const sideM = [edge, ...[1, 2, 3].map(k => new T.MeshStandardMaterial({ map: cracks('#ffffff', '#111111', k), roughness: .5 }))];
  // 側面の色を買った文字だけ、専用の側面を作る（買っていなければ4文字で共用）
  const paintSide = i => {
    const own = Bank.has('e' + i), c = own ? Bank.col('e' + i) : ''; if ((done['e' + i] || '') === c) return; done['e' + i] = c;
    for (let k = 0; k < 4; k++) {
      let m = skin[i][k][1]; if (!own) { skin[i][k][1] = sideM[k]; continue; }
      if (m === sideM[k]) m = skin[i][k][1] = new T.MeshStandardMaterial({ roughness: .5 });
      if (k) { const old = m.map; m.map = cracks(c, ink(c), k); if (old) old.dispose(); else m.needsUpdate = true; }
      else { m.color.set(c).convertSRGBToLinear(); m.emissive.copy(m.color).multiplyScalar(.2); }
    }
  };
  const ink = c => { const n = parseInt(c.slice(1), 16); return .3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255) > 140 ? '#111111' : '#ffffff'; };
  const sledM = CH.map(() => new T.MeshStandardMaterial({ roughness: .4 })); // 文字の下の台。影の色を買うと、台も同じ色になる
  const skin = CH.map(() => sideM.map((m, k) => [new T.MeshStandardMaterial({ roughness: k ? .5 : .35 }), m])), done = {};
  function paint() {
    CH.forEach((_, i) => {
      const c = Bank.col('f' + i); if (done['f' + i] !== c) {
        done['f' + i] = c;
        skin[i][0][0].color.set(c).convertSRGBToLinear(); for (let k = 1; k < 4; k++) { const m = skin[i][k][0], old = m.map; m.map = cracks(c, ink(c), k); if (old) old.dispose(); else m.needsUpdate = true; }
      }
      const q = new T.Color(Bank.col('s' + i)).convertSRGBToLinear(); tint.uC.value[i].set(q.r, q.g, q.b, Bank.has('s' + i) ? 1 : 0);
      if (Bank.has('s' + i)) { sledM[i].color.copy(q); sledM[i].emissive.copy(q).multiplyScalar(.35); } else { sledM[i].color.set(0x161616); sledM[i].emissive.set(0); }
      paintSide(i);
    });
    if (done.shaded !== shaded()) { done.shaded = shaded(); trough.material.needsUpdate = true; }
    trough.material.color.set(Bank.col('course')).convertSRGBToLinear();
    const mid = Bank.col('logo') + Bank.col('disc') + Bank.col('ring') + Bank.has('ring'); if (done.mid !== mid) { done.mid = mid; board(); }
    const rim = Bank.col('rimB') + Bank.col('rimW'); if (done.rim !== rim) { done.rim = rim; const x = st.getContext('2d'); x.fillStyle = Bank.col('rimW'); x.fillRect(0, 0, 64, 4); x.fillStyle = Bank.col('rimB'); x.fillRect(0, 0, 32, 4); rims.forEach(t => t.needsUpdate = true); }
  }
  sledM.push(new T.MeshStandardMaterial({ color: 0x555555, roughness: .4 })); skin.push([0, 1, 2, 3].map(k => [new T.MeshStandardMaterial(k ? { map: cracks('#a8a8a8', '#111111', k), roughness: .5 } : { color: 0x6e6e6e, roughness: .5 }), new T.MeshStandardMaterial({ color: 0x1c1c1c, roughness: .5 })])); // 競合は灰色
  const car = [...CH, 'X'].map((c, i) => {
    const g = new T.Group(), sled = new T.Group(), let3 = new T.Mesh(glyph(c), skin[i][0]);
    const sh = new T.Shape(); sh.moveTo(-.62, -.32); sh.lineTo(.35, -.32); sh.quadraticCurveTo(.85, -.3, .85, 0); sh.quadraticCurveTo(.85, .3, .35, .32); sh.lineTo(-.62, .32); sh.closePath();
    const b = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 1 }), sledM[i]);
    b.position.z = .12; sled.add(b);
    for (const y of [-.26, .26]) { const q = new T.Mesh(new T.BoxGeometry(1.3, .06, .1), runM); q.position.set(.05, y, .06); sled.add(q); }
    g.add(sled, let3); g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    sc.add(g);
    return { g, sled, let3, yaw: 0, fresh: true };
  });
  const v1 = new T.Vector3(), fwd = new T.Vector3(), nor = new T.Vector3(), side = new T.Vector3(), camD = new T.Vector3(), fx = new T.Vector3(), fy = new T.Vector3(), fz = new T.Vector3(), M = new T.Matrix4(), UP = new T.Vector3(0, 1, 0), q2 = new T.Quaternion(), E = new T.Euler();
  function place(k, o, nudge = 0) {
    const th = o.th + nudge, a = car[k], s = Math.sin(o.ph), c = Math.cos(o.ph);
    a.g.position.copy(pt(th, o.ph));
    const m = skin[k][(o.give ? 1 : 0) + (o.take ? 2 : 0)]; if (a.let3.material !== m) a.let3.material = m;
    fwd.set(Math.cos(th), 0, -Math.sin(th)).multiplyScalar(o.dir); nor.set(-s * Math.sin(th), c, -s * Math.cos(th)); side.crossVectors(nor, fwd);
    q2.setFromRotationMatrix(M.makeBasis(fwd, side, nor)); if (a.fresh) a.sled.quaternion.copy(q2); else a.sled.quaternion.slerp(q2, .4); // 台は面にぴったり沿う
    // 文字は読める向きを保ちながら、進む方向と壁の傾きに合わせて向きを変える
    camD.copy(cam.position).normalize(); fz.set(camD.x, camD.y * .5, camD.z).normalize(); fx.crossVectors(UP, fz).normalize(); fy.crossVectors(fz, fx);
    const yaw = .42 * fwd.dot(fx); a.yaw = a.fresh ? yaw : a.yaw + (yaw - a.yaw) * .3; a.fresh = false;
    a.let3.quaternion.setFromRotationMatrix(M.makeBasis(fx, fy, fz)).multiply(q2.setFromEuler(E.set(0, a.yaw, -.75 * Math.asin(Math.max(-1, Math.min(1, nor.dot(fx)))), 'ZYX')));
    a.let3.position.copy(nor).multiplyScalar(.27).addScaledVector(fz, .1); if (k < 4) { tint.uP.value[k].copy(a.g.position); tint.uP.value[k].y += .9; }
  }

  /* 砕けた破片 */
  const NB = 96, bits = new T.InstancedMesh(new T.BoxGeometry(.2, .2, .2), new T.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }), NB);
  bits.frustumCulled = false; bits.castShadow = true; sc.add(bits);
  const B = Array.from({ length: NB }, (_, i) => { bits.setColorAt(i, new T.Color(i % 2 ? 0xffffff : 0x0a0a0a)); return { p: new T.Vector3(), v: new T.Vector3(), a: 0, life: 0 }; });
  let bi = 0;
  const rnd = k => (Math.random() - .5) * k, dummy = new T.Object3D();
  function burst(o, v, n) {
    const p = pt(o.th, o.ph);
    for (let i = 0; i < n; i++) {
      const b = B[bi++ % NB]; b.p.copy(p).add(v1.set(rnd(1), .3 + Math.random(), rnd(1)));
      b.v.set(Math.cos(o.th) * v * .45 + rnd(6), 2 + Math.random() * 5, -Math.sin(o.th) * v * .45 + rnd(6)); b.a = Math.random() * 6; b.life = 1.3;
    }
  }
  let hadParticles = false;
  function moveBits(dt) {
    const active = B.some(b => b.life > 0);
    bits.visible = active;
    if (!active && !hadParticles) return;
    hadParticles = active;
    B.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt; b.v.y -= 14 * dt; b.p.addScaledVector(b.v, dt); b.a += dt * 7; }
      const k = Math.max(0, Math.min(1, b.life * 2));
      dummy.position.copy(b.p); dummy.rotation.set(b.a, b.a * .7, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
  }
  /* カメラ：コース全体がちょうど入る距離に合わせる */
  const probe = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; probe.push(pt(a, LOUT).multiplyScalar(1.02), pt(a, 0).setY(-1.2), pt(a, LOUT).setY(3.2)); }
  let base = new T.Vector3(), even = [];
  function fit() {
    const { w, h } = area(); if (!w || !h) return;
    if (quality.game !== 'auto') { slow = 0; autoLimit = Infinity; }
    const ratio = reel3 ? 1 : Math.min(pixelRatio(w,h), autoLimit);
    if (ratio !== pr) { pr = ratio; ren.setPixelRatio(pr); }
    ren.setSize(w, h, false); cam.aspect = w / h;
    const el = (w / h < 1 ? 60 : w / h < 1.5 ? 54 : 47) * Math.PI / 180;
    const pad = reel3 || home || document.body.classList.contains('nums') && innerHeight > 560 ? .02 : Math.min(.24, 60 / h), top = 1 - .02, bot = -1 + pad * 2;
    let lo = 10, hi = 150, off = 0;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2; cam.position.set(0, Math.sin(el) * d, Math.cos(el) * d); cam.clearViewOffset(); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x = 0, y0 = 9, y1 = -9; probe.forEach(p => { v1.copy(p).project(cam); x = Math.max(x, Math.abs(v1.x)); y0 = Math.min(y0, v1.y); y1 = Math.max(y1, v1.y); });
      if (x < .97 && y1 - y0 < top - bot) { hi = d; off = (y0 + y1) / 2 - (top + bot) / 2; } else lo = d;
    }
    cam.setViewOffset(w, h, 0, -off * h / 2, w, h); base.copy(cam.position);
    // ホーム用：画面の上で同じ長さずつ進む角度の表（奥行きのせいで手前だけ速く見えないようにする）
    even = [[0, 0]]; let px = 0, py = 0, sum = 0; cam.updateMatrixWorld();
    for (let i = 0; i <= 360; i++) { v1.copy(pt(-i / 360 * TAU, .62)).project(cam); const x = v1.x * w, y = v1.y * h; if (i) even.push([sum += Math.hypot(x - px, y - py), -i / 360 * TAU]); px = x; py = y; }
    even.forEach(e => e[0] /= sum);
  }
  function evenAt(u) { if (!even.length) return -u * TAU; u = (u % 1 + 1) % 1; let a = 0, b = 360; while (b - a > 1) { const m = a + b >> 1; if (even[m][0] <= u) a = m; else b = m; } const p = even[a], q = even[b]; return p[1] + (q[1] - p[1]) * (u - p[0]) / (q[0] - p[0]); }

  function project(o, height) {
    v1.copy(pt(o.th, o.ph)); v1.y += height; v1.project(cam);
    const { w, h } = area(); return [(v1.x + 1) * .5 * w, (1 - v1.y) * .5 * h];
  }
  function draw(poses, dt, shake, raw) {
    if (quality.game === 'auto' && raw < 250) {
      slow = raw > 40 ? slow + 1 : Math.max(0, slow - .5);
      if (slow > 30 && pr > 1.25) { autoLimit = Math.max(1.25, pr - .5); slow = 0; fit(); }
    }
    car.forEach((a, k) => {
      const o = poses[k];
      a.g.visible = !!o;
      if (o) place(k, o);
      else { a.fresh = true; if (k < 4) tint.uP.value[k].y = 99; }
    });
    moveBits(dt);
    cam.position.copy(base);
    if (shake) cam.position.add(v1.set(rnd(shake), rnd(shake), 0));
    ren.render(sc, cam);
  }
  return { canvas, fit, paint, board, project, draw, burst, evenAt,
    reset() { B.forEach(b => b.life = 0); car.forEach(a => a.fresh = true); },
    release() { ren.renderLists.dispose(); }, dispose() { ren.dispose(); } };
}

// 描画だけを入れ替える。記録・入力・音声・物理のループを作り直さない。
function startGame() {
  let view;
  function mount(next, type) {
    view = next;
    view.canvas.dataset.view = type;
    view.canvas.setAttribute('role', 'img');
    view.canvas.setAttribute('aria-label', document.title);
    stage.prepend(view.canvas);
    view.fit(); view.paint(); view.board();
  }
  function flat() {
    if (view?.canvas.dataset.view === '2d') return;
    view?.canvas.remove();
    try { view?.dispose?.(); } catch {}
    mount(createFlatView({ area, pixelRatio: (w, h) => reel3 ? 1 : pixelRatio(w, h), bank: Bank, letters: CH, isHome: () => home && !reel3, bare: () => reel3 || home || spin || document.body.classList.contains('nums'), cycles: rounds }), '2d');
  }
  function setup() {
    if (!window.THREE) return flat();
    const canvas = document.createElement('canvas');
    try {
      const attrs = { antialias: true, alpha: true };
      const gl = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs);
      if (!gl || gl.isContextLost()) return flat();
      mount(create3DView(canvas, gl), '3d');
      canvas.addEventListener('webglcontextlost', () => {
        if (view.canvas !== canvas) return;
        cancelInput(); flat(); render(performance.now());
      }, {once:true});
    } catch (e) { console.warn('3D unavailable', e); flat(); }
  }
  const board = () => view.board(), fit = () => view.fit();
  function render(t, dt = 0, raw = 0) {
    const poses = spin ? Auto.poses(u => view.evenAt(u)) : CH.map((_, k) => {
      if (home) return { th: view.evenAt(t / 7000 - k / 4), ph: .62, dir: -1 };
      const o = S.rs[k];
      if (o) return o.st === 'gone' ? null : o;
      return k === S.next && !lead ? {th:drag,ph:Core.PH0,dir:-1} : null;
    });
    try { view.draw(poses, dt, shake, raw); }
    catch (e) {
      if (view.canvas.dataset.view === '2d') throw e;
      console.warn('3D draw unavailable', e);
      flat(); view.draw(poses, dt, shake, raw);
    }
  }
  // 結末の映像に、いまの盤面（ショップの色もそのまま）を貸す。us＝4文字の { th, ph }、n＝真ん中の回数
  const lend = {
    draw(w, h, us, n) {
      const fresh = !reel3 || reel3.w !== w || reel3.h !== h, count = fresh || reel3.n !== n; reel3 = { w, h, n };
      if (fresh) { view.reset(); view.fit(); } if (count) view.board();
      const poses = us.map(o => ({ ...o, dir: -1, give: 0, take: 0 }));
      try { view.draw(poses, .016, 0, 0); } catch (e) { if (view.canvas.dataset.view === '2d') throw e; flat(); view.draw(poses, .016, 0, 0); }
      return view.canvas;
    },
    spot: o => view.project(o, 0), get names() { return Lang.ja ? YOMI : WORD; },
    pay: sales => { const q = Object.assign(Core.make(), { next: 4, sales }); return POWER.map(([k, n]) => [msg(n), `${yen(Core.price(q, k))} ×${Core.left(q, k)}`, !Core.deny(q, k)]); }, // 3つのボタンの文・料金・使えるか
    end() { if (!reel3) return; reel3 = null; view.reset(); view.fit(); view.board(); render(performance.now()); }
  };
  function pop(text, o, up = 0) {
    const e = document.createElement('div'), w = stage.clientWidth, h = stage.clientHeight;
    const [X,Y] = view.project(o, 2.1);
    e.className = 'pop'; e.textContent = text; e.setAttribute('aria-hidden', 'true'); stage.append(e);
    const x = Math.max(4, Math.min(w - e.offsetWidth - 4, X - e.offsetWidth / 2)), y = Math.max(4, Y - 30 - up);
    e.animate([{ transform: `translate(${x}px,${y}px) scale(.6)`, opacity: 0 }, { transform: `translate(${x}px,${y}px) scale(1.1)`, opacity: 1, offset: .2 }, { transform: `translate(${x}px,${y - (calm ? 0 : 26)}px)`, opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => e.remove();
  }

  /* 文句の吹き出し：言った文字について動く */
  const talk = CH.map(() => { const e = document.createElement('div'); e.className = 'say'; e.hidden = true; stage.append(e); return { e, o: null, t: 0, w: 0, h: 0 }; });
  let turn = 0, later = null;
  function gripe(o, to) { const k = o.c + '>' + to.c, j = turn++ % 2; speak(o, Lang.ja ? GRIPE[k][j] : msg('g' + k + 'ab'[j]), false); }
  function ouch(o, by) { const k = by ? o.c + '>' + by.c : '' + o.c; speak(o, Lang.ja ? OUCH[k] : msg('x' + k), true); }
  function speak(o, text, broken) {
    const b = talk[o.c]; b.e.style.transform = ''; b.e.textContent = text; b.e.className = broken ? 'say broken' : 'say'; b.e.hidden = false; b.o = o; b.t = 2; b.w = b.e.offsetWidth; b.h = b.e.offsetHeight;
    talk.forEach(x => x.e.style.zIndex = x === b ? 3 : 2);
  }
  function moveTalk(dt) {
    if (later && (later.t -= dt) <= 0) { const o = later.o; later = null; ouch(o); }
    const W = stage.clientWidth, H = stage.clientHeight;
    const done = [];
    [...talk].sort((a, b) => b.t - a.t).forEach(b => { // 新しい吹き出しを優先し、重なる古いほうを上か下へずらす
      if (!b.o) return;
      if ((b.t -= dt) <= 0) { b.o = null; b.e.hidden = true; return; }
      const [X,Y] = view.project(b.o, 1.9), x = Math.max(6, Math.min(W - b.w - 6, X - b.w / 2)); let y = Math.max(4, Math.min(H - b.h - 14, Y - b.h - 12));
      const hitBox = () => done.find(d => x < d.x + d.w + 4 && d.x < x + b.w + 4 && y < d.y + d.h + 12 && d.y < y + b.h + 12);
      let c = hitBox(); const up = c && c.y - b.h - 13 >= 4; for (let i = 0; c && i < 4; i++) { y = up ? c.y - b.h - 13 : c.y + c.h + 13; c = hitBox(); }
      done.push({ x, y, w: b.w, h: b.h });
      b.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; b.e.style.setProperty('--x', Math.max(16, Math.min(b.w - 20, X - x)).toFixed(0) + 'px');
    });
  }
  const hush = () => { later = null; Snd.shut(); talk.forEach(b => { b.o = null; b.e.hidden = true; }); };

  /* ----- 進行 ----- */
  let acc = 0, last = 0, rate = 1, shake = 0, endT = -1, drag = 0, holdT = 0, lead = 0;
  function handle(ev) {
    for (const e of ev) {
      if (e.t === 'lap') { Snd.say(e.o.c); pop(Lang.ja ? YOMI[e.o.c] : WORD[e.o.c], e.o); }
      else if (e.t === 'sale') { Bank.deposit(); Run.save(); Snd.cash(); pop('+' + yen(e.add), e.o, 30); const q = $('sale'); q.classList.remove('up'); void q.offsetWidth; q.classList.add('up'); $('live').textContent = msg('u_c') + ' ' + yen(Core.net(S)); }
      else if (e.t === 'cycle') { Snd.chime(); board(); $('live').textContent = msg('cyc') + ' ' + e.n + Lang.unit(1); }
      else if (e.t === 'hit') {
        const h = CH[e.h.c], k = CH[e.k.c], hg = e.h.st === 'gone', kg = e.k.st === 'gone';
        Snd.crash(hg || kg);
        // 砕けたら砕けた側が、どちらも無事ならぶつけた側が文句を言う。両方砕けたら順番に言う
        if (kg) ouch(e.k, e.h); if (hg && !kg) ouch(e.h); if (hg && kg) later = { o: e.h, t: .9 }; if (!hg && !kg) gripe(e.h, e.k); view.burst(e.h, e.vh, hg ? 24 : 5); view.burst(e.k, e.vt, kg ? 24 : 5); shake = calm ? 0 : hg || kg ? .35 : .15;
        hint(msg(hg && kg ? 'k1' : kg ? 'k2' : e.headOn ? 'k3' : 'k4', h, k) + (hg && !kg ? msg('k5', h) : ''), 2.2);
        $('live').textContent = note;
      }
      else if (e.t === 'stop') Snd.fx('stop');
      else if (e.t === 'fix') { Snd.fx('heal'); if (noteT <= .8) hint(msg('u_nf', WORD[2], CH[e.o.c]), 2.2); }
      else if (e.t === 'kick') { Snd.fx('boost'); if (noteT <= .8) hint(msg('u_nk', WORD[3]), 1.8); }
      else if (e.t === 'pass') { Snd.fx('pass'); if (noteT <= .8 || noteK === 'pass') hint(msg(e.back ? 'p2' : 'p1', WORD[e.a.c], WORD[e.b.c], rate10(Core.share(S))), 2.2, 'pass'); }
      else if (e.t === 'over') endT = Math.max(1.1, Snd.reactionLeft + .12);
    }
  }
  function power(kind) {
    if (Core.price(S, kind) > spendable()) return;
    const e = Core.use(S, kind); if (!e) return;
    Ahead.of = null; // 先に計算しておいた結果は、もう使えない
    Snd.fx(kind);
    Koma.show(kind === 'level' && Core.deny(S, 'level') === 'max' ? Lang.list('k_x')[0] : Koma.any({ boost: 'k_b', heal: 'k_h', level: 'k_l' }[kind]));
    S.rs.forEach(o => o.st !== 'gone' && pop('↑＋'[+(kind === 'heal')], o, -34)); Bank.deposit(); Run.save(); // 効いた文字すべてに印を出す
    hint(kind === 'level' ? msg('a_ul', S.lv[1], Lang.times(Core.GAIN[S.lv[1]])) : msg(kind === 'boost' ? 'u_nb' : 'u_nh'), 1.8); $('live').textContent = note;
  }
  $('pw').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled && !held) { power(b.dataset.p); ui(); } };
  function throwIt(v, lat) {
    if (!canLaunch()) return;
    const o = Core.launch(S, v, lat, -1); if (!o) return;
    Snd.fx('launch',o.c);
    noteT = 0; drag = 0; lead = .3; if (S.next > 3) board(); $('live').textContent = `${CH[o.c]} ${msg('run')}`; ui();
  }
  /* 盤面の大きさ。小さくすると、数字の欄と操作のボタンが下に広がる */
  let mini = false; try { mini = localStorage.getItem('pdca-mini') === '1'; } catch {}
  function place() {
    const b = document.body.classList, nums = !home && !spin && mini;
    b.toggle('mini', !home && mini); b.toggle('nums', nums);
    const low = innerHeight <= 560 && innerWidth >= 500; (nums ? $('at1') : stage).append($('hint'), $('goal')); (nums && !low ? $('at2') : stage).append($('tl')); // 横向きの低い画面では、早送りとスキップは盤面の下に置く
    $('sz').setAttribute('aria-pressed', mini); $('szt').textContent = msg(mini ? 'n_big' : 'n_small'); $('again').textContent = msg('again');
    told = 0; if (view) { fit(); if (!home && !spin) { goal(); ui(); numbers(1e9); told = 0; } }
  }
  // 「左へスワイプ」の合図。盤面の幅いっぱいに入る、いちばん大きな字にする
  const pen = document.createElement('canvas').getContext('2d');
  function goal() { const e = $('gt2'), t = msg('h_go'); e.textContent = t; pen.font = '400 100px ' + getComputedStyle(document.documentElement).getPropertyValue('--big'); e.style.fontSize = Math.min(mini ? 34 : Math.min(60, stage.clientHeight * .14), (mini ? $('at1').clientWidth - 116 : stage.clientWidth * .82) / pen.measureText(t).width * 100).toFixed(1) + 'px'; }
  $('sz').onclick = () => { mini = !mini; try { localStorage.setItem('pdca-mini', mini ? '1' : '0'); } catch {} place(); $('sz').blur(); };
  function reset(plus) {
    cancelInput(); Koma.hide(); lead = 0; Ahead.of = Ahead.end = null;
    stage.querySelectorAll('.pop').forEach(e => e.remove());
    Bank.deposit(true); hold('');
    Snd.room(home ? 'home' : 'play'); hush(); S = Object.assign(Core.make(), plus); place(); Snd.fresh(); endT = -1; acc = 0; rate = 1; noteT = 0; shake = 0; drag = 0; view.reset();
    $('ff').setAttribute('aria-pressed', 'false'); $('res').hidden = true; board(); ui();
  }
  // 音が出ないまま勝手に進まないように、止めて待つ。「続ける」に触れてもらえば、iPhoneでも音を出し直せる
  let held = false, kept = 0, talking = false; // talking＝社長や責任者と話している間。ゲームは止まる
  function hold(text) { held = !!text; $('hold').hidden = !held; if (held) { $('hm').innerHTML = phrase(text); cancelInput(); render(performance.now()); $('hb').focus({ preventScroll: true }); } }
  $('hb').onclick = () => { Snd.wake(); hold(''); $('hb').blur(); };
  function frame(t) {
    requestAnimationFrame(frame);
    if (held || document.hidden || !$('res').hidden || document.body.classList.contains('booting')) { last = t; return; }
    if (filming || talking) { last = t; return; } // 動画の画面では、3Dを描くのを休む
    const raw = t - last || 16, dt = Math.min(.05, raw / 1000); last = t;
    if (home) { render(t, dt, raw); return; }
    if (spin) { // 事業拡大
      if (Snd.lost()) return hold(msg('hold1'));
      Auto.tick(dt, t); Snd.play(Auto.hot() ? 3 : Auto.fast() ? 2 : 1, 0, false, Auto.phase()); render(t, dt, raw); return;
    }
    acc += dt * rate;
    while (acc >= Core.H) { acc -= Core.H; handle(Core.step(S)); }
    if (noteT > 0 && (noteT -= dt) <= 0) noteT = 0;
    if (endT > 0 && (endT -= dt) <= 0) result();
    lead = Math.max(0, lead - dt);
    slot.forEach((el, k) => {
      const o = S.rs[k];
      el.s.style.transform = 'scaleX(' + (o?.st === 'run' ? Math.min(1, Core.speed(o) / Core.VMAX) : 0) + ')';
    });
    if (S.rs.length && !S.over && !home) {
      Ahead.work();
      if (t - kept > 3000) { kept = t; Run.save(); }
      if (Snd.lost()) return hold(msg('hold1'));
      const m = S.rs.filter(o => o.st === 'run'); Snd.play(m.length, Math.max(0, ...m.map(Core.speed)), rate > 1); }
    moveTalk(dt); ui(); $('goal').classList.toggle('off', lead > 0 || pid !== null || holdT > 0);
    shake = mini ? 0 : Math.max(0, shake - dt); numbers(t);
    render(t, dt, raw);
  }

  /* ----- 操作：指を離す直前の速さを使う ----- */
  let pid = null, tr = [], owner = null;
  const canLaunch = () => !home && !spin && !held && !talking && !filming && !document.hidden && S.next < 4 && !S.over &&
    !document.body.classList.contains('booting');
  function cancelInput() {
    const id = pid, el = owner;
    pid = null; owner = null; drag = 0; holdT = 0; tr = [];
    if (id !== null && el?.hasPointerCapture?.(id)) el.releasePointerCapture(id);
  }
  const free = e => !e.target.closest('button,a,input,select,label,#res,#shop,#mv,#hold');
  // 2本指になったら最初の指の軌跡も捨てる。指を離したときに文字を流さない。
  const cancelSwipe = () => { if (pid !== null) cancelInput(); };
  addEventListener('gesturestart', cancelSwipe, true);
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && !e.isPrimary) return cancelSwipe();
    if (!e.target.closest('[data-sound]')) unlock();
    if (!canLaunch() || holdT || pid !== null || !free(e) || e.button > 0 || !e.isPrimary) return;
    owner = e.target;
    try { owner.setPointerCapture(e.pointerId); } catch {}
    pid = e.pointerId; tr = [[e.timeStamp, e.clientX, e.clientY]];
  });
  addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    tr.push([e.timeStamp, e.clientX, e.clientY]); if (tr.length > 40) tr.shift();
    drag = Math.max(-.16, Math.min(0, (e.clientX - tr[0][1]) / 900));
  });
  addEventListener('pointerup', e => {
    if (!e.target.closest('[data-sound]')) unlock();
    if (e.pointerId !== pid) return;
    pid = null; owner = null; drag = 0; if (!canLaunch()) return; tr.push([e.timeStamp, e.clientX, e.clientY]);
    const z = tr[tr.length - 1];
    let k = tr.findIndex(p => z[0] - p[0] <= 110); // 直前0.11秒ぶん。コマ落ち時も最低3点は見る
    if (z[0] - tr[tr.length - 2][0] < 110) k = Math.min(k, Math.max(0, tr.length - 4));
    const a = tr[k];
    const dx = z[1] - a[1], dy = z[2] - a[2], len = Math.hypot(dx, dy), sec = Math.max(.012, (z[0] - a[0]) / 1000);
    if (len < 12) return hint(msg('h3'));
    if (dx > len * .2) return hint(msg('h4'));
    if (dx > -len * .2) return hint(msg('h5'));
    const u = len / sec / Math.min(560, Math.max(320, stage.clientWidth)); // 1秒に画面何枚ぶん動いたか
    throwIt(u * 2.7, dy / len * u * .8);
  });
  for (const key of ['pointercancel','lostpointercapture']) {
    addEventListener(key, e => { if (e.pointerId === pid) cancelInput(); }, true);
  }
  addEventListener('pagehide', cancelInput);
  addEventListener('resize', cancelInput); addEventListener('resize', () => { if (filming && !$('mv').hidden) fitName(); });
  // キーボード：左の矢印キーを長く押すほど速い
  addEventListener('keydown', e => {
    if (!canLaunch() || pid !== null || e.code !== 'ArrowLeft') return;
    e.preventDefault(); Snd.wake(); if (!e.repeat && !holdT) holdT = performance.now();
  });
  addEventListener('keyup', e => {
    if (e.code !== 'ArrowLeft' || !holdT) return;
    const v = 4 + (performance.now() - holdT) / 1000 * 13; holdT = 0; throwIt(v, 0);
  });
  addEventListener('blur', cancelInput);
  const soundButtons = document.querySelectorAll('[data-sound]');
  function syncSound() {
    for (const b of soundButtons) {
      const waiting = b.id === 'homeSound' && !Snd.started;
      b.disabled = !Snd.supported;
      b.setAttribute('aria-pressed', Snd.on && !waiting);
      b.classList.toggle('waiting',waiting);
      if (b.id === 'snd' || b.id === 'endSound' || b.id === 'storySound') b.textContent = msg(Snd.on ? 'on' : 'off');
      else b.setAttribute('aria-label', msg('on'));
    }
  }
  function unlock() {
    if (filming) return;
    const first = !Snd.started;
    Snd.wake();
    if (first && Snd.started) syncSound();
  }
  for (const b of soundButtons) b.onclick = () => {
    if (b.id === 'homeSound' && !Snd.started) unlock();
    else Snd.toggle();
    syncSound();
  };
  // タッチ・キーボードの確定操作だけ鳴らす。スクロール中や録画中に混ぜない。
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled || b.hasAttribute('data-sound') || filming) return;
    unlock();
    if (b.closest('#vs,#pw,#ap,#pc,#ao') || ['sk','tapB','bk'].includes(b.id) || b.id.startsWith('b-') || b.dataset.u) return;
    const back = ['home','shopHome','toHome','mvHome','formatClose','settingsDone'];
    const confirm = ['go','again','retry','hb','ff'];
    Snd.fx(back.includes(b.id) ? 'back' : confirm.includes(b.id) ? 'confirm' : 'tap');
  });
  document.addEventListener('change', e => {
    if (!filming && e.target.matches('select')) { unlock(); Snd.fx('tap'); }
  });
  $('ff').onclick = e => {
    rate = rate === 1 ? 3 : 1; e.currentTarget.setAttribute('aria-pressed', rate > 1); };
  $('sk').onclick = () => { if (!Ahead.ready()) return; Ahead.take(); hush(); endT = -1; acc = 0; board(); ui(); result(); };
  $('again').onclick = () => { if (spin) Auto.restart(); else { Bank.deposit(true); Run.drop(); reset(); } $('again').blur(); };
  $('retry').onclick = () => { Run.drop(); reset(); $('retry').blur(); };
  // ホームの2つのボタンに、途中の記録があることを出す
  function resumes() { const d = Run.load(), a = Bank.auto(); $('gr').hidden = !d; if (d) $('gr').textContent = msg('m_rs', yen(Core.net(d.S))); const on = Auto.place(a); $('ga').hidden = !on; if (on) $('ga').textContent = msg('m_rs', on); }
  function show(h, plus, auto = false) { if (h && !home && !spin) { Bank.deposit(true); Run.save(0); } if (spin) Auto.close(); spin = auto; home = h; document.body.classList.toggle('auto', auto); document.body.classList.toggle('home', h); document.body.classList.remove('shop'); reset(plus); $('hint').hidden = h; if (h) resumes(); fit(); }
  /* ----- 会話 ----- 話している間は、ゲームを止める。返事は Story の台本しだい */
  async function scene(scene, ...a) { if (talking) return; talking = true; cancelInput(); Snd.room('story'); try { return await Story[scene](...a); } finally { talking = false; if (spin) Snd.room('play'); } }
  async function visit(enter, mark) { lines('p'); // 事業拡大のモードに入る前。はじめては社長が訪ねてくる。2回目からは、ひとこと
    if (talking) return; if (Bank.met() ? await scene('again') === undefined : !await scene('first')) return Snd.room('home'); enter(); mark(); lines('m');
  }
  // 会話の声は、使うときに読みこむ（p＝社長、m＝責任者）。読みこめなくても、文だけで進める
  const voiced = {}, lines = f => voiced[f] ||= new Promise((ok, ng) => { const s = document.createElement('script'); s.src = `data/talk-${f}.js`; s.onload = ok; s.onerror = () => { s.remove(); ng(); }; document.head.append(s); }).catch(() => { voiced[f] = null; });
  let word = 0;
  async function utter(key, delay) { const my = ++word, t = performance.now(); Snd.quiet(); if (!key) return; await lines(key[0] === 'P' ? 'p' : 'm'); const v = window.TALK?.[key]; if (v && my === word) Snd.talk(v[1], Math.max(0, delay - (performance.now() - t) / 1000)); }
  Story.init({ fx: k => Snd.fx(k === 'tap' ? 'knock' : k), good: () => Snd.chime(), speak: utter, seconds: key => window.TALK?.[key]?.[0] });
  /* ----- 画面の説明 ----- はじめてのモードでは、始める前に、説明が必要かを聞く。部品を上から順に赤い枠で囲んで説明する。「？」でもう一度見られる */
  const known = new Set(); try { (localStorage.getItem('pdca-guide2') || '').split(',').forEach(k => k && known.add(k)); } catch {}
  const TOUR = (() => {
    const s = (ids, key, ...a) => ({ on: ids.map($), text: msg(key, ...a) }), board = key => ({ ...s(['stage'], key), cut: [$('tl')] });
    const ends = () => s(['tl'], 'h_tl', msg('ff'), msg('sk')), help = () => [s(['hp'], 'h_re'), s(['sz'], 'h_sz')];
    return {
      play: () => [s(['home', 'snd', 'again'], 'h_top'), ...help(), board('h_bd'), s(['goal'], 'h_hint'), ends(), s(['sale'], 'h_sale'), s(['slots'], 'h_slot'), s(['pw'], 'h_pw')],
      auto: () => [s(['home', 'snd', 'again'], 'h_topa'), ...help(), board('h_ba'), s(['al'], 'h_al'), s(['ah'], 'h_ah'), s(['as'], 'h_as'), s(['ae'], 'h_ae'), s(['aj'], 'h_aj'), s(['tapB'], 'h_an'), s(['bk'], 'h_bk'), s(['ap'], 'h_ap'), s(['av'], 'h_av')],
      tap: () => [s(['tapB'], 'h_an'), s(['bk'], 'h_bk')],
      wear: () => [s(['ae'], 'h_w1'), { on: [$('ap').querySelector('[data-k=heal]')], text: msg('h_w2', msg('u_h')) }]
    };
  })();
  async function tour(name, again) { // again＝聞かずに、いつでも出す
    if (talking || Guide.on || !again && known.has(name)) return; talking = true; cancelInput(); if (!spin) ui(); render(performance.now()); Snd.room('story');
    try { await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))); if (again || await Guide.ask(msg('h_ask'), msg('h_yes'), msg('h_no'))) await Guide.open(TOUR[name], msg(name === 'wear' ? 'next' : again && name !== 'tap' ? 'hold' : 'go'), () => { fit(); render(performance.now()); }); }
    finally { talking = false; if (!home) Snd.room('play'); }
    known.add(name); try { localStorage.setItem('pdca-guide2', [...known].join()); } catch {}
  }
  $('hp').onclick = () => { $('hp').blur(); if (!held) tour(spin ? 'auto' : 'play', true); };
  /* ----- PDCAで事業拡大 ----- */
  /* ----- 上場の式典 ----- 開いたときに部品を読み込み、その間はゲームを止める */
  async function finale(stat, peek) { // peek＝「設定」の「エンディングを見る」から見返す
    if (filming) return; const fetch1 = src => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); ng(new Error(src)); }; document.head.append(s); });
    const leave = to => { Ending.close(); filming = false; if (peek) { Snd.room('home'); return $('settingsOpen').focus({ preventScroll: true }); } if (to) return show(true); reset(); fit(); board(); $('av').focus({ preventScroll: true }); };
    filming = true; $('eg').hidden = !!peek;
    try {
      if (!window.CERE) await fetch1('data/ending.js'); if (!window.HAND) await fetch1('data/hand.js'); if (!window.Ending) await fetch1('js/ending.js?v=13');
      $('eg').onclick = () => leave(false); $('eh').onclick = () => leave(true); await Ending.open({ stat, snd: Snd, game: lend }); if (!peek) { Bank.ended(stat); replay(); }
    } catch (e) { console.warn('ending', e); filming = false; $('end').hidden = true; if (peek) { $('toEnd').textContent = msg('m_err'); return $('qualitySettings').showModal(); } Snd.room('play'); $('am').textContent = msg('m_err'); }
  }
  const replay = () => { $('trials').hidden = !Bank.fin(); $('toEnd').textContent = msg('m_end'); };
  $('toEnd').onclick = () => { $('qualitySettings').close(); replay(); finale(Bank.fin(), true); };
  // はじめての人には全体の説明。前から遊んでいる人には、あとから加わったタップの説明だけ
  async function coach() { if (!known.has('auto')) { await tour('auto'); known.add('tap'); try { localStorage.setItem('pdca-guide2', [...known].join()); } catch {} } else if (!known.has('tap') && Auto.calm()) tour('tap', true); }
  Auto.init({ finale, load: () => Bank.auto(), store: (d, send) => Bank.setAuto(d, send), active: () => spin && !held && !filming && !talking, talk: scene, guide: k => tour(k, true), cycle: board,
    ask: () => Snd.fx('ask'), lap: c => Snd.say(c), cash: () => Snd.cash(), beat: (i, just) => Snd.fx(just ? 'just' : 'beat', i), slip: big => Snd.fx(big ? 'loss' : 'miss'), good: () => Snd.chime(), use: k => Snd.fx(k) });
  $('toAuto').onclick = () => visit(() => { show(false, undefined, true); Auto.open(); board(); $('toAuto').blur(); coach(); }, Auto.met);
  addEventListener('pagehide', () => { if (spin) Auto.close(); });
  $('go').onclick = () => { const d = Run.load(); show(false, d ? d.S : undefined); $('go').blur(); if (d) hint(msg('m_ba', msg('again')), 4); tour('play'); };
  $('home').onclick = $('toHome').onclick = () => show(true);
  $('vs').onclick = e => { const b = e.target.closest('button'); if (!b) return; Snd.wake(); Snd.pick(b.id.slice(2)); [...$('vs').children].forEach(x => x.setAttribute('aria-pressed', x === b)); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelInput(); Bank.deposit(true); Run.save(); if (spin) Auto.close(); } Snd.pause(document.hidden); });

  /* ----- ショップ ----- */
  const SW = ['#080808', '#5a5a5a', '#a6a6a6', '#ffffff', '#7a4a2b', '#c58a4a', '#f3d9b1', '#5b1a2e', '#d7263d', '#ff6b5e', '#ff8a1f', '#ffc400', '#fff06a', '#b7e34b', '#3fae49', '#0b6e4f', '#12b5a6', '#4fd0f0', '#1f7ae0', '#1b2f8a', '#5a3fd1', '#a24be0', '#f05cc0', '#ffb3d1'];
  const hsl = c => { const n = parseInt(c.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, a = Math.max(r, g, b), z = Math.min(r, g, b), d = a - z, l = (a + z) / 2; const h = !d ? 0 : a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0, l * 100].map(Math.round); };
  const hex = (h, s, l) => { s /= 100; l /= 100; const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  let openId = null, mix = [0, 0, 0];
  // 色えらびの部品（ショップと動画の両方で使う）。見本24色、つまみ3本、元の色
  const pal = (id, mix) => `<div class="sw">${SW.map(x => `<button data-c="${x}" style="background:${x}" aria-label="${x}"></button>`).join('')}</div>${[['hue', 360], ['sat', 100], ['lig', 100]].map(([t, x], i) => `<label>${msg(t)}<input id="${id}-${i}" type="range" min="0" max="${x}" value="${mix[i]}"></label>`).join('')}<button class="rs">${msg('orig')}</button>`;
  function shade(box, c, [h, s, l]) { // 選んでいる色を、見本とつまみに映す
    box.querySelectorAll('.sw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
    const g = [`linear-gradient(90deg,${[0, 60, 120, 180, 240, 300, 360].map(x => `hsl(${x} 90% 55%)`)})`, `linear-gradient(90deg,hsl(${h} 0% ${l}%),hsl(${h} 100% ${l}%))`, `linear-gradient(90deg,#000,hsl(${h} ${s}% 50%),#fff)`];
    box.querySelectorAll('input').forEach((e, i) => e.style.setProperty('--t', g[i]));
  }
  function shop() {
    const m = Bank.left(); cash('mn', 'mu', m);
    $('items').innerHTML = ITEMS.map(([id]) => {
      const own = Bank.has(id), c = Bank.col(id), on = own && openId === id;
      return `<li data-id="${id}"><div class="it"><i style="background:${c}"></i><span>${label(id)}</span><button id="b-${id}" ${own ? `aria-expanded="${on}"` : m < PRICE ? 'disabled' : ''}>${own ? msg(on ? 'close' : 'chg') : m < PRICE ? msg('more', yen(PRICE - m)) : msg('buy', yen(PRICE))}</button></div>` +
        (on ? `<div class="pal">${pal('h', mix)}</div>` : '') + '</li>';
    }).join(''); tone();
  }
  function tone() {
    if (!openId) return; const li = $('items').querySelector(`[data-id="${openId}"]`), c = Bank.col(openId); if (!li || !li.querySelector('.pal')) return;
    li.querySelector('i').style.background = c; shade(li, c, mix);
  }
  function choose(c) { mix = hsl(c); Bank.set(openId, c); mix.forEach((v, i) => $('h-' + i).value = v); tone(); }
  $('items').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const id = b.closest('li').dataset.id;
    if (b.dataset.c) return choose(b.dataset.c);
    if (b.className === 'rs') return choose(ITEMS.find(x => x[0] === id)[1]);
    if (!Bank.has(id)) { if (!Bank.buy(id)) return; Snd.wake(); Snd.cash(); openId = id; } else openId = openId === id ? null : id;
    if (openId) mix = hsl(Bank.col(openId)); shop();
    const n = $('b-' + id); n.focus({ preventScroll: true }); if (openId) n.closest('li').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  };
  $('items').oninput = e => { const i = +e.target.id.slice(2); mix[i] = +e.target.value; Bank.set(openId, hex(...mix)); tone(); };
  // 必須ファイルがそろってから選択肢を作る。
  const formats = [...Movie.levels, 'auto'];
  const outputQuality = () => quality.video === 'auto' ? Movie.autoQuality() : quality.video;
  const formatLabel = value => value === 'auto' ? msg('qAuto') + ' (' + Movie.autoQuality() + 'p)' : value + 'p';
  for (const value of formats) {
    const button = document.createElement('button');
    button.type = 'button'; button.value = value;
    $('formatList').append(button);
  }
  try {
    const saved = JSON.parse(localStorage.getItem(QUALITY_KEY));
    if ([...$('gameQuality').options].some(opt => opt.value === saved?.game)) quality.game = saved.game;
    // 旧版の「gif」は画質ではないので、読み込まずに初期値の720pを使う。
    if (formats.includes(saved?.video)) quality.video = saved.video;
  } catch {}
  function syncQuality() {
    $('gameQuality').value = quality.game;
    for (const id of ['videoQuality','exportQuality']) {
      $(id).value = quality.video;
      $(id).textContent = formatLabel(quality.video);
    }
    for (const button of $('formatList').children) {
      button.textContent = formatLabel(button.value);
      button.setAttribute('aria-pressed', button.value === quality.video);
    }
  }
  function setQuality(key, value) {
    quality[key] = value;
    syncQuality();
    try { localStorage.setItem(QUALITY_KEY, JSON.stringify(quality)); } catch {}
  }
  $('settingsOpen').onclick = () => { replay(); $('qualitySettings').showModal(); }; $('toHow').onclick = () => $('how').showModal();
  $('gameQuality').onchange = e => {
    setQuality('game', e.target.value);
    fit(); render(performance.now());
  };
  // どちらから開いても同じ順序で、先頭から表示する。
  $('videoQuality').onclick = $('exportQuality').onclick = () => {
    $('formats').showModal();
    $('formats').scrollTop = 0;
  };
  $('formats').onclick = e => {
    if (e.target !== $('formats')) return;
    const rect = e.target.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      $('formats').close();
  };
  $('formatList').onclick = e => {
    const button = e.target.closest('button');
    if (!button || !formats.includes(button.value)) return;
    setQuality('video', button.value);
    $('formats').close();
    if (filming && step > 1 && !busy && !film && !$('mv').hidden) stand();
  };
  $('formatList').onkeydown = e => {
    const list = $('formatList');
    const next = { ArrowUp:e.target.previousElementSibling, ArrowDown:e.target.nextElementSibling,
      Home:list.firstElementChild, End:list.lastElementChild }[e.key];
    if (next) { e.preventDefault(); next.focus(); }
  };
  let auto = Movie.autoQuality();
  addEventListener('resize', () => {
    if (auto === Movie.autoQuality()) return;
    auto = Movie.autoQuality();
    syncQuality();
    if (filming && step > 1 && !busy && !film && !$('mv').hidden && quality.video === 'auto') stand();
  });
  $('toShop').onclick = () => { Snd.room('shop'); openId = null; shop(); document.body.classList.add('shop'); $('items').scrollTop = 0; fit(); };
  $('shopHome').onclick = () => { Snd.room('home'); document.body.classList.remove('shop'); fit(); };
  Bank.onpaint(() => { view.paint(); if (document.body.classList.contains('shop')) cash('mn', 'mu', Bank.left()); });

  /* ----- 動画をつくる ----- */
  let step = 1; // 動画の画面の段。1：一覧、2：文字、3：色、4：プレビュー
  let filming = false, job = 0, film = null, shape = 'wide', turned = false, saver = null, busy = false;
  const say = t => { $('mt').innerHTML = t ? phrase(t) : ''; };
  const colors = () => ({ own: { word: inks.f, edge: inks.r }, word: inks.f.map(c => c || BASE.f), shade: CH.map((_, i) => Bank.col('s' + i)), side: inks.e, course: Bank.col('course'), rimB: Bank.col('rimB'), rimW: Bank.col('rimW'), edge: inks.r.map(c => c || BASE.r), text });
  // 動画の文字・側面・ふちの色。ショップとは別に持ち、買わなくても変えられる。
  // '' は選んでいない印。基本の動画では BASE の色（側面は影と同じ色）、1〜50 では案ごとの色になる
  const BASE = { f: '#080808', r: '#ffffff' }, T0 = { f: '', e: '', r: '' }, inks = {}; let tw = -1, tk = 'f', tmix = [0, 0, 0], soon = 0;
  try {
    const d = JSON.parse(localStorage.getItem('pdca-movie')) || {}, r0 = localStorage.getItem('pdca-edge') === 'black' ? '#080808' : '';
    for (const k in T0) inks[k] = CH.map((_, i) => { let c = d[k] && d[k][i]; if (d.v !== 2 && c && c === BASE[k]) c = ''; /* 前の版は、選んでいない色も書きこんでいた */ return typeof c === 'string' && /^(#[0-9a-f]{6})?$/i.test(c) ? c : k === 'r' ? r0 : T0[k]; });
  } catch (e) { for (const k in T0) inks[k] = CH.map(() => T0[k]); }
  const tcol = k => { const i = Math.max(0, tw); return inks[k][i] || (design ? k === 'f' ? demo?.colors[i] || BASE.f : Ideas.kit.INK : BASE[k] || Bank.col('s' + i)); };
  function dye(c) { // 選んだ文字（全部なら4つとも）の色を変えて、見本を描き直す
    CH.forEach((_, i) => { if (tw < 0 || tw === i) inks[tk][i] = c; }); try { localStorage.setItem('pdca-movie', JSON.stringify({ v: 2, ...inks })); } catch (e) {}
    tshow(); if (!soon) soon = requestAnimationFrame(() => { soon = 0; if (filming && !busy && !film) { look(); tshow(); } });
  }
  function tshow() {
    [...$('tw').children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.w === tw));
    [...$('tk').children].forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === tk); b.querySelector('i').style.background = tcol(b.dataset.k); });
    shade($('tc'), tcol(tk), tmix);
  }
  function tset() { tmix = hsl(tcol(tk)); tmix.forEach((v, i) => $('t-' + i).value = v); tshow(); }
  $('tw').onclick = e => { const b = e.target.closest('button'); if (b) { tw = +b.dataset.w; tset(); } };
  $('tk').onclick = e => { const b = e.target.closest('button'); if (b) { tk = b.dataset.k; tset(); } };
  $('tc').onclick = e => { const b = e.target.closest('button'); if (b) { dye(b.dataset.c || T0[tk]); if (!b.dataset.c && demo) look(); tset(); } };
  $('tc').oninput = e => { tmix[+e.target.id.slice(2)] = +e.target.value; dye(hex(...tmix)); };
  /* 構成。0 は基本の動画、1〜50 は js/ideas.js〜ideas5.js。選んだものは、次に開いたときも残す */
  let design = 0, demo = null, demoRaf = 0, demoFrom = 0, demoAt = 0, still = false, demoGap = 33;
  try { const n = +localStorage.getItem('pdca-design'); if (Number.isInteger(n) && n >= 0 && n <= Ideas.LIST.length) design = n; } catch (e) {}
  const running = () => demo && !still && filming && !busy && !film && !document.hidden;
  const kick = () => { if (running() && !demoRaf) demoRaf = requestAnimationFrame(roll); };
  function rest() { hush4(); cancelAnimationFrame(demoRaf); demoRaf = 0; if (demo) demo.clear(); demo = null; } // 見本を片づける
  function roll(ts) { // 見本を動かす。描くのに時間がかかる端末では、間隔を広げる
    demoRaf = 0; if (!running()) return; demoRaf = requestAnimationFrame(roll); if (ts - demoAt < demoGap - 4) return;
    demoAt = ts; const t = performance.now(); if (demoSound && demoSound.live()) demoFrom = t - demoSound.at() * 1000; /* 音が鳴っている間は、音の時計に合わせる */ demo.draw((t - demoFrom) / 1000 % demo.len); demoGap = Math.max(33, Math.min(200, demoGap * .8 + (performance.now() - t) * 2 * .2));
  }
  function look() { // 作る前の見本。文字と色を選ぶ間だけ、基本の動画は完成の1枚にする
    if (!design && step < 4) { rest(); return Movie.still($('mcv'), shape, colors(), outputQuality()); }
    const old = demo; demo = Movie.live($('mcv'), { design, shape, col: colors(), voice: bgm?.voice }, outputQuality()); if (old) old.clear();
    demo.draw(((still ? demoAt : performance.now()) - demoFrom) / 1000 % demo.len); kick();
  }
  function plans() { // 選ぶ欄
    const one = i => `<option value="${i}">${i ? i + '. ' : ''}${msg('d' + i)}</option>`; let s = one(0); // 10個ずつ見出しで分ける
    for (let i = 1; i <= Ideas.LIST.length; i += 10) s += `<optgroup label="${msg('g' + (i + 9) / 10)}">${Array.from({ length: 10 }, (_, j) => one(i + j)).join('')}</optgroup>`; $('ds').innerHTML = s; $('ds').value = design; fitName(); pausing();
  }
  const ruler = document.createElement('canvas').getContext('2d');
  function fitName() { // 長い名前は、欄に収まるまで字を小さくする（11pxより小さくはせず、残りは「…」）
    const e = $('ds'); e.style.fontSize = ''; const c = getComputedStyle(e), room = e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - 4, size = parseFloat(c.fontSize); if (room <= 0) return;
    ruler.font = `${c.fontWeight} ${size}px ${c.fontFamily}`; const w = ruler.measureText(e.options[e.selectedIndex].text).width; if (w > room) e.style.fontSize = Math.max(11, Math.floor(size * room / w * 10) / 10) + 'px';
  }
  function pausing() { $('da').hidden = step < 4 || busy || !!film; $('dp').hidden = step > 1 && !design && step < 4 || busy || !!film; $('dp').setAttribute('aria-pressed', still); $('dp').setAttribute('aria-label', msg(still ? 'dplay' : 'dstop')); }
  function freeze(on) { const t = performance.now(); if (on === still) return; if (on) demoAt = t; else demoFrom += t - demoAt; still = on; Gallery.freeze(on); pausing(); kick(); if (on) hush4(); else tune4(); }
  function pickPlan(n) {
    if (film) return; const all = Ideas.LIST.length + 1; design = (n + all) % all; try { localStorage.setItem('pdca-design', design); } catch (e) {}
    $('ds').value = design; fitName(); hush4(); begin(); if (!turned) facing(design ? 'tall' : 'wide'); if (step > 1) stand();
  }
  // 見本を頭から流す。止めてあるときは止めたまま、文字が読める場面を見せる
  function begin() { const t = performance.now(); if (still) demoAt = t; demoFrom = still ? t - (design ? 600 : 7700) : t; }
  /* プレビューの音。作る動画と同じ音を、絵に合わせてくり返す。1本分だけ持ち、離れるときに手放す */
  let demoSound = null, bgm = null, mixing = 0;
  function hush4() { mixing++; if (demoSound) demoSound.stop(); demoSound = null; }
  async function tune4() {
    if (step !== 4 || !running() || !Snd.on || !Snd.supported || demoSound) return; const my = ++mixing, n = design, who = Snd.who;
    try {
      if (!bgm || bgm.n !== n || bgm.who !== who) {
        const voice = bgm && bgm.who === who ? bgm.voice : await Snd.cycle(); if (my !== mixing) return;
        const buf = await Movie.soundtrack({ design: n, OAC: Tune.OAC, voice }); if (my !== mixing) return; bgm = { n, who, voice, buf }; if (!n) look(); // 基本の動画は、声の長さで波の始まりが変わる
      }
      if (running()) demoSound = Snd.loop(bgm.buf, (performance.now() - demoFrom) / 1000 % demo.len);
    } catch (e) { console.warn('preview sound', e); }
  }
  function facing(v) { shape = v; for (const b of $('shape').children) b.setAttribute('aria-pressed', b.id === 's-' + v); }
  $('ds').onchange = e => pickPlan(+e.target.value); $('ds').addEventListener('pointerdown', () => { $('ds').style.fontSize = ''; }); $('ds').addEventListener('blur', fitName); /* 小さい字の欄を押すと画面が拡大される端末があるので、押している間は元の大きさ */ $('dl').onclick = () => pickPlan(design - 1); $('dr').onclick = () => pickPlan(design + 1); $('dp').onclick = () => freeze(!still);
  document.addEventListener('visibilitychange', () => { kick(); if (document.hidden) hush4(); else tune4(); });
  // 使い終わったら、動画・絵・音を全部手放して軽くする（貯金と買った色は消さない）
  function purge() {
    job++; const v = $('mvd'), c = $('mcv'); v.pause(); v.removeAttribute('src'); v.removeAttribute('poster'); v.load(); v.hidden = true;
    $('gifPreview').hidden = true; $('gifPreview').removeAttribute('src');
    if (film) URL.revokeObjectURL(film.url); film = null; rest(); bgm = null; c.width = c.height = 0; Snd.tidy(); view.release?.();
  }
  function exportControls(editing) {
    for (const id of ['dz','exportRow','shape','makeActions']) $(id).hidden = !editing;
    $('mp').hidden = editing || !!film;
    $('after').hidden = !film;
  }
  function enableExport() {
    const video = Snd.supported && !!Movie.kind(outputQuality());
    $('mk').disabled = busy || !video;
    $('mkGif').disabled = busy;
    return video;
  }
  function stand(text) {
    exportControls(true);
    $('mb').style.transform = ''; $('mcv').hidden = false;
    look(); pausing(); tune4();
    $('videoHint').textContent = msg('m3', design ? Ideas.LEN : 11);
    const video = enableExport();
    say(text || (video ? '' : msg('m1')));
  }
  function deadline(task, ms) {
    let timeout;
    const limit = new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Movie preparation timeout')), ms); });
    return Promise.race([task,limit]).finally(() => clearTimeout(timeout));
  }
  async function make(gif) {
    if (busy || !filming || step !== 4 || film) return;
    const me = ++job, output = outputQuality();
    let ac, cancelled = false;
    busy = true;
    const onHide = () => { if (document.hidden) cancelled = true; };
    document.addEventListener('visibilitychange', onHide);
    const params = {
      canvas:$('mcv'), quality:output, design, shape, col:colors(),
      tick:p => { if (job === me) $('mb').style.transform = 'scaleX(' + p + ')'; },
      alive:() => job === me && !document.hidden && !cancelled
    };
    rest(); bgm = null; pausing();
    $('mk').disabled = $('mkGif').disabled = true;
    exportControls(false);
    say(msg(gif ? 'gifBusy' : 'm4'));
    try {
      let result;
      if (gif) {
        result = await Movie.gif(params);
      } else {
        const A = window.AudioContext || window.webkitAudioContext;
        ac = new A();
        await deadline(ac.resume(), 5000);
        const voice = await deadline(Snd.cycle(), 8000);
        if (job !== me) return;
        if (!params.alive()) return stand(msg('m5'));
        if (!voice) throw new Error('Could not prepare the selected voice');
        result = await Movie.record({...params, ac, OAC:Tune.OAC, voice, speak:Snd.on});
      }
      if (job !== me) return;
      if (!result || !params.alive()) return stand(msg('m5'));
      const preview = $(gif ? 'gifPreview' : 'mvd');
      if (!gif) preview.poster = $('mcv').toDataURL('image/jpeg', .8);
      film = {...result, url:URL.createObjectURL(result.blob)};
      preview.src = film.url; preview.hidden = false;
      $('mcv').hidden = true; $('mcv').width = $('mcv').height = 0;
      exportControls(false); $('sv2').disabled = false; const shared = sharing(film);
      $('sv2').innerHTML = msg(shared ? 'share' : gif ? 'gifMake' : 'videoMake');
      if (shared) say(gif ? msg('gifReady', (film.blob.size/1e6).toFixed(2)) : msg(film.ext === 'mp4' ? 'm6' : 'm7'));
      else { save(film); say(msg('m14')); } // パソコンでは、できたらそのまま保存する
    } catch (e) {
      console.error(e);
      if (job === me) stand(msg(gif ? 'gifError' : 'm8'));
    } finally {
      document.removeEventListener('visibilitychange', onHide);
      busy = false; ac?.close().catch(() => {});
      if (filming && !film) {
        if (job !== me) { if (step > 1) stand(); }
        else { enableExport(); pausing(); kick(); tune4(); }
      }
    }
  }
  // 端末の共有画面を開く。ページから直接開けなければ、claude の保存を使う（iPhoneアプリでは、これが共有画面になる）
  let direct = true;
  const nameOf = f => `pdca-cycle.${f.ext}`;
  // スマホでは、共有画面から写真に入れられる。開けるのはボタンを押した直後だけなので、できあがってからもう一度押してもらう
  function sharing(f) {
    if (window.claude && window.claude.use) return true;
    try { return matchMedia('(pointer:coarse)').matches && !!navigator.canShare?.({ files: [new File([f.blob], nameOf(f), { type: f.blob.type })] }); } catch (e) { return false; }
  }
  function save(f) { const a = document.createElement('a'); a.href = f.url; a.download = nameOf(f); a.click(); }
  async function send(f, name) {
    if (direct && navigator.share && sharing(f)) {
      const file = new File([f.blob], name, { type: f.blob.type });
      let can = false; try { can = navigator.canShare({ files: [file] }); } catch (e) {}
      if (can) try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') throw { code: 'declined' }; direct = false; }
    }
    if (window.claude && window.claude.use) { if (!saver) throw { code: 'unavailable' }; await saver.save({ filename: name, data: f.blob }); }
    else save(f);
  }
  async function keep() {
    if (!film) return; const f = film; $('sv2').disabled = true; let m;
    try { const s = sharing(f); await send(f, nameOf(f)); m = msg(s ? 'm9' : 'm14'); }
    catch (e) {
      const c = e && e.code;
      m = msg(c === 'declined' ? (f.ext === 'gif' ? 'gifCancel' : 'm10') : c === 'rate_limited' ? 'm11' : c === 'host_unavailable' ? 'm12' : 'm13');
    }
    if (film === f) { $('sv2').disabled = false; say(m); } // 共有の画面を閉じてしまってもやり直せるように、動画はホームへ戻るまで残す
  }
  // 単語えらび。選ぶ画面は端末のもの（<select>）をそのまま使う。選んだ単語は、次に開いたときも残す
  const HOME = [['plan', '計画する'], ['do', '行う・実行する'], ['check', '確認する・点検する'], ['action', '実行する・対処する']], big = w => w[0].toUpperCase() + w.slice(1), text = ['Plan', 'Do', 'Check', 'Action'];
  const LIST8 = l => [...new Set(CH.flatMap(c => (l[c] || []).map(g => g[0])))]; // 分類の名前を、出てくる順に並べたもの
  let means = null; // 選んだ言語での意味 { 単語: 意味 }。日本語は words.js のもの、英語は意味なし
  async function learn() {
    const l = Lang.now, a = await Lang.means(); if (l !== Lang.now || !a || !window.PDCA_WORDS) return;
    means = {}; let i = 0; for (const c of CH) for (const g of PDCA_WORDS[c]) for (const x of g[1]) means[x[0]] = a[i++]; means.l = l;
    if (filming && step === 2) choose4();
  }
  const mean = ([w, m]) => Lang.ja ? m : means && means.l === Lang.now && means[w] || '';
  function choose4() {
    const list = window.PDCA_WORDS || {}, G = LIST8(list);
    let kept = [...$('wl').querySelectorAll('select')].map(el => el.value);
    if (!kept.length) try { kept = JSON.parse(localStorage.getItem('pdca-words')) || []; } catch (e) {}
    $('wl').innerHTML = CH.map((c, i) => {
      const opt = x => `<option value="${x[0]}">${big(x[0])}${mean(x) && '　' + mean(x)}</option>`;
      return `<label><b>${c}</b><select id="w-${i}" aria-label="${c}: ${msg('pickw')}">${opt(HOME[i])}${(list[c] || []).map(([g, ws]) => `<optgroup label="${msg('gc' + G.indexOf(g))}">${ws.filter(x => x[0] !== HOME[i][0]).map(opt).join('')}</optgroup>`).join('')}</select></label>`;
    }).join('');
    CH.forEach((_, i) => { const e = $('w-' + i); if (typeof kept[i] === 'string') e.value = kept[i]; if (e.selectedIndex < 0) e.selectedIndex = 0; text[i] = big(e.value); });
  }
  $('wl').onchange = () => { CH.forEach((_, i) => { text[i] = big($('w-' + i).value); }); try { localStorage.setItem('pdca-words', JSON.stringify(CH.map((_, i) => $('w-' + i).value))); } catch (e) {} stand(); };
  // 段を移る。一覧では見本の絵を、ほかの段では一覧の絵を手放す
  function go(n, back) {
    purge(); step = n; $('mv').dataset.step = n; $('mvTitle').textContent = msg(['mv1', 'pickw', 'pickc', 'mv4'][n - 1]); $('mvAt').textContent = n + '/4';
    if (n === 1) { pausing(); Gallery.open({ col: colors(), now: design, name: i => msg('d' + i), head: i => msg('g' + (i + 1)), jump: back, pick: i => { pickPlan(i); go(2); } }); }
    else { Gallery.close(); if (n === 2) choose4(); if (n === 3) { tset(); $('tp').scrollTop = 0; } begin(); stand(); fitName(); if (n === 3) tshow(); }
    $('mvTitle').focus({ preventScroll: true });
  }
  $('nx').onclick = () => go(3); $('nx2').onclick = () => go(4);
  $('mvBack').onclick = () => go(step - 1, true);
  $('da').addEventListener('click', () => { if (Snd.on) { Snd.wake(); tune4(); } else hush4(); });
  $('toMovie').onclick = () => { filming = true; if (!turned) facing(design ? 'tall' : 'wide'); Snd.tidy(); plans(); choose4(); learn(); $('mv').hidden = false; go(1); document.fonts?.load(`400 90px "Dela Gothic One"`, 'PlanDoCheckActionPDCA').then(() => { if (filming && step > 1 && !busy && !film) stand(); }, () => {}); };
  $('mvHome').onclick = () => { purge(); Gallery.close(); filming = false; $('mv').hidden = true; Snd.room('home'); };
  $('shape').onclick = e => { const b = e.target.closest('button'); if (!b) return; turned = true; facing(b.id.slice(2)); stand(); };
  $('mk').onclick = () => make(false);
  $('mkGif').onclick = () => make(true);
  $('sv2').onclick = keep; $('rm').onclick = () => { purge(); stand(); };
  if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { saver = d; }, () => {});
  Bank.cloud().catch(e => console.warn('save', e));

  /* ----- 言語：選び直したら、その場で作っている文をすべて作り直す ----- */
  function title() { // 題名が画面の幅に入りきらない言語では、入る大きさまで縮める
    const h = document.querySelector('h1'); h.style.fontSize = '';
    if (!h.clientWidth) return;
    // 低い画面で2つの語が同じ行に並ぶ場合、行全体の幅も確認する。
    const r = document.createRange();
    const w = Math.max(h.scrollWidth, ...[...h.children].map(e => {
      r.selectNodeContents(e); return r.getBoundingClientRect().width;
    }));
    if (w > h.clientWidth) h.style.fontSize = Math.floor(parseFloat(getComputedStyle(h).fontSize) * (h.clientWidth-2) / w) + 'px';
  }
  function relang() {
    syncQuality(); resumes();
    syncSound(); $('ru').textContent = Lang.unit(1); slot.forEach(e => e.u.textContent = Lang.ja ? '周' : '');
    $('vs').innerHTML = VS.map(([w, l]) => `<button id="v-${w}" aria-pressed="${w === Snd.who}">${msg(l)}</button>`).join('');
    $('tc').innerHTML = pal('t', tmix); cash('sv', 'su', shown); $('pw').setAttribute('aria-label', msg('u_c')); cash('mn', 'mu', Bank.left()); view.canvas.setAttribute('aria-label', document.title);
    noteT = 0; board(); place(); ui(); title();
    const big = getComputedStyle(document.documentElement).getPropertyValue('--big'), l = Lang.now; // 見出しの書体は後から届くので、届いたら描き直す
    document.fonts?.load(`400 64px ${big}`, msg('cyc2') + document.title + '0123456789').then(() => { if (l === Lang.now) { goal(); board(); title(); fit(); if (held || document.body.classList.contains('booting')) render(performance.now()); } }, () => {});
  }
  $('ls').innerHTML = Lang.LIST.map(([k, n]) => `<option value="${k}" lang="${k}">${n}</option>`).join(''); $('ls').value = Lang.now;
  $('ls').onchange = e => { Lang.set(e.target.value); relang(); fit(); e.target.blur(); };
  addEventListener('resize', () => { title(); if (!home) place(); });

  if (S.rs.length) {
    home = false; Snd.room('play');
    document.body.classList.remove('home');
    $('hint').hidden = false;
  }
  setup(); place();
  const ro = new ResizeObserver(() => { fit(); if (held || talking || document.body.classList.contains('booting')) render(performance.now()); });
  ro.observe(stage);
  relang();
  if (!Snd.supported) {
    $('snd').disabled = true;
    $('vs').hidden = true; $('vl').hidden = true;
  }
  render(performance.now());
  if (S.over) result();
  else if (!home) hold(msg('hold2'));
  requestAnimationFrame(frame);
}

window.startPDCA = async (report, active) => {
  // 追加の書体を待つ間も端末の標準書体でコース・進捗を表示できる。
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap';
  document.head.append(link);
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ S }));
  const data = hot?.ready ? await new Promise(ok => hot.ready(ok)) : hot?.data;
  const saved = validRun(data?.S) ? { S: data.S, on: true, age: 0 } : Run.load();
  if (saved && saved.on && saved.age < 1800) S = saved.S; // 遊んでいる途中で読み直された。時間がたっていれば、ホームから選んでもらう
  await Snd.prepare(report);
  if (active()) startGame();
};
}

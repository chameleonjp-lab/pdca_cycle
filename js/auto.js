/* ===== PDCAで事業拡大（4文字が自動で回り続ける） =====
   4文字は最初から同じ速さで回り続け、砕けない。スワイプはしない。3つのボタンは、いつも4文字まとめて効く。
   お金は万円。Rule は画面に依存しない計算、Auto は画面と記録 */
const Rule = (() => {
  const PJ = ['A', 'B', 'C', 'D', 'E', 'F']
    .map((k, i) => ({ k, get name() { return Lang.list('c_pj')[i]; }, unit: 10 ** i, goal: 3000 * 10 ** i, fund: i && 2700 * 10 ** (i - 1) }));
  const LAP = 7, SALE = 100;               // ふつうの1周の秒数、Doが1周したときの売上（事業の倍率を掛ける）
  const FAST = { rate: 2, sec: 15 };       // 加速の倍率と続く秒数
  const WEAR = 5, RUB = 7, WORST = 70, SLOW = 3; // 3サイクルで進む摩耗（%）、加速中の摩耗、その上限、何サイクルぶんか。摩耗のぶんだけ売上が減る
  const GAIN = [1, 1.5, 2, 2.5, 3, 3.5], UP = [200, 400, 800, 1600, 3200]; // レベルごとの売上の倍率と、上げる料金
  const EVERY = 5, OLD = 3, LIST = 1e9;            // 前の事業から自動で入る間隔（秒）、レベルの記録がない前の版の事業を、いくつとして数えるか、上場の条件（10兆円）
  /* 出来事：しばらくごとに1つ起こる。選ばなければ、時間切れで無料のほうになる。前の事業の出来事も、あとの事業で起こる
     ad＝広告、foe＝競合、season＝繁忙期・閑散期、rail＝柵、press＝取材、wind＝風。cost は選択肢ごとの費用（レベルの倍率と事業の倍率を掛ける） */
  const EV = ['ad', 'foe', 'season', 'rail', 'press', 'wind'], ASK = 20, RUN = 24, GAP = 18, GUST = 8, SURE = .65;
  const COST = { ad: [0, 100, 100], foe: [0, 40], season: [0, 0], rail: [0, 25], press: [0, 100], wind: [0, 60] };
  const NONE = { ad: 0, foe: 1, rail: 1, press: 0 }; // 選ぶと、何も起こらずすぐ終わるもの
  const on = (d, k) => !!d.ev && d.ev.s === 1 && d.ev.k === k, gust = d => on(d, 'wind') ? Math.floor((RUN + 2 - d.ev.t) / GUST) % 2 ? -1 : 1 : 0;
  const mult = d => { // 出来事による売上の倍率
    const e = d.ev; if (!e || e.s !== 1) return 1;
    return e.k === 'ad' ? e.pick ? e.pick - 1 === e.hot ? 1.5 : .7 : 1 : e.k === 'foe' ? e.pick ? 1 : d.fast > 0 ? 1.15 : .6 : e.k === 'season' ? e.hot ? e.pick ? 1.6 : 1.2 : e.pick ? .5 : .8
      : e.k === 'rail' ? e.pick ? 1 : 1.3 : e.k === 'press' ? e.pick ? d.wear <= CLEAN ? 1.4 : .5 : 1 : 1;
  };
  const CLEAN = 15;                        // 取材中、摩耗がこれ以下なら評判が上がる
  const rub = d => { // SLOWサイクルで進む摩耗。マイナスなら、1サイクルごとに直っていく
    const v = d.fast > 0 ? RUB : WEAR; return on(d, 'season') && d.ev.pick ? d.ev.hot ? v * 2 : -12 : on(d, 'rail') && !d.ev.pick ? v + (d.fast > 0 ? 11 : 2) : v;
  };
  const pace = d => (d.fast > 0 ? FAST.rate : 1) * (gust(d) > 0 ? 1.4 : gust(d) < 0 ? d.ev.pick ? 1 : .6 : 1);
  const fee = (d, i) => d.ev ? Math.round(COST[d.ev.k][i] * GAIN[d.lv] * PJ[d.n].unit) : 0;
  function begin(d, rnd) { // 新しい事業では、新しく加わった出来事を最初に起こす
    const last = d.last, bag = EV.slice(0, d.n + 1).filter(k => k !== last || !d.n), k = d.seen ? bag[Math.min(bag.length - 1, Math.floor(rnd() * bag.length))] : EV[d.n];
    let v = 0; const hot = rnd() < .5 ? 0 : 1; for (let i = 0; i < 5; i++) v += (rnd() < SURE ? hot : 1 - hot) ? 1 : 0; // v＝5件の声のうち、2つめの客の数
    d.ev = { k, s: 0, t: ASK, pick: 0, hot, v }; d.seen++; d.last = k;
  }
  function pick(d, i) { const e = d.ev; if (!e || e.s || !(i in COST[e.k])) return false; const c = fee(d, i); if (d.cash < c) return false; d.cash -= c; e.pick = i; e.s = 1; e.t = NONE[e.k] === i ? .01 : e.k === 'wind' ? RUN + 2 : RUN; return true; }
  // 結末で見せる、上場までの記録。time＝回していた秒数、all＝全事業のサイクル、bold / asks＝強気に出た数 / 判断した数
  const mark = d => ({ time: Math.floor(d.time), cyc: d.all, bold: d.bold, asks: d.asks, part: d.part });
  function judge(d) { const e = d.ev; if (!['ad', 'rail', 'press'].includes(e.k) && !(e.k === 'season' && e.hot)) return; d.asks++; if (e.k === 'rail' ? !e.pick : e.pick) d.bold++; }
  const fill = d => Object.assign(d, { ev: d.ev || null, gap: d.gap ?? 8, seen: d.seen || 0, last: d.last || '',
    part: d.part ?? +(d.time === undefined && !!(d.cyc || d.n)), time: d.time ?? 0, all: d.all ?? d.cyc, bold: d.bold || 0, asks: d.asks || 0, rest: d.rest || 0, past: d.past || Array(d.n).fill(OLD), end: d.end || (d.clear ? mark({ time: 0, all: d.cyc, bold: 0, asks: 0, part: 1, ...d }) : null) }); // 出来事や結末がなかったころの記録。part＝途中から数え始めた
  const make = () => fill({ rev: 1, cash: 0, n: 0, sum: 0, lv: 0, wear: 0, cyc: 0, fast: 0, at: 0, sec: 0, clear: 0 });
  const income = d => PJ.slice(0, d.n).reduce((a, p, i) => a + SALE * GAIN[d.past[i]] * p.unit, 0); // 前の事業1つにつき、上げたレベルで、摩耗がないときのDo1周ぶん
  const full = d => SALE * GAIN[d.lv] * PJ[d.n].unit, sale = d => Math.round(full(d) * (100 - d.wear) / 100 * mult(d));
  const price = (d, k) => Math.round((k === 'boost' ? .9 * GAIN[d.lv] * (100 - d.wear) : k === 'heal' ? (50 + 2 * d.wear) * GAIN[d.lv] : UP[d.lv] || 0) * PJ[d.n].unit);
  const deny = (d, k) => k === 'level' && d.lv >= UP.length ? 'max' : k === 'boost' && d.fast > 0 ? 'busy' : k === 'heal' && !d.wear ? 'fine' : d.cash < price(d, k) ? 'money' : '';
  function use(d, k) {
    if (deny(d, k)) return 0; const v = price(d, k); d.cash -= v;
    if (k === 'boost') d.fast = FAST.sec; if (k === 'heal') d.wear = d.rest = 0; if (k === 'level') d.lv++; return v;
  }
  const ready = d => d.sum >= PJ[d.n].goal, next = d => PJ[d.n + 1];
  function invest(d) { const p = next(d); if (!p || !ready(d) || d.cash < p.fund) return false; d.cash -= p.fund; d.past.push(d.lv); Object.assign(d, { rest: 0, n: d.n + 1, sum: 0, lv: 0, wear: 0, cyc: 0, fast: 0, ev: null, gap: 8, seen: 0 }); return true; }
  function wear(d) { let v = rub(d); if (v > 0) { d.rest += v; v = Math.floor(d.rest / SLOW); d.rest -= v * SLOW; } d.wear = Math.max(0, Math.min(WORST, d.wear + v)); } // 端数は次のサイクルに回す
  // at＝Pが進んだ周の数。D・C・Aは4分の1周ずつ後ろにいる。出発線を通った文字を順に返す
  function tick(d, dt, rnd = Math.random) {
    const ev = [], was = d.at, had = ready(d), before = d.clear; d.time += dt; d.at += dt / LAP * pace(d); if (d.fast > 0) d.fast = Math.max(0, d.fast - dt);
    for (let c = 0; c < 4; c++) if (d.at >= 1 + c / 4 && Math.floor(d.at - c / 4) > Math.floor(was - c / 4)) {
      const e = { t: 'lap', c }; ev.push(e);
      if (c === 1) { e.add = sale(d); d.cash += e.add; d.sum += e.add; }
      if (c === 3) { d.cyc++; d.all++; wear(d); ev.push({ t: 'cycle' }); }
    }
    if (!d.ev) { if ((d.gap -= dt) <= 0) { begin(d, rnd); ev.push({ t: 'ask' }); } }
    else { const g = gust(d); d.ev.t -= dt; if (d.ev.t > 0) { if (g !== gust(d)) ev.push({ t: 'gust', g: gust(d) }); } else if (!d.ev.s) { pick(d, 0); ev.push({ t: 'auto-pick' }); } else { ev.push({ t: 'done', k: d.ev.k }); d.ev = null; d.gap = GAP; } }
    if (d.n && (d.sec += dt) >= EVERY) { d.sec %= EVERY; const v = income(d); d.cash += v; ev.push({ t: 'auto', add: v }); }
    if (!had && ready(d)) ev.push({ t: 'ready' });
    if (d.cash >= LIST) d.clear = 1; if (!before && d.clear) d.end = mark(d), ev.push({ t: 'clear' });
    return ev;
  }
  const whole = n => Number.isSafeInteger(n) && n >= 0, real = (n, m) => Number.isFinite(n) && n >= 0 && n <= m;
  const valid = d => !!d && typeof d === 'object' && [d.rev, d.cash, d.sum, d.cyc].every(whole) && whole(d.n) && d.n < PJ.length && whole(d.lv) && d.lv < GAIN.length && whole(d.wear) && d.wear <= WORST && real(d.fast, FAST.sec) && real(d.sec, 10) && real(d.at, 1e9) && [0, 1].includes(d.clear) && [d.all, d.bold, d.asks].every(v => v === undefined || whole(v)) && (d.time === undefined || real(d.time, 1e10)) && (!d.end || [d.end.time, d.end.cyc, d.end.bold, d.end.asks].every(whole)) &&
    (d.rest === undefined || whole(d.rest) && d.rest < SLOW) && (d.past === undefined || Array.isArray(d.past) && d.past.length === d.n && d.past.every(v => whole(v) && v < GAIN.length)) && (d.gap === undefined || Number.isFinite(d.gap) && Math.abs(d.gap) <= 60) && (d.seen === undefined || whole(d.seen)) && (!d.last || EV.includes(d.last)) &&
    (!d.ev || EV.includes(d.ev.k) && [0, 1].includes(d.ev.s) && [0, 1].includes(d.ev.hot) && whole(d.ev.v) && d.ev.v <= 5 && d.ev.pick in COST[d.ev.k] && real(d.ev.t, 60));
  return { PJ, LAP, SALE, FAST, GAIN, UP, EVERY, LIST, WEAR, WORST, make, income, full, sale, price, deny, use, ready, next, invest, tick, valid, ASK, RUN, GUST, SLOW, CLEAN, COST, NONE, mult, gust, fee, pick, judge, fill, rub };
})();
const Auto = (() => {
  const $ = id => document.getElementById(id), { PJ } = Rule, yen = Lang.largeYen;
  let io = null, d = null, sure = false, noteT = 0, kept = 0;
  const load = () => { const x = io.load(); d = Rule.valid(x) ? Rule.fill(JSON.parse(JSON.stringify(x))) : Rule.make(); asked = ''; };
  const store = send => { d.rev++; io.store(JSON.parse(JSON.stringify(d)), send); };
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  function say(t, sec = 2.4) { noteT = sec; put($('am'), t); }
  /* 出来事の文。ask＝質問・説明・選択肢 [名前, 効果]（効果が空なら料金を出す）、run＝続いている間の様子、no＝何も起こらない選択のひとこと */
  const who = () => Lang.list('c_who').slice(d.n * 2, d.n * 2 + 2), X = v => Lang.times(v), sales = v => msg('c_sal', X(v));
  const TALK = {
    ad: { ask: e => [msg('c_ad'), msg('a_ad', who()[0], 5 - e.v, who()[1], e.v), [[msg('c_adn'), msg('c_free')], [who()[0]], [who()[1]]]], run: e => msg(e.pick - 1 === e.hot ? 'a_ad1' : 'a_ad2'), no: 'a_ad0' },
    foe: { ask: () => [msg('a_f'), msg('a_fp', X(1.15), X(.6)), [[msg('c_meet'), msg('c_free')], [msg('c_block')]]], run: () => msg(d.fast > 0 ? 'a_f1' : 'a_f2'), no: 'a_f0' },
    season: { ask: e => e.hot ? [msg('a_s'), msg('a_sp'), [[msg('a_us'), sales(1.2)], [msg('a_sb'), sales(1.6)]]] : [msg('a_t'), msg('a_tp', Lang.pct(12)), [[msg('a_us'), sales(.8)], [msg('a_tb'), sales(.5)]]], run: e => msg(e.hot ? e.pick ? 'a_s1' : 'a_s2' : e.pick ? 'a_s3' : 'a_s4') },
    rail: { ask: () => [msg('a_r'), msg('a_rp'), [[msg('a_as'), sales(1.3)], [msg('a_rb')]]], run: () => msg(d.fast > 0 ? 'a_r1' : 'a_r2'), no: 'a_r0' },
    press: { ask: () => [msg('c_pre'), msg('a_pp', Lang.pct(Rule.CLEAN), X(1.4), X(.5)), [[msg('c_no'), msg('c_free')], [msg('c_yes')]]], run: () => msg(d.wear <= Rule.CLEAN ? 'a_p1' : 'a_p2'), no: 'a_p0' },
    wind: { ask: () => [msg('a_v'), msg('c_wind2', Rule.GUST), [[msg('a_as'), msg('c_free')], [msg('a_vb')]]], run: e => Rule.gust(d) > 0 ? msg('a_v1', X(1.4)) : e.pick ? msg('a_v2') : msg('a_v3', X(.6)) }
  };
  let asked = '';
  function event() {
    const e = d.ev, ask = !!e && !e.s, t = e && TALK[e.k], m = Rule.mult(d), [h, sub, list] = ask ? t.ask(e) : [e ? t.run(e) : '', '', []];
    $('aj').classList.toggle('ask', ask); put($('ah1'), h); $('ay').hidden = !e; if (e) { put($('ay'), msg('c_sec', Math.max(0, Math.ceil(e.t)))); $('az').style.width = Math.min(100, e.t / (ask ? Rule.ASK : Rule.RUN) * 100) + '%'; } else $('az').style.width = '0%';
    put($('ai'), ask ? sub : e && m !== 1 ? sales(m) : '');
    const key = ask ? e.k + d.seen + d.n : ''; if (key !== asked) { asked = key; $('ao').innerHTML = (ask && e.k === 'ad' ? [1, 2, 0] : ask ? [0, 1] : []).map(i => `<button data-e="${i}"><b>${list[i][0]}</b><small></small></button>`).join(''); }
    for (const b of $('ao').children) { const i = +b.dataset.e, c = Rule.fee(d, i), off = c > d.cash; put(b.children[1], list[i][1] || yen(c)); if (b.disabled !== off) b.disabled = off; }
  }
  const KIND = [['boost', 'u_b'], ['heal', 'u_h'], ['level', 'u_l']];
  function draw() {
    const p = PJ[d.n], n = Rule.next(d), left = p.goal - d.sum, [a, b] = Lang.large(d.cash);
    put($('an'), `${msg('c_prj', p.k)}　${p.name}`); put($('ac'), a); put($('au1'), b);
    put($('ag'), left > 0 ? msg('c_togo', yen(left)) : msg('a_got')); $('ab').style.width = Math.min(100, d.sum / p.goal * 100) + '%';
    put($('a1'), Lang.num(d.cyc) + Lang.unit(1)); put($('a2'), '+' + yen(Rule.sale(d))); put($('a3'), d.n ? '+' + yen(Rule.income(d)) : '−');
    put($('aw'), d.wear ? msg('a_w', Lang.pct(d.wear)) : msg('a_w0')); $('ax').style.width = 100 - d.wear + '%';
    const max = d.lv >= Rule.UP.length, info = {
      boost: d.fast > 0 ? msg('c_sec', Math.ceil(d.fast)) : msg('a_b', Rule.FAST.sec, X(Rule.FAST.rate)), heal: msg(d.wear ? 'a_h' : 'a_h0'), level: max ? msg('u_max') : msg('a_l', Lang.num(Rule.GAIN[d.lv]), X(Rule.GAIN[d.lv + 1])) };
    for (const [k] of KIND) {
      const e = $('ap').querySelector(`[data-k=${k}]`); put(e.children[0], msg(KIND.find(x => x[0] === k)[1]) + (k === 'level' ? ` ${d.lv}` : '')); put(e.children[1], info[k]); put(e.children[2], k === 'level' && max || k === 'heal' && !d.wear ? '' : yen(Rule.price(d, k)));
      const off = !!Rule.deny(d, k); if (e.disabled !== off) e.disabled = off;
    }
    event();
    const v = $('av'), show = !!n && Rule.ready(d); v.classList.toggle('off', !show); v.disabled = !show || d.cash < n.fund; // 押せるようになっても、ほかのボタンの位置は動かさない
    if (n) { put(v.children[0], msg('c_inv', yen(n.fund), n.k)); put(v.children[1], !Rule.ready(d) ? msg('a_i0') : d.cash < n.fund ? msg('more', yen(n.fund - d.cash)) : msg('a_i1')); }
    else { put(v.children[0], d.clear ? msg('c_cer') : msg('a_to', yen(Rule.LIST - d.cash))); put(v.children[1], d.clear ? msg('a_cer') : msg('a_lst', yen(Rule.LIST))); if (d.clear) { v.classList.remove('off'); v.disabled = false; } }
    [...$('al').children].forEach((e, i) => { const c = i < d.n ? 'on' : i === d.n ? 'now' : ''; if (e.className !== c) e.className = c; });
    put($('again'), msg(sure ? 'a_re2' : 'a_re'));
  }
  function open() { load(); sure = false; noteT = 0; say(msg(d.cyc || d.n ? 'a_o1' : 'a_o2'), 5); draw(); }
  function tick(dt, t) {
    for (const e of Rule.tick(d, dt)) {
      if (e.t === 'lap') { io.lap(e.c); if (e.add) { io.cash(); bump($('ac')); if (noteT <= 0) say(msg('a_do', yen(e.add)), 1.6); } }
      else if (e.t === 'cycle') { io.cycle(); store(false); if (d.wear && !d.tip) worn(); }
      else if (e.t === 'auto') store(false);
      else if (e.t === 'ask') { io.ask(); store(false); }
      else if (e.t === 'auto-pick') chosen(true);
      else if (e.t === 'gust') io.ask();
      else if (e.t === 'done') { store(false); if (noteT <= 0) say(msg('a_end'), 2); }
      else if (e.t === 'ready') { io.good(); store(true); const n = Rule.next(d); say(msg(n ? 'a_ok1' : 'a_ok2', PJ[d.n].k), 5); }
      else if (e.t === 'clear') { io.good(); store(true); say(msg('a_clr', yen(Rule.LIST)), 8); }
    }
    if (noteT > 0 && (noteT -= dt) <= 0) put($('am'), '');
    if (t - kept > 120) { kept = t; draw(); }
  }
  async function launch() { // 次の事業へ。レベルに上げる余地があれば確かめ、始まったら新しい責任者があいさつする
    const p = PJ[d.n], top = Rule.UP.length, pay = v => Rule.SALE * Rule.GAIN[v] * p.unit; if (!Rule.ready(d) || !Rule.next(d) || d.cash < Rule.next(d).fund) return;
    if (d.lv < top && !await io.talk('level', { lv: d.lv, max: top, every: Rule.EVERY, now: pay(d.lv), best: pay(top) })) return draw();
    if (!Rule.invest(d)) return draw(); io.good(); io.cycle(); store(true); draw(); await io.talk('manager', PJ[d.n].k, d.cash); say(msg('a_st', PJ[d.n].k, PJ[d.n].name), 5); draw();
  }
  async function worn() { d.tip = 1; store(true); draw(); await io.guide('wear'); } // はじめて摩耗したとき。摩耗の欄と「回復」を囲んで知らせる
  function chosen(late) { const e = d.ev, none = Rule.NONE[e.k] === e.pick; io.use(e.k === 'ad' && e.pick && e.pick - 1 === e.hot ? 'level' : 'heal'); store(!late); say(msg(none ? TALK[e.k].no : late ? 'a_late' : 'a_set'), 2); }
  function restart() { if (sure) { const { rev, met, tip } = d; d = Rule.make(); Object.assign(d, { rev }, met && { met }, tip && { tip }); asked = null; store(true); io.cycle(); say(msg('a_new')); } sure = !sure; draw(); }
  function bump(e) { e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); }
  function init(hooks) {
    io = hooks;
    $('ap').innerHTML = KIND.map(([k]) => `<button data-k="${k}"><b></b><span></span><small></small></button>`).join('');
    $('al').innerHTML = PJ.map(p => `<li>${p.k}</li>`).join('');
    $('auto').onclick = e => {
      const b = e.target.closest('button'); if (!b || b.disabled || !d || !io.active()) return; const k = b.dataset.k;
      sure = false; if (b.dataset.e) { if (!Rule.pick(d, +b.dataset.e)) return; Rule.judge(d); chosen(false); }
      if (k) { const v = Rule.use(d, k); if (!v) return; io.use(k); store(true); say(k === 'level' ? msg('a_ul', d.lv, X(Rule.GAIN[d.lv])) : msg(k === 'boost' ? 'a_ub' : 'a_uh')); }
      if (b.id === 'av' && d.clear && !Rule.next(d)) { store(true); return io.finale({ ...d.end }); }
      if (b.id === 'av') return launch();
      draw();
    };
  }
  // 画面に渡す4文字の位置とヒビ。u＝見た目が同じ速さになる、周の数
  const poses = even => [0, 1, 2, 3, ...(d.ev && d.ev.s && d.ev.k === 'foe' && !d.ev.pick ? [4] : [])].map(c => ({ c, th: even(d.at - (c > 3 ? .875 : c / 4)), ph: .62, dir: -1, w: -1, give: +(c < 4 && d.wear >= 25), take: +(c < 4 && d.wear >= 50), st: 'run' }));
  return { met() { d.met = 1; store(true); }, init, open, restart, tick, poses, close(send = true) { if (d) store(send); }, cycles: () => d ? d.cyc : 0, fast: () => !!d && d.fast > 0 };
})();

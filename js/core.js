/* ===== 滑りの計算（画面に依存しない） =====
   コースは円環の溝。th=コースに沿った角度、ph=溝の断面での角度（0が底、＋が外側の壁）。
   円環面の上を滑る質点の運動方程式に、押しつける力に比例する摩擦と空気抵抗を加えている。 */
const Core = (() => {
  const R = 6.2, r = 2.1, G = 9.8;         // コース半径、溝の半径、重力
  const MU = 0.014, K = 0.001, DAMP = 1.1; // 摩擦、空気抵抗、横揺れの収まりやすさ
  const LIN = -1.15, LOUT = 1.6;           // 内側と外側の壁の端
  const PH0 = -1.0, HIT = 0.95;             // 出発位置、ぶつかる距離
  const SLOW = 3.5, BRAKE = 1.6;            // この速さより遅くなったら、早めに止める
  const SALE = 100;                        // 売上の単位（万円）。Doが1周するたび、これ×いま回しているサイクルの番号（そろい終えた数＋1）が増える
  const LIFE = 2;                          // ぶつけた・ぶつけられた、それぞれこの回数で砕ける
  const MULT = 4;                          // 売上の掛け算は、このサイクル数で頭打ちにする
  // ボタンの料金（万円）。文字は選ばず、砕けていない文字すべてに効く。支払いは、その回の売上から。並んだ数が使える回数
  const PAY = { boost: [100, 300, 500], heal: [200, 500], level: [300, 600] };
  const PUSH = 2;                           // 加速の強さ
  // レベル0・1・2の効果。P＝摩擦が減る、D＝売上が増える、C＝1周するたびヒビを1つ直す（合計の回数）、A＝1周するたび全員が加速
  const SLIP = [1, .96, .92], GAIN = [1, 1.25, 1.5], FIX = [0, 1, 2], KICK = [0, .1, .2];
  const VMAX = 22, H = 1 / 240, TAU = Math.PI * 2;

  // 売上の増え方（何割か）。順番が入れ替わっている組が1つ増えるごとに2割ずつ減り、いちばん少なくて1割。抜き返せば戻る
  const share = S => { const n = Object.keys(S.flip).length; return Math.max(1, 10 - 2 * n); };
  const make = () => ({ ver: 7, next: 0, rs: [], over: false, touch: {}, sales: 0, lost: 0, flip: {}, spent: 0, boost: 0, heal: 0, fix: 0, lv: [0, 0, 0, 0] });

  // dir：上から見て 1 が左回り（手前で右へ）、-1 が右回り（手前で左へ）
  function launch(S, v, lat = 0, dir = -1) {
    if (S.next > 3 || S.over) return null;
    v = Math.min(VMAX, Math.max(3, v));
    const rho = R + r * Math.sin(PH0);
    const o = { c: S.next++, th: 0, home: 0, dir, give: 0, take: 0, w: dir * v / rho, ph: PH0, wp: Math.max(-4, Math.min(4, lat)) / r, laps: 0, st: 'run' };
    S.rs.push(o);
    return o;
  }
  const speed = o => Math.hypot((R + r * Math.sin(o.ph)) * o.w, r * o.wp);
  const pos = o => {
    const q = R + r * Math.sin(o.ph);
    return [q * Math.sin(o.th), r * (1 - Math.cos(o.ph)), q * Math.cos(o.th)];
  };
  const far = o => o.laps + Math.abs(o.th - o.home) / TAU; // これまでに進んだ周の数
  const cycles = S => {
    const n = [0, 0, 0, 0];
    S.rs.forEach(o => n[o.c] = o.laps);
    return Math.min(...n);
  };

  /* ----- 滑っている間に使うボタン ----- */
  const net = S => S.sales - S.spent; // 使ったあとの、手元の売上
  const base = (S, n) => Math.round(SALE * Math.min(MULT, n + 1) * GAIN[S.lv[1]]); // 入れ替わりがないときの、次のDo1周の売上
  const next = S => Math.round(base(S, cycles(S)) * share(S) / 10);
  const live = S => S.rs.filter(o => o.st !== 'gone'), cracks = o => o.give + o.take;
  const risk = S => live(S).some(o => o.give >= LIFE - 1 || o.take >= LIFE - 1); // あと1回ぶつかると砕けるかもしれない文字がある
  const used = (S, kind) => kind === 'level' ? S.lv[0] : S[kind]; // 使った回数。レベルは4文字とも同じ
  // 次の料金。使い切っていれば 0
  const price = (S, kind) => PAY[kind][used(S, kind)] || 0;
  const left = (S, kind) => PAY[kind].length - used(S, kind);
  // 使えない理由。使えるときは空
  function deny(S, kind) {
    if (S.over || S.next < 4) return 'wait';
    if (!price(S, kind)) return 'max';
    if (kind === 'heal' && !live(S).some(cracks)) return 'fine';
    return net(S) < price(S, kind) ? 'money' : '';
  }
  // いま進んでいる向きへ押す。止まっている文字も、また滑り出す
  function push(o, dv) { const q = R + r * Math.sin(o.ph); o.w = o.dir * Math.min(VMAX + 2, Math.abs(o.w * q) + dv) / q; o.st = 'run'; }
  function use(S, kind) {
    if (deny(S, kind)) return null;
    const cost = price(S, kind);
    S.spent += cost;
    if (kind === 'level') S.lv = S.lv.map(n => n + 1); else S[kind]++;
    if (kind === 'boost') live(S).forEach(o => push(o, PUSH));
    if (kind === 'heal') live(S).forEach(o => o.give = o.take = 0);
    return { t: 'use', kind, cost };
  }

  function slide(o, mu) {
    const s = Math.sin(o.ph), c = Math.cos(o.ph), q = R + r * s;
    const v = Math.hypot(q * o.w, r * o.wp);
    const N = Math.max(0, G * c + r * o.wp * o.wp + q * o.w * o.w * s);
    const drag = v > 1e-6 ? Math.min((mu * N + K * v * v) / v, 1 / H) : 0;
    const aw = -2 * r * c * o.wp * o.w / q - drag * o.w;
    const ap = (q * o.w * o.w * c - G * s) / r - (drag + DAMP) * o.wp;
    o.w += aw * H;
    const t = Math.abs(o.w * q); // だらだら続く終わりぎわだけ、進む向きのブレーキを強める
    if (t < SLOW) o.w -= Math.sign(o.w) * Math.min(t, BRAKE * (1 - t / SLOW) * H) / q;
    o.wp += ap * H;
    o.th += o.w * H;
    o.ph += o.wp * H;
    if (o.ph > LOUT) { o.ph = LOUT; o.wp *= -0.25; }
    if (o.ph < LIN) { o.ph = LIN; o.wp *= -0.25; }
    if (q * Math.abs(o.w) < 0.06 && Math.abs(o.wp) < 0.05 && Math.abs(o.ph) < 0.05) { o.w = o.wp = 0; o.st = 'stop'; }
  }

  // 相手のほうへ向かう速さ。大きいほうを「ぶつけた側」とする
  const toward = (o, d, k) => {
    const v = (R + r * Math.sin(o.ph)) * o.w, u = r * o.wp, s = Math.sin(o.ph), c = Math.cos(o.ph), S1 = Math.sin(o.th), C1 = Math.cos(o.th);
    return k * ((v * C1 + u * c * S1) * d[0] + u * s * d[1] + (-v * S1 + u * c * C1) * d[2]);
  };
  // ぶつけた側 h は減速しない。ぶつけられた側 t は h の向きへ、h より速く押し出される
  function bump(h, t) {
    const rh = R + r * Math.sin(h.ph), rt = R + r * Math.sin(t.ph), vh = rh * h.w, dir = Math.sign(vh) || h.dir;
    const headOn = t.w * vh < 0, e = { t: 'hit', h, k: t, headOn, vh, vt: rt * t.w };
    h.give++; t.take++;
    if (h.give >= LIFE) h.st = 'gone';
    if (t.take >= LIFE) t.st = 'gone';
    else { t.w = dir * Math.min(VMAX + 2, Math.max(Math.abs(vh) * 1.2, headOn ? 0 : Math.abs(rt * t.w)) + 1) / rt; t.dir = dir; t.st = 'run'; }
    return e;
  }

  // 1/240秒進め、起きたことを返す。周回→衝突→終了の順に判定する
  function step(S) {
    const ev = [], mu = MU * SLIP[S.lv[0]];
    if (S.over) return ev;
    for (const o of S.rs) if (o.st === 'run') {
      slide(o, mu);
      if (Math.abs(o.th - o.home) >= TAU) { // 出発線から丸1周。はね返されて逆向きになっても同じ線で数える
        const before = cycles(S);
        o.home += TAU * Math.sign(o.th - o.home);
        o.laps++;
        ev.push({ t: 'lap', o });
        if (cycles(S) > before) ev.push({ t: 'cycle', n: cycles(S) });
        if (o.c === 1) { const full = base(S, before), add = Math.round(full * share(S) / 10); S.sales += add; S.lost += Math.max(0, full - add); ev.push({ t: 'sale', o, add }); }
        if (o.c === 2 && S.fix < FIX[S.lv[2]]) { // いちばん傷んだ文字。同じなら遅れているほう
          const w = live(S).sort((a, b) => cracks(b) - cracks(a) || far(a) - far(b))[0];
          if (cracks(w)) { w.take ? w.take-- : w.give--; S.fix++; ev.push({ t: 'fix', o: w }); }
        }
        if (o.c === 3 && S.lv[3]) { S.rs.forEach(q => q.st === 'run' && push(q, KICK[S.lv[3]])); ev.push({ t: 'kick', o }); }
      }
      if (o.st === 'stop') ev.push({ t: 'stop', o });
    }
    const L = live(S);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], key = a.c + '' + b.c;
      if (a.st === 'gone' || b.st === 'gone') continue;
      const p = pos(a), q = pos(b), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], gap = Math.hypot(...d);
      if (gap > HIT * 1.3) delete S.touch[key];
      if (gap >= HIT || S.touch[key]) continue;
      S.touch[key] = 1; // 離れるまでは1回の衝突として扱う
      ev.push(bump(...(toward(a, d, 1) >= toward(b, d, -1) ? [a, b] : [b, a])));
    }
    // 本来は P→D→C→A の順。後ろの工程が前の工程より先へ進んだら、入れ替わりとして記録する（砕けた文字を抜いただけなら数えない）
    for (let i = 0; i < S.rs.length; i++) for (let j = i + 1; j < S.rs.length; j++) {
      const a = S.rs[i], b = S.rs[j], key = b.c + '>' + a.c, d = far(b) - far(a);
      if (!S.flip[key] && d > .04 && a.st !== 'gone' && b.st !== 'gone') { S.flip[key] = 1; ev.push({ t: 'pass', a: b, b: a }); }
      else if (S.flip[key] && d < -.04) { delete S.flip[key]; ev.push({ t: 'pass', a, b, back: true }); }
    }
    if (S.next > 3 && !S.rs.some(o => o.st === 'run')) { S.over = true; ev.push({ t: 'over' }); }
    return ev;
  }
  return { R, r, LIN, LOUT, PH0, VMAX, LIFE, SALE, H, TAU, GAIN, next, far, net, price, left, risk, deny, use, make, launch, speed, pos, cycles, share, step };
})();

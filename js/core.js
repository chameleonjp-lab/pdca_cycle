/* ===== 滑りの計算（画面に依存しない） =====
   コースは円環の溝。th=コースに沿った角度、ph=溝の断面での角度（0が底、＋が外側の壁）。
   円環面の上を滑る質点の運動方程式に、押しつける力に比例する摩擦と空気抵抗を加えている。 */
const Core = (() => {
  const R = 6.2, r = 2.1, G = 9.8;         // コース半径、溝の半径、重力
  const MU = 0.014, K = 0.001, DAMP = 1.1; // 摩擦、空気抵抗、横揺れの収まりやすさ
  const LIN = -1.15, LOUT = 1.6;           // 内側と外側の壁の端
  const PH0 = -1.0, HIT = 0.95;             // 出発位置、ぶつかる距離
  const SLOW = 3.5, BRAKE = 1.6;            // この速さより遅くなったら、早めに止める
  const SALE = 100;                        // 売上の単位（万円）。Actionが1周するたび、これ×サイクル数（最低1）が増える
  const LIFE = 2;                          // ぶつけた・ぶつけられた、それぞれこの回数で砕ける
  const VMAX = 22, H = 1 / 240, TAU = Math.PI * 2;

  // 売上の増え方（何割か）。順番が入れ替わっている組が1つ増えるごとに2割ずつ減り、いちばん少なくて1割。抜き返せば戻る
  const share = S => Math.max(1, 10 - 2 * Object.keys(S.flip).length);
  const make = () => ({ ver: 5, next: 0, rs: [], over: false, touch: {}, sales: 0, lost: 0, flip: {} });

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

  function slide(o) {
    const s = Math.sin(o.ph), c = Math.cos(o.ph), q = R + r * s;
    const v = Math.hypot(q * o.w, r * o.wp);
    const N = Math.max(0, G * c + r * o.wp * o.wp + q * o.w * o.w * s);
    const drag = v > 1e-6 ? Math.min((MU * N + K * v * v) / v, 1 / H) : 0;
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
    const ev = [];
    if (S.over) return ev;
    for (const o of S.rs) if (o.st === 'run') {
      slide(o);
      if (Math.abs(o.th - o.home) >= TAU) { // 出発線から丸1周。はね返されて逆向きになっても同じ線で数える
        const before = cycles(S);
        o.home += TAU * Math.sign(o.th - o.home);
        o.laps++;
        ev.push({ t: 'lap', o });
        if (cycles(S) > before) ev.push({ t: 'cycle', n: cycles(S) });
        if (o.c === 3) { const full = SALE * Math.max(1, cycles(S)), add = full * share(S) / 10; S.sales += add; S.lost += full - add; ev.push({ t: 'sale', o, add }); }
      }
      if (o.st === 'stop') ev.push({ t: 'stop', o });
    }
    const L = S.rs.filter(o => o.st !== 'gone');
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
  return { R, r, LIN, LOUT, PH0, VMAX, LIFE, SALE, H, TAU, make, launch, speed, pos, cycles, share, step };
})();

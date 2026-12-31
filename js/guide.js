/* ===== ゲーム画面の説明 =====
   画面の部品を赤い枠で囲み、上から順に1つずつ説明する。
   ask(文, はい, いいえ) は、説明が必要かを聞いて、真偽を返す。
   open(() => [{ on: 部品（いくつでも）, text, cut }], 最後のボタンの文, 並べ直す) は、閉じたら終わる。説明の間は、画面の上に「スキップ」の帯を足す。cut＝この部品にかからない所までを囲む。
   画面に出ていない部品の説明は、とばす */
const Guide = (() => {
  const $ = id => document.getElementById(id), PAD = 5, GAP = 12, EDGE = 8;
  let list = [], at = 0, done = null, last = '', fit = () => {}, asking = false;
  const seen = e => { const r = e && e.getClientRects().length && e.getBoundingClientRect(); return r && r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
  function area(s) { // いくつかの部品を、まとめて囲む四角
    const rs = s.on.map(seen).filter(Boolean); if (!rs.length) return null;
    const a = { l: Math.min(...rs.map(r => r.left)), t: Math.min(...rs.map(r => r.top)), r: Math.max(...rs.map(r => r.right)), b: Math.max(...rs.map(r => r.bottom)) };
    for (const r of (s.cut || []).map(seen).filter(Boolean)) if (r.top > a.t + (a.b - a.t) * .4 && r.top < a.b && r.width > (a.r - a.l) * .4) a.b = r.top - PAD * 2 - 4;
    return a;
  }
  function place() {
    const s = list[at], a = s && area(s); if (!a) return; const f = $('gf'), c = $('gc'), w = innerWidth, h = innerHeight;
    const l = Math.max(2, a.l - PAD), t = Math.max(2, a.t - PAD), r = Math.min(w - 2, a.r + PAD), b = Math.min(h - 2, a.b + PAD);
    Object.assign(f.style, { left: l + 'px', top: t + 'px', width: r - l + 'px', height: b - t + 'px' });
    // 説明は、枠といちばん重ならない所へ置く。同じなら、枠に近い所
    const cw = c.offsetWidth, ch = c.offsetHeight, TOP = $('gb').offsetHeight + EDGE, R = w - cw - EDGE, B = h - ch - EDGE, fitX = v => Math.max(EDGE, Math.min(R, v)), fitY = v => Math.max(TOP, Math.min(B, v)), mx = (l + r - cw) / 2, my = (t + b - ch) / 2;
    let best = null; for (const y of [b + GAP, t - GAP - ch, my, TOP, B].map(fitY)) for (const x of [mx, r + GAP, l - GAP - cw, EDGE, R].map(fitX)) {
      const over = Math.max(0, Math.min(x + cw, r) - Math.max(x, l)) * Math.max(0, Math.min(y + ch, b) - Math.max(y, t)), v = over * 1e4 + Math.hypot(x - mx, y - my); if (!best || v < best.v - 1) best = { v, x, y };
    }
    c.style.left = best.x + 'px'; c.style.top = best.y + 'px';
  }
  function go(i) {
    at = i; const end = i === list.length - 1; $('gn').textContent = `${i + 1} / ${list.length}`; $('gt').innerHTML = list[i].text.split('/').map(q => `<span>${q}</span>`).join(Lang.gap);
    $('gx').textContent = end ? last : msg('next'); list[i].on.find(seen)?.scrollIntoView({ block: 'nearest' }); place(); $('gx').focus({ preventScroll: true });
  }
  function close(v) { if (!done) return; const f = done; done = null; list = []; $('gu').hidden = true; $('gu').className = ''; asking = false; document.body.classList.remove('guide'); fit(); removeEventListener('resize', place); f(v); }
  function open(steps, end, refit) {
    close(); fit = refit; document.body.classList.add('guide'); fit(); // 帯の分だけ画面が下がるので、並べ直してから場所を測る
    list = steps().filter(area).map((s, i) => ({ s, i, y: Math.round(area(s).t / 24) })).sort((a, b) => a.y - b.y || a.i - b.i).map(q => q.s); if (!list.length) { document.body.classList.remove('guide'); fit(); return Promise.resolve(); }
    last = end; $('gu').hidden = false; addEventListener('resize', place); document.fonts?.ready.then(place); return new Promise(ok => { done = ok; go(0); });
  }
  function ask(text, yes, no) {
    close(); asking = true; $('gu').className = 'ask'; $('gu').hidden = false; $('gt').innerHTML = text.split('/').map(q => `<span>${q}</span>`).join(Lang.gap); $('gx').textContent = yes; $('gy').textContent = no;
    Object.assign($('gc').style, { left: '', top: '' }); $('gx').focus({ preventScroll: true }); return new Promise(ok => { done = ok; });
  }
  $('gx').onclick = () => asking ? close(true) : at < list.length - 1 ? go(at + 1) : close(); $('gs').onclick = () => close(); $('gy').onclick = () => close(false);
  $('gu').onkeydown = e => { if (e.key === 'Escape') close(false); if (e.key === 'Tab') { e.preventDefault(); const b = $(asking ? 'gy' : 'gs'); (document.activeElement === b ? $('gx') : b).focus(); } e.stopPropagation(); };
  return { ask, open, close, get on() { return !!done; } };
})();

/* 動画一覧。基本の動画と50の構成を、選んでいる単語と色で同時に動かし、押したものを返す。
   Gallery.open({ col, now, name, head, jump, pick })：now＝選んでいる番号、name(番号)・head(0〜4)＝画面の文、pick(番号)
   Gallery.close()：絵を全部手放す。Gallery.freeze(止めるか) */
window.Gallery = (() => {
  const list = document.getElementById('mvl'), calm = 7.7; // calm＝止めて開いたとき、基本の動画で4つの単語がそろう時刻
  let o = null, k = null, base = null, eye = null, tiles = [], shown = new Set(), raf = 0, from = 0, held = 0, still = false, turn = 0;
  let lean = 0, slow = 16, last = 0, count = 0; // 動きが詰まる端末では、絵の細かさを下げる
  const long = () => [480, 360, 240][lean];
  const size = e => { const [w, h] = e.n ? [long() * 9 / 16, long()] : [long(), long() * 9 / 16]; if (e.cv.width !== Math.round(w)) { e.cv.width = w; e.cv.height = h; } };
  const clock = () => ((still ? held : performance.now()) - from) / 1000;

  function drop() { if (base) base.clear(); if (k) Ideas.clear(k); base = k = null; }
  function cast() { // 単語と色から、描く準備をする
    drop(); const { own, side, shade, text } = o.col;
    k = Ideas.setup(text, own.word.map((word, i) => ({ word, edge: own.edge[i], side: side[i], shade: shade[i] }))); k.fine = 0;
    base = Movie.scene({ design: 0, shape: 'wide', col: o.col }, .5, true);
  }
  function paint(e) {
    size(e); const x = e.cv.getContext('2d', { alpha: false }), t = clock();
    if (!e.n) return base.draw(x, (t + (still ? calm : 1)) % base.len); // 始まりの白い紙だけの場面を見せない
    x.setTransform(e.cv.width / Ideas.W, 0, 0, e.cv.height / Ideas.H, 0, 0); x.globalAlpha = 1; Ideas.draw(x, e.n - 1, (t + .6) % Ideas.LEN, k);
  }
  function pace(t) {
    const gap = Math.min(200, t - last); last = t; if (++count < 5) { slow = 16; return; } slow = slow * .9 + gap * .1;
    if (count > 40 && slow > 34 && lean < 2) { lean++; count = 0; }
  }
  function frame(ts) {
    raf = 0; if (!o || still || document.hidden) return; raf = requestAnimationFrame(frame); pace(ts);
    // 見えている分だけを順番に描く。1コマの持ち時間を超えたら、残りは次のコマに回す
    const now = tiles.filter(e => shown.has(e)), end = performance.now() + (lean ? 3 : 11);
    for (let j = 0; j < now.length; j++) { paint(now[turn++ % now.length]); if (performance.now() > end) break; }
  }
  const go = () => { if (o && !still && !raf && !document.hidden) { count = 0; raf = requestAnimationFrame(frame); } };
  function see(list) { // 画面の外に出た絵は、中身を捨てて軽くする
    for (const { target, isIntersecting } of list) {
      const e = tiles.find(e => e.b === target); if (!e) continue;
      if (isIntersecting) { shown.add(e); paint(e); } else { shown.delete(e); e.cv.width = e.cv.height = 0; }
    }
  }

  function open(q) {
    close(); o = q; from = held = performance.now(); cast();
    eye = new IntersectionObserver(see, { root: list, rootMargin: '120px' });
    for (let n = 0; n <= Ideas.LIST.length; n++) {
      if (n % 10 === 1) { const h = document.createElement('h3'); h.textContent = o.head((n - 1) / 10); list.append(h); }
      const b = document.createElement('button'), cv = document.createElement('canvas'), p = document.createElement('span');
      b.type = 'button'; b.dataset.n = n; if (n === o.now) b.setAttribute('aria-current', 'true'); cv.width = cv.height = 0; cv.setAttribute('aria-hidden', 'true');
      if (n) { const i = document.createElement('b'); i.textContent = n; p.append(i); } p.append(o.name(n)); b.append(cv, p); list.append(b); tiles.push({ n, b, cv }); eye.observe(b);
    }
    list.scrollTop = 0; if (o.jump) tiles[o.now].b.scrollIntoView({ block: 'center' });
    go(); const mine = o; // 見出しの書体は後から届くので、届いたら描き直す
    document.fonts?.load('400 90px "Dela Gothic One"', [...o.col.text, 'PDCA'].join('')).then(() => { if (o === mine) { cast(); if (still) shown.forEach(paint); } }, () => {});
  }
  function close() {
    cancelAnimationFrame(raf); raf = 0; o = null; if (eye) eye.disconnect(); eye = null; shown.clear();
    tiles.forEach(e => { e.cv.width = e.cv.height = 0; }); tiles = []; list.textContent = ''; drop();
  }
  function freeze(on) { const t = performance.now(); if (on === still) return; if (on) held = t; else from += t - held; still = on; if (o) { if (on) shown.forEach(paint); else go(); } }
  list.onclick = e => { const b = e.target.closest('button'); if (b && o) o.pick(+b.dataset.n); };
  document.addEventListener('visibilitychange', go);
  return { open, close, freeze, get shown() { return shown.size; } };
})();

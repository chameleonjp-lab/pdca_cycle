/* ===== 言語 =====
   訳文は data/lang.js、単語の意味は data/words/ にある。msg(鍵, …) が、選んでいる言語の文を返す。
   はじめて開いたときは端末の言語に合わせ、15言語になければ英語にする */
for (const k in window.MODES) Object.assign(LANGS[k], MODES[k]); // 事業拡大・会話・画面の説明・式典の文（data/modes.js）
const Lang = (() => {
  const LIST = [['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt-BR', 'Português (Brasil)'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['ko', '한국어'], ['ru', 'Русский'], ['id', 'Bahasa Indonesia'], ['tr', 'Türkçe'], ['vi', 'Tiếng Việt'], ['th', 'ไทย']];
  // 見出しの書体に字がない言語だけ、選んだときに別の書体を読みこむ（css/style.css の :lang と対）
  const FONT = { 'zh-CN': 'Noto+Sans+SC:wght@900', 'zh-TW': 'Noto+Sans+TC:wght@900', ko: 'Black+Han+Sans', th: 'Noto+Sans+Thai:wght@900' };
  // 数のあとに付ける言葉。[周回数, サイクル数]。ほかの言語は数だけにする
  const UNIT = { ja: ['回', '回'], 'zh-CN': ['圈', '次'], 'zh-TW': ['圈', '次'], ko: ['바퀴', '회'] };
  const YEN = { ja: '万円', 'zh-CN': '万日元', 'zh-TW': '萬日圓', ko: '만 엔' };
  // 会社の大きな金額（万・億・兆）。ここにない言語は、その国の略し方にする
  const LARGE = { ja: ['万円', '億円', '兆円'], 'zh-CN': ['万日元', '亿日元', '万亿日元'], 'zh-TW': ['萬日圓', '億日圓', '兆日圓'], ko: ['만 엔', '억 엔', '조 엔'] }, brief = {};
  const match = t => {
    t = String(t).toLowerCase();
    if (/^zh/.test(t)) return /tw|hk|mo|hant/.test(t) ? 'zh-TW' : 'zh-CN';
    const a = t.split(/[-_]/)[0]; return a === 'pt' ? 'pt-BR' : a === 'in' ? 'id' : (LIST.find(x => x[0] === a) || [])[0];
  };
  let now = null;
  try { const k = localStorage.getItem('pdca-lang'); if (LIST.some(([id]) => id === k)) now = k; } catch (e) {}
  if (!now) for (const t of navigator.languages || [navigator.language]) if (now = match(t)) break;
  if (!now) now = 'en';
  const spaced = () => !/^(ja|zh)/.test(now);
  const t = (k, ...a) => { const s = LANGS[now][k] ?? LANGS.ja[k] ?? ''; return s.replace(/\{(\d)\}/g, (m, i) => a[i] ?? m); };
  const num = v => v.toLocaleString(now);
  // 金額（v は万円）を [数, 単位] で返す
  // トルコ語とベトナム語は「千」の略し方が分かりにくいので、100万円未満は略さない
  const money = v => YEN[now] ? [num(v), YEN[now]] : [new Intl.NumberFormat(now, { style: 'currency', currency: 'JPY', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2, ...(v < 100 && /tr|vi/.test(now) ? {} : { notation: 'compact' }) }).format(v * 1e4), ''];
  function large(v) { // v は万円。端数は切り捨てて、持っている額より多く見せない
    const n = Math.floor(Math.abs(v)), s = v < 0 ? '−' : '', L = LARGE[now];
    if (L) { const i = n < 1e4 ? 0 : n < 1e8 ? 1 : 2, d = 1e4 ** i; return [s + (i ? Math.floor(n / d * 100 + 1e-6) / 100 : n).toLocaleString(now), L[i]]; }
    const few = n < 100 && /tr|vi/.test(now), f = brief[now + few] ||= new Intl.NumberFormat(now, { style: 'currency', currency: 'JPY', currencyDisplay: 'narrowSymbol', maximumFractionDigits: few ? 0 : 2, roundingMode: 'trunc', ...(few ? {} : { notation: 'compact' }) });
    return [s + f.format(n * 1e4), ''];
  }
  const yen = ([a, b]) => a + (now === 'ko' ? ' ' : '') + b;
  function apply() {
    const de = document.documentElement, name = t('title').split('|'); de.lang = now; document.title = name.join(spaced() ? ' ' : '');
    document.querySelectorAll('[data-t]').forEach(e => { e.innerHTML = t(e.dataset.t); });
    document.querySelectorAll('[data-a]').forEach(e => e.setAttribute('aria-label', t(e.dataset.a).replace('<wbr>', '')));
    document.querySelector('header strong').textContent = document.title;
    document.querySelector('h1').innerHTML = name.map(x => `<span>${x}</span>`).join(spaced() ? ' ' : '');
    if (FONT[now] && !document.getElementById('lf-' + now)) { const l = document.createElement('link'); l.id = 'lf-' + now; l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${FONT[now]}&display=swap`; document.head.append(l); }
  }
  // 単語の意味の一覧。日本語は words.js に入っていて、英語は単語だけなので読まない
  const load = {};
  function means() {
    const l = now; if (l === 'ja' || l === 'en') return Promise.resolve(null);
    if (window.WORD_MEANS && WORD_MEANS[l]) return Promise.resolve(WORD_MEANS[l]);
    return load[l] ||= new Promise(ok => { const s = document.createElement('script'); s.src = `data/words/${l}.js`; s.onload = () => ok(window.WORD_MEANS && WORD_MEANS[l]); s.onerror = () => { delete load[l]; ok(null); }; document.head.append(s); });
  }
  return {
    LIST, t, num, money, apply, means, get now() { return now; }, get ja() { return now === 'ja'; }, get gap() { return spaced() ? ' ' : ''; },
    yen: v => yen(money(v)), large, largeYen: v => yen(large(v)),
    list: (k, ...a) => t(k, ...a).split('|'),
    // 「1.5倍」と「12%」の書き方
    times: v => /^(ja|zh)/.test(now) ? num(v) + '倍' : now === 'ko' ? num(v) + '배' : '×' + num(v),
    pct: n => now === 'ja' ? n + '%' : (n / 100).toLocaleString(now, { style: 'percent' }),
    // 売上の増え方。q は10段階
    rate: q => now === 'ja' ? (q === 10 ? '元どおり' : q > 10 ? q / 10 + '倍' : q + '割') : (q / 10).toLocaleString(now, { style: 'percent' }),
    unit: i => (UNIT[now] || ['', ''])[i],
    set(k) { if (!LIST.some(([id]) => id === k)) return; now = k; try { localStorage.setItem('pdca-lang', k); } catch (e) {} apply(); }
  };
})();
const msg = Lang.t;
Lang.apply();

/* ===== 日本語以外の、結果への一言 =====
   言うことの選び方は js/comment.js（日本語）と同じ。工程の名前は Plan・Do・Check・Act のまま使う */
const remark = (n, gone, sales, flip, lost = 0, yen = Lang.yen) => { // yen＝金額の書き方。事業拡大では桁が変わる
  if (Lang.ja) return comment(n, gone, sales, flip, lost);
  const J = ['Plan', 'Do', 'Check', 'Act'], SEP = /^zh/.test(Lang.now) ? '、' : ', ', names = a => a.map(i => J[i]).join(SEP), tally = a => a.map(i => `${J[i]} ${n[i]}`).join(SEP), say = (...a) => a.join(Lang.gap), M = yen;
  const hi = Math.max(...n), lo = Math.min(...n), all = [0, 1, 2, 3], H = all.filter(i => n[i] === hi), L = all.filter(i => n[i] === lo), a = n[1], dead = i => gone.includes(i);
  const f = ['1>0', '2>1', '3>2', '3>1', '2>0', '3>0'].find(k => flip.includes(k));
  if (!hi) return gone.length ? [msg('C0'), msg('I0')] : [msg('C1'), msg('I1')];
  if (!a) return [msg('C2'), msg(dead(1) ? 'F1' : 'M1')];
  if (!lo) return [msg('C3', M(sales), names(L)), msg(L.length > 1 ? 'I2' : L[0] === 3 ? 'M3' : 'Z' + L[0])];
  if (sales < 300 && sales + lost >= 300) return [msg('C4', M(sales), M(lost)), msg(flip.length === 1 ? 'f' + f : 'KP')];
  if (sales < 300) return [msg('C5', M(sales), a), msg(flip.length ? 'I5' : dead(1) ? 'F1' : 'I4')];
  const good = msg(sales >= 2100 ? 'G1' : sales >= 1000 ? 'G2' : 'G3');
  if (gone.length === 4 && lost) return [say(good, msg('C6', M(lost))), msg('I5')];
  if (gone.length === 4) return [say(good, msg('C7')), hi === lo ? msg('I6') : msg('I7', names(L))];
  if (flip.length > 2) return [say(good, msg('C8'), ...(lost ? [msg('CX', M(lost))] : [])), msg('KP')];
  if (flip.length) return [say(good, msg('C9', J[f[0]], J[f[2]]), ...(lost ? [msg('CX', M(lost))] : [])), msg('f' + f)];
  if (lost) return [say(good, msg('C8'), msg('CX', M(lost))), msg('I8')];
  if (gone.length) {
    const v = Math.min(...gone.map(i => n[i])), q = gone.filter(i => n[i] === v);
    return [say(good, msg('C11', tally(gone))), q.length < gone.length ? msg('I9', names(q)) : gone.length > 1 ? msg('I10') : msg('F' + gone[0])];
  }
  if (hi - lo > 1) return [say(good, msg('C12', tally(all))), msg(L.length > 1 ? 'I11' : 'M' + L[0])];
  if (hi > lo) return [say(good, msg('C13', names(L))), msg('I12', hi)];
  return [say(good, msg('C14')), msg(sales >= 2100 ? 'I13' : sales >= 1000 ? 'I14' : 'I15')];
};
/* 1行に収める文が欄より長いときだけ、字を少しずつ小さくする。言葉が替わったときと、欄の幅が変わったときに測り直す
   [文の入る欄, 縮める文, いちばん小さい字(px)] */
const Fit = (() => {
  const ROWS = [['#ah p', 'strong', 11], ['#aj>p', 'b,#ai', 10.5], ['#as div', 'dt', 10], ['#ap button', 'b,span', 10], ['#ao button', 'b', 10.5], ['#bm', 'b', 20], ['#nb div', 'dt', 10], ['#kj p', 'b,#kv', 11], ['#sale', 'b', 16], ['#pw button', 'b,small', 10]];
  const one = (box, list, min) => {
    const els = list === 'b,#ai' && box.id === 'ai' ? [box] : [...box.querySelectorAll(list)];
    for (const e of els) e.style.fontSize = '';
    if (!box.clientWidth) return;
    const over = () => box.scrollWidth > box.clientWidth || els.some(e => e !== box && getComputedStyle(e).display === 'block' && e.scrollWidth > e.clientWidth);
    for (let n = 0; n < 40 && over(); n++) {
      let moved = false;
      for (const e of els) { const v = parseFloat(getComputedStyle(e).fontSize) - .5; if (v >= min) { e.style.fontSize = v + 'px'; moved = true; } }
      if (!moved) break;
    }
  };
  const all = () => { for (const [box, list, min] of ROWS) for (const b of document.querySelectorAll(box)) one(b, list, min); };
  const watch = root => {
    const run = () => { for (const [box, list, min] of ROWS) for (const b of root.querySelectorAll(box)) one(b, list, min); };
    let w = 0; new ResizeObserver(() => { if (root.clientWidth !== w) { w = root.clientWidth; run(); } }).observe(root);
    new MutationObserver(list => {
      const hit = new Set();
      for (const m of list) { const e = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!e) continue; for (const [box] of ROWS) { const b = e.closest(box); if (b) hit.add(b); else for (const x of e.querySelectorAll(box)) hit.add(x); } }
      for (const b of hit) for (const [box, l, min] of ROWS) if (b.matches(box)) one(b, l, min);
    }).observe(root, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  };
  for (const root of document.querySelectorAll('#auto,#biz,footer')) watch(root);
  document.fonts?.addEventListener?.('loadingdone', all);
  return { all };
})();

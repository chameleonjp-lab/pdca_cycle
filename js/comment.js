/* ===== 結果への一言（プロジェクトの進み方として見る） =====
   口調は厳しい上司ふう。仕事の進め方だけを叱り、人柄は責めない。
   話題は1つにしぼり、[評価と、その理由や問題] [次の指示] の2つの文章で返す。
   n＝Plan・Do・Check・Act の周回数、gone＝砕けた工程の番号、sales＝売上（万円）、flip＝'先に行った工程>抜かれた工程' の配列、lost＝入れ替わりで取りこぼした売上 */
const comment = (() => {
  const J = ['計画', '実行', '確認', '改善'], names = a => a.map(i => J[i]).join('と');
  // 問題は「ただ、◯◯。」とも「◯◯からだ。」とも続けられる形で書く
  const FLIP = {
    '1>0': ['実行が計画を追い越した', '計画が固まってから動きなさい。'], '2>1': ['確認が実行を追い越した', 'やってから確かめなさい。順番が逆だ。'], '3>2': ['改善が確認を追い越した', '結果を見てから直しなさい。'],
    '3>1': ['改善が実行を追い越した', 'やってもいないことを直そうとするな。'], '2>0': ['確認が計画を追い越した', '何を確かめるのか、先に計画で決めなさい。'], '3>0': ['改善が計画を追い越した', '思いつきで直す前に、計画に戻りなさい。']
  };
  const MORE = ['次の計画を、もっと早く出しなさい。', '実行に、もっと人を回しなさい。', '結果を見る日を、先に決めておきなさい。', '直す担当と期限を、先に決めておきなさい。'];
  const FIX = ['計画に無理がなかったか、見直しなさい。', '現場に仕事を詰めこみすぎていないか、見直しなさい。', '確認を1か所に集めすぎていないか、見直しなさい。', '改善を後回しにして、ためこんでいないか見直しなさい。'];
  const ZERO = ['まず、何を目指すのかを決めなさい。', 'まず、手を動かしなさい。', 'まず、結果を確かめなさい。'];
  // 砕けた工程を、回数ごとにまとめて言う（例：計画は5回、改善は4回でつぶれた）
  function fell(n, gone) {
    const g = []; gone.forEach(i => { const e = g.find(e => e.v === n[i]); e ? e.a.push(i) : g.push({ v: n[i], a: [i] }); });
    const at = v => v ? v + '回' : '1周もしないうち';
    return g.length === 1 ? `${names(gone)}が${at(g[0].v)}${g[0].v ? 'で' : 'に'}つぶれた` : g.sort((a, b) => b.v - a.v).map((e, k) => `${names(e.a)}は${at(e.v)}${k < g.length - 1 ? '' : e.v ? 'で' : 'に'}`).join('、') + 'つぶれた';
  }
  return (n, gone, sales, flip, lost = 0) => {
    const hi = Math.max(...n), lo = Math.min(...n), all = [0, 1, 2, 3], H = all.filter(i => n[i] === hi), L = all.filter(i => n[i] === lo), a = n[1], y = sales.toLocaleString('ja-JP');
    const drop = `${lost.toLocaleString('ja-JP')}万円取りこぼした`, KEEP = '計画、実行、確認、改善。この順番を守りなさい。', f = flip.length && FLIP[Object.keys(FLIP).find(k => flip.includes(k))];
    const dead = i => gone.includes(i);
    if (!hi) return gone.length ? ['1周もしないうちにつぶれたか。これでは話にならない。', '役割と順番を決めて、出直しなさい。'] : ['1周も回っていないのでは、話にならない。', '小さい仕事でいい。まず最後まで回しなさい。'];
    if (!a) return [`売上は0円だ。実行が${dead(1) ? '1周もしないうちにつぶれた' : '1周も回っていない'}からだ。`, dead(1) ? FIX[1] : MORE[1]];
    if (!lo) return [`売上${y}万円で止まったのは、${names(L)}が${L.every(dead) ? '1周もしないうちにつぶれた' : '1周も回っていない'}からだ。`, L.length > 1 ? '4つの工程がそろって、初めて仕事になる。' : ZERO[L[0]] || MORE[3]];
    if (sales < 300 && sales + lost >= 300) return [`売上${y}万円で止まったのは、順番が入れ替わって${drop}からだ。`, flip.length === 1 ? f[1] : KEEP];
    if (sales < 300) return [`売上${y}万円では足りない。実行が${a}回${dead(1) ? 'でつぶれた' : 'しか回っていない'}からだ。`, flip.length ? 'しかも順番まで入れ替わっている。段取りから組み直しなさい。' : dead(1) ? FIX[1] : 'すぐ実行に移れるように、段取りを見直しなさい。'];
    const good = sales >= 2100 ? '売上は文句なしだ。' : sales >= 1000 ? '売上はいい数字だ。' : '売上はまずまずだ。';
    if (gone.length === 4 && lost) return [good + `ただ、順番が入れ替わって${drop}。最後は全員がつぶれた。`, '順番を守れる段取りに、組み直しなさい。'];
    if (gone.length === 4) return [good + 'ただ、最後は全員がつぶれた。', hi === lo ? '次は、休みも入れた日程を組みなさい。' : `まず、${lo}回で倒れた${names(L)}から立て直しなさい。`];
    if (flip.length > 2) return [good + `ただ、途中で順番が大きく入れ替わ${lost ? `り、${drop}` : 'った'}。`, KEEP];
    if (flip.length) return [good + `ただ、${f[0]}${lost ? `せいで、${drop}` : ''}。`, f[1]];
    if (lost) return [good + `ただ、途中で順番が入れ替わって、${drop}。`, '順番の乱れに気づいたら、すぐに戻しなさい。'];
    if (gone.length > 1) { const v = Math.min(...gone.map(i => n[i])), f = gone.filter(i => n[i] === v); if (f.length < gone.length) return [good + `ただ、${fell(n, gone)}。`, `まず、先に倒れた${names(f)}の負担を減らしなさい。`]; }
    if (gone.length) return [good + `ただ、${fell(n, gone)}。`, gone.length > 1 ? '同じことをくり返さないように、原因を調べて報告しなさい。' : FIX[gone[0]]];
    if (hi - lo > 1) return [good + `ただ、${H.length === 3 ? 'ほかの工程' : names(H)}の${hi}回に対し、${L.length === 3 ? 'ほかの工程' : names(L)}は${lo}回しか回っていない。`, L.length > 1 ? '先に進んだ工程から、人を回しなさい。' : MORE[L[0]]];
    if (hi > lo) return [good + `ただ、${L.length === 3 ? 'ほかの3つ' : names(L)}が1回${L.length > 1 ? 'ずつ' : ''}足りない。`, `そこを詰めれば、${hi}サイクルに届いたぞ。`];
    return [good + '回数も順番も、きれいにそろっている。', sales >= 2100 ? 'このやり方を、ほかのチームにも教えなさい。' : sales >= 1000 ? 'この形を崩さずに、来期は倍を目指しなさい。' : 'この形のまま、あと1周伸ばしなさい。'];
  };
})();

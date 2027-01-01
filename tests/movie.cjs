// node tests/movie.cjs（Playwright + Chromium）。動画の構成50案の、見本・色・保存・録画・Gif を確かめる。
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..'), origin = 'http://localhost/pdca_cycle/';
let browser;
async function open({ width = 390, height = 844, store = {} } = {}) {
  const c = await browser.newContext({ viewport: { width, height }, locale: 'ja-JP' }), p = await c.newPage();
  p.setDefaultTimeout(40000); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) p.errors.push(m.text().slice(-250)); });
  await p.addInitScript(store => {
    if (!sessionStorage.seen) { sessionStorage.seen = 1; for (const k in store) localStorage.setItem(k, store[k]); }
    // 合成した音を読み出していないか、作った URL を手放しているかを数える
    const done = new WeakSet(), render = OfflineAudioContext.prototype.startRendering, read = AudioBuffer.prototype.getChannelData;
    window.reads = 0; window.urls = 0;
    OfflineAudioContext.prototype.startRendering = function () { this.addEventListener('complete', e => done.add(e.renderedBuffer)); return render.call(this); };
    AudioBuffer.prototype.getChannelData = function (c) { if (done.has(this)) window.reads++; return read.call(this, c); };
    const make = URL.createObjectURL, drop = URL.revokeObjectURL;
    URL.createObjectURL = b => { window.urls++; return make.call(URL, b); }; URL.revokeObjectURL = u => { window.urls--; return drop.call(URL, u); };
  }, store);
  await p.route('**/*', route => {
    const url = route.request().url(); if (url.startsWith('https://fonts.googleapis.com/')) return route.fulfill({ body: '', contentType: 'text/css' });
    const file = path.resolve(root, url.slice(origin.length).split('?')[0] || 'index.html');
    return url.startsWith(origin) && file.startsWith(root + path.sep) && fs.existsSync(file) ? route.fulfill({ path: file }) : route.abort();
  });
  await p.goto(origin); await p.locator('#boot').waitFor({ state: 'detached' });
  return p;
}
const end = async p => { assert.deepEqual(p.errors, []); await p.context().close(); };

// 全案：つなぎ目、単語が画面に収まること、描いたあとに状態を残さないこと
async function scenes(part) {
  const p = await open();
  const bad = await p.evaluate(async part => {
    const bad = [], words = [['Plan', 'Do', 'Check', 'Action'], ['Participate', 'Demonstrate', 'Counterattack', 'Accomplish']];
    for (let design = 1 + part; design <= 50; design += 4) for (const shape of ['tall', 'wide']) for (const text of words) {
      const col = { own: { word: ['', '', '', ''], edge: ['', '', '', ''] }, side: ['', '', '', ''], shade: ['#080808', '#080808', '#080808', '#080808'], text };
      const c = document.createElement('canvas'), [w, h] = shape === 'tall' ? [180, 320] : [320, 180]; c.width = w; c.height = h;
      const x = c.getContext('2d', { alpha: false, willReadFrequently: true }), s = Movie.scene({ design, shape, col }), shot = t => { s.draw(x, t); return x.getImageData(0, 0, w, h).data; };
      const first = shot(0), last = shot(7.999); let gap = 0; for (let i = 0; i < first.length; i++) gap += Math.abs(first[i] - last[i]);
      if (s.len !== 8) bad.push([design, shape, '長さ', s.len]);
      if (gap / first.length > 18) /* 拍の頭で光る分は許す */ bad.push([design, shape, 'つなぎ目', gap / first.length]);
      for (const t of [.6, 2.6, 4.7, 6.3, 7.5]) if (new Set(new Uint32Array(shot(t).buffer)).size < 12) bad.push([design, shape, '真っさら', t]);
      s.clear();
    }
    return bad;
  }, part);
  assert.deepEqual(bad, []); await end(p); console.log(`scenes ${part + 1}/4: loop, both shapes, short and long words OK`);
}

// 色：全案で文字・側面・フチのどれを変えても絵が変わる。同じ色をそろえて選んでも、4文字を見分けられる
async function colors() {
  const p = await open();
  const bad = await p.evaluate(() => {
    const bad = [], none = ['', '', '', ''], all = ['#ff00ff', '#ff00ff', '#ff00ff', '#ff00ff'], c = document.createElement('canvas'); c.width = 180; c.height = 320; const x = c.getContext('2d', { alpha: false, willReadFrequently: true });
    const film = (design, word, side, edge) => { const s = Movie.scene({ design, shape: 'tall', col: { own: { word, edge }, side, shade: none, text: ['Plan', 'Do', 'Check', 'Action'] } }), a = [.7, 3.6, 5.8, 7.4].map(t => { s.draw(x, t); return c.toDataURL(); }).join(); s.clear(); return a; };
    for (let d = 1; d <= 50; d++) { const base = film(d, none, none, none); for (const [n, a] of [['文字', [all, none, none]], ['側面', [none, all, none]], ['フチ', [none, none, all]]]) if (film(d, ...a) === base) bad.push(d + n); }
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    for (const b of document.querySelectorAll('#tc [data-c]')) { const K = Ideas.setup(['Plan', 'Do', 'Check', 'Action'], none.map(() => ({ word: b.dataset.c }))).K.map(rgb); for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) if (Math.hypot(...K[i].map((v, q) => v - K[j][q])) < 40) bad.push(`${b.dataset.c} ${i}${j}`); }
    return bad;
  });
  assert.deepEqual(bad, []); await end(p); console.log('colors: every style reacts to face, side and edge; same colors stay distinct OK');
}

// 一覧→文字→色→プレビュー：見本、止める、色、音、矢印、開き直したとき、前の版の色、15言語
async function picker() {
  const p = await open({ store: { 'pdca-movie': JSON.stringify({ f: ['#080808', '#d7263d', '#080808', '#080808'], e: ['', '', '', ''], r: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'] }) } });
  const dims = () => p.evaluate(() => mcv.width / mcv.height), shot = () => p.evaluate(() => mcv.toDataURL()), at = () => p.getAttribute('#mv', 'data-step');
  const tile = n => p.evaluate(n => document.querySelector(`#mvl [data-n="${n}"] canvas`).toDataURL(), n), sizes = () => p.evaluate(() => [...document.querySelectorAll('#mvl canvas')].filter(c => c.width).length);
  await p.click('#toMovie'); assert.equal(await at(), '1'); assert(await p.isHidden('#mvBack')); assert.equal(await p.locator('#mvl button').count(), 51); assert.equal(await p.locator('#mvl h3').count(), 5);
  assert.equal(await p.locator('#mvl [aria-current]').getAttribute('data-n'), '0');
  let a = await tile(1); await p.waitForFunction(a => document.querySelector('#mvl [data-n="1"] canvas').toDataURL() !== a, a); // 一覧の見本は動いている
  await p.click('#dp'); a = await tile(1); await p.waitForTimeout(300); assert.equal(await tile(1), a); await p.click('#dp');
  await p.evaluate(() => mvl.scrollTop = mvl.scrollHeight); await p.waitForFunction(() => document.querySelector('#mvl [data-n="50"] canvas').width && !document.querySelector('#mvl [data-n="1"] canvas').width); assert(await sizes() < 20); // 見えない見本は手放す
  await p.click('#mvl [data-n="50"]'); assert.equal(await at(), '2'); assert.equal(await sizes(), 0); assert(await dims() < 1); assert(await p.isHidden('#dz') && await p.isHidden('#exportRow') && await p.isHidden('#da'));
  await p.click('#mvBack'); assert.equal(await p.locator('#mvl [aria-current]').getAttribute('data-n'), '50'); assert(await p.evaluate(() => mvl.scrollTop > 0 && mcv.width === 0)); // 選んだところへ戻る
  await p.click('#mvl [data-n="0"]'); assert(await dims() > 1); assert(await p.isHidden('#dp')); a = await shot(); await p.waitForTimeout(250); assert.equal(await shot(), a); // 基本の動画は、文字と色を選ぶ間だけ完成の1枚
  await p.click('#mvBack'); await p.click('#mvl [data-n="1"]'); a = await shot(); await p.waitForTimeout(400); assert.notEqual(await shot(), a);
  a = await shot(); await p.click('#dp'); await p.selectOption('#w-0', { index: 3 }); const word = await p.inputValue('#w-0'); await p.click('#nx'); assert.equal(await at(), '3');
  await p.click('#dp');
  const dot = k => p.evaluate(k => getComputedStyle(document.querySelector(`#tk [data-k=${k}] i`)).backgroundColor, k);
  await p.click('#tw [data-w="0"]'); assert.equal(await dot('f'), 'rgb(255, 74, 61)'); // 選んでいない文字は、案の色を示す
  await p.click('#tw [data-w="1"]'); assert.equal(await dot('f'), 'rgb(215, 38, 61)'); // 前の版で選んだ色は残る
  for (const k of ['f', 'e', 'r']) { await p.click(`#tk [data-k=${k}]`); await p.click('#tw [data-w="-1"]'); a = await shot(); await p.click('#tc [data-c="#a24be0"]'); await p.waitForFunction(a => mcv.toDataURL() !== a, a); }
  await p.click('#tc .rs'); assert.equal(await dot('r'), 'rgb(13, 13, 18)');
  await p.click('#nx2'); assert.equal(await at(), '4'); assert.match(await p.textContent('#videoHint'), /約8秒/); assert.equal(await p.inputValue('#w-0'), word);
  assert.equal(await p.locator('#ds option').count(), 51); assert.equal(await p.locator('#ds optgroup').count(), 5); assert.equal(await p.inputValue('#ds'), '1');
  a = await shot(); await p.waitForTimeout(400); assert.notEqual(await shot(), a); await p.click('#dp'); a = await shot(); await p.waitForTimeout(300); assert.equal(await shot(), a); assert.equal(await p.getAttribute('#dp', 'aria-pressed'), 'true');
  await p.click('#dr'); assert.equal(await p.inputValue('#ds'), '2'); const b = await shot(); assert.notEqual(b, a); await p.waitForTimeout(300); assert.equal(await shot(), b); // 止めたまま別の構成を見られる
  await p.click('#dl'); await p.click('#dl'); assert.equal(await p.inputValue('#ds'), '0'); assert(await dims() > 1); assert.match(await p.textContent('#videoHint'), /約11秒/); await p.click('#dl'); assert.equal(await p.inputValue('#ds'), '50'); assert(await dims() < 1);
  await p.click('#dr'); await p.click('#dp'); a = await shot(); await p.waitForFunction(a => mcv.toDataURL() !== a, a); // 基本の動画も、プレビューでは動く
  await p.click('#s-tall'); await p.click('#s-wide'); assert(await dims() > 1); await p.selectOption('#ds', '7'); assert(await dims() > 1); // 自分で向きを選んだあとは、勝手に変えない
  await p.click('#mvHome'); assert.equal(await p.evaluate(() => mcv.width), 0);
  await p.reload(); await p.locator('#boot').waitFor({ state: 'detached' }); await p.click('#toMovie'); assert.equal(await p.locator('#mvl [aria-current]').getAttribute('data-n'), '7'); await p.click('#mvHome'); assert.equal(await p.locator('#mvl button').count(), 0);
  assert.equal(await p.evaluate(() => reads), 0);
  const missing = await p.evaluate(() => { const need = ['design', 'dprev', 'dnext', 'dstop', 'dplay', 'm3', 'videoMake', 'gifMake', 'gifHint', 'mv1', 'mv4', 'back', 'restyle', 'pickw', 'pickc', 'm14', ...Array.from({ length: 51 }, (_, i) => 'd' + i), 'g1', 'g2', 'g3', 'g4', 'g5']; return Object.entries(LANGS).flatMap(([l, t]) => need.filter(k => !t[k] || l !== 'ja' && /[ぁ-んァ-ヶ]/.test(t[k])).map(k => l + ':' + k)); });
  assert.deepEqual(missing, []); await end(p); console.log('flow: gallery, words, colors, preview, pause, older saved colors, orientation, reload and 15 languages OK');
}

// 実際に作る：録画（縦・横）と Gif、途中でやめる、作り直す
async function make(design, shape, output) {
  const p = await open(); await p.click('#toMovie'); await p.click(`#mvl [data-n="${design}"]`); await p.click('#nx'); await p.click('#nx2'); await p.click('#s-' + shape);
  const quality = output === 'gif' ? '480' : output;
  const action = output === 'gif' ? '#mkGif' : '#mk';
  await p.click('#exportQuality'); await p.click(`#formatList button[value="${quality}"]`);
  assert.equal(await p.inputValue('#ds'),String(design));
  if (output === 'gif') { // 作っている途中で一覧まで戻り、別の構成を選べる
    await p.click(action); await p.evaluate(() => { for (let i = 0; i < 3; i++) mvBack.click(); mvl.querySelector('[data-n="9"]').click(); }); assert.equal(await p.inputValue('#ds'), '9'); await p.waitForFunction(() => !mkGif.disabled); await p.click('#nx'); await p.click('#nx2'); await p.selectOption('#ds', '3'); assert.equal(await p.evaluate(() => localStorage.getItem('pdca-design')), '3'); await p.selectOption('#ds', String(design)); await p.waitForFunction(() => !mk.disabled); assert(await p.isVisible('#dz')); const a = await p.evaluate(() => mcv.toDataURL()); await p.waitForFunction(a => mcv.toDataURL() !== a, a); }
  if (output === '360') { // 録画の途中で画面を離れたら、理由を伝えて見本に戻る
    const hide = v => p.evaluate(v => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await p.click('#mk'); await p.waitForTimeout(900); await hide(true); await p.waitForFunction(() => !mk.disabled); await hide(false);
    assert.match(await p.textContent('#mt'), /画面を離れた/); const a = await p.evaluate(() => mcv.toDataURL()); await p.waitForFunction(a => mcv.toDataURL() !== a, a);
  }
  // パソコンでは、できあがるとそのまま保存される
  const saved = p.waitForEvent('download', { timeout: 60000 });
  await p.click(action); assert(await p.isHidden('#dz')); assert(await p.isHidden('#dp') && await p.isHidden('#da'));
  await p.locator('#after').waitFor(); const file = await saved; assert.match(file.suggestedFilename(), output === 'gif' ? /^pdca-cycle\.gif$/ : /^pdca-cycle\.(mp4|webm)$/); assert.match(await p.textContent('#mt'), /ダウンロードしました/); assert(fs.statSync(await file.path()).size > 10000);
  if (output === 'gif') assert.deepEqual(await p.evaluate(() => gifPreview.decode().then(() => [gifPreview.naturalWidth, gifPreview.naturalHeight])), shape === 'tall' ? [144, 256] : [256, 144]);
  else {
    await p.waitForFunction(() => mvd.readyState > 0);
    const [w, h, sec, wave] = await p.evaluate(async () => { // 録画した音が、無音でも割れてもいないこと
      const a = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await (await fetch(mvd.src)).arrayBuffer()), y = a.getChannelData(0); let top = 0; for (const v of y) top = Math.max(top, Math.abs(v)); return [mvd.videoWidth, mvd.videoHeight, a.duration, top];
    });
    const [width, height] = {240:[426,240], 360:[640,360], 1080:[1920,1080]}[quality];
    assert.deepEqual([w,h], shape === 'tall' ? [height,width] : [width,height]);
    if (quality === '1080') {
      // 音声だけが最後まで残り、映像が途中で止まった録画は見逃さない。
      const last = await p.evaluate(() => new Promise(resolve => {
        const timer = setTimeout(() => resolve(-1), 10000);
        mvd.currentTime = 7.9;
        mvd.requestVideoFrameCallback((_, f) => { clearTimeout(timer); resolve(f.mediaTime); });
      }));
      assert(last > 7.5, '1080p last frame: ' + last);
    }
    assert(sec > 7.8 && sec < 9, String(sec)); assert(wave > .1 && wave < .95, String(wave));
  }
  assert.equal(await p.evaluate(() => reads), 0); await p.click('#rm'); assert(await p.isVisible('#dz'));
  assert.equal(await p.inputValue('#ds'),String(design));
  assert.equal(await p.textContent('#exportQuality'),quality+'p');
  assert(await p.isEnabled('#mk') && await p.isEnabled('#mkGif')); assert.equal(await p.evaluate(() => urls), 0);
  await p.click('#mvHome'); assert.deepEqual(await p.evaluate(() => [mcv.width, urls]), [0, 0]); await end(p); console.log(`make ${design} ${shape} ${output} OK`);
}
(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try { await Promise.all([scenes(0), scenes(1), colors()]); await Promise.all([scenes(2), scenes(3)]); await picker(); await make(12, 'tall', 'gif'); await make(5, 'tall', '360'); await make(42, 'tall', '360'); await make(17, 'wide', '240'); await make(4, 'tall', '1080'); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

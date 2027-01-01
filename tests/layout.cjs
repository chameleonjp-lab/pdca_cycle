// CHROMIUM_PATH=... node tests/layout.cjs
// 全言語で操作できるかを画面上の位置で確認。縦スクロール可能な欄は、下端まで動かして確認する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const root = path.resolve(__dirname, '..');
const sizes = [[320,568],[390,844],[402,874],[430,932],[568,320],[844,390],[874,402],[932,430],[375,510]];

async function inspect(lang) {
  const $ = id => document.getElementById(id), click = id => $(id).click();
  const fail = msg => { throw Error(innerWidth + 'x' + innerHeight + ' ' + lang + ' ' + msg); };
  function fits(selector) {
    for (const e of document.querySelectorAll(selector)) {
      if (e.clientWidth && e.scrollWidth > e.clientWidth + 2) fail('overflow ' + (e.id || e.tagName) + ' in ' + selector);
    }
  }
  function reachable(selector) {
    const buttons = document.querySelectorAll(selector);
    if (!buttons.length) fail('missing ' + selector);
    for (const e of buttons) {
      const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!r.height || !r.width || !e.contains(hit)) fail('covered ' + (e.id || selector) + ' by ' + hit?.id);
    }
  }
  $('ls').value = lang;
  $('ls').dispatchEvent(new Event('change'));
  fits('#menu,#menu button,h1');
  reachable('#ls,#go,#toAuto,#toHow,#toShop,#toMovie,#settingsOpen');
  click('toHow'); fits('#how'); $('how').close();
  click('settingsOpen'); fits('#qualitySettings');
  click('videoQuality'); fits('#formats'); reachable('#formatClose'); $('formats').close(); $('qualitySettings').close();
  click('toShop'); fits('#shop,#shop h2,#money,#items'); reachable('#shopHome,#b-f0');
  if ($('money').getBoundingClientRect().left < document.querySelector('#shop h2').getBoundingClientRect().right - 1 &&
      $('money').getBoundingClientRect().top < document.querySelector('#shop h2').getBoundingClientRect().bottom - 1) fail('shop title covers savings');
  click('shopHome');
  click('toMovie');
  for (const step of [1,2,3,4]) {
    fits('#mv,#mv h2,#mvl,#mvl button,#dz,#exportRow,#pk,#tp,#mc,#makeActions button'); reachable('#mvHome,#dp');
    if (step === 1) {
      if ($('mvl').scrollHeight < $('mvl').clientHeight * 2) fail('gallery rows collapsed');
      reachable('#mvl [data-n="0"]'); $('mvl').scrollTop = $('mvl').scrollHeight; reachable('#mvl [data-n="50"]');
      document.querySelector('#mvl [data-n="50"]').click(); continue;
    }
    reachable('#mvBack');
    if ($('box').clientHeight < 30) fail('preview missing at step ' + step);
    if (step === 2) { reachable('#nx'); click('nx'); }
    else if (step === 3) { reachable('#nx2'); click('nx2'); }
    else { reachable('#ds,#dl,#dr,#exportQuality,#da'); $('mc').scrollTop = $('mc').scrollHeight; reachable('#mk,#mkGif'); }
  }
  click('mvHome');
  click('go');
  for (let i = 0; i < 2; i++) {
    // 売上が増えて順番が崩れたときだけ現れる倍率表示。空の状態では重なりを検出できない。
    const [amount,unit] = Lang.money(9876);
    $('sv').textContent = amount; $('su').textContent = unit;
    $('sr').textContent = msg('rt',Lang.rate(6)); $('sr').hidden = false;
    for (const el of document.querySelectorAll('#slots q')) el.textContent = lang === 'ja' ? 'Aまで99%' : '→A 99%';
    await Promise.resolve();
    const sale = $('sale').getBoundingClientRect(), sound = $('snd').getBoundingClientRect();
    if (sale.top < sound.bottom && sale.right > sound.left && sale.left < sound.right) fail('savings cover sound');
    fits('header,#sale,#sv,#sr,#slots,#slots q,footer,#pw button,#nb');
    reachable('#home,#snd,#again,#hp,#sz');
    if (i && innerHeight <= 560 && innerWidth < 500 && !$('at2').contains($('tl'))) fail('short portrait uses landscape controls');
    click('sz');
  }
  click('home');
  click('toAuto'); await Promise.resolve();
  reachable('#sb button');
  document.querySelector('#sb button').click();
  await Promise.resolve(); await Promise.resolve();
  if (!$('perk').hidden) {
    fits('#perk,#pc');
    document.querySelector('#pc button').click();
  }
  await Promise.resolve();
  fits('#auto,#ah,#as,#aj,#ai,#ao,#ao button,#ap button');
  reachable('#hp,#sz');
  if (document.querySelectorAll('#ao button').length !== 3) fail('advertising choices missing');
  $('auto').scrollTop = $('auto').scrollHeight;
  reachable('#av');
  $('auto').scrollTop = 0;
  click('home');
}
(async () => {
  const b = process.env.WEBKIT_PATH
    ? await webkit.launch({executablePath: process.env.WEBKIT_PATH})
    : await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  try {
    const p = await b.newPage({isMobile:true,hasTouch:true,locale:'ja-JP',reducedMotion:'reduce'});
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.route('**/*', r => {
      const u = new URL(r.request().url());
      const f = path.resolve(root, '.' + (u.pathname === '/' ? '/index.html' : u.pathname));
      if (u.origin !== 'https://game.test' || !f.startsWith(root + path.sep) || !fs.existsSync(f)) return r.abort();
      return r.fulfill({path:f});
    });
    await p.addInitScript(() => {
      localStorage.setItem('pdca-guide2', 'play,auto,tap');
      localStorage.setItem('pdca-quality-v1', JSON.stringify({video:'240'}));
      // 事業Fの3択。長い見出し、金額、取得済みの強みも含める。
      const auto = {rev:9,cash:2500000,n:5,sum:1,lv:2,wear:10,cyc:60,fast:0,at:3.05,sec:1,clear:0,
        ev:{k:'ad',s:0,t:20,pick:0,hot:0,v:2},gap:40,seen:2,last:'ad',tip:1,met:1,
        past:[3,3,3,3,3],card:['s1','s2','g1','g2'],offer:['s3','g3','b3']};
      localStorage.setItem('pdca-save', JSON.stringify({earn:987654,auto}));
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(k,...a) { return k.includes('webgl') ? null : get.call(this,k,...a); };
    });
    const ready = () => p.locator('#boot').waitFor({state:'detached',timeout:45000});
    await p.goto('https://game.test/'); await ready();
    const langs = await p.locator('#ls option').evaluateAll(a => a.map(e => e.value));
    assert.equal(langs.length,15);
    for (const [width,height] of sizes) {
      await p.setViewportSize({width,height});
      for (const lang of langs) await p.evaluate(inspect,lang);
    }
    // 小さな盤面で中断・再読込しても「続ける」の文とボタンが切れない。
    await p.selectOption('#ls','ja');
    await p.tap('#go'); await p.tap('#sz');
    await p.keyboard.press('ArrowLeft',{delay:100});
    await p.reload(); await ready();
    for (const [width,height] of sizes) {
      await p.setViewportSize({width,height});
      for (const selector of ['#hm','#hb']) {
        const r = await p.locator(selector).boundingBox();
        assert(r && r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, selector + ' ' + width);
      }
    }
    await p.tap('#hb'); assert(await p.isHidden('#hold'));
    assert.deepEqual(errors,[]);
    console.log('layout ok', sizes.length * langs.length, 'language/viewports + resume');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

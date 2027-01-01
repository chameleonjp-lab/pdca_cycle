// node tests/gameplay.cjs (Playwright + Chromium). 実際の貯金・公開先には接続しない。
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const Core = new Function(fs.readFileSync(root+'/js/core.js','utf8')+';return Core')();
const R = new Function(fs.readFileSync(root+'/js/auto.js','utf8').split('const Auto =')[0]+';return Rule')();

function timing() {
  const d = R.make();
  for (let i=0; i<35; i++) R.tick(d,.05);
  assert.equal(R.tap(d)?.t,'just','初めて流れてくるD');
  assert.equal(R.tap(d),null,'同じ文字の二重タップ');
  for (const [offset,type] of [[.08,'just'],[.0801,'good'],[.2,'good'],[.2001,'late'],[-.2,'good'],[-.2001,'early']]) {
    assert.equal(R.tap({...R.make(),at:(5+offset)/4}).t,type);
  }
  // 古い候補だけが残る場合、表示できない強みの画面で停止しない。
  const stale = {...R.make(),offer:['s1','g1','b1']};
  assert.equal(R.offer(stale),null);
  assert.equal(stale.offer,null);
  const dup = {...R.make(),n:1,past:[1],offer:['s1','s1','s1']};
  assert.equal(new Set(R.offer(dup)).size,3);
  const gap = {...R.make(),at:1e6,hit:0,run:3,pot:25};
  assert.equal(R.tick(gap,.01).filter(e=>e.t==='skip').length,1);
  assert.equal(gap.run,0); assert.equal(gap.pot,25); assert(gap.gold>gap.hit);
  const bad = {...R.make(),ev:{k:'ad',s:0,t:1,pick:0,hot:1,v:3}};
  for (const i of [-1,3,'length','1',null]) {
    assert.equal(R.pick(bad,i),false);
    assert.equal(R.valid({...bad,ev:{...bad.ev,pick:i}}),false);
  }
  console.log('First tap, exact edges, duplicates and stale saves OK');
}

function career() {
  let d=R.make(), seed=1;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const seen=new Set();
  for(let i=0;i<120000&&!d.clear;i++){
    R.tick(d,.05,rnd);
    if (R.asking(d)) { seen.add(d.ev.k); assert(R.pick(d,0)); R.judge(d); }
    if (Math.abs(d.at*4-Math.round(d.at*4))<.05) R.tap(d,rnd);
    if (d.run>=16) R.bank(d);
    if (d.lv<3) R.use(d,'level');
    if (d.wear>=15) R.use(d,'heal');
    if (R.invest(d)) {
      const choices = R.offer(d,rnd);
      d=R.fill(JSON.parse(JSON.stringify(d)));
      assert.deepEqual(R.offer(d,rnd),choices);
      assert(R.choose(d,choices[0]));
    }
    assert(R.valid(d));
  }
  assert.equal(seen.size,6); assert.equal(d.n,5); assert.equal(d.clear,1);
  assert.equal(d.card.length,5); assert.equal(d.end.cyc,d.all);
  const saved = {...d.end};
  assert(!R.tick(d,.05,rnd).some(e=>e.t==='clear'));
  assert.deepEqual(d.end,saved);
  console.log('Six businesses, events, investment, saving during card choice and IPO OK');
}

function pendingRun() {
  const s=Core.make();
  for(let i=0;i<4;i++) {
    Core.launch(s,18);
    for(let j=0;j<200;j++) Core.step(s);
  }
  // 売上が増えないようにDoは破損済み。900万円を入金してからホームに戻った状態。
  s.rs[1].st='gone'; s.rs[1].w=0;
  return [1,Math.floor(Date.now()/1000),0,900,0,0,900,0,0,0,0,'0000','','',
    ...s.rs.map(o=>[o.th-o.home,Math.round(o.home/Core.TAU),o.ph,o.wp,o.w,o.dir,o.laps,['run','stop','gone'].indexOf(o.st),o.give,o.take])];
}

async function browserChecks(b) {
  const errors=[];
  const p=await b.newPage({viewport:{width:402,height:874},locale:'ja-JP',hasTouch:true,isMobile:true});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='https://game.test') return r.abort();
    const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
    return fs.existsSync(f)?r.fulfill({path:f}):r.abort();
  });
  await p.addInitScript(run=>{
    // 音声機能のない端末でも会話、ゲーム、式典が最後まで進む。
    window.AudioContext=window.webkitAudioContext=undefined;
    if(!localStorage.getItem('pdca-save')) {
      localStorage.setItem('pdca-save',JSON.stringify({earn:900,used:0}));
      localStorage.setItem('pdca-run',JSON.stringify(run));
    }
  },pendingRun());
  const click=async(...ids)=>{for(const id of ids) await p.click(id)};
  const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pdca-save')));
  const boot=()=>p.locator('#boot').waitFor({state:'detached'});
  const resume=async auto=>{
    await p.evaluate(x=>{
      const k='pdca-save', d=JSON.parse(localStorage.getItem(k));
      d.auto=x; localStorage.setItem(k,JSON.stringify(d));
    },auto);
    await p.reload({waitUntil:'domcontentloaded'}); await boot();
    assert(await p.isVisible('#ga'));
    await click('#toAuto','#sb button');
  };
  await p.goto('https://game.test/',{waitUntil:'domcontentloaded'}); await boot();
  await click('#toShop','#b-f0','#shopHome','#go','#gy');
  assert(await p.isDisabled('[data-p=boost]'),'残り50万円で100万円は使えない');
  await p.evaluate(()=>{const b=document.querySelector('[data-p=boost]'); b.disabled=false; b.click();});
  assert.equal((await save()).used,0);
  await click('#home');
  assert.equal(Object.keys((await save()).own).length,1);
  // 初回の申し出を断ってから、改めて引き受ける。説明の途中で抜けられる。
  for(const i of [1,0]) {
    await click('#toAuto',...Array(4).fill('#sb button'),'#sb [data-c="'+i+'"]','#sb button');
    if(i) assert(await p.isVisible('#go'));
  }
  await click('#gx','#gs','#home');
  assert((await save()).auto.met);
  await resume({...R.make(),n:1,past:[1],card:['s1'],cash:10000,met:1,tip:1,offer:['s2','g1','b1']});
  assert(await p.isHidden('#perk'));
  assert.match(await p.textContent('[data-k=boost] span'),/25秒/);
  await click('[data-k=boost]','#home');
  assert((await save()).auto.fast>15);
  console.log('Shop balance, disabled-button bypass, first visit branches, guide and boost duration OK');

  // 最後の事業から上場へ。縦横両方で全表彰と終盤の各場面を描き、戻って再生し直す。
  await resume({...R.make(),n:5,past:[1,1,1,1,1],card:['s1','s2','s3','b1','b2'],met:1,tip:1,cash:R.LIST,all:200});
  await click('#av');
  await p.waitForFunction(()=>window.Ending?.now>0);
  for(const [width,height] of [[402,874],[874,402]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>{
      const t=Ending.T;
      for(const n of [1,4,...t.S.map(s=>s.t+1),t.quiet+.1,t.h0,t.q1,t.q2,t.k6,t.hand,t.flick,t.fan+1]) Ending.at(n);
    });
  }
  await click('#ek');
  assert.equal(await p.locator('#ef li').count(),6);
  const fin=(await save()).fin; assert.equal(fin.cyc,200);
  await click('#ev','#ek','#eg','#home','#settingsOpen','#toEnd','#ek');
  assert(await p.isHidden('#eg')); await click('#eh');
  assert(await p.isVisible('#go'));
  assert.deepEqual((await save()).fin,fin);
  assert.deepEqual(errors,[]);
  console.log('Ceremony, both orientations, replay, return and preserved report OK');
}

(async()=>{
  timing(); career();
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-webgl']});
  try { await browserChecks(b); } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

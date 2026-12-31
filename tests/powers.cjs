// 滑っている間に使う3つのボタン：料金・上限・効果、貯金、途中からの再開、スキップの答え合わせ
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const Core=new Function(fs.readFileSync(root+'/js/core.js','utf8')+';return Core')();
const Rule=new Function(fs.readFileSync(root+'/js/auto.js','utf8').split('const Auto =')[0]+';return Rule')();
const copy=x=>JSON.parse(JSON.stringify(x)),end=S=>{S=copy(S);while(!S.over)Core.step(S);return S;};
function ride(sec=22){const S=Core.make();let t=0,i=0;while(t<sec){while(i<4&&t>=[0,.9,1.9,2.8][i])Core.launch(S,[17,15,13,16][i++]);Core.step(S);t+=Core.H;}S.sales=900;S.lost=0;return S;}
// 途中の控え（数字だけの配列）を、計算できる形に戻す。並びは js/main.js の Run と同じ
function unpack(o){
  const a=JSON.parse(o),S=Core.make();assert.equal(a[0],1);
  ['sales','spent','lost','banked','paid','boost','heal','fix'].forEach((k,i)=>S[k]=a[3+i]);S.lv=[...a[11]].map(Number);
  for(const [i,k] of [[12,'touch'],[13,'flip']])S[k]=Object.fromEntries(a[i]?a[i].split(',').map(v=>[v,1]):[]);
  S.rs=a.slice(14).map(([d,n,ph,wp,w,dir,laps,st,give,take],c)=>({c,th:n*Core.TAU+d,home:n*Core.TAU,dir,give,take,w,ph,wp,laps,st:['run','stop','gone'][st]}));S.next=S.rs.length;return S;
}
function rules(){
  const S=ride(),n=()=>Core.net(S),all=f=>S.rs.forEach(f);
  assert.equal(Core.deny(Core.make(),'boost'),'wait');
  S.sales=9000;all(o=>o.give=o.take=0);
  assert.equal(Core.deny(S,'heal'),'fine');assert(!Core.risk(S));
  for(const cost of [100,300,500]){const v=S.rs.map(Core.speed),m=n();assert.equal(Core.use(S,'boost').cost,cost);assert.equal(m-n(),cost);all((o,i)=>assert(Core.speed(o)>v[i]||v[i]>=22));}
  assert.equal(Core.deny(S,'boost'),'max');assert.equal(Core.use(S,'boost'),null);
  for(const cost of [200,500]){all(o=>o.give=o.take=1);assert(Core.risk(S));assert.equal(Core.use(S,'heal').cost,cost);all(o=>assert.equal(o.give+o.take,0));}
  S.rs[1].give=1;assert.equal(Core.deny(S,'heal'),'max');
  assert.equal(Core.use(S,'level').cost,300);assert.deepEqual(S.lv,[1,1,1,1]);assert.equal(Core.use(S,'level').cost,600);assert.deepEqual(S.lv,[2,2,2,2]);assert.equal(Core.deny(S,'level'),'max');
  const one=ride();one.rs[0].st='gone';one.rs[0].give=1;one.rs[1].give=1;const w=one.rs[0].w;Core.use(one,'boost');Core.use(one,'heal');assert.equal(one.rs[0].w,w);assert.equal(one.rs[0].give,1);assert.equal(one.rs[1].give,0); // 砕けた文字には効かない
  const poor=ride();poor.sales=99;assert.equal(Core.deny(poor,'boost'),'money');assert.equal(Core.use(poor,'boost'),null);assert.equal(poor.spent,0);
  const stop=ride();stop.rs[0].st='stop';stop.rs[0].w=0;Core.use(stop,'boost');assert.equal(stop.rs[0].st,'run');assert(Core.speed(stop.rs[0])>1.5);
  assert.deepEqual(end(S),end(copy(S)));
  for(const o of end(S).rs)assert(Number.isSafeInteger(o.laps));
  console.log('rules ok');
}
// 事業拡大のタップ：赤い枠の内と外、押し忘れ、受け取り、強み、自動の売上
function taps(){
  const at=(x,o={})=>Object.assign(Rule.make(),{at:x/4,gold:0,...o});
  let d=at(5),r=Rule.tap(d);assert.equal(r.t,'just');assert(r.add>0);assert.equal(d.pot,r.add);assert.equal(Rule.tap(d),null); // 同じ文字は1回だけ
  d.at=6.15/4;const two=Rule.tap(d);assert.equal(two.t,'good');assert.equal(d.run,2);
  const pot=d.pot,cash=d.cash,sum=d.sum,safe=copy(d);d.at=7.4/4;r=Rule.tap(d);assert(['early','late'].includes(r.t));assert.equal(r.lost,pot);assert.equal(d.pot,0);assert.equal(d.run,0);
  Object.assign(safe,{card:['b3'],n:1,past:[3]});safe.at=7.4/4;Rule.tap(safe);assert.equal(safe.pot,Math.floor(pot/2)); // 始末書
  d=at(5,{cash,sum});Rule.tap(d);const v=d.pot;assert.equal(Rule.bank(d).v,v);assert.equal(d.cash,cash+v);assert.equal(d.sum,sum+v);assert.equal(d.pot,0);assert.equal(Rule.bank(d).v,0); // 二重に受け取れない
  d=at(5);for(let k=5;k<5+Rule.TAP.cap;k++){d.at=k/4;d.gold=0;r=Rule.tap(d);}assert(r.hot);assert(d.hot>0);
  d=at(5,{n:2,past:[3,3]});assert.equal(Rule.owe(d),2);for(let i=0;i<2;i++){const o=Rule.offer(d);assert.equal(new Set(o).size,3);assert(!Rule.choose(d,'x'));assert(Rule.choose(d,o[0]));}assert.equal(Rule.offer(d),null);assert.equal(new Set(d.card).size,2);assert(Rule.valid(d));
  console.log('taps ok');
}
(async()=>{
  rules();taps();
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const start=ride();start.rs[1].give=1;
  const p=await b.newPage({viewport:{width:390,height:700},locale:'ja-JP'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('pdca-guide2','play,auto,tap'));
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='https://game.test')return r.abort();const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return fs.existsSync(f)?r.fulfill({path:f}):r.abort();});
  await p.addInitScript(()=>{const f=sessionStorage.getItem('fin');if(f){sessionStorage.removeItem('fin');sessionStorage.removeItem('pdca-run');localStorage.removeItem('pdca-run');localStorage.setItem('pdca-save',f);}});
  await p.addInitScript(()=>{const k=sessionStorage.getItem('keep');if(k){sessionStorage.removeItem('keep');sessionStorage.setItem('pdca-run',k);}});
  await p.addInitScript(st=>{if(!localStorage.first){localStorage.first='1';localStorage.setItem('pdca-save',JSON.stringify({earn:1000,own:{},corp:{rev:7,cash:5}}));sessionStorage.setItem('pdca-run',st);}},JSON.stringify({t:Date.now(),S:start}));
  const raw=()=>p.evaluate(()=>localStorage.getItem('pdca-run')),run=async()=>unpack(await raw()),bank=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pdca-save')));
  const enter=async()=>{await p.locator('#boot').waitFor({state:'detached',timeout:40000});await p.click('#hb');};
  await p.goto('https://game.test/',{waitUntil:'domcontentloaded'});await enter();
  const size=()=>p.evaluate(()=>document.getElementById('stage').clientHeight),h=await size();
  // 貯金に入れたあとで使っても、使った分が戻らない
  await p.evaluate(()=>dispatchEvent(new Event('pagehide')));
  await p.click('[data-p=level]');assert.equal(await size(),h);
  let s=await run();assert.equal(s.spent,300);assert.deepEqual(s.lv,[1,1,1,1]);
  await p.click('[data-p=heal]');s=await run();assert.equal(s.spent,500);assert.equal(s.heal,1);
  let k=await bank();assert.equal(k.earn-1000,s.sales);assert.equal(k.used,500);assert.deepEqual(k.corp,{rev:7,cash:5}); // 前の「会社をつくる」の記録は、消えずに残る
  // 途中で読み直しても、回数・レベル・貯金が残る
  await p.reload({waitUntil:'domcontentloaded'});await enter();s=await run();assert.equal(s.spent,500);assert.deepEqual(s.lv,[1,1,1,1]);
  // ホームに戻っても、開き直しても、続きから遊べる。出入りをくり返しても貯金は二重に増えない
  await p.click('#home');s=await run();const cash=(await bank()).earn,laps=s.rs.map(o=>o.laps);assert.equal(cash-1000,s.sales);assert((await raw()).length<400);assert.match(await p.textContent('#gr'),/続きから/);
  await p.reload({waitUntil:'domcontentloaded'});await p.locator('#boot').waitFor({state:'detached',timeout:40000});
  assert(await p.isVisible('#go'));assert.match(await p.textContent('#gr'),/続きから/);assert.equal((await bank()).earn,cash);
  await p.click('#go');await p.evaluate(()=>dispatchEvent(new Event('pagehide')));s=await run();s.rs.forEach((o,i)=>assert(o.laps>=laps[i]));assert.equal(s.spent,500);assert.equal((await bank()).earn-1000,s.sales);
  // 使ったあとのスキップは、最後まで待った結果と同じ
  await p.waitForFunction(()=>!document.getElementById('sk').disabled);
  if(await p.isEnabled('[data-p=boost]'))await p.click('[data-p=boost]');
  await p.waitForTimeout(100);await p.evaluate(()=>dispatchEvent(new Event('pagehide')));s=await run();const last=end(s);
  await p.waitForFunction(()=>!document.getElementById('sk').disabled);await p.click('#sk');
  const seen=await p.evaluate(()=>({laps:[...document.querySelectorAll('#rl .v')].map(e=>parseInt(e.textContent)),sales:+document.getElementById('rs').textContent.replace(/,/g,''),spent:document.getElementById('rx').textContent}));
  assert.deepEqual(seen.laps,last.rs.map(o=>o.laps));assert.equal(seen.sales,last.sales);assert(seen.spent.includes(String(last.spent)));
  k=await bank();assert.equal(k.earn-k.used,1000+last.sales-last.spent);
  // やり直すと、すべて元に戻る。ホームに光る輪が残らない
  await p.click('#retry');assert(await p.isDisabled('[data-p=boost]'));assert(await p.isVisible('#goal'));assert.equal(await raw(),null);
  assert.equal((await bank()).used,k.used);assert.deepEqual(errors,[]);
  // 残り1文字か、Doが砕けたときだけ、スキップが点滅する
  for(const [gone,want] of [[[],false],[[0],false],[[1],true],[[0,2,3],true]]){
    const S=ride(9);S.sales=0;gone.forEach(i=>{S.rs[i].st='gone';S.rs[i].w=0;});
    await p.evaluate(s=>{sessionStorage.setItem('keep',s);},JSON.stringify({t:Date.now(),S}));
    await p.reload({waitUntil:'domcontentloaded'});await enter();await p.waitForFunction(()=>!document.getElementById('sk').disabled);
    assert.equal(await p.evaluate(()=>document.getElementById('sk').classList.contains('call')),want,'点滅 '+gone);
  }
  // 「エンディングを見る」は、一度見た人にだけ出る。壊れた記録では出さない
  for(const [fin,want] of [[null,false],[{t:1,time:'x'},false],[{t:1,time:700,cyc:120,bold:3,asks:5,part:0},true]]){
    await p.evaluate(f=>sessionStorage.setItem('fin',JSON.stringify({fin:f})),fin);await p.reload({waitUntil:'domcontentloaded'});await p.locator('#boot').waitFor({state:'detached'});
    await p.evaluate(()=>document.getElementById('settingsOpen').click());
    assert.equal(await p.locator('#toEnd').isVisible(),want,'見返す');
  }
  // 事業拡大：古い記録から続けると、進んだ分の強みを選ぶ。選ぶ間は止まり、帯に合わせて押すとボーナスになる
  const old={rev:9,cash:2.5e6,n:1,sum:1,lv:2,wear:10,cyc:60,fast:0,at:3.05,sec:1,clear:0,ev:null,gap:40,seen:2,last:'ad',tip:1,met:1,past:[3]};
  await p.evaluate(a=>sessionStorage.setItem('fin',JSON.stringify({auto:a})),old);await p.reload({waitUntil:'domcontentloaded'});await p.locator('#boot').waitFor({state:'detached'});
  const now=()=>p.evaluate(()=>{dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage.getItem('pdca-save')).auto;});
  await p.click('#toAuto');await p.waitForTimeout(600);if(await p.isVisible('#sb button'))await p.click('#sb button');
  await p.locator('#perk').waitFor();const held=await now();await p.waitForTimeout(400);assert.equal((await now()).at,held.at);
  await p.click('#pc button');assert(await p.isHidden('#perk'));assert.equal((await now()).card.length,1);
  const got=await p.evaluate(()=>new Promise(ok=>{let k=0;const f=()=>{dispatchEvent(new Event('pagehide'));const a=JSON.parse(localStorage.getItem('pdca-save')).auto,x=a.at*4;if(!k)k=Math.ceil(x+.3);const near=Math.round(x);if(near<k||near<=a.hit||Math.abs(x-near)>.15)return requestAnimationFrame(f);document.getElementById('tapB').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}));dispatchEvent(new Event('pagehide'));ok(JSON.parse(localStorage.getItem('pdca-save')).auto);};f();}));
  assert.equal(got.run,1);assert(got.pot>0);await p.click('#bk');const paid=await now();assert.equal(paid.pot,0);assert(paid.cash>=got.cash+got.pot);
  assert.deepEqual(errors,[]);
  await b.close();console.log('screen ok');
})().catch(e=>{console.error(e);process.exit(1);});

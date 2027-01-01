// node tests/browser.cjs (Playwright + Chromium). No external services or production saves.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const origin = 'http://localhost/pdca_cycle/';
let browser;
async function page({gl=false, reject='', bad=false, silent=false, delay=false, audio=false}={}) {
  const p = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'ja-JP'});
  await p.addInitScript(()=>localStorage.setItem('pdca-guide2','play,auto,tap'));
  p.setDefaultTimeout(35000);
  p.errors = [];
  p.on('pageerror',e=>p.errors.push(e.message));
  p.on('console',m=>{ if (m.type()==='error'&&!m.text().startsWith('Failed to load resource')) p.errors.push(m.text().slice(-250)); });
  if(audio) await p.addInitScript(()=>{
    // 合成したバッファの読み出しで雑音が混ざる環境を想定。読み出したら失敗。
    const done=new WeakSet(), render=OfflineAudioContext.prototype.startRendering;
    const samples=AudioBuffer.prototype.getChannelData;
    window.audit={reads:0,loops:new Map(),peaks:[],shots:0,words:0,hits:[]};
    const clips=new WeakSet(), decode=BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData=function(bytes,...args){
      const hit=window.LINES.some(code=>atob(code).length===bytes.byteLength);
      const task=decode.call(this,bytes,...args);
      if(hit)task.then(buffer=>clips.add(buffer));
      return task;
    };
    function check(b){
      if(done.has(b))return;
      done.add(b);
      const a=samples.call(b,0);
      let peak=0;
      for(const v of a)peak=Math.max(peak,Math.abs(v));
      audit.peaks.push([b.duration,peak]);
    }
    OfflineAudioContext.prototype.startRendering=function(){
      this.addEventListener('complete',e=>check(e.renderedBuffer));
      const task=render.call(this);
      task.then(check); return task;
    };
    for(const name of ['getChannelData','copyFromChannel']){
      const original=AudioBuffer.prototype[name];
      AudioBuffer.prototype[name]=function(...args){
        if(done.has(this)){audit.reads++;throw Error('rendered buffer readback');}
        return original.apply(this,args);
      };
    }
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const result=start.apply(this,args);
      if(this.context instanceof AudioContext){
        if(this.loop){
          audit.loops.set(this,this.buffer.duration);
          if(this.buffer.duration===16)audit.resultAt=this.context.currentTime;
          this.addEventListener('ended',()=>audit.loops.delete(this));
        }else if(clips.has(this.buffer))audit.hits.push((args[0] || this.context.currentTime)+this.buffer.duration);
        else if(this.buffer.duration<2)audit.words++;
      }
      return result;
    };
    const osc=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){
      if(this.context instanceof AudioContext)audit.shots++;
      return osc.apply(this,args);
    };
  });
  await p.addInitScript(({gl,bad,silent})=>{
    window.progressLog=[];
    new MutationObserver(()=>{
      const pc=document.querySelector('#percent');
      if(pc) progressLog.push(Number.parseInt(pc.textContent));
    }).observe(document,{subtree:true,childList:true});
    if(!gl) {
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(key,...args){ return key.includes('webgl')?null:get.call(this,key,...args); };
    }
    if(silent) window.AudioContext=window.OfflineAudioContext=window.MediaRecorder=undefined;
    if(bad) {
      sessionStorage.setItem('pdca-run', JSON.stringify({t:Date.now(),S:{ver:5}}));
      localStorage.setItem('pdca-lang','invalid');
      localStorage.setItem('pdca-save',JSON.stringify({earn:1700,own:{}}));
    }
  },{gl,bad,silent});
  let resume;
  const gate=new Promise(resolve=>resume=resolve);
  await p.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith('https://fonts.googleapis.com/')) return route.fulfill({body:'',contentType:'text/css'});
    if(!url.startsWith(origin))return route.abort();
    const key=url.slice(origin.length).split('?')[0]||'index.html';
    if(reject===key){reject='';return route.abort();}
    if(delay&&key==='data/lines.js')await gate;
    const file=path.resolve(root,key);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  if(delay){
    await p.waitForFunction(()=>document.getElementById('bar').value>0);
    assert(await p.locator('#go').isHidden());
    assert(await p.evaluate(()=>bar.value<60 && document.getElementById('menu').inert));
    resume();
  }
  return p;
}
async function ready(p,view) {
  await p.locator('#boot').waitFor({state:'detached'});
  assert.equal(await p.locator('#stage canvas:not(#km)').getAttribute('data-view'),view);
  const values=await p.evaluate(()=>progressLog);
  assert.equal(values.at(-1),100);
  assert(values.includes(0)&&values.includes(60)&&values.includes(90));
  assert(values.every((v,i)=>v>=0&&v<=100&&(!i||v>=values[i-1])));
  assert.deepEqual(p.errors,[]);
}
async function choose(p,where,value) {
  await p.click(where);
  const list = await p.locator('#formatList button').evaluateAll(nodes=>nodes.map(b=>b.textContent));
  assert.deepEqual(list,['240p','360p','480p','720p','1080p','自動 (360p)']);
  assert.equal(await p.locator('#formatList [aria-pressed=true]').count(),1);
  await p.click('#formatList button[value="'+value+'"]');
  assert(!await p.isVisible('#formats'));
}
async function qualityChecks() {
  const p=await page();
  await ready(p,'2d');
  const settings=()=>p.evaluate(()=>[gameQuality.value, videoQuality.value, exportQuality.value]);
  const dims=()=>p.evaluate(()=>[mcv.width,mcv.height]);
  assert.deepEqual(await settings(),['auto','720','720']);
  await p.click('#settingsOpen');
  for (const [game,scale] of [['low',1],['normal',1.5],['high',3]]) {
    await p.selectOption('#gameQuality',game);
    assert(await p.evaluate(d=>stage.querySelector('canvas').width===Math.round(stage.clientWidth*d),scale));
  }
  await p.click('#videoQuality');await p.keyboard.press('Escape');
  assert(await p.isVisible('#qualitySettings'));
  assert.deepEqual(await settings(),['high','720','720']);
  await choose(p,'#videoQuality','1080');
  await p.click('#settingsDone');
  await p.reload(); await ready(p,'2d');
  assert.deepEqual(await settings(),['high','1080','1080']);
  await p.click('#toMovie');assert(await p.isHidden('#exportQuality'));await p.click('#mvl [data-n="0"]');
  assert.deepEqual(await dims(),[1920,1080]);assert(await p.isHidden('#exportQuality'));
  await p.selectOption('#w-0',{index:1});
  await p.click('#nx');await p.click('#mvBack');
  assert.equal(await p.evaluate(()=>document.getElementById('w-0').selectedIndex),1);
  await p.click('#nx');await p.click('#nx2');
  assert.deepEqual(await dims(),[854,480]); // 動く見本は480pまで
  await choose(p,'#exportQuality','360');
  assert.deepEqual(await dims(),[640,360]);
  assert.equal(await p.textContent('#exportQuality'),'360p');
  for(const name of ['動画をダウンロード','GIFをダウンロード'])
    assert(await p.getByRole('button',{name,exact:true}).isVisible());
  for (const [value,w,h] of [['240',426,240],['360',640,360],
      ['480',854,480],['720',1280,720],['1080',1920,1080],['auto',640,360]]) {
    await choose(p,'#exportQuality',value);
    assert.deepEqual(await settings(),['high',value,value]);
    const a=Math.min(w,854),b=Math.min(h,480); // 動く見本は480pまで
    await p.click('#s-wide');assert.deepEqual(await dims(),[a,b]);
    await p.click('#s-tall');assert.deepEqual(await dims(),[b,a]);
  }
  await p.setViewportSize({width:568,height:320});
  await p.waitForFunction(()=>mcv.width===240&&mcv.height===426);
  assert.equal(await p.textContent('#exportQuality'),'自動 (240p)');
  await p.click('#mvHome');
  await p.setViewportSize({width:390,height:844});
  await p.reload();await ready(p,'2d');
  assert.deepEqual(await settings(),['high','auto','auto']);
  assert.equal(await p.textContent('#videoQuality'),'自動 (360p)');
  await p.evaluate(()=>localStorage.setItem('pdca-quality-v1','{"game":"invalid","video":"0"}'));
  await p.reload(); await ready(p,'2d');
  assert.deepEqual(await settings(),['auto','720','720']);
  await p.evaluate(()=>localStorage.setItem('pdca-quality-v1','{"game":"low","video":"gif"}'));
  await p.reload();await ready(p,'2d');
  assert.deepEqual(await settings(),['low','720','720']);
  assert.deepEqual(p.errors,[]);await p.close();
  console.log('quality settings, reload, invalid values and both preview orientations OK');
}
async function gestureChecks() {
  const p=await page({silent:true});
  await ready(p,'2d');
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,points=[],timestamp)=>cdp.send('Input.dispatchTouchEvent',{
    type,timestamp,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))
  });
  // 判定は離す直前の110msを使う。描画待ちの時間を指を止めた時間に混ぜない。
  const stroke=async steps=>{
    const start=Date.now()/1000;
    for (const [i,[type,...points]] of steps.entries()) await touch(type,points,start+i*.025);
  };
  const swipe=(from,to)=>stroke([
    ['touchStart',from],['touchMove',[(from[0]+to[0])/2,(from[1]+to[1])/2]],
    ['touchMove',to],['touchEnd']
  ]);
  const viewport=()=>p.evaluate(()=>[location.href,history.length,visualViewport.scale,scrollX,scrollY]);
  const initial=await viewport();
  assert.deepEqual(await p.evaluate(()=>{
    window.starts=[];
    addEventListener('touchstart',e=>starts.push(e.defaultPrevented),{passive:true});
    const css=el=>getComputedStyle(el);
    return [css(document.documentElement).overscrollBehavior,css(stage).touchAction,
      css(stage.querySelector('canvas')).touchAction,css(stage).userSelect,css(items).touchAction];
  }),['none','none','none','none','pan-y']);
  // 一覧の縦スクロール・色のつまみ・端に近いボタンは通常のタッチで操作できる。
  await p.tap('#toShop');
  const list=await p.locator('#items').boundingBox();
  await swipe([140,list.y+list.height-35],[140,list.y+45]);
  await p.waitForFunction(()=>items.scrollTop>0);
  await p.evaluate(()=>new Promise(ok=>{let y=-1,n=0;const f=()=>{n=items.scrollTop===y?n+1:0;y=items.scrollTop;n>12?ok():requestAnimationFrame(f)};f()})); // 流れている間のタッチは、止めるだけでボタンにならない
  await p.tap('#shopHome');
  await p.tap('#toMovie');await p.tap('#mvl [data-n="0"]');await p.tap('#nx');
  const slider=p.locator('#t-0');
  await slider.scrollIntoViewIfNeeded();
  const r=await slider.boundingBox(),y=r.y+r.height/2;
  await swipe([r.x+14,y],[r.x+r.width-14,y]);
  assert(Number(await slider.inputValue())>280);
  await p.tap('#mvHome');
  await p.tap('#go');
  const slots=()=>p.locator('#slots li').evaluateAll(nodes=>nodes.map(n=>n.className));
  const empty=['next','','',''];
  assert.deepEqual(await p.evaluate(()=>{
    starts.length=0;
    return ['contextmenu','selectstart','dragstart','dblclick','gesturestart','gesturechange'].filter(type=>
      stage.querySelector('canvas').dispatchEvent(new Event(type,{bubbles:true,cancelable:true})));
  }),[]);
  await p.touchscreen.tap(190,260);await p.touchscreen.tap(190,260);
  await touch('touchStart',[[190,260]]);await p.waitForTimeout(750);await touch('touchEnd');
  await swipe([1,260],[330,260]);
  await swipe([195,90],[195,500]);
  await stroke([
    ['touchStart',[318,240]],['touchStart',[318,240],[110,310]],
    ['touchMove',[240,240],[175,310]],['touchMove',[60,240],[320,310]],['touchEnd']
  ]);
  await stroke([['touchStart',[360,260]],['touchMove',[120,260]],['touchCancel']]);
  assert.deepEqual(await slots(),empty);
  // 右端から左へ1回だけ流せる。ブラウザの履歴・拡大率・スクロールは変わらない。
  await swipe([389,260],[24,260]);
  assert.equal((await slots())[1],'next');
  assert.deepEqual(await p.evaluate(()=>starts),Array(9).fill(true));
  assert.deepEqual(await viewport(),initial);
  await p.touchscreen.tap(18,32);
  assert(await p.isVisible('#go'));
  assert.deepEqual(p.errors,[]);await p.close();
  console.log('edge swipes, double tap, hold, pinch, cancellation, scroll, slider and tap OK');
}
async function soundChecks(){
  const p=await page({audio:true});
  await ready(p,'2d');
  const loops=async (n,len)=>p.waitForFunction(([n,len])=>
    audit.loops.size===n&&[...audit.loops.values()].every(v=>Math.abs(v-len)<.001),[n,len]);
  const tap=id=>p.tap('#'+id);
  await loops(0,0);
  await tap('homeSound');await loops(1,20);
  await tap('homeSound');await loops(0,0);
  await tap('homeSound');await loops(1,20);
  await tap('toShop'); await loops(1, 60/112*16); await tap('shopHome'); await loops(1,20);
  await tap('settingsOpen');await tap('v-kurono');await tap('v-nemoF');await tap('settingsDone');await tap('go');
  await loops(0,0);
  const words=await p.evaluate(()=>audit.words);
  await p.waitForTimeout(800);
  assert.equal(await p.evaluate(()=>audit.words),words);
  await p.keyboard.press('ArrowLeft');await loops(4,12.8);
  await tap('snd');await loops(0,0);
  await tap('snd');await loops(4,12.8);
  // 同じフレームに残りの3文字を投入。吹き出しの文と衝突時の声を別々に確認する。
  await p.evaluate(()=>{
    for(let i=0;i<3;i++) for(const type of ['keydown','keyup'])
      window.dispatchEvent(new KeyboardEvent(type,{code:'ArrowLeft'}));
  });
  await p.waitForFunction(()=>audit.hits.length>0);
  const lines=await p.locator('#stage .say:not([hidden])').allTextContents();
  assert(lines.length && lines.every(text=>text && !/oh my god/i.test(text)));
  assert.equal(await p.evaluate(()=>audit.hits.length),1);
  await p.click('#ff');await p.click('#sk');await loops(1,16);
  await tap('resultSound');await loops(0,0);
  await tap('resultSound');await loops(1,16);
  await tap('toHome');await loops(1,20);
  await tap('toMovie');await loops(0,0);
  await p.tap('#mvl [data-n="0"]');await tap('nx');await loops(0,0);
  await tap('nx2');await p.waitForFunction(()=>audit.loops.size===1); // プレビューの音
  await tap('da');await loops(0,0);await tap('da');await p.waitForFunction(()=>audit.loops.size===1);await choose(p,'#exportQuality','240');
  await tap('mk');
  assert(await p.isHidden('#exportQuality') && await p.isHidden('#mkGif'));
  await p.waitForFunction(()=>!mvd.hidden&&mvd.readyState>0);
  assert(await p.evaluate(()=>!mvd.error && mvd.duration>10 && mvd.videoWidth===426 && gifPreview.hidden));
  await tap('rm');
  assert(await p.isEnabled('#mk') && await p.isEnabled('#mkGif'));
  assert.equal(await p.textContent('#exportQuality'),'240p');
  await tap('mvHome');await loops(1,20);
  const data=await p.evaluate(()=>[audit.reads,audit.peaks,audit.shots]);
  assert.equal(data[0],0);
  const lengths = data[1].slice(0,11).map(([d])=>+d.toFixed(3)).sort((a,b)=>a-b);
  assert.deepEqual(lengths,[8.571,12,12.8,12.8,12.8,12.8,14,14,14,16,20]);
  assert(data[1].every(([d,v])=>Number.isFinite(v)&&v>.01&&d>8));
  assert(data[1].length>12 && data[1].slice(11).every(([d,v])=>d>10 && v<.8)); // プレビューと、作った動画の音
  assert(data[2]>0);
  // 終了時に残り2文字が同時に砕ける状態から再開。吹き出しは2つ、声は1つ、語尾の後に結果。
  const run=await p.evaluate(()=>{
    const s=Core.make();
    for(let i=0;i<4;i++){
      const o=Core.launch(s,4);
      if(i>1)o.st='gone';
      else o.give=o.take=1;
    }
    return s;
  });
  await p.addInitScript(S=>sessionStorage.setItem('pdca-run',JSON.stringify({t:Date.now(),S})),run);
  await p.reload();await ready(p,'2d');await tap('hb');
  await loops(1,16);
  const end=await p.evaluate(()=>[audit.resultAt,audit.hits]);
  assert.equal(end[1].length,1);
  assert(end[0]>=end[1][0]);
  assert.equal(await p.locator('#stage .say.broken:not([hidden])').count(),2);
  assert.deepEqual(p.errors,[]);await p.close();
  console.log('home, voice preview, play, collision voice and text, fast forward, score, mute, movie and no readback OK');
}
async function businessAudio() {
  const p = await page({audio:true}); await ready(p,'2d');
  const tap = id => p.tap('#'+id);
  const loops = (n,len) => p.waitForFunction(([n,len]) =>
    audit.loops.size===n && [...audit.loops.values()].every(v=>Math.abs(v-len)<.001),[n,len]);
  await p.evaluate(()=>{
    const auto = {rev:4,cash:1e9,n:5,past:[1,2,3,4,5],sum:10000,lv:0,cyc:80,wear:8,clear:0,at:5.1,
      gap:25,fast:0,sec:0,met:1,tip:1,card:['s1','s2','b1','g1','g2'],hot:10};
    localStorage.setItem('pdca-save',JSON.stringify({auto}));
  });
  await p.reload(); await ready(p,'2d');
  await tap('toAuto'); await loops(1,12);
  await tap('storySound'); await loops(0,0);
  await tap('storySound'); await loops(1,12);
  await p.tap('#sb button'); await loops(3,14);
  await tap('snd'); await loops(0,0);
  await tap('snd'); await loops(3,14);
  await tap('av'); await loops(0,0);
  await p.waitForFunction(()=>window.Ending?.sound && Ending.synced!==null);
  const info = await p.evaluate(()=>{
    const blocks = Ending.sound;
    return [Ending.T.end,blocks.length,blocks.every((x,i)=>x.at===i*6&&x.buf.duration>=10.4),Math.abs(Ending.synced)];
  });
  assert.equal(info[1],Math.ceil(info[0]/6));
  assert(info[2] && info[3]<.31,JSON.stringify(info));
  await tap('endSound'); await p.waitForFunction(()=>Ending.synced===null);
  await tap('endSound'); await p.waitForFunction(()=>Ending.synced!==null);
  await tap('ek'); await loops(1,16);
  await tap('ev'); await loops(0,0);
  await p.waitForFunction(()=>Ending.synced!==null);
  await tap('ek'); await tap('eh'); await loops(1,20);
  assert(await p.evaluate(()=>Ending.sound===null && Ending.synced===null && audit.reads===0));
  assert.deepEqual(p.errors,[]); await p.close();
  console.log('Dialogue, fever, mute, ceremony, replay and audio cleanup OK', info);
}
async function checks() {
  await businessAudio();
  await soundChecks();
  await gestureChecks();
  await qualityChecks();
  let p=await page({reject:'js/movie.js',silent:true});
  await p.locator('#reload').waitFor();
  assert(await p.locator('#go').isHidden());
  assert(await p.evaluate(()=>bar.value<100));
  await p.click('#reload');await ready(p,'2d');
  await p.click('#toMovie'); await p.click('#mvl [data-n="0"]'); await p.click('#nx'); await p.click('#nx2');
  assert(await p.isDisabled('#mk'));assert.deepEqual(p.errors,[]);
  // 音声と動画録画が使えなくても、Gifだけは完成し、正しいファイルを共有できる。
  await choose(p,'#exportQuality','480');
  assert(await p.isDisabled('#mk') && await p.isEnabled('#mkGif'));
  await p.click('#mkGif');await p.click('#mvBack');
  await p.click('#nx2');await p.waitForFunction(()=>!mkGif.disabled);
  assert(await p.isHidden('#gifPreview') && await p.isDisabled('#mk'));
  await p.click('#mkGif');await p.waitForFunction(()=>gifPreview.naturalWidth===256 && !gifPreview.hidden,null,{timeout:90000});
  const info=await p.evaluate(async()=>{
    const blob=await (await fetch(gifPreview.src)).blob();
    const buf=new Uint8Array(await blob.arrayBuffer());
    return [blob.type,blob.size,buf[buf.length-1],String.fromCharCode(...buf.slice(0,6)),gifPreview.naturalHeight,
      String.fromCharCode(...buf.slice(784,795)),buf[797],buf[798]];
  });
  assert(info[1]>0&&info[1]<=4500000);
  assert.deepEqual(info,['image/gif',info[1],59,'GIF89a',144,'NETSCAPE2.0',0,0]);
  await p.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{value:()=>true});
    Object.defineProperty(navigator,'share',{value:({files:[file]})=>{window.shared=[file.name,file.type,file.size];}});
  });
  await p.click('#sv2');
  assert.deepEqual(await p.evaluate(()=>window.shared),['pdca-cycle.gif','image/gif',info[1]]);
  await p.click('#rm');
  assert(await p.isHidden('#gifPreview'));
  assert.equal(await p.getAttribute('#gifPreview','src'),null);
  assert(await p.isDisabled('#mk') && await p.isEnabled('#mkGif'));
  assert.deepEqual(await p.evaluate(()=>[exportQuality.value,mcv.width,mcv.height]),['480',854,480]);
  await p.click('#mvHome');await p.click('#settingsOpen');
  assert.equal(await p.textContent('#videoQuality'),'480p');
  assert.deepEqual(p.errors,[]);
  await p.close(); console.log('retry, silent Gif, cancel, loop, native share and cleanup OK');
  p=await page({gl:true,reject:'vendor/three.min.js',silent:true});
  await ready(p,'2d'); await p.close();
  p=await page({delay:true,bad:true});
  await ready(p,'2d');
  assert.equal(await p.locator('#ls option').count(),15);
  await p.click('#toShop');assert.equal(await p.locator('#items li').count(),18);
  await p.click('#b-f0');await p.click('#items [data-c="#d7263d"]');
  await p.click('#b-f0');await p.click('#b-f0');
  await p.click('#b-s0');
  assert.equal(await p.textContent('#mn'),'0');
  assert(await p.isDisabled('#b-f1'));await p.click('#shopHome');
  await p.click('#go');
  const state=()=>p.evaluate(()=>[...document.querySelectorAll('#slots li')].map(n=>n.className));
  const empty=['next','','',''];
  const emit=async(type,x,y=260,id=1)=>p.dispatchEvent('#stage','pointer'+type,{pointerId:id,isPrimary:id===1,clientX:x,clientY:y,pointerType:'touch'});
  for(const [x,y] of [[302,260],[360,260],[300,440]]){
    await emit('down',300);await emit('up',x,y);assert.deepEqual(await state(),empty);
  }
  await emit('down',300); await p.click('#again'); await emit('up',40);assert.deepEqual(await state(),empty);
  await emit('down',300);await emit('cancel',80);await emit('up',40);assert.deepEqual(await state(),empty);
  await emit('down',300);await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await emit('up',40);
  assert.deepEqual(await state(),empty);
  await p.keyboard.down('ArrowLeft');await p.click('#home');await p.keyboard.up('ArrowLeft');
  await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  assert.equal(await p.evaluate(()=>localStorage.getItem('pdca-run')),null);
  await p.click('#go');
  const cdp=await p.context().newCDPSession(p);
  const send=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:260,id:1}]:[]});
  async function swipe(){
    await send('touchStart',344); await send('touchMove',195);await send('touchMove',29);await send('touchEnd');
  }
  await swipe();assert.equal((await state())[1],'next');
  await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  const saved=await p.evaluate(()=>localStorage.getItem('pdca-run'));
  assert.equal(JSON.parse(saved).length,15);assert(saved.length<400);
  await p.close();
  p=await page();
  await ready(p,'2d');
  await p.addInitScript(saved=>{if(!sessionStorage.seen){sessionStorage.seen=1;localStorage.setItem('pdca-run',saved);}},saved);
  await p.reload();await ready(p,'2d');await p.locator('#hb').waitFor();
  await p.click('#hb');assert.equal((await state())[1],'next');
  for(let i=0;i<3;i++) {
    await p.waitForTimeout(400);
    await p.evaluate(()=>{
      for(const [kind,x] of [['down',360],['move',155],['up',15]]) stage.dispatchEvent(new PointerEvent('pointer'+kind,{bubbles:true,clientX:x,clientY:260,pointerId:1,isPrimary:true}));
    });
  }
  await p.click('#ff');await p.click('#sk');await p.locator('#res').waitFor();
  const totals=await p.evaluate(()=>[Number(rs.innerText.replaceAll(',','')),JSON.parse(localStorage.getItem('pdca-save'))?.earn||0,localStorage.getItem('pdca-run')]);
  assert.equal(totals[0],totals[1]);assert.equal(totals[2],null);
  await p.click('#retry');assert.deepEqual(await state(),empty);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('pdca-save'))?.earn||0),totals[0]);
  assert.deepEqual(p.errors,[]);await p.close();
  console.log('stalled file, corrupted run, purchases, swipes, interruptions, restore, fast forward, skip, deposits OK',totals);
  p=await page({gl:true});
  await ready(p,'3d');
  await p.click('#settingsOpen');
  await p.selectOption('#gameQuality','normal');
  await p.click('#settingsDone');
  assert(await p.evaluate(()=>stage.querySelector('canvas').width===Math.floor(stage.clientWidth*1.5)));
  await p.click('#go');
  await p.keyboard.press('ArrowLeft');assert.equal((await state())[1],'next');
  await p.evaluate(()=>{
    const canvas=document.querySelector('#stage canvas:not(#km)');
    const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
    gl.getExtension('WEBGL_lose_context').loseContext();
  });
  await p.locator('#stage canvas:not(#km)[data-view="2d"]').waitFor();
  assert.equal(await p.locator('#stage canvas:not(#km)').count(),1);
  assert(await p.evaluate(()=>stage.querySelector('canvas').width===Math.round(stage.clientWidth*1.5)));
  assert.equal((await state())[1],'next');await p.keyboard.press('ArrowLeft');assert.equal((await state())[2],'next');
  assert.deepEqual(p.errors,[]);await p.close();console.log('3D and mid-run WebGL loss OK');
}
(async()=>{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {await checks();} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

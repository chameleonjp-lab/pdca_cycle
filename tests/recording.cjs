// node tests/recording.cjs（Playwright + Chromium）。再生できない動画の共有と、録画失敗後の操作不能を防ぐ。
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..'), origin = 'http://localhost/pdca_cycle/';

async function check(browser) {
  const p = await browser.newPage({viewport:{width:390,height:844}, locale:'ja-JP', hasTouch:true, isMobile:true});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith('https://fonts.googleapis.com/')) return route.fulfill({body:'',contentType:'text/css'});
    const file = path.resolve(root, url.slice(origin.length).split('?')[0] || 'index.html');
    return url.startsWith(origin) && file.startsWith(root + path.sep) && fs.existsSync(file)
      ? route.fulfill({path:file}) : route.abort();
  });
  await p.goto(origin);
  await p.locator('#boot').waitFor({state:'detached'});
  await p.click('#homeSound'); await p.click('#homeSound');
  assert.equal(await p.getAttribute('#homeSound','aria-pressed'),'false');
  await p.click('#toMovie'); await p.click('#mvl [data-n="8"]');
  await p.click('#nx'); await p.click('#nx2');
  await p.click('#exportQuality'); await p.click('#formatList button[value="480"]');

  // 実際の合成・録画経路の一箇所ずつを故障させ、同じページのまま復帰させる。
  await p.evaluate(() => {
    const a = window.audit = {fail:'', tracks:[], starts:0, monitor:0, shares:[]};
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = function(bytes,...args) {
      return decode.call(this,a.fail === 'voice' ? new ArrayBuffer(1) : bytes,...args);
    };
    const render = OfflineAudioContext.prototype.startRendering;
    OfflineAudioContext.prototype.startRendering = function(...args) {
      if (a.fail === 'pending') { a.waiting = true; return new Promise(() => {}); }
      return render.apply(this,args);
    };
    function watch(stream, fail) {
      for (const track of stream.getTracks()) {
        a.tracks.push(track);
        if (a.fail === fail) { track.stop(); stream.removeTrack(track); }
      }
    }
    const capture = HTMLCanvasElement.prototype.captureStream;
    HTMLCanvasElement.prototype.captureStream = function(...args) {
      const stream = capture.apply(this,args); watch(stream,'no-video'); return stream;
    };
    const dest = AudioContext.prototype.createMediaStreamDestination;
    AudioContext.prototype.createMediaStreamDestination = function(...args) {
      const out = dest.apply(this,args); watch(out.stream,'no-audio'); return out;
    };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(to,...args) {
      if (this.context instanceof AudioContext && to === this.context.destination) a.monitor++;
      return connect.call(this,to,...args);
    };
    const start = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function(...args) {
      a.starts++;
      if (a.fail === 'start') throw new Error('録画開始失敗を再現');
      start.apply(this,args);
      if (a.fail === 'stop') setTimeout(() => this.stop(),150);
      for (const t of this.stream.getTracks()) if (a.fail === 'cut-' + t.kind) setTimeout(() => t.stop(),150);
    };
    Object.defineProperties(navigator, {
      canShare: {value: () => true},
      share: {value: async ({files:[f]}) => {
        a.shares.push([f.name, f.type, f.size]);
        if (a.shares.length === 1) throw new DOMException('共有を中止','AbortError');
      }}
    });
  });
  const start = fail => p.evaluate(f => {
    audit.fail = f; audit.starts = 0; audit.waiting = false;
    mk.click(); mk.click(); mkGif.click();
    return mk.disabled && mkGif.disabled;
  },fail);
  for (const fail of ['voice','no-audio','no-video','start','cut-video','cut-audio','stop','pending']) {
    assert(await start(fail));
    await p.waitForFunction(() => !mk.disabled || !after.hidden, null, {timeout:14000});
    assert(await p.isHidden('#after') && await p.isEnabled('#mkGif'), fail);
    assert.match(await p.textContent('#mt'), /作れませんでした/, fail);
    assert(await p.evaluate(() => audit.tracks.every(t => t.readyState === 'ended')),fail);
    if (fail === 'pending') assert(await p.evaluate(() => audit.waiting));
    console.log(fail + ': retry enabled, tracks released OK');
  }
  // 合成が止まった状態で色選びに戻っても、時間切れを待たずに再試行できる。
  assert(await start('pending'));
  await p.waitForFunction(() => audit.waiting);
  await p.click('#mvBack'); await p.click('#nx2');
  await p.waitForFunction(() => !mk.disabled && !mkGif.disabled, null, {timeout:3000});

  // 消音中は端末から音を出さず、保存した動画にだけ音を入れる。
  assert(await start(''));
  await p.locator('#after').waitFor();
  await p.waitForFunction(() => mvd.readyState > 0);
  const info = await p.evaluate(async () => {
    const blob = await (await fetch(mvd.src)).blob();
    const ac = new OfflineAudioContext(1,1,44100), b = await ac.decodeAudioData(await blob.arrayBuffer());
    let peak = 0; for (const x of b.getChannelData(0)) peak = Math.max(peak, Math.abs(x));
    return {w:mvd.videoWidth,h:mvd.videoHeight,sec:b.duration,peak,bytes:blob.size,
      monitor:audit.monitor,starts:audit.starts,ended:audit.tracks.every(t => t.readyState === 'ended')};
  });
  assert.deepEqual([info.w,info.h,info.monitor,info.starts,info.ended],[480,854,0,1,true]);
  assert(info.sec > 7.8 && info.sec < 9 && info.peak > .1 && info.peak < .95,JSON.stringify(info));
  await p.click('#sv2'); assert.match(await p.textContent('#mt'),/共有をやめました/);
  await p.click('#sv2'); const shares = await p.evaluate(() => audit.shares);
  assert.equal(shares.length,2); assert.deepEqual(shares[0],shares[1]); assert.equal(shares[1][2],info.bytes);
  await p.click('#rm'); assert(await p.isEnabled('#mk') && await p.isEnabled('#mkGif'));
  await p.click('#mvHome'); assert.deepEqual(errors,[]);
  console.log('muted 480p export, repeated taps, canceled share and retry OK',info);
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,
    args:['--disable-webgl','--autoplay-policy=no-user-gesture-required']});
  try { await check(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

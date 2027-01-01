// 音の数値を読むのはテストだけ。ゲームの実装による読み戻しは browser.cjs と movie.cjs で禁止。
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

async function mixes() {
  const sr = Tune.SR, OAC = Tune.OAC, reader = new OAC(1, 1, sr);
  const decode = code => reader.decodeAudioData(Uint8Array.from(atob(code), c => c.charCodeAt(0)).buffer);
  function inspect(b) {
    const a = b.getChannelData(0);
    let peak = 0, power = 0;
    for (const x of a) { peak = Math.max(peak, Math.abs(x)); power += x*x; }
    return { peak, db: 10*Math.log10(power/a.length), duration: b.duration, edge: Math.max(Math.abs(a[0]),Math.abs(a.at(-1))) };
  }
  // 選んだ声の全体と突き合わせる。録音時のコンプレッサーの遅れは最大12msまで許容。
  function similarity(a, v, start) {
    let best = 0;
    for (let j=0; j<=sr*.012; j++) {
      let xx=0, xy=0, yy=0;
      for (let i=0; i<v.length; i+=29) {
        const x = a[start+i+j], y = v[i];
        xx+=x*x; xy+=x*y; yy+=y*y;
      }
      best = Math.max(best, xy / Math.sqrt(xx*yy));
    }
    return best;
  }
  const movies = [];
  for (const [who,values] of Object.entries(VOICE)) {
    const voice = await decode(values.L);
    for (let d=0; d<=50; d++) {
      const mix = await Movie.soundtrack({voice, design:d, OAC});
      const v = voice.getChannelData(0), y = mix.getChannelData(0);
      const start = d ? y.length-v.length-Math.round(.04*sr) : Math.round(6.6*sr);
      const at = d ? Ideas.BEATS : [.7,1.5,2.3,3.1,3.75,4.95,5.17,5.39,5.61,6.7+voice.duration];
      const cues = at.map(t => {
        let energy=0;
        for(const x of y.subarray(Math.round(t*sr),Math.round((t+.14)*sr))) energy+=x*x;
        return Math.sqrt(energy / (.14*sr));
      });
      movies.push({who,d,...inspect(mix),expected:d?8:9.965+voice.duration,
        similarity:similarity(y,v,start), minCue:Math.min(...cues)});
    }
  }
  const effects = [];
  for (const kind of ['tap','back','confirm','launch','pass','stop','hit','break','stamp','rise','wave',
    'cash','cycle','finish','record','boost','heal','level','knock','miss','loss','ask','beat','just']) {
    const count = ['beat','just'].includes(kind) ? 16 : kind === 'wave' ? 8 : ['stamp','rise','launch'].includes(kind) ? 4 : 1;
    for (let i=0; i<count; i++) {
      const c = new OAC(1, Math.round(1.2*sr), sr);
      Tune.effect(c,c.destination,kind,.01,i);
      effects.push({kind,i,...inspect(await Tune.render(c))});
    }
  }
  // 早送り・衝突・4文字の声・売上と周回が重なる最悪条件を意図的に作る。
  const c = new OAC(1,sr*4,sr), out = Tune.output(c,c.destination);
  function add(b,t,level) {
    const s = c.createBufferSource(), g=c.createGain();
    s.buffer=b;g.gain.value=level;s.connect(g);g.connect(out);s.start(t);
  }
  for (let i=0;i<4;i++) {
    add(await Tune.part(i),0,.79);
    add(await decode(VOICE.nemoF['PDCA'[i]]),.2+.18*i,.84);
  }
  add(await decode(LINES[1]),.22,.84);
  for(let i=0;i<12;i++)for(const k of ['hit','break','cash','cycle','launch']) Tune.effect(c,out,k,.2+i*.07,i%4);
  return { movies, effects, stress: inspect(await Tune.render(c)), styles: new Set(Ideas.LIST.map(x=>x.music)).size };
}

(async()=>{
  const b = process.env.WEBKIT_PATH ? await webkit.launch({executablePath:process.env.WEBKIT_PATH})
    : await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const p = await b.newPage();
    for (const file of ['data/voice.js','data/lines.js','js/tune.js','js/movie.js','js/ideas.js','js/ideas2.js','js/ideas3.js','js/ideas4.js','js/ideas5.js']) {
      await p.addScriptTag({path:path.resolve(__dirname,'..',file)});
    }
    const { movies, effects, stress, styles } = await p.evaluate(mixes);
    const range = key => [Math.min(...movies.map(x=>x[key])),Math.max(...movies.map(x=>x[key]))];
    console.log({movies:movies.length, styles, effects:effects.length, peak:range('peak'), db:range('db'),
      similarity:range('similarity'), minCue:range('minCue'), stress});
    assert.equal(movies.length,153);
    assert.equal(styles,10);
    for (const m of movies) {
      assert(Math.abs(m.duration-m.expected)<.001 && m.peak>.1 && m.peak<.8 && m.edge<.001 &&
        m.db > -30 && m.db < -15 && m.similarity>.75 && m.minCue>.003, JSON.stringify(m));
    }
    for(const e of effects)assert(e.peak>.02 && e.peak<1 && e.edge<.001,JSON.stringify(e));
    assert(stress.peak>.1 && stress.peak<.8);
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});

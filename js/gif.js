/* 端末内で作るループGIF。描画はMovieと共通。全フレームの画像をメモリにためない。 */
window.PdcaGif = (() => {
  const LIMIT = 4500000, MAX_FRAMES = 350;
  const bytes = (...a) => Uint8Array.from(a);
  const rgb = (p,i) => (p[i] << 16) | (p[i+1] << 8) | p[i+2];

  // 位置が同じ画素の色がちらつかないよう、最初に全コマ共通の色表を決める。
  // 指定色と白黒はそのまま残し、残りは見本で頻度が高く、既存色から遠い色に割り当てる。
  function palette(col, samples) {
    const table = new Uint8Array(256*3), exact = new Map(), counts = new Map();
    function add(color) {
      if (exact.has(color) || exact.size >= 256) return;
      const i = exact.size;
      table.set([color >> 16,color >> 8,color], i*3);
      exact.set(color,i);
    }
    add(0xffffff); add(0);
    for (const c of [...col.word,...col.shade,...col.edge,...(col.side || []),col.course,col.rimB,col.rimW]) {
      if (c) add(parseInt(c.slice(1),16));
    }
    for (const p of samples) for (let i=0; i<p.length; i+=4) {
      const c = rgb(p,i);
      if (!exact.has(c)) counts.set(c,(counts.get(c)||0)+1);
    }
    const colors = Array.from(counts, ([c,n]) => ({
      c, r:c>>16, g:(c>>8)&255, b:c&255, weight:Math.sqrt(n), d:Infinity
    }));
    const distance = (r,g,b,j) => 2*(r-table[j])**2 + 3*(g-table[j+1])**2 + (b-table[j+2])**2;
    for (let first=0; exact.size<256;) {
      let next, score = 0;
      for (const c of colors) {
        for (let j=first; j<exact.size*3; j+=3) c.d = Math.min(c.d,distance(c.r,c.g,c.b,j));
        if (c.d*c.weight > score) { next=c.c; score=c.d*c.weight; }
      }
      if (!score) break;
      first = exact.size*3; add(next);
    }
    const cache = new Uint16Array(32768); // 5ビットずつの近似色。指定色は先に照合する。
    function index(p,i) {
      const found = exact.get(rgb(p,i));
      if (found !== undefined) return found;
      const r=p[i], g=p[i+1], b=p[i+2], key=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
      if (cache[key]) return cache[key]-1;
      let best=Infinity, pick=0;
      for (let j=0; j<exact.size*3; j+=3) {
        const d=distance(r,g,b,j);
        if (d<best) { best=d; pick=j/3; }
      }
      cache[key]=pick+1;
      return pick;
    }
    return {table,index};
  }

  // GIF89aのLZW。辞書がいっぱいになったらクリアし、255バイトごとに分割する。
  function compress(pixels) {
    const stream = new Uint8Array(pixels.length*2+32);
    const dict = new Map();
    let pos=1, block=0, buffer=0, bits=0, size=9, next=258;
    function put(b) {
      stream[pos++]=b;
      if (++stream[block]===255) block=pos++;
    }
    function emit(code) {
      buffer |= code << bits; bits+=size;
      while (bits>=8) { put(buffer & 255); buffer >>>= 8; bits-=8; }
    }
    emit(256);
    let prefix=pixels[0];
    for (let i=1; i<pixels.length; i++) {
      const key=(prefix<<8)|pixels[i], code=dict.get(key);
      if (code!==undefined) { prefix=code; continue; }
      emit(prefix);
      if (next===4096) {
        emit(256); dict.clear(); next=258; size=9;
      } else {
        if (next===(1<<size)) size++;
        dict.set(key,next++);
      }
      prefix=pixels[i];
    }
    emit(prefix);
    if (next===(1<<size) && size<12) size++;
    emit(257);
    if (bits) put(buffer & 255);
    if (block!==pos-1) stream[pos++]=0;
    return stream.slice(0,pos);
  }

  // shots＝色表を決めるために見る時刻（全体を1とした割合）
  async function encode({width,height,col,render,seconds,alive,tick,shots=[0,.6,.8]}) {
    const ctx = document.createElement('canvas').getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.canvas.width=width; ctx.canvas.height=height;
    ctx.imageSmoothingQuality='high';
    function sample(t) {
      ctx.drawImage(render(t),0,0,width,height);
      return ctx.getImageData(0,0,width,height).data;
    }
    try {
      const {table,index}=palette(col,shots.map(p => sample(seconds*p)));
      const header=bytes(71,73,70,56,57,97,width,width>>8,height,height>>8,247,0,0);
      const loop=bytes(33,255,11,...new TextEncoder().encode('NETSCAPE2.0'),3,1,0,0,0);
      // 1/100秒単位。Xのモバイル投稿用に余裕を残し、超える時だけ間隔を広げる。
      for (const delay of [4,5,8,10,14]) {
        const frames=Math.round(seconds*100/delay);
        if (frames>MAX_FRAMES) continue;
        const blocks=[header,table,loop];
        let length=header.length+table.length+loop.length+1, last=performance.now();
        const pixels=new Uint8Array(width*height);
        for (let n=0; n<frames; n++) {
          if (!alive()) return null;
          const p=sample(n*delay/100);
          for (let i=0; i<pixels.length; i++) pixels[i]=index(p,i*4);
          const data=compress(pixels);
          const frame=bytes(33,249,4,4,delay,0,0,0,44,0,0,0,0,width,width>>8,height,height>>8,0,8);
          length+=frame.length+data.length;
          if (length>LIMIT) break;
          blocks.push(frame,data);
          if (performance.now()-last>=14) {
            tick((n+1)/frames);
            await new Promise(done=>setTimeout(done,0));
            last=performance.now();
          }
        }
        if (length<=LIMIT && alive()) {
          tick(1);
          blocks.push(bytes(59));
          return {blob:new Blob(blocks,{type:'image/gif'}),ext:'gif'};
        }
      }
      if (!alive()) return null;
      throw new Error('GIF too large');
    } finally { ctx.canvas.width=ctx.canvas.height=0; }
  }
  return {encode};
})();

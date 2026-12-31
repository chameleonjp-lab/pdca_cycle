/* WebGLを開始・維持できない場合の表示。位置、接触、周回数は3Dと同じCoreから受け取る。 */
function createFlatView({ area, pixelRatio, bank, letters, isHome, cycles, bare = isHome }) {
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d');
  const track = document.createElement('canvas'), bg = track.getContext('2d');
  const { R, r, TAU } = Core;
  const outer = R + r * Math.sin(Core.LOUT), inner = R + r * Math.sin(Core.LIN);
  let w, h, cx, cy, scale, tilt, dpr, dirty = true;
  const particles = [];
  function fit() {
    ({ w, h } = area());
    if (!w || !h) return;
    dpr = pixelRatio(w,h);
    canvas.width = track.width = Math.round(w * dpr);
    canvas.height = track.height = Math.round(h * dpr);
    tilt = w > h ? .70 : .86;
    const room = Math.max(32, h - (bare() ? 0 : Math.min(h * .28, h < 300 ? 36 : 94)));
    scale = Math.min(w / 19, room / (18 * tilt + 2));
    cx = w / 2; cy = room / 2 + .3 * scale;
    dirty = true;
  }
  function base() {
    const g = bg;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.translate(cx, cy); g.scale(scale, scale * tilt);
    const circle = (radius, width, color) => {
      g.beginPath(); g.arc(0, 0, radius, 0, TAU); g.strokeStyle = color; g.lineWidth = width; g.stroke();
    };
    g.save(); g.translate(0, .31); circle(outer, .54, '#484848'); g.restore();
    const middle = (outer + inner) / 2;
    circle(middle, outer - inner, bank.col('course'));
    const shade = g.createRadialGradient(0, 0, inner, 0, 0, outer);
    for (const [at, color] of [[0,'#0006'], [.25,'#0001'], [.5,'#fff1'], [.86,'#0001'], [1,'#0005']]) shade.addColorStop(at, color);
    circle(middle, outer - inner, shade);
    for (let i = 1; i < 5; i++) circle(inner + i * (outer - inner) / 5, .032, '#0002');
    for (const [radius, n] of [[outer,36],[inner,20]]) {
      circle(radius, .21, bank.col('rimB'));
      g.setLineDash([Math.PI * radius / n, Math.PI * radius / n]);
      circle(radius, .21, bank.col('rimW')); g.setLineDash([]);
    }
    g.fillStyle = '#141414';
    const step = (outer - inner) / 14;
    for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) {
      g.fillRect((j * 2 - 2 + i % 2) * step, inner + i * step, step, step);
    }
    g.beginPath(); g.arc(0,0,3.72,0,TAU); g.fillStyle = bank.col('disc'); g.fill();
    circle(3.53, bank.has('ring') ? .18 : .10, bank.col('ring'));
    g.fillStyle = bank.col('logo'); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 1.72px Arial,sans-serif';
    if (isHome()) g.fillText('PDCA',0,.12,5.9);
    else {
      g.font = '900 2.6px Arial,sans-serif'; const n = cycles(); if (n !== '') g.fillText(n,0,-.35,5.5);
      g.font = '700 .79px sans-serif'; g.fillText(msg('cyc2'),0,1.45,5.45);
    }
    dirty = false;
  }
  function project(o, height = 0) {
    const [u, y, v] = Core.pos(o);
    return [cx + u * scale, cy + (v * tilt - y * .2 - height * .73) * scale];
  }
  const col = (k, i) => i < 4 ? bank.col(k + i) : { s: '#777777', e: '#4a4a4a', f: '#b8b8b8' }[k]; // 5つ目は競合
  function letter(o, i) {
    const [u, v] = project(o);
    x.save(); x.translate(u, v); x.scale(scale, scale);
    x.fillStyle = col('s',i); x.beginPath(); x.ellipse(.15,.12,1,.32,0,0,TAU); x.fill();
    x.rotate(Math.sin(o.th) * Math.sin(o.ph) * .4);
    x.font = '900 2.35px Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.lineJoin = 'round'; x.lineWidth = .14; x.strokeStyle = '#101010';
    x.strokeText(letters[i],.12,0); x.fillStyle = col('e',i); x.fillText(letters[i],.12,0);
    x.strokeStyle = '#fff'; x.lineWidth = .1; x.strokeText(letters[i],0,-.17);
    x.fillStyle = col('f',i); x.fillText(letters[i],0,-.17);
    if (o.give || o.take) {
      x.beginPath(); x.moveTo(-.34,-1.68); x.lineTo(.12,-1.15); x.lineTo(-.18,-.94); x.lineTo(.25,-.35);
      x.strokeStyle = '#111'; x.lineWidth = .14; x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = .07; x.stroke();
    }
    x.restore();
  }
  function burst(o, v, count) {
    const [u,y] = project(o,1);
    for (let i=0; i<count; i++) particles.push({u,y,dx:(Math.random()-.5)*9,dy:-Math.random()*7,life:.6});
  }
  function draw(poses, dt, shake) {
    if (!w || !h) return;
    if (dirty) base();
    x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,canvas.width,canvas.height);
    x.setTransform(dpr,0,0,dpr,0,0);
    if (shake) x.translate((Math.random()-.5)*shake*scale,(Math.random()-.5)*shake*scale);
    x.drawImage(track,0,0,w,h);
    poses.forEach((o,i) => { if (o) letter(o,i); });
    for (let i=particles.length-1; i>=0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i,1); continue; }
      p.u += p.dx * dt * scale; p.dy += 18 * dt; p.y += p.dy * dt * scale;
      x.fillStyle = i%2 ? '#fff' : '#111'; x.fillRect(p.u,p.y,p.life*scale*.55,p.life*scale*.55);
    }
  }
  const redraw = () => { dirty = true; };
  return {canvas, fit, paint:redraw, board:redraw, project, draw, burst,
    evenAt:u => -u * TAU, reset() { particles.length = 0; }};
}

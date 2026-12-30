// Check every selectable word against the movie's layout with Chromium's installed font.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try {
 const p=await b.newPage();
 for(const name of ['data/words.js','js/movie.js'])await p.addScriptTag({path:path.join(__dirname,'..',name)});
 const report=await p.evaluate(()=>{
   const x=document.createElement('canvas').getContext('2d'), issues=[];
   let checked=0,shrunken=0,closest=1e6;
   for(const shape of ['wide','tall']){
     const standard=Movie.layout(shape,['Plan','Do','Check','Action']).words;
     for (const [i,c] of [...'PDCA'].entries()) {
       for (const [w] of PDCA_WORDS[c].flatMap(g=>g[1])){
         const text=['Plan','Do','Check','Action'];
         text[i]=c+w.slice(1);
         const {W,H,L,words}=Movie.layout(shape,text);
         const word=words[i], [cx,cy]=L.at[i], a=L.tilt[i];
         checked++;
         if(words.some((g,j)=>g.initial!==standard[j].initial))
           issues.push({shape,w,reason:'initial changed with word or placement'});
         if(word.rest<word.e) shrunken++;
         if(word.w>L.max[i]+.01||word.initial<word.e*1.1499||word.rest>word.e||word.rest<1)
           issues.push({shape,w,reason:'size'});
         for(const [j,g] of word.glyphs.entries()){
           if(g.size!==(j===0?word.initial:word.rest)) issues.push({shape,w,reason:'initial'});
           x.font='400 '+g.size+'px "Dela Gothic One","Hiragino Sans",sans-serif';
           const m=x.measureText(g.ch), edge=.05*g.size+1, shade=.18*g.size+1;
           for(const lift of [0,1]){
             const sx=1-lift*.04, sy=1+lift*.1;
             for (const u of [-m.actualBoundingBoxLeft-edge,m.actualBoundingBoxRight+edge+shade]) {
               for (const v of [-m.actualBoundingBoxAscent-edge,m.actualBoundingBoxDescent+edge+shade]) {
                 const dx=g.off-word.w/2+u*sx+m.width*(1-sx)/2,dy=word.baseline-lift*word.jump+v*sy;
                 const X=cx+Math.cos(a)*dx-Math.sin(a)*dy,Y=cy+Math.sin(a)*dx+Math.cos(a)*dy;
                 const margin=Math.min(X,Y,W-X,H-Y);closest=Math.min(closest,margin);
                 if(margin<0)issues.push({shape,w,j,lift,margin});
               }
             }
           }
         }
       }
     }
   }
   return {checked,shrunken,closest,failures:issues.length,sample:issues.slice(0,6)};
 });
 console.log(report); assert.equal(report.checked,1602);assert.equal(report.failures,0);
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

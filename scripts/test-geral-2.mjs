import {chromium,firefox} from 'playwright';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const filename=path.resolve('index.html'),fileURL=pathToFileURL(filename).href;
const sha=x=>createHash('sha256').update(x).digest('hex');
const signature=sha(await fs.readFile(filename));
const fixture=process.env.FORG_CLIP_FIXTURE;
if(!fixture)throw Error('Aponte FORG_CLIP_FIXTURE para um WebM local legítimo e pequeno.');
const folder=path.resolve(process.env.FORG_QA_OUTPUT??'qa/work/geral');await fs.mkdir(folder,{recursive:true});
const catalog=JSON.parse(await fs.readFile('media/catalogo.json','utf8'));
const posters=JSON.parse(await fs.readFile('media/fontes-posteres-pessoais.json','utf8'));
const packetFile='media/posteres-pessoais.js',packetSHA=sha(await fs.readFile(packetFile));
const sources=new Map(await Promise.all(catalog.filter(x=>x.art||x.posterPessoal).map(async x=>[x.id,x.posterPessoal?posters[x.posterPessoal].sha256:sha(await fs.readFile('media/'+x.art))])));
const args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const b=await chromium.launch({headless:true,executablePath:process.env.FORG_CHROMIUM||undefined,args});
const matrix=[
 [1440,900,1,0,0,0],
 [390,844,2,1,0,0],
 [320,730,2,1,1,0],
 [1120,850,1,0,0,0],
 [768,940,1.5,0,0,0],
 [390,844,2,1,0,1],
 [1440,900,1,0,1,0],
 [844,390,1,0,0,0],
 [1920,1080,1,0,0,0],
 [390,775,2,1,1,1],
];
const indices=(process.env.FORG_MATRIX??'1,2,3,4,5,6,7,8,9,10').split(',').map(x=>Number(x)-1);
const report={htmlSHA256:signature,pessoalSHA256:packetSHA,chromium:b.version(),started:new Date().toISOString(),results:[],failures:[],additional:{},method:'Cada rodada começa em um contexto Chromium offline vazio. Câmera e projeção vêm do renderizador perspective Three.js. Touch CDP, movimento reduzido e fallback são cenários simulados. Nenhuma validação em hardware físico.'};
const timeout=14500,FULL=Math.PI*2;
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const delta3=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const routes=['portal','lobby','cine','clips'];
const waitRoute=(p,id)=>p.waitForFunction(v=>document.documentElement.dataset.route===v&&document.querySelector('#stage').dataset.arrived===v,id,{timeout});
function inspectEvents(force2D){
 window.__checked=[];window.__images=[];window.__observedWheel=[];
 const scan=kind=>{
  const d=document.querySelector('#deck'),m=document.querySelector('a[href*="discord.gg"]');
  if(document.documentElement?.dataset.route==='map'&&(m||d&&!d.hidden))window.__checked.push(kind+': '+document.readyState)
 };
 let observer=new MutationObserver(()=>scan('mutation'));
 observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-route','hidden']});
 const frame=()=>{scan('frame');requestAnimationFrame(frame)};requestAnimationFrame(frame);
 addEventListener('wheel',e=>window.__observedWheel.push([e.deltaY,e.isTrusted]),{capture:true,passive:true});
 if(force2D){
  const native=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:native.call(this,t,...a);};
 }else for(const method of ['texImage2D','texSubImage2D']){
  const proto=WebGL2RenderingContext.prototype,prev=proto[method];
  proto[method]=function(...a){for(const el of a)if(el instanceof HTMLImageElement&&/^(data:image\/|blob:)/.test(el.src)&&!window.__images.includes(el.src))window.__images.push(el.src);return prev.apply(this,a)};
 }
}
async function zoomMetric(p,fb){
 return p.evaluate(f=>{
  const host=document.querySelector('#sky'),root=document.documentElement,poster=document.querySelector('#poster');
  if(f)return {zoom:Number(root.dataset.zoom),scale:poster.getBoundingClientRect().width/poster.offsetWidth};
  return {zoom:Number(root.dataset.zoom),pos:host.dataset.camera.split(',').map(Number),orbit:host.dataset.orbit.split(',').map(Number),projection:host.dataset.projection.split(';').map(a=>a.split(',').map(Number))};
 },fb);
}
async function geometry(p,w,h,route) {
 const data=await p.evaluate(()=>{
  const box=x=>{const r=x.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom,r.width,r.height]};
  const header=box(document.querySelector('.mast')),brand=box(document.querySelector('#brand')),back=document.querySelector('#back'),deck=document.querySelector('#deck');
  const controls=[...document.querySelectorAll('.controls button')].filter(x=>!x.hidden).map(box);
  const config=deck.hidden?null:{box:box(deck),client:deck.clientWidth,scroll:deck.scrollWidth,contentHeight:deck.scrollHeight,view:deck.clientHeight,heading:box(deck.querySelector('h1')),
    panel:[...deck.querySelectorAll('.route-panel')].filter(x=>!x.hidden).map(x=>({scroll:x.scrollWidth,width:x.clientWidth,controls:[...x.querySelectorAll('a.primary,button,.local-cover button,summary')].filter(el=>el.offsetHeight>0).map(box)}))[0]};
  return {page:document.documentElement.scrollWidth,header,brand,back:back.hidden?null:box(back),controls,config}
 });
 const inside=x=>x[0]>=-.75&&x[1]>=-.75&&x[2]<=w+.75&&x[3]<=h+.75;
 assert.equal(data.page,w);assert(inside(data.header)&&inside(data.brand)&&data.brand[4]>=105&&data.brand[5]>=44);
 if(data.back){assert(inside(data.back));assert(data.brand[2]<data.back[0]-3);}
 assert(data.controls.every(x=>inside(x)&&x[4]>=43.75&&x[5]>=43.75),JSON.stringify(data.controls));
 if(route==='map'){assert.equal(data.config,null);return null}
 const d=data.config;
 assert(d&&inside(d.box)&&d.heading[0]>=d.box[0]+8&&d.heading[2]<=d.box[2]-8);
 assert(d.box[1]>=data.header[3]-1);assert(d.box[3]<=Math.min(...data.controls.map(x=>x[1]))+1);
 assert(d.scroll<=d.client+1&&d.panel.scroll<=d.panel.width+1,JSON.stringify(d));
 assert(d.panel.controls.every(x=>x[0]>=d.box[0]+5&&x[2]<=d.box[2]-5&&x[5]>=43.75),JSON.stringify(d.panel));
 return {accessByScrolling:d.contentHeight>d.view,room:[d.box[4],d.box[5]]};
}
async function testRound(i){
 const [w,h,dpr,touch,reduce,fb]=matrix[i];const result={round:i+1,viewport:[w,h],dpr,touch:Boolean(touch),reduced:Boolean(reduce),renderer:fb?'2D':'WebGL2',stages:[],views:{},art:[],layouts:{}};let stage='load';
 const c=await b.newContext({offline:true,viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:Boolean(touch),reducedMotion:reduce?'reduce':'no-preference',acceptDownloads:true,serviceWorkers:'block'});
 const external=[],errors=[];
 try {
  const p=await c.newPage();p.on('request',r=>{if(/^(https?|wss?):/i.test(r.url()))external.push(r.url())});p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.addInitScript(inspectEvents,Boolean(fb));
  await p.goto(fileURL+(i%2===0?'#portal':''),{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);
  await p.waitForFunction(expect=>document.documentElement.dataset.render===expect,fb?'poster':'webgl',{timeout});
  await waitRoute(p,'map');
  const ctrl=p.locator('#orbit-toggle'),invite=p.locator('a[href*="discord.gg"]');
  assert.equal(await ctrl.isVisible(),!fb);assert.equal(await invite.count(),0);assert.equal(await p.locator('a[href^="https://"],a[href^="http://"]').count(),0);
  assert.equal(await p.locator('#sky canvas').count(),fb?0:1);
  assert.equal(await p.locator('#orbit-surface').isVisible(),!fb);
  assert.deepEqual(await p.evaluate(()=>window.__checked),[]);
  await geometry(p,w,h,'map');result.stages.push('cold·marca·sem convite·offline');
  if(!fb&&!reduce&&i!==0){await p.locator('#pause').click();assert.equal(await p.locator('#pause').getAttribute('aria-pressed'),'true');}
  async function act(l){if(touch)await l.tap();else await l.click()}
  async function shot(n){if(i<2||i===5&&['map','cine'].includes(n))await p.screenshot({path:path.join(folder,(i+1)+'-'+n+'.png'),scale:'css'});}
  async function open(id,keyboard=false){
   const control=p.locator('[data-portal='+id+']');
   if(keyboard){await control.focus();await p.keyboard.press('Enter');}else await act(control);
   await waitRoute(p,id);
   assert(await p.locator('#deck-title').evaluate(x=>document.activeElement===x));
   assert.equal(await invite.count(),id==='portal'?1:0);assert.equal(await p.locator('a[href^="https://"],a[href^="http://"]').count(),id==='portal'?1:0);
   result.layouts[id]=await geometry(p,w,h,id);
  }
  async function back(key=false){
   if(key)await p.keyboard.press('Escape');else await act(p.locator('#back'));
   await waitRoute(p,'map');assert.equal(await invite.count(),0);assert.equal(await p.locator('#deck').getAttribute('hidden'),'');
  }
  const cd=touch&&!fb?await c.newCDPSession(p):null;
  async function gesture(dx,dy,at){
   const [x,y]=at??[w*(w<=700?.32:.31),h*(w<=700?.233:.42)];
   if(!cd){await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:7});await p.mouse.up();return}
   const move=(type,xx,yy)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x:xx,y:yy}]});
   await move('touchStart',x,y);
   for(let i=1;i<=8;i++){await move('touchMove',x+i*dx/8,y+i*dy/8);await p.waitForTimeout(14);}
   await move('touchEnd',x+dx,y+dy);
  }
  const measure=()=>zoomMetric(p,fb);
  async function orbitState(){await p.waitForTimeout(80);return measure()}
  async function verifyGalaxy(){
   if(fb){assert.equal(await p.locator('#sky').getAttribute('data-galaxy-volume'),null);assert(await p.locator('#poster svg').count());return {fallback:'prancha estática, controle 3D oculto'};}
   const proof=()=>p.locator('#sky').evaluate(e=>({value:Number(e.dataset.diskFacet),normal:e.dataset.diskNormal.split(',').map(Number),attitude:e.dataset.attitude.split(',').map(Number),volume:JSON.parse(e.dataset.galaxyVolume)}));
   const start=await proof();
   assert(start.volume.clouds>=1900&&start.volume.centerY90>2.2*start.volume.edgeY90&&start.volume.pearlAxes[1]>.17,JSON.stringify(start));
   const n=start.normal,o=[0,n[2],-n[1]],tested={frontal:start.value};
   for(const [label,vector] of [['perfil',o],['cima',n],['baixo',n.map(v=>-v)]]){
    const yaw=Math.atan2(vector[0],vector[2])*180/Math.PI,tilt=Math.asin(vector[1]/Math.hypot(...vector))*180/Math.PI;
    const expected=await p.evaluate(([a,b])=>{
     document.querySelector('#zoom-reset').click();
     const e=document.querySelector('#orbit-surface');
     const move=(angle,pos,neg)=>{
      const step=Math.round(Math.abs(angle)/3),key=angle<0?neg:pos;
      for(let i=0;i<Math.floor(step/5);i++)e.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
      for(let i=0;i<step%5;i++)e.dispatchEvent(new KeyboardEvent('keydown',{key,shiftKey:true,bubbles:true}));
      return Math.sign(angle)*step*Math.PI/60;
     };
     return[move(a,'ArrowRight','ArrowLeft'),move(b,'ArrowUp','ArrowDown')];
    },[yaw,tilt]);
    await p.waitForFunction(([a,b])=>{const d=document.querySelector('#sky').dataset.orbit.split(',').map(Number);return Math.abs(Math.sin(d[0]-a))<.004&&Math.abs(Math.sin(d[1]-b))<.004;},expected,{timeout});
    const v=await proof();assert(Math.abs(Math.hypot(...v.attitude)-1)<.001);
    if(label==='perfil')assert(Math.abs(v.value)<.09,JSON.stringify(v));
    if(label==='cima')assert(v.value>.95,JSON.stringify(v));
    if(label==='baixo')assert(v.value<-.95,JSON.stringify(v));
    tested[label]=v.value;
   }
   await act(p.locator('#zoom-reset'));return{direcoes:tested,volume:start.volume};
  }
  async function bothAxes(r){
   if(fb){assert.equal(await p.locator('#sky').getAttribute('data-orbit'),null);return}
   const a=await orbitState(),phone=w<=700,dx=w*(phone?.13:.13),dy=h*(phone?.066:.105);
   if(r==='map'&&i===0){
    const btn=await p.locator('[data-portal=portal] .star').boundingBox();assert(btn);
    await gesture(dx,dy,[btn.x+btn.width*.50,btn.y+btn.height*.50]);
   }else await gesture(dx,dy);
   await p.waitForFunction(({xy})=>{const d=document.querySelector('#sky').dataset.orbit.split(',').map(Number);return Math.abs(d[1]-xy[1])>.055&&Math.abs(Math.sin(d[0]-xy[0]))>.19;},{xy:a.orbit},{timeout});
   const c1=await orbitState();
   assert(diff(c1.orbit[0],a.orbit[0])<-.16&&diff(c1.orbit[1],a.orbit[1])>.055&&delta3(c1.pos,a.pos)>.35,JSON.stringify({r,a,c1}));
   assert(delta3(c1.projection[0],a.projection[0])>.018,JSON.stringify({r,a,c1}));
   const relative=(v)=>v.projection[0].map((x,j)=>x-v.projection[1][j]);
   assert(delta3(relative(c1),relative(a))>.020,JSON.stringify({r,a,c1})); // depth moves differently, not a CSS translation.
   assert.equal(await p.locator('html').getAttribute('data-route'),r);
   if(i<2)await shot(r+'-orbita');
   await gesture(-dx,-dy);
   await p.waitForFunction(({xy})=>{const d=document.querySelector('#sky').dataset.orbit.split(',').map(Number);return d[1]<xy[1]-.055&&Math.sin(d[0]-xy[0])>.19;},{xy:c1.orbit},{timeout});
   const c2=await orbitState();
   assert(diff(c2.orbit[0],c1.orbit[0])>.16&&diff(c2.orbit[1],c1.orbit[1])<-.055&&delta3(c2.pos,c1.pos)>.35);
   if(r==='lobby'&&i===0){
    const surface=p.locator('#orbit-surface');await surface.focus();let sweep=0,last=(await measure()).orbit[0];
    for(let j=0;j<8;j++){for(let k=0;k<3;k++)await p.keyboard.press('ArrowRight');
     await p.waitForFunction(x=>Math.abs(Math.sin(Number(document.querySelector('#sky').dataset.orbit.split(',')[0])-x))>.64,last,{timeout});
     const next=(await measure()).orbit[0];sweep+=diff(next,last);last=next;}
    assert(Math.abs(sweep-FULL)<.035);result.orbita360Graus=Math.round(sweep*180/Math.PI);
   }
   await act(p.locator('#zoom-reset'));
   await p.waitForFunction(()=>document.querySelector('#sky').dataset.orbit.startsWith('0.000,0.000,'),{},{timeout});
   result.views[r]={before:a,positiveDrag:c1,reverseDrag:c2};
  }
  async function wheel(d,expect,place){
   const [x,y]=place??[w*(w<=700?.32:.31),h*(w<=700?.224:.42)];
   await p.mouse.move(x,y);const before=await measure(),n=await p.evaluate(()=>window.__observedWheel.length);await p.mouse.wheel(0,d);
   await p.waitForFunction(t=>window.__observedWheel.length>t,n,{timeout});const events=await p.evaluate(n=>window.__observedWheel.slice(n),n);
   assert(events.every(([dy,trusted])=>trusted&&Math.sign(dy)===Math.sign(d)));
   const reached=expect??Math.max(0,Math.min(1,before.zoom-events.reduce((n,e)=>n+e[0],0)/620));
   await p.waitForFunction(({value,fb,route})=>{
    if(Math.abs(Number(document.documentElement.dataset.zoom)-value)>.013)return false;
    if(!fb)return true;
    const x=document.querySelector('#poster'),ratio=x.getBoundingClientRect().width/x.offsetWidth;
    return Math.abs(ratio-(.93+value*.27)*(route==='map'?1:1.15))<.003;
   },{value:reached,fb,route:await p.locator('html').getAttribute('data-route')},{timeout});
   return measure();
  }
  async function wheels(r,limit=true){
   const initial=await measure(),near=await wheel(-120),far=await wheel(145),metric=x=>fb?x.scale:-x.orbit[2];
   assert(metric(near)>metric(initial)+.009&&metric(far)<metric(near)-.009,JSON.stringify({r,initial,near,far}));
   let range;
   if(limit){const low=await wheel(4500,0),high=await wheel(-4500,1);range=metric(high)-metric(low);assert(range>(fb?.20:r==='map'?1.95:3.55),JSON.stringify({r,range,low,high}));}
   await act(p.locator('#zoom-reset'));
   result.views[r]={...result.views[r],wheel:{initial:metric(initial),forward:metric(near),backward:metric(far),range:range??null,unit:fb?'CSS scale':'negative world distance'}};
  }
  stage='map camera';await shot('map');await bothAxes('map');await wheels('map');result.galaxy=await verifyGalaxy();result.stages.push('mapa·dois eixos·roda·limites·volume visto frontal/perfil/cima/baixo (ou 2D)');
  const preserved=await wheel(-132); 
  stage='portal';await open('portal',i%3===0);assert(await invite.isVisible());assert.equal(await invite.getAttribute('href'),'https://discord.gg/nYq7uStfzd');assert.equal(await invite.getAttribute('target'),'_blank');await shot('portal');
  await bothAxes('portal');await wheels('portal');await back(true);
  assert(Math.abs((await measure()).zoom-preserved.zoom)<.02);
  await act(p.locator('#zoom-reset'));result.stages.push('portal·convite único·retorno preserva zoom');
  stage='lobby';await open('lobby');assert.equal(await p.locator('#lobby-list button').count(),6);assert.equal(await p.locator('[data-nodes=lobby] button').count(),6);
  for(const x of catalog.filter(x=>x.kind==='game')){
   await act(p.locator('#lobby-list [data-select='+x.id+']'));
   const data=await p.evaluate(async ({id,art})=>{
    const d=document.querySelector('#lobby-focus');
    const img=d.querySelector('img');
    if(!art)return {title:d.querySelector('h2').textContent,plate:!img&&d.textContent.includes('não incluída nesta cópia')};
    await img.decode();
    const f=img.closest('.art-frame'),r=f.getBoundingClientRect();
    return {title:d.querySelector('h2').textContent,src:img.src,asset:img.dataset.asset,w:img.naturalWidth,h:img.naturalHeight,ratio:r.width/r.height,mode:getComputedStyle(img).objectFit};
   },{id:x.id,art:Boolean(x.art)});
   assert.equal(x.title,data.title);
   if(x.art){
    assert.equal(data.asset,x.id);
    assert.equal(sha(Buffer.from(data.src.split(',')[1],'base64')),sources.get(x.id));
    assert(Math.abs(data.ratio-16/9)<.025&&data.mode==='cover',JSON.stringify(data));
    if(!fb)await p.waitForFunction(s=>window.__images.includes(s),data.src,{timeout});
    result.art.push({id:x.id,assetSHA:sources.get(x.id),pixels:[data.w,data.h],boxRatio:Number(data.ratio.toFixed(3)),texture:fb?null:true});
   }else{assert(data.plate);result.art.push({id:x.id,status:'sem arte incluída'});}
  }
  await act(p.locator('#lobby-list [data-select=fortnite]'));await shot('lobby');
  await bothAxes('lobby');await wheels('lobby');
  await back();result.stages.push('lobby·seis jogos·texturas por hash·16:9·órbita/roda');
  stage='cine';await open('cine',i%3===1);assert.equal(await p.locator('#cine-list button').count(),2);
  for(const x of catalog.filter(x=>x.kind==='film')){
   await act(p.locator('#cine-list [data-select='+x.id+']'));
   const d=p.locator('#cine-focus');assert((await d.textContent()).includes(String(x.year)));
   const data=await d.evaluate(async el=>{
    const img=el.querySelector('img');await img.decode();const r=img.getBoundingClientRect(),b=el.getBoundingClientRect(),note=el.querySelector('.source-note').getBoundingClientRect();
    return {url:img.src,id:img.dataset.asset,w:img.naturalWidth,h:img.naturalHeight,ratio:r.width/r.height,mode:getComputedStyle(img).objectFit,
     pad:{left:r.left-b.left,right:b.right-r.right,bottom:b.bottom-note.bottom,gap:note.top-r.bottom}};
   });
   assert.equal(data.id,x.id);
   assert.equal(sha(Buffer.from(data.url.split(',')[1],'base64')),sources.get(x.id));
   assert(data.h>data.w&&data.mode==='contain'&&Math.abs(data.ratio-2/3)<.045);
   assert(data.pad.left>=8&&data.pad.right>=8&&data.pad.bottom>=10&&data.pad.gap>=7,JSON.stringify({x:x.id,data:{...data,url:'(omitted)'}}));
   if(!fb)await p.waitForFunction(url=>window.__images.includes(url),data.url,{timeout});
   result.art.push({id:x.id,assetSHA:sources.get(x.id),pixels:[data.w,data.h],boxRatio:Number(data.ratio.toFixed(3)),texture:fb?null:true,padding:data.pad});
   if(x.id==='krampus')await shot('cine-krampus');
  }
  await shot('cine');await bothAxes('cine');await wheels('cine');await back(i%2===1);result.stages.push('cine·dois filmes·padding do CTA·órbita/roda');
  stage='clipes';await open('clips');assert.equal(await p.locator('#clips-integrados-lista .clip-card').count(),7);assert(await p.locator('#clips-arquivo').isVisible());assert.equal(await p.locator('#clip-grid video').count(),0);
  await shot('clips');await bothAxes('clips');await wheels('clips');
  await act(p.locator('.clip-edit summary'));await p.locator('input[name=title]').fill('QA local '+i);
  await p.locator('input[name=video]').setInputFiles(fixture);
  await act(p.locator('#clip-form button[type=submit]'));
  const video=p.locator('#clip-grid video');assert.equal(await video.count(),1);
  await video.evaluate(async v=>{v.muted=true;await v.play();v.pause()});assert.match(await video.getAttribute('src'),/^blob:/);
  const dl=p.waitForEvent('download');await act(p.locator('#manifest'));const download=await dl;
  assert.equal(download.suggestedFilename(),'clipes.manifesto.js');
  const txt=await fs.readFile(await download.path(),'utf8');assert(txt.includes('QA local '+i)&&txt.includes('clipes/'+path.basename(fixture)));
  await back();result.stages.push('clipes·prévia local real·manifesto·órbita/roda');
  stage='final';
  if(!fb){
   await act(ctrl);assert(await p.locator('#orbit-pad').isVisible());
   const x=await measure();await act(p.locator('[data-orbit=up]'));await p.waitForFunction(v=>Number(document.querySelector('#sky').dataset.orbit.split(',')[1])>v+.20,x.orbit[1],{timeout});
   await p.keyboard.press('Escape');assert(!(await p.locator('#orbit-pad').isVisible()));
  }
  assert.deepEqual(await p.evaluate(()=>window.__checked),[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  await p.reload();await waitRoute(p,'map');assert.equal(await invite.count(),0);
  if(cd)await cd.detach();
  result.stages.push('teclado/toque conforme matriz·nenhum flash no retorno/reload·sem requests/errors');
  result.errors=errors.length;result.externalRequests=external.length;result.status='passou';
  report.results.push(result);console.log(JSON.stringify({round:result.round,renderer:result.renderer,viewport:result.viewport,stages:result.stages,status:result.status}));
 } catch(e){report.failures.push({round:i+1,stage,error:String(e),external,errors});console.error(JSON.stringify(report.failures.at(-1)));}
 finally{await c.close();}
}
try{for(let i=0;i<indices.length;i+=2)await Promise.all(indices.slice(i,i+2).map(testRound));}finally{await b.close();}
report.results.sort((a,b)=>a.round-b.round);report.failures.sort((a,b)=>a.round-b.round);
if(indices.length===10&&!report.failures.length){
 const ff=await firefox.launch({headless:true});try{
  const c=await ff.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1080,height:834}}),p=await c.newPage();
  await p.goto(fileURL);assert.equal(await p.locator('a[href*="discord.gg"]').count(),0);
  await p.locator('[data-portal=cine]').click();await waitRoute(p,'cine');assert.equal(await p.locator('#cine-list button').count(),2);
  await p.keyboard.press('Escape');await waitRoute(p,'map');assert.equal(await p.locator('a[href*="discord.gg"]').count(),0);
  report.additional.firefox={version:ff.version(),renderer:await p.locator('html').getAttribute('data-render'),passed:true};await c.close();
 }finally{await ff.close();}
}
report.finished=new Date().toISOString();
assert.equal(sha(await fs.readFile(filename)),signature,'The HTML changed during the test suite.');
assert.equal(sha(await fs.readFile(packetFile)),packetSHA,'The private poster package changed during the test suite.');
await fs.writeFile(path.join(folder,'geral-10x.json'),JSON.stringify(report,null,2)+'\n');
assert.deepEqual(report.failures,[]);assert.equal(report.results.length,indices.length);
console.log('GERAL '+indices.length+'/'+indices.length+' PASSOU');

import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const file=path.resolve('index.html'), url=pathToFileURL(file).href;
const hash=createHash('sha256').update(await fs.readFile(file)).digest('hex');
const out=path.resolve(process.env.FORG_QA_OUTPUT??'qa/work/volume');
await fs.mkdir(out,{recursive:true});
const chromiumFlags=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const b=await chromium.launch({headless:true,executablePath:process.env.FORG_CHROMIUM||undefined,args:chromiumFlags});
const grid=[[0,0],[60,0],[120,0],[180,0],[240,0],[300,0],[0,60],[0,90],[0,120],[0,180],[0,240],[0,270],[0,300],[60,60],[120,120],[180,180],[240,240],[300,300]];
const specs=[[320,730,2],[390,844,2],[768,940,1.25],[844,390,1],[1440,900,1],[1920,1080,1]];
const report={htmlSHA256:hash,method:'Estados sintetizados passam pelo controle real de teclado; a grade de layout é distinta da bateria com gestos reais Chromium. Orientação geométrica e volumes vêm do motor, não de classes CSS.',viewports:[],exceptions:[],photographic:[]};
async function camera(p){return p.locator('#sky').evaluate(x=>({orbit:x.dataset.orbit.split(',').map(Number),attitude:x.dataset.attitude.split(',').map(Number),vec:x.dataset.camera.split(',').map(Number),normal:x.dataset.diskNormal.split(',').map(Number),dot:Number(x.dataset.diskFacet),volume:JSON.parse(x.dataset.galaxyVolume),gpu:x.dataset.renderBudget.split(',').map(Number)}))}
const circ=(x,y)=>Math.atan2(Math.sin(x-y),Math.cos(x-y));
async function orient(p,yaw,pitch){
 const [expectedY,expectedP]=await p.evaluate(([yaw,pitch])=>{
  const e=document.querySelector('#orbit-surface'),reset=document.querySelector('#zoom-reset');
  reset.click();
  const aim=(deg,p,n)=>{
   const nearest=Math.round(Math.abs(deg)/3);
   for(let i=0;i<Math.floor(nearest/5);i++)e.dispatchEvent(new KeyboardEvent('keydown',{key:deg>=0?p:n,bubbles:true}));
   for(let i=0;i<nearest%5;i++)e.dispatchEvent(new KeyboardEvent('keydown',{key:deg>=0?p:n,shiftKey:true,bubbles:true}));
   return Math.sign(deg)*nearest*Math.PI/60;
  };
  return[aim(yaw,'ArrowRight','ArrowLeft'),aim(pitch,'ArrowUp','ArrowDown')];
 },[yaw,pitch]);
 try{await p.waitForFunction(([y,p])=>{const V=document.querySelector('#sky').dataset.orbit.split(',').map(Number);return Math.abs(Math.atan2(Math.sin(V[0]-y),Math.cos(V[0]-y)))<.004&&Math.abs(Math.atan2(Math.sin(V[1]-p),Math.cos(V[1]-p)))<.004;},[expectedY,expectedP],{timeout:20000,polling:85});}
 catch(e){const actual=await p.evaluate(()=>({orbit:document.querySelector('#sky').dataset.orbit,hidden:document.hidden}));throw Error(JSON.stringify({yaw,pitch,expectedY,expectedP,actual,cause:String(e)}));}
 return camera(p);
}
const dir=v=>{const mag=Math.hypot(...v);return [Math.atan2(v[0],v[2])*180/Math.PI,Math.asin(v[1]/mag)*180/Math.PI]};
async function audit(p,route,view){
 return p.evaluate(({route,view})=>{
  const s=document.querySelector('#stage').getBoundingClientRect(), mast=document.querySelector('#mast').getBoundingClientRect(), deck=document.querySelector('#deck').getBoundingClientRect(), controls=document.querySelector('#navigation-controls').getBoundingClientRect(),hint=document.querySelector('#orbit-hint').getBoundingClientRect();
  const group=route==='map'?'#portals button':'[data-nodes="'+route+'"] button';
  const visible=[...document.querySelectorAll(group)].filter(e=>e.dataset.offscreen!=='true'&&getComputedStyle(e).visibility!=='hidden'&&e.offsetHeight>0).map(e=>{const r=e.getBoundingClientRect();return{id:e.dataset.portal??e.dataset.select,x:r.left,y:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}});
  const bad=[];let min=Infinity;
  const right=route!=='map'&&s.width>700?deck.left-5:s.right-5;
  const bottom=route==='map'?controls.top-17:s.width<=700?deck.top-5:controls.top-4;
  for(let i=0;i<visible.length;i++){
   const a=visible[i];
   if(a.x<s.left+5||a.y<mast.bottom+3||a.r>right+.8||a.b>bottom+.8||a.h<43.5||a.w<43.5)bad.push(['viewport',a,right,bottom,mast.bottom]);
   if(hint.height>0&&a.x<hint.right&&a.r>hint.left&&a.y<hint.bottom+3&&a.b>hint.top-3)bad.push(['hint',a.id,hint.top,hint.bottom]);
   for(let j=i+1;j<visible.length;j++){
    const b=visible[j],gap=Math.max(a.x-b.r,b.x-a.r,a.y-b.b,b.y-a.b);
    min=Math.min(min,gap);
    if(gap<6.5)bad.push(['collision',a.id,b.id,gap]);
   }
  }
  const alternatives=route==='map'?document.querySelector('#portal-directory')?.hidden!==true&&document.querySelectorAll('#portal-directory button').length===4:
   document.querySelectorAll('#'+route+'-list button').length===(route==='lobby'?6:2);
  return {route,view,visible:visible.length,alternatives,minSpacing:Number.isFinite(min)?Math.round(min*100)/100:null,bad,overflow:document.documentElement.scrollWidth>innerWidth};
 },{route,view});
}
async function main(si){
 const [w,h,dpr]=specs[si],c=await b.newContext({offline:true,reducedMotion:'reduce',viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:w<=700,serviceWorkers:'block'}),p=await c.newPage();const gridRows=[],errs=[],req=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('request',r=>{if(/^(https?|wss?):/.test(r.url()))req.push(r.url())});
 try {
  await p.goto(url);await p.bringToFront();await p.waitForSelector('html[data-render=webgl]');
  const scene=await camera(p),stats=scene.volume;assert(stats.clouds>1500&&stats.points<19500&&stats.centerY90>stats.edgeY90*2.2&&stats.pearlAxes.every(v=>v>.15),JSON.stringify(stats));
  assert(scene.gpu[0]*scene.gpu[1]<(w<=700?1340000:2560000)&&scene.gpu[2]<34,JSON.stringify(scene.gpu));
  for(const route of ['map','lobby','cine']){
   if(route!=='map'){await p.locator('#zoom-reset').click();const star=p.locator('[data-portal="'+route+'"]');await star.focus();await p.keyboard.press('Enter');await p.waitForFunction(r=>document.querySelector('#stage').dataset.arrived===r,route);}
   for(const v of grid){
    const meta=await orient(p,v[0],v[1]);const evidence=await audit(p,route,v);
    assert(meta.attitude.every(Number.isFinite)&&Math.abs(Math.hypot(...meta.attitude)-1)<.001);
    assert(evidence.bad.length===0&&!evidence.overflow,JSON.stringify({size:[w,h],evidence}));
    if(route==='map')assert(evidence.visible===4||evidence.alternatives,JSON.stringify(evidence));else assert(evidence.alternatives);
    gridRows.push(evidence);
   }
   if(route!=='map')await p.keyboard.press('Escape');
  }
  if(w===390||w===1440){
   await orient(p,0,0);
   const initial=await camera(p), n=initial.normal, orth=[0,n[2],-n[1]];
   const poses=[['frontal',[0,0,1]],['perfil',orth],['cima',n],['baixo',n.map(v=>-v)]];
   for(const [name,target] of poses){
    const [ya,pi]=dir(target), state=await orient(p,ya,pi);
    const result={viewport:[w,h],name,facet:state.dot,attitude:state.attitude,volume:state.volume};
    if(name==='perfil')assert(Math.abs(state.dot)<.065,JSON.stringify(result));
    if(name==='cima')assert(state.dot>.96,JSON.stringify(result));
    if(name==='baixo')assert(state.dot<-.96,JSON.stringify(result));
    await p.screenshot({path:path.join(out,w+'-galaxia-'+name+'.png'),scale:'css'});
    report.photographic.push(result);
   }
  }
  assert.deepEqual(errs,[]);assert.deepEqual(req,[]);
  report.viewports.push({viewport:[w,h],tested:gridRows.length,scene,grid:gridRows,errors:errs.length,externalRequests:req.length});console.log(JSON.stringify({w,h,rows:gridRows.length,status:'passou'}));
 }catch(e){report.exceptions.push({viewport:[w,h],error:String(e),verified:gridRows,errs,req});console.error(JSON.stringify(report.exceptions.at(-1)));}finally{await c.close();}
}
const selected=(process.env.FORG_VOLUME_MATRIX??'0,1,2,3,4,5').split(',').map(Number);
try{for(const i of selected)await main(i);}finally{await b.close();}
assert.equal(createHash('sha256').update(await fs.readFile(file)).digest('hex'),hash);
await fs.writeFile(path.join(out,'grade-volume.json'),JSON.stringify(report,null,2)+'\n');
assert.deepEqual(report.exceptions,[]);assert.equal(report.viewports.length,selected.length);
console.log('GRADE PASSOU',report.viewports.reduce((a,b)=>a+b.tested,0),'estados',report.photographic.length,'capturas angulares');

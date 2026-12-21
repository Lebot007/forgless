import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const hash=async p=>createHash('sha256').update(await fs.readFile(p)).digest('hex');
const html=await hash('index.html'), url=pathToFileURL(path.resolve('index.html')).href+'?qa-linhas=1';
const output=path.resolve(process.env.FORG_QA_OUTPUT??'qa/hotfix/projecao');
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.FORG_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const rows=[[1440,900,1],[390,844,1],[320,730,1],[844,390,1],[320,430,0],[640,400,0]];
const report={htmlSHA256:html,engine:browser.version(),rows:[],errors:[],pixels:[]};
function inject(){
 const s=document.querySelector('#stage'),sky=document.querySelector('#sky');
 const box=(r,dx,dy)=>({left:r.left-dx,top:r.top-dy,right:r.right-dx,bottom:r.bottom-dy});
 const pair=(a,b)=>Math.max(a.left-b.right,b.left-a.right,a.top-b.bottom,b.top-a.bottom);
 const inside=(a,b,t=.15)=>a.left>=b.left-t&&a.right<=b.right+t&&a.top>=b.top-t&&a.bottom<=b.bottom+t;
 const sample=()=>{
  const state=JSON.parse(sky.dataset.reserves||'{}'), root=s.getBoundingClientRect(), marks=[],bad=[],angles=sky.dataset.orbit.split(',').map(Number);
  const lbls=[...document.querySelectorAll('[data-nodes=lobby] button')];
  if(!state.room||!state.core||state.art.length!==6||state.mask!==12||state.points!==416||lbls.length!==6)return{bad:[['missing',state.art?.length,state.points,state.mask]],angles};
  for(const t of state.art){
   const label=lbls.find(x=>x.dataset.select===t.id);
   if(!label||label.dataset.offscreen==='true'||!label.offsetWidth){bad.push(['label-hidden',t.id]);continue;}
   const r=box(label.getBoundingClientRect(),root.left,root.top), a=t.box;
   marks.push([t.id+'-art',a],[t.id+'-label',r]);
   if(!inside(a,t.cell)||!inside(r,t.cell)||!inside(a,state.room)||!inside(r,state.room))bad.push(['outside',t.id,a,r,t.cell,state.room]);
   if(!inside(r,t.label,.25))bad.push(['anchor',t.id,r,t.label]);
   const width=a.right-a.left,height=a.bottom-a.top;
   if(width<10||height<7||r.top-a.bottom<3.5||r.top-a.bottom>11||r.bottom-r.top<43.5||r.right-r.left<43.5)bad.push(['dimensions',t.id,width,height,r.top-a.bottom,r.bottom-r.top]);
  }
  let min=Infinity,globe=Infinity;
  for(let i=0;i<marks.length;i++){
   const [id,r]=marks[i];
   const gap=pair(r,state.core);globe=Math.min(gap,globe);if(gap<3.5)bad.push(['core',id,gap,state.core,r]);
   for(let j=i+1;j<marks.length;j++){const [id2,r2]=marks[j],g=pair(r,r2);min=Math.min(min,g);if(g<3.5)bad.push(['collision',id,id2,g]);}
  }
  const surface=box(document.querySelector('#orbit-hint').getBoundingClientRect(),root.left,root.top);
  if(surface.right>surface.left)for(const [id,r] of marks)if(pair(surface,r)<2.5)bad.push(['hint',id]);
  return {bad,angles,min,globe,core:state.core,boxes:state.art.map(t=>({id:t.id,...t.box})),q:sky.dataset.attitude};
 };
 Reflect.set(window,'measureLobby',sample);
 Reflect.set(window,'moveLobby',async(yaw,pitch)=>{
  const e=document.querySelector('#orbit-surface');document.querySelector('#zoom-reset').click();
  const ops=(deg,positive,negative)=>{
   const n=Math.round(Math.abs(deg)/3);
   for(let i=0;i<Math.floor(n/5);i++)e.dispatchEvent(new KeyboardEvent('keydown',{key:deg<0?negative:positive,bubbles:true}));
   for(let i=0;i<n%5;i++)e.dispatchEvent(new KeyboardEvent('keydown',{key:deg<0?negative:positive,bubbles:true,shiftKey:true}));
  };
  ops(yaw,'ArrowRight','ArrowLeft');ops(pitch,'ArrowUp','ArrowDown');
  // At reduced motion the actual camera draws on the next animation frame.
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  return sample();
 });
}
const quick=process.argv[2]==='smoke';
try{
 for(const [w,h,dense] of rows){
  const ctx=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:w,height:h},hasTouch:w<=700,serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[],external=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('request',r=>{if(/^(https?|wss?):/i.test(r.url()))external.push(r.url())});
  try{
   await p.goto(url);await p.waitForSelector('html[data-render=webgl]');
   await p.locator('[data-portal=lobby]').focus();await p.keyboard.press('Enter');
   await p.waitForFunction(()=>document.querySelector('#stage').dataset.arrived==='lobby');
   await p.evaluate(inject);
   const grid=quick||!dense?[[0,0],[90,0],[120,90],[180,180],[270,270],[345,330]]:Array.from({length:24},(_,i)=>i*15).flatMap(y=>[0,30,60,90,120,180,240,270,330].map(p=>[y,p]));
   const samples=await p.evaluate(async g=>{
    const result=[];
    for(const [yaw,pitch] of g){
     const x=await measureLobbyMove(yaw,pitch);const arc=d=>Math.atan2(Math.sin(d),Math.cos(d));
     if(Math.abs(arc(x.angles[0]-yaw*Math.PI/180))>.006||Math.abs(arc(x.angles[1]-pitch*Math.PI/180))>.006)x.bad.push(['pose-not-reached',yaw,pitch,x.angles]);
     result.push({view:[yaw,pitch],bad:x.bad,clearance:x.min,coreGap:x.globe,angle:x.angles});
    }
    async function measureLobbyMove(y,p){return window.moveLobby(y,p)}
    return result;
   },grid);
   const fail=samples.filter(s=>s.bad.length); assert.deepEqual(fail.slice(0,3),[],JSON.stringify({w,h,fail:fail.length}));
   await p.evaluate(()=>{window._lobbyDrag=[];new MutationObserver(()=>{if(document.querySelector('#stage').dataset.dragging==='true'){const m=window.measureLobby();window._lobbyDrag.push({bad:m.bad,q:m.q,clearance:m.min,coreGap:m.globe})}}).observe(document.querySelector('#sky'),{attributes:true,attributeFilter:['data-reserves']});});
   const px=w<701?Math.floor(w*.49):Math.floor(w*.32),py=w<701?Math.floor(h*.29):Math.floor(h*.50);
   for(let i=0;i<3;i++){await p.mouse.move(px,py);await p.mouse.down();await p.mouse.move(Math.min(w-20,px+Math.floor(w*.23)),Math.max(110,py-95+i*14),{steps:25});await p.mouse.up();}
   const samplesDrag=await p.evaluate(()=>window._lobbyDrag);
   assert(samplesDrag.length>=4&&new Set(samplesDrag.map(x=>x.q)).size>=4,JSON.stringify({w,h,drag:samplesDrag.length,q:new Set(samplesDrag.map(x=>x.q)).size}));
   assert.deepEqual(samplesDrag.filter(x=>x.bad.length).slice(0,3),[],JSON.stringify({w,h,where:'mouse'}));
   let zoomFrames=[];
   for(const sign of [-1,1,-1]){
    await p.mouse.move(px,py);
    for(let i=0;i<5;i++){await p.mouse.wheel(160*sign,0); await p.mouse.wheel(0,200*sign);}
    await p.waitForTimeout(80);zoomFrames.push(await p.evaluate(()=>window.measureLobby()));
   }
   assert(zoomFrames.every(x=>!x.bad.length)&&new Set(zoomFrames.map(x=>x.angles[2])).size===2,JSON.stringify({w,h,zoomFrames}));
   for(const [i,pose] of [[0,[0,0]],[1,[90,90]],[2,[180,180]],[3,[270,270]]]){
    if((w===1440||w===390)&&(!quick||i===1)){
     const x=await p.evaluate(([a,b])=>window.moveLobby(a,b),pose);
     assert.deepEqual(x.bad,[]);
     await p.screenshot({path:path.join(output,w+'-pose-'+i+'.jpg'),type:'jpeg',quality:86,scale:'css'});
     if(i===1||i===3){
      const key=w+'-pose-'+i;
      for(const mode of ['normal','hide','bare','bare-hide']){
       await p.evaluate(m=>{document.querySelector('#sky').dataset.lineAudit=m;window.dispatchEvent(new Event('forgl:line-audit'));},mode);
       await p.screenshot({path:path.join(output,key+'-'+mode+'.png'),scale:'css'});
      }
      await p.evaluate(()=>{document.querySelector('#sky').dataset.lineAudit='normal';window.dispatchEvent(new Event('forgl:line-audit'));});
      report.pixels.push({key,boxes:x.boxes,core:x.core});
     }
    }
   }
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   const result={viewport:[w,h],grid:samples.length,continuous:samplesDrag.length,clearance:Math.min(...samples.map(x=>x.clearance),...samplesDrag.map(x=>x.clearance)),coreGap:Math.min(...samples.map(x=>x.coreGap),...samplesDrag.map(x=>x.coreGap)),angular:samples,zoomFrames:zoomFrames.map(x=>x.angles[2]),errors:0,externalRequests:0};report.rows.push(result);console.log('PASSOU',JSON.stringify({...result,angular:undefined}));
  }catch(ex){report.errors.push({viewport:[w,h],message:String(ex),errors,external});console.error(report.errors.at(-1));}
  finally{await ctx.close();}
 }
}finally{await browser.close();}
assert.equal(await hash('index.html'),html);
await fs.writeFile(path.join(output,'projecao.json'),JSON.stringify(report,null,2)+'\n');
assert.deepEqual(report.errors,[]);


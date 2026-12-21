
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import http from 'node:http';

const require=createRequire(import.meta.url);
const puppeteer=require(process.env.FORG_PUPPETEER || 'puppeteer-core');
const root=path.resolve(process.env.FORG_ROOT || process.cwd());
const output=path.resolve(process.env.FORG_OUTPUT || path.join(root,'qa','revisao-clipes'));
const method=process.argv[2]||'layout';
const cases=[
 ['desktop-3D',1440,900,1,false,false,false],
 ['mobile-toque-reduzido',390,844,2,true,true,false],
 ['tablet-3D',768,940,1.5,true,false,false],
 ['paisagem-fallback',844,390,1,true,false,true],
 ['mobile-compacto-fallback',320,730,2,true,true,true],
];
const ids=['5VYdGBJQGXo','ViaasBIBQFM','6VDAkrbu-9A','rk0cRZyjSIo','NoPV_9EAVW8','ySW5sjlkhnE','bE0IyQ3gCBY'];
const titles=['Era só voltar...','De quatro?','Pedro assusta sozinho','Eu escutar Lana?','Uma escorregada','Mineiro com gringo','Duas entidades'];
const list={lobby:['roblox','valorant','fortnite','rocket','gtav','gtavi'],cine:['krampus','obsession']};
const sha=b=>createHash('sha256').update(b).digest('hex');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const opt={timeout:10000};
const file=pathToFileURL(path.join(root,'index.html')).href;
const webglArgs=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking'];
const executablePath=process.env.FORG_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
await mkdir(output,{recursive:true});
const result={mode:method,browser:null,htmlSHA256:sha(await readFile(path.join(root,'index.html'))),playerSHA256:sha(await readFile(path.join(root,'clipes.youtube.js'))),started:new Date().toISOString(),passes:[],failures:[]};
let b,server;
const stages=[];
async function launch(){
 b=await puppeteer.launch({headless:true,executablePath,args:webglArgs});
 result.browser=await b.version();
}
async function startServer(){
 server=spawn(process.execPath,[path.join(root,'scripts','serve-local.mjs')],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 return await new Promise((ok,no)=>{
   const timer=setTimeout(()=>no(new Error('launcher failed to respond')),26000);
   server.on('error',e=>{clearTimeout(timer);no(e)});
   server.on('exit',code=>{clearTimeout(timer);no(new Error('launcher exited '+code))});
   server.stderr.on('data',buf=>console.error(String(buf)));
   server.stdout.on('data',buf=>{const url=String(buf).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];if(url){clearTimeout(timer);ok(url)}});
 });
}
const route=async(p,id)=>p.waitForFunction(v=>document.documentElement.dataset.route===v&&document.querySelector('#stage').dataset.arrived===v,opt,id);
const findVisible=async(p,selector)=>await p.waitForSelector(selector,{visible:true,timeout:10000});
const text=(p,s)=>p.$eval(s,e=>e.textContent.trim());
const grid=(p)=>p.$$eval('#clips-integrados-lista h2',els=>els.map(e=>e.textContent.trim()));
const pick=async(p,sel,touch)=>{
 await findVisible(p,sel);
 if(touch)await p.tap(sel);else await p.click(sel);
};
async function geom(p,w,label){
 const status=await p.evaluate(()=>{
  const d=document.querySelector('#deck'),r=d.getBoundingClientRect(),h=document.querySelector('.mast').getBoundingClientRect(),ctrl=document.querySelector('#navigation-controls').getBoundingClientRect();
  const shown=p=>!p.hidden&&p.offsetHeight>0;
  const deck=d.hidden?null:{width:d.clientWidth,scroll:d.scrollWidth,left:r.left,right:r.right,top:r.top,bottom:r.bottom,hbottom:h.bottom,navigation:ctrl.top};
  const cards=[...document.querySelectorAll('.clip-card-embed')].filter(shown).map(c=>{const r=c.getBoundingClientRect();return[r.left,r.right,r.top,r.bottom]});
  const cols=cards.slice(1).map((r,i)=>r[2]-cards[i][3]);
  return {body:document.documentElement.scrollWidth,window:innerWidth,height:innerHeight,deck,cards:cards.length,gaps:cols,minTap:[...document.querySelectorAll('.clip-embed-toggle')].filter(shown).map(e=>e.offsetHeight)};
 });
 assert.equal(status.body,w,label+' horizontal overflow');
 assert.equal(status.window,w,label+' viewport');
 if(status.deck){
  const d=status.deck;
  assert(d.scroll<=d.width+1 && d.left>=0 && d.right<=w+1 && d.top>=d.hbottom-2 && d.bottom<=status.height+1,JSON.stringify(status));
 }
 assert(status.gaps.every(x=>x>=8),label+' card spacing');
 assert(status.minTap.every(x=>x>=44),label+' tap size');
 return status;
}
async function fullRound(cfg){
 stages.splice(0);
 const [name,w,h,dpr,touch,reduce,fallback]=cfg;
 let ctx;
 try{
  ctx=await b.createBrowserContext();
  const p=await ctx.newPage();
  const errors=[],external=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))external.push(r.url())});
  await p.setViewport({width:w,height:h,deviceScaleFactor:dpr,hasTouch:touch,isMobile:touch});
  await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduce?'reduce':'no-preference'}]);
  await p.setOfflineMode(true);
  if(fallback)await p.evaluateOnNewDocument(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return ['webgl2','webgl','experimental-webgl'].includes(type)?null:old.call(this,type,...args)}});
  const render=fallback?'poster':'webgl';
  await p.goto(file+'#portal',{waitUntil:'load',timeout:20000});
  await p.waitForFunction(target=>document.documentElement.dataset.render===target,opt,render);
  await route(p,'map');assert.equal(await p.$$('a[href*="discord.gg"]').then(x=>x.length),0);
  assert.equal(await p.$eval('#pause',e=>e.disabled),reduce||fallback);
  assert.equal(await p.$eval('#orbit-toggle',e=>e.hidden),fallback);
  assert.equal(await p.$eval('#orbit-surface',e=>e.hidden),fallback);
  await geom(p,w,name+' map');stages.push('mapa offline, fallback, redução');
  await p.screenshot({path:path.join(output,name+'-mapa.png'),type:'png'});
  const zoom=()=>p.$eval('html',e=>Number(e.dataset.zoom));
  const old=await zoom();
  await pick(p,'#zoom-in',touch);assert((await zoom())>old);
  await pick(p,'#zoom-out',touch);assert(Math.abs(await zoom()-old)<.002);
  await pick(p,'#zoom-reset',touch);assert(Math.abs(await zoom()-.4)<.002);
  if(!fallback){
   const orbit=()=>p.$eval('#sky',e=>e.dataset.orbit);
   const orig=await orbit();
   await pick(p,'#orbit-toggle',touch);
   await pick(p,'#orbit-pad [data-orbit="right"]',touch);
   await p.waitForFunction(q=>document.querySelector('#sky').dataset.orbit!==q,opt,orig);
   const step=await orbit();
   await p.keyboard.press('Escape');assert.equal(await p.$eval('#orbit-pad',e=>e.hidden),true);
   if(touch){
    const cdp=await p.createCDPSession();
    const r=await p.$eval('#orbit-surface',e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width*.43,y:r.y+r.height*.45}});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[r]});
    for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r.x+k*8,y:r.y+k*4}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
   }else{await p.focus('#orbit-surface');await p.keyboard.down('Shift');await p.keyboard.press('ArrowUp');await p.keyboard.up('Shift');}
   await p.waitForFunction(q=>document.querySelector('#sky').dataset.orbit!==q,opt,step);
   await pick(p,'#zoom-reset',touch);
  }
  stages.push('zoom, recenter, órbita manual e teclado/toque');
  async function open(id){
   let sel='[data-portal="'+id+'"]';
   if(!(await p.$eval(sel,e=>e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility==='visible'))){
    if(await p.$eval('#portal-directory',e=>e.hidden))throw Error('Portal invisível e diretório indisponível: '+id);
    if(!(await p.$eval('#portal-directory',e=>e.open)))await pick(p,'#portal-directory summary',touch);
    sel='[data-directory="'+id+'"]';
   }
   await pick(p,sel,touch);
   await route(p,id);
   assert.equal(await p.$eval('#deck',e=>e.inert),false);
   await geom(p,w,name+' '+id);
  }
  async function back(viaKey=false){
   if(viaKey)await p.keyboard.press('Escape');else await pick(p,'#back',touch);
   await route(p,'map');assert.equal(await p.$eval('#deck',e=>e.hidden&&e.inert),true);
   assert.equal(await p.$$('a[href*="discord.gg"]').then(s=>s.length),0);
  }
  await open('portal');
  assert.equal(await p.$$('a[href*="discord.gg"]').then(x=>x.length),1);
  assert.equal(await p.$eval('a[href*="discord.gg"]',e=>e.rel.includes('noopener')),true);
  await back(true);stages.push('Portal: convite apenas após ação, sem abrir Discord');
  const arts={};
  for(const subject of ['lobby','cine']){
   await open(subject);
   for(const item of list[subject]){
    let selector='#'+subject+'-list [data-select="'+item+'"]';
    const match=await p.$(selector);
    assert(match,selector);
    await pick(p,selector,touch);
    const img='#'+subject+'-focus img';
    await p.waitForFunction(s=>{const e=document.querySelector(s);return e&&e.complete&&e.naturalWidth>0},opt,img);
    const value=await p.$eval(img,e=>({src:e.getAttribute('src'),width:e.naturalWidth,height:e.naturalHeight,alt:e.alt}));
    assert(value.src.startsWith('data:image/'),item+' unlocal');
    assert(value.alt.length>5);
    arts[item]={width:value.width,height:value.height,sha256:sha(Buffer.from(value.src.split(',')[1],'base64'))};
    assert.equal(await p.$eval(selector,e=>e.getAttribute('aria-pressed')),'true');
   }
   if(subject==='lobby'){
    await pick(p,'#panel-lobby .credits summary',touch);
    assert.equal(await p.$eval('#panel-lobby .credits',d=>d.open),true);
    assert((await text(p,'#panel-lobby .credits')).includes('FONTES-E-ARTES.md'));
   }else{
    assert((await text(p,'#cine-art-note')).includes('FONTES-E-ARTES.md'));
   }
   await p.screenshot({path:path.join(output,name+'-'+subject+'.png'),type:'png'});
   await back();stages.push(subject+' catálogo inteiro e créditos');
  }
  assert.equal(arts.roblox.sha256,'246cf2b0b14fda341efea3b39bcf62e0250877fe7e07ac1fd6b2551d31d32c50');
  assert.equal(new Set(Object.values(arts).map(x=>x.sha256)).size,8);
  await open('clips');
  assert.deepEqual(await grid(p),titles);
  assert((await text(p,'#clips-arquivo')).includes('ABRIR-FORGLESS.cmd'));
  assert.equal(await p.$$('iframe').then(x=>x.length),0);
  assert.equal(await p.$$('a[href*="youtube."]').then(x=>x.length),0);
  await p.screenshot({path:path.join(output,name+'-clipes.png'),type:'png'});
  await pick(p,'.clip-edit summary',touch);
  assert.equal(await p.$eval('.clip-edit',e=>e.open),true);
  const fixture=path.join(output,'fixture.webm');
  const clips=await p.$('#clip-form [name=video]');
  await p.type('#clip-form [name=title]','QA vídeo sintético');
  await clips.uploadFile(fixture);
  await pick(p,'#clip-form button[type=submit]',touch);
  assert.equal(await text(p,'#clip-grid h2'),'QA vídeo sintético');
  await p.$eval('#clip-grid video',async video=>{video.muted=true;await video.play()});
  await p.waitForFunction(()=>{const e=document.querySelector('#clip-grid video');return e.currentTime>.25&&!e.paused},opt);
  const dl=await p.createCDPSession();const download=path.join(output,'manifesto-'+name);await mkdir(download,{recursive:true});
  await dl.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:download,browserContextId:ctx.id});
  await pick(p,'#manifest',touch);
  let js='';
  for(let i=0;i<60&&!js;i++){
   try{js=await readFile(path.join(download,'clipes.manifesto.js'),'utf8')}catch{await wait(150)}
  }
  assert(js.includes('QA vídeo sintético')&&js.includes('clipes/fixture.webm')&&!js.includes('youtube'),'Manifesto real: '+JSON.stringify(js));
  await back();
  assert.equal(await p.$eval('#clip-grid video',e=>e.paused),true);
  stages.push('sete títulos, arquivo offline, prévia, manifesto, pausa');
  if(!touch){
   await p.goto(file,{waitUntil:'load'});
   await route(p,'map');
   await p.keyboard.press('Tab');
   assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('skip')),true);
   await p.keyboard.press('Enter');
   assert.equal(await p.evaluate(()=>location.hash),'#portals');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  return {name,viewport:[w,h,dpr],render,touch,reduce,stages:[...stages],arts,pageErrors:errors,externalRequests:external.length};
 }finally{await ctx?.close();}
}
async function playNetwork(){
 const url=process.env.FORG_QA_URL || await startServer();
 const host=new URL(url);
 let verify=await fetch(url,{method:'HEAD'});assert.equal(verify.status,200);
 assert.equal(verify.headers.get('referrer-policy'),'strict-origin-when-cross-origin');
 assert.equal((await fetch(url+'src/app.ts')).status,404);
 assert.equal((await fetch(url+'clipes/%2e%2e%2fREADME.md')).status,404);
 assert.equal((await fetch(url,{method:'POST'})).status,405);
 const wronghost=await new Promise((ok,no)=>{const req=http.request(url,{headers:{host:'forgless.invalid:'+host.port}},r=>{r.resume();ok(r.statusCode)});req.on('error',no);req.end()});
 assert.equal(wronghost,421);
 const range=await fetch(url,{headers:{range:'bytes=0-23'}});assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,24);
 assert.equal((await fetch(url,{headers:{range:'bytes=-0'}})).status,416);
 result.server={status:200,wronghost,range:206,loopback:host.hostname==='127.0.0.1',paths:'allowlist only'};
 for(const [name,w,h,dpr,touch] of [cases[0],cases[1]]){
  const c=await b.createBrowserContext();const errors=[],external=[],pass=[];
  try{
   const p=await c.newPage();
   p.on('pageerror',x=>errors.push(x.message));
   if(process.env.FORG_NET_DEBUG)p.on('requestfailed',r=>console.error('net failure',new URL(r.url()).hostname,r.failure()?.errorText));
   p.on('request',r=>{if(/^https?:/i.test(r.url())&&!r.url().startsWith(url))external.push(r.url())});
   await p.setViewport({width:w,height:h,deviceScaleFactor:dpr,hasTouch:touch,isMobile:touch});
   await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
   await p.goto(url,{waitUntil:'load',timeout:20000});await route(p,'map');
   await pick(p,'[data-portal="clips"]',touch);await route(p,'clips');
   assert.deepEqual(await grid(p),titles);
   assert.equal((await p.$$('iframe')).length,0);
   assert.deepEqual(external,[],name+' no outbound before video');
   assert((await text(p,'#clips-internet')).includes('internet'));
   await geom(p,w,name+' HTTP clips');
   for(const [i,id] of ids.entries()){
    const sel='#clips-integrados-lista article:nth-child('+(i+1)+') button';
    try{
     await pick(p,sel,touch);
     const iframe=await p.waitForSelector('#clips-integrados-lista iframe',opt);
     assert.equal((await p.$$('iframe')).length,1);
     const size=await iframe.boundingBox();
     assert(size.width>=200&&size.height>=200,JSON.stringify(size));
     const frame=await iframe.contentFrame();
     assert(frame);
     await frame.waitForFunction(v=>location.href.includes('/embed/'+v),opt,id);
     // The native player is still paused, and the user is not sent to a watch page.
     await frame.waitForSelector('button.ytp-large-play-button,button.ytmCuedOverlayPlayButton',{...opt,visible:true});
     assert.equal(await frame.evaluate(()=>[...document.querySelectorAll('video')].every(v=>v.paused&&v.currentTime<.1)),true);
     if(touch)await frame.tap('button.ytp-large-play-button,button.ytmCuedOverlayPlayButton');else await frame.click('button.ytp-large-play-button,button.ytmCuedOverlayPlayButton');
     await frame.waitForFunction(()=>[...document.querySelectorAll('video')].some(v=>!v.paused&&!v.ended&&v.currentTime>=1.25),{timeout:17000});
     const playback=await frame.evaluate(()=>[...document.querySelectorAll('video')].filter(v=>!v.paused).map(v=>({time:v.currentTime,duration:v.duration,width:v.videoWidth,height:v.videoHeight})));
     assert(playback.some(x=>x.width>0&&x.height>0&&x.time>=1.25));
     assert.equal(p.url(),url);
     assert.equal((await p.$$('a[href*="youtube."]')).length,0);
     if(i===0){
      await pick(p,sel,touch);assert.equal((await p.$$('iframe')).length,0);
     }
     const evidence={index:i+1,title:titles[i],playback,viewport:[w,h],player:[size.width,size.height]};
     pass.push(evidence);console.log('PLAYBACK',name,JSON.stringify(evidence));
    }catch(e){result.failures.push({name,clip:i+1,title:titles[i],error:e.message});console.error('FAIL PLAYBACK',name,i+1,e.message);}
   }
   await pick(p,'#back',touch);await route(p,'map');assert.equal((await p.$$('iframe')).length,0);
   assert.equal(p.url(),url);
   assert.deepEqual(errors,[]);
   result.passes.push({name,clips:pass,count:pass.length,outboundOnlyOnAction:true});
  }finally{await c.close();}
 }
}
try{
 await launch();
 if(method==='network')await playNetwork();
 else {
  const wanted=process.env.FORG_CASES?.split(',').map(Number)||[1,2,3,4,5];
  for(const index of wanted){
   const cfg=cases[index-1]; if(!b?.connected)await launch();
   try{const r=await fullRound(cfg);result.passes.push(r);console.log('ROUND OK',r.name,r.stages.join('; '));}
   catch(e){result.failures.push({name:cfg[0],stages:[...stages],error:e.stack});console.error('ROUND FAIL',cfg[0],stages,e.stack);}
  }
 }
}catch(e){result.failures.push({error:e.stack});console.error(e.stack);}
finally{
 await b?.close();server?.kill();result.finished=new Date().toISOString();
 await writeFile(path.join(output,method+'.json'),JSON.stringify(result,null,2));
 if(result.failures.length)process.exitCode=1;
}

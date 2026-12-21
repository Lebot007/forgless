
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const pptr=createRequire(import.meta.url)(process.env.FORG_PUPPETEER||'puppeteer-core');
const filename=path.resolve('index.html');
const url=pathToFileURL(filename).href+'?qa-linhas=1';
const current=await readFile('scripts/test-projecao.mjs','utf8');
const injection=current.slice(current.indexOf('function inject(){'),current.indexOf("const quick="));
assert(injection.length>1000 && injection.length<5000);
const b=await pptr.launch({headless:true,executablePath:process.env.FORG_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={htmlSHA256:createHash('sha256').update(await readFile(filename)).digest('hex'),browser:await b.version(),rows:[],failures:[]};
try{
 for(const [w,h] of [[1440,900],[390,844],[768,940],[320,730]]) {
  const c=await b.createBrowserContext(),p=await c.newPage(),errors=[],requests=[];
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.setViewport({width:w,height:h,hasTouch:w<700});
   await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
   await p.setOfflineMode(true);
   await p.goto(url,{waitUntil:'load'});
   await p.waitForFunction(()=>document.documentElement.dataset.render==='webgl');
   await p.focus('[data-portal=lobby]');await p.keyboard.press('Enter');
   await p.waitForFunction(()=>document.querySelector('#stage').dataset.arrived==='lobby');
   await p.evaluate(injection+'\ninject();');
   const samples=await p.evaluate(async()=>{
    const out=[];const arc=x=>Math.atan2(Math.sin(x),Math.cos(x));
    for(const yaw of [0,60,120,180,240,300]) for(const pitch of [0,90,180,270]) {
      const v=await window.moveLobby(yaw,pitch);
      if(Math.abs(arc(v.angles[0]-yaw*Math.PI/180))>.006||Math.abs(arc(v.angles[1]-pitch*Math.PI/180))>.006)v.bad.push(['pose-not-reached',yaw,pitch,v.angles]);
      out.push({yaw,pitch,bad:v.bad,clearance:v.min,coreGap:v.globe});
    }
    return out;
   });
   assert.deepEqual(samples.filter(x=>x.bad.length).slice(0,5),[]);
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
   const result={viewport:[w,h],poses:samples.length,minClearance:Math.min(...samples.map(v=>v.clearance)),minSphereGap:Math.min(...samples.map(v=>v.coreGap)),errors:0,externalRequests:0};
   report.rows.push(result);console.log('PROJECAO OK',JSON.stringify(result));
  }catch(e){report.failures.push({viewport:[w,h],msg:e.message});console.error('PROJECAO FALHA',e.stack);}
  finally{await c.close();}
 }
}finally{
 await b.close();await writeFile('qa/revisao-clipes/projecao.json',JSON.stringify(report,null,2));
 if(report.failures.length)process.exitCode=1;
}

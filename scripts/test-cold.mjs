import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const u=pathToFileURL(path.resolve('index.html')).href;
const b=await chromium.launch({executablePath:process.env.FORG_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const javaScriptEnabled of [false,true]){
  const c=await b.newContext({offline:true,javaScriptEnabled,viewport:{width:390,height:844},reducedMotion:'reduce'});
  const p=await c.newPage();
  if(javaScriptEnabled)await p.addInitScript(()=>{window.__flash=[];const scan=()=>{if(document.documentElement?.dataset.route==='map'){const d=document.querySelector('#deck'),a=document.querySelector('a[href*="discord.gg"]');if(a||d&&!d.hidden)window.__flash.push(document.readyState);}requestAnimationFrame(scan)};const m=new MutationObserver(()=>{const d=document.querySelector('#deck'),a=document.querySelector('a[href*="discord.gg"]');if(document.documentElement?.dataset.route==='map'&&(a||d&&!d.hidden))window.__flash.push('mutation:'+document.readyState)});m.observe(document,{subtree:true,childList:true,attributes:true});requestAnimationFrame(scan)});
  await p.goto(u+'#portal',{waitUntil:'load'});
  await p.locator('#brand').waitFor({state:'visible'});assert(await p.locator('#poster svg').count());
  assert.equal(await p.locator('a[href*="discord.gg"]').count(),0,'Invite in DOM before explicit entry');
  assert.equal(await p.locator('#deck').getAttribute('hidden'),'');
  if(javaScriptEnabled){
   await p.locator('[data-portal=portal]').focus();await p.keyboard.press('Enter');
   const invite=p.locator('a[href*="discord.gg"]');assert.equal(await invite.count(),1);
   assert.equal(await invite.getAttribute('href'),'https://discord.gg/nYq7uStfzd');
   await p.keyboard.press('Escape');assert.equal(await invite.count(),0);
   await p.reload();assert.equal(await invite.count(),0);
   assert.deepEqual(await p.evaluate(()=>window.__flash),[]);
  }
  await c.close();
 }
 console.log('COLD: no invite or panel in initial DOM with/without scripts; sole CTA after explicit selection, removed on back/reload.');
}finally{await b.close()}

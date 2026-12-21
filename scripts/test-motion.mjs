import assert from 'node:assert/strict';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import { chromium } from 'playwright';
const url=process.argv[2] ?? pathToFileURL(path.resolve('index.html')).href;
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const checks=[];
try {
  for(const [name,viewport,reducedMotion] of [
    ['desktop-reduce',{width:1280,height:800},'reduce'],
    ['compacto-reduce',{width:390,height:780},'reduce'],
    ['desktop-normal',{width:1280,height:800},'no-preference'],
  ]) {
    const ctx=await browser.newContext({viewport,reducedMotion,hasTouch:name.startsWith('compacto')});
    const page=await ctx.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const wait=(pred,...args)=>page.waitForFunction(pred,...args);
    const state=()=>page.locator('html').getAttribute('data-paused');
    const pause=page.locator('#pause');
    await page.goto(url,{waitUntil:'load'});
    await wait(()=>document.documentElement.dataset.js==='yes');
    assert.equal(await state(),'false',name+' deve iniciar animado');
    assert.equal(await pause.isEnabled(),true,name+' deve permitir pausar');
    await wait(()=>document.documentElement.dataset.render==='webgl');
    const sky=page.locator('#sky canvas');
    const shot=async()=>createHash('sha256').update(await sky.screenshot({timeout:10000})).digest('hex');
    if(name==='desktop-reduce'){
      const moving=await shot();await page.waitForTimeout(160);assert.notEqual(await shot(),moving,'WebGL precisa animar mesmo com reduce');
    }
    await pause.click();
    assert.equal(await state(),'true');assert.equal(await pause.getAttribute('aria-pressed'),'true');
    const pausedStyle=await page.locator('.deck').evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration));
    assert.equal(pausedStyle,0,'CSS deve desativar as transições ao pausar');
    if(name==='desktop-reduce'){
      await page.mouse.move(1,1);await page.waitForTimeout(240);const frozen=await shot();await page.waitForTimeout(160);assert.equal(await shot(),frozen,'Canvas precisa parar');
    }
    await page.emulateMedia({reducedMotion:reducedMotion==='reduce'?'no-preference':'reduce'});
    assert.equal(await state(),'true','mudança no sistema não sobrescreve escolha');
    await page.reload({waitUntil:'load'});await wait(()=>document.documentElement.dataset.js==='yes');
    assert.equal(await state(),'true','escolha persistida');
    await wait(()=>document.documentElement.dataset.render==='webgl');
    await page.locator('[data-portal="clips"]').evaluate(b=>b.click());
    await wait(()=>document.documentElement.dataset.route==='clips'&&document.querySelector('#stage').dataset.arrived==='clips');
    assert.equal(await page.locator('#clips-integrados .clip-card-embed').count(),7,'galeria intacta');
    await page.locator('#back').click();
    await wait(()=>document.documentElement.dataset.route==='map'&&document.querySelector('#stage').dataset.arrived==='map');
    await pause.click();assert.equal(await state(),'false');
    const liveStyle=await page.locator('.deck').evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration));
    assert.ok(liveStyle>0,'CSS deve restaurar transições');
    if(name==='desktop-reduce'){
      const restarted=await shot();await page.waitForTimeout(160);assert.notEqual(await shot(),restarted,'WebGL precisa voltar a animar');
    }
    assert.deepEqual(errors,[]);
    checks.push(name);await ctx.close();
  }
  console.log(JSON.stringify({passed:checks}));
} finally { await browser.close(); }
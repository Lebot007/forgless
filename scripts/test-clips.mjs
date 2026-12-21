import {chromium} from 'playwright';import fs from 'node:fs/promises';import {pathToFileURL} from 'node:url';import path from 'node:path';import assert from 'node:assert/strict';import os from 'node:os';
const fixture=process.env.FORG_CLIP_FIXTURE;if(!fixture)throw new Error('Aponte FORG_CLIP_FIXTURE para um WebM curto e autorizado.');
const slug=path.basename(fixture),d=await fs.mkdtemp(path.join(os.tmpdir(),'forgless-clips-'));
const url=pathToFileURL(path.resolve('index.html')).href;
const b=await chromium.launch({headless:true,executablePath:process.env.FORG_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const c=await b.newContext({offline:true,acceptDownloads:true});const p=await c.newPage();const req=[],err=[];p.on('request',r=>{if(/^https?:/.test(r.url()))req.push(r.url())});p.on('pageerror',e=>err.push(e.message));
 await p.goto(url);await p.locator('[data-portal=clips]').click();
 assert(await p.locator('#clip-empty').isVisible());await p.locator('.clip-edit summary').click();await p.locator('input[name=title]').fill('Vídeo técnico de verificação');await p.locator('input[name=video]').setInputFiles(fixture);
 await p.locator('button[type=submit]').click();assert.equal(await p.locator('#clip-grid video').count(),1);assert(!(await p.locator('#clip-empty').isVisible()));
 await p.locator('#clip-grid video').evaluate(async v=>{v.muted=true;await v.play();v.pause()});assert.match(await p.locator('#clip-grid video').getAttribute('src'),/^blob:/);
 const dl=p.waitForEvent('download');await p.locator('#manifest').click();const doc=await dl;assert.equal(doc.suggestedFilename(),'clipes.manifesto.js');await doc.saveAs(path.join(d,'clipes.manifesto.js'));
 assert((await fs.readFile(path.join(d,'clipes.manifesto.js'),'utf8')).includes('clipes/'+slug));await fs.mkdir(path.join(d,'clipes'));await fs.copyFile(fixture,path.join(d,'clipes',slug));await fs.copyFile('index.html',path.join(d,'index.html'));await fs.mkdir(path.join(d,'media'));await fs.copyFile('media/posteres-pessoais.js',path.join(d,'media','posteres-pessoais.js'));
 await p.goto(pathToFileURL(path.join(d,'index.html')).href);await p.locator('[data-portal=clips]').click();await p.locator('#clip-grid video').evaluate(async v=>{v.muted=true;await v.play();v.pause()});assert.equal(await p.locator('#clip-grid video').count(),1);assert(!(await p.locator('#clip-empty').isVisible()));assert.deepEqual(req,[]);assert.deepEqual(err,[]);
 console.log('Clipes: prévia local reproduzida, manifesto exportado, instalação em pasta isolada, reprodução após reabrir, zero requisições externas.');
}finally{await b.close();await fs.rm(d,{recursive:true,force:true});}


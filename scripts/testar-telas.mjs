/**
 * Confere o site em vários tamanhos de tela: nada cortado, coberto, pequeno
 * demais para o dedo ou fora da página. Uso: node scripts/testar-telas.mjs [--fotos] [filtro]
 */
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const args=process.argv.slice(2),photos=args.includes('--fotos'),filter=args.find(a=>!a.startsWith('--'));
const screens=[
 ['celular-320',320,568,true],['celular-360',360,740,true],['celular-390',390,844,true],['celular-430',430,932,true],
 ['deitado-568',568,320,true],['deitado-667',667,375,true],['deitado-844',844,390,true],
 ['tablet-768',768,1024,true],['tablet-1024',1024,768,true],['quadrada',800,800,false],
 ['janela-900',900,560,false],['note-1280',1280,720,false],['note-1440',1440,900,false],['monitor-1920',1920,1080,false],['monitor-2560',2560,1440,false],['ultralargo',2560,1080,false],
].filter(s=>!filter||new RegExp(filter).test(s[0]));
const url=pathToFileURL(path.resolve('index.html')).href+'?qa';
if(photos)fs.mkdirSync('qa',{recursive:true});

// Relógio manual: as transições terminam na hora e as fotos saem sempre iguais.
const clock=()=>{
 const queue=[];let now=0,id=0;
 window.requestAnimationFrame=f=>{queue.push([++id,f]);return id};window.cancelAnimationFrame=i=>{const k=queue.findIndex(q=>q[0]===i);if(k>=0)queue.splice(k,1)};performance.now=()=>now;
 window.passar=(ms,frame=48)=>{const end=now+ms;while(now<end){now=Math.min(end,now+frame);for(const[,f]of queue.splice(0))f(now)}for(const a of document.getAnimations())a.finish()};
};
/** Roda dentro da página e devolve a lista de problemas. */
const inspect=touch=>{
 const problems=[],W=innerWidth,H=innerHeight,route=document.documentElement.dataset.route,deck=document.getElementById('deck');
 const shown=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>.05;
 const name=e=>e.id||e.dataset.portal||e.dataset.select||e.getAttribute('aria-label')||e.textContent.trim().slice(0,24);
 const rect=e=>{const r=e.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}};
 const hit=(a,b)=>Math.min(a.r,b.r)-Math.max(a.l,b.l)>1&&Math.min(a.b,b.b)-Math.max(a.t,b.t)>1;
 const root=document.scrollingElement;if(root.scrollWidth>W+1||root.scrollHeight>H+1)problems.push('página rola: '+root.scrollWidth+'x'+root.scrollHeight);
 const fixed=[...document.querySelectorAll('.brand,.mast-actions button,.controls,.hint')].filter(e=>shown(e)&&!(e.dataset.gone==='true'));
 const pad=document.getElementById('orbit-pad');if(shown(pad))fixed.push(pad);
 if(route==='map')fixed.push(...document.querySelectorAll('.portal'));else fixed.push(deck);
 if(route==='clips')fixed.push(document.getElementById('screen'));
 for(const e of fixed){const r=rect(e);if(!shown(e))problems.push('invisível: '+name(e));if(r.l<-1||r.t<-1||r.r>W+1||r.b>H+1)problems.push('fora da tela: '+name(e)+' '+[r.l,r.t,r.r,r.b].map(Math.round));}
 for(let i=0;i<fixed.length;i++)for(let j=i+1;j<fixed.length;j++)if(!fixed[i].contains(fixed[j])&&hit(rect(fixed[i]),rect(fixed[j])))problems.push('colisão: '+name(fixed[i])+' com '+name(fixed[j]));
 for(const d of deck.querySelectorAll('details'))d.open=true;
 // Cada botão precisa receber o clique no próprio centro e ter tamanho para o dedo.
 for(const e of document.querySelectorAll('button,a[href],summary')){
  if(!shown(e)||e.closest('.skip')||e.classList.contains('skip')||e.closest('.ring'))continue;
  const inDeck=deck.contains(e);if(inDeck)e.scrollIntoView({block:'center'});
  const r=rect(e),top=document.elementFromPoint(r.l+r.w/2,r.t+r.h/2);
  if(!top||!(e===top||e.contains(top)))problems.push('coberto: '+name(e)+' por '+(top?top.id||top.className||top.tagName:'nada'));
  if(touch&&(r.h<43.5||r.w<43.5))problems.push('pequeno para o dedo: '+name(e)+' '+Math.round(r.w)+'x'+Math.round(r.h));
  if(inDeck){const d=rect(deck);if(r.l<d.l-1||r.r>d.r+1)problems.push('sai do painel: '+name(e));}
 }
 for(const e of document.querySelectorAll('#stage p,#stage h1,#stage h2,#stage button,#stage span,#stage a')){
  if(!shown(e)||e.closest('.sr')||e.classList.contains('sr')||getComputedStyle(e).clipPath!=='none'||!e.textContent.trim()||e.closest('.ring')||e.children.length)continue;
  if(parseFloat(getComputedStyle(e).fontSize)<12)problems.push('letra pequena: '+name(e)+' '+getComputedStyle(e).fontSize);
  if(e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&getComputedStyle(e).display!=='inline'&&getComputedStyle(e).overflow!=='visible')problems.push('texto cortado: '+name(e));
 }
 if(route!=='map'){
  for(const x of deck.querySelectorAll('details'))x.open=false;
  const d=rect(deck),s=document.getElementById('deck-scroll');s.scrollTop=0;
  if(d.h<Math.min(150,H*.4))problems.push('painel baixo demais: '+Math.round(d.h));
  if(s.scrollWidth>s.clientWidth+1)problems.push('painel rola para o lado');
 }
 if(route==='lobby'||route==='cine'){
  const front=document.querySelector('#ring-'+route+' .card[data-front=true]'),r=rect(front),bar=rect(document.getElementById('mast')),d=rect(deck);
  if(r.l<0||r.r>W||r.t<bar.t||r.b>H)problems.push('carta da frente cortada '+[r.l,r.t,r.r,r.b].map(Math.round));
  if(hit(r,d))problems.push('painel cobre a carta da frente');
  for(const b of document.querySelectorAll('.brand,.mast-actions button'))if(shown(b)&&hit(r,rect(b)))problems.push('carta da frente encosta em '+name(b));
  for(const[x,y]of [[.5,.5],[.1,.12],[.9,.12],[.1,.88],[.9,.88]]){const top=document.elementFromPoint(r.l+r.w*x,r.t+r.h*y);if(!front.contains(top))problems.push('carta da frente coberta por '+(top?.className||top?.id));}
  if(r.w<100)problems.push('carta da frente pequena: '+Math.round(r.w));
 }
 return problems;
};

const browser=await chromium.launch({channel:'msedge',headless:true});let failures=0,checks=0;
const queue=[...screens];
await Promise.all(Array.from({length:3},async()=>{
 for(let s;s=queue.shift();){
  const[id,width,height,touch]=s,context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push('erro: '+e.message));page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
  await page.addInitScript(clock);await page.goto(url);
  await page.waitForFunction(()=>document.documentElement.dataset.render!=='wait',null,{polling:60,timeout:20000});
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('.card img')].map(i=>i.decode())));
  for(const route of ['map','portal','clips','lobby','cine']){
   if(route!=='map')await page.evaluate(r=>{document.querySelector('[data-portal='+r+']').click()},route);
   await page.evaluate(()=>window.passar(document.documentElement.dataset.route==='map'?4600:2600));
   if(photos)await page.screenshot({path:'qa/tela-'+id+'-'+route+'.jpg',type:'jpeg',quality:80});
   const found=await page.evaluate(inspect,touch);checks++;
   // As setas de girar, abertas, também não podem encostar em nada.
   if(route==='map'){await page.evaluate(()=>{document.getElementById('orbit-toggle').click();window.passar(1200)});if(photos)await page.screenshot({path:'qa/tela-'+id+'-setas.jpg',type:'jpeg',quality:80});found.push(...(await page.evaluate(inspect,touch)).map(f=>'setas abertas: '+f));await page.evaluate(()=>document.getElementById('orbit-toggle').click());}
   for(const f of [...found,...errors.splice(0)]){failures++;console.log('FALHA '+id+' / '+route+': '+f)}
   if(route!=='map')await page.evaluate(()=>{document.getElementById('back').click();window.passar(1500)});
  }
  await context.close();
 }
}));
await browser.close();
console.log((failures?failures+' problemas':'Tudo certo')+' em '+checks+' combinações de tela e aba.');process.exitCode=failures?1:0;

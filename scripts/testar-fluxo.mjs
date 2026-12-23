/** Usa o site como uma pessoa usaria e confere cada comportamento. Uso: node scripts/testar-fluxo.mjs [filtro] */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import path from 'node:path';

const filter=process.argv[2],file=pathToFileURL(path.resolve('index.html')).href+'?qa',INVITE='https://discord.gg/nYq7uStfzd';
const browser=await chromium.launch({channel:'msedge',headless:true});
const probe=p=>p.evaluate(()=>FORGLESS_QA.probe());
const until=(p,f,arg)=>p.waitForFunction(f,arg,{polling:40,timeout:30000});
const awake=p=>until(p,()=>window.FORGLESS_QA?.probe().intro>=1&&document.documentElement.dataset.render!=='wait');
const arrived=(p,r)=>until(p,r=>{const s=FORGLESS_QA.probe();return s.arrived===r&&!s.flying&&(!s.ring||s.ring.settled&&s.ring.unfold===1)},r);
const press=async(p,sel)=>{const b=await p.locator(sel).boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2)};
const enter=async(p,r)=>{await until(p,r=>document.querySelector('[data-portal='+r+']').dataset.lit==='true',r);await p.waitForTimeout(60);await press(p,'[data-portal='+r+']');await arrived(p,r)};
const cards=(p,r)=>p.locator('#ring-'+r+' .card').evaluateAll(l=>l.map(c=>{const b=c.getBoundingClientRect();return{id:c.dataset.select,front:c.dataset.front==='true',x:b.x+b.width/2,y:b.y+b.height/2,w:b.width}}));
const drag=async(p,x,y,dx,dy,steps=10)=>{await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=steps;i++){await p.mouse.move(x+dx*i/steps,y+dy*i/steps);await p.waitForTimeout(10)}await p.mouse.up()};

const cases={
 async 'partida sem convite nem painel'(open){
  for(const javaScriptEnabled of [true,false]){
   const p=await open({javaScriptEnabled,offline:true},file+'#portal',()=>{
    window.flashes=[];new MutationObserver(()=>{const d=document.getElementById('deck');if(document.querySelector('a[href*="discord.gg"]')||d&&!d.hidden)window.flashes.push(1)}).observe(document,{subtree:true,childList:true,attributes:true});
   });
   if(javaScriptEnabled)await awake(p);
   assert.equal(await p.locator('a[href*="discord.gg"]').count(),0);assert(await p.locator('#deck').isHidden());assert(await p.locator('#brand').isVisible());
   if(javaScriptEnabled)assert.equal(await p.evaluate(()=>window.flashes.length),0);
   else{assert(await p.locator('#poster').isVisible());assert.equal(await p.locator('.static-note li:visible').count(),8);assert(await p.locator('#controls').isHidden());}
  }
 },
 async 'convite só no portal, teclado e foco'(open){
  const p=await open();await awake(p);await p.locator('[data-portal=portal]').focus();await p.keyboard.press('Enter');
  const link=p.locator('a[href*="discord.gg"]');assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),INVITE);assert.equal(await link.getAttribute('target'),'_blank');assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
  assert.equal(await p.evaluate(()=>[...document.links].filter(a=>/^https?:/.test(a.href)).length),1);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'deck-title');
  await p.keyboard.press('Escape');assert.equal(await link.count(),0,'o convite sai no mesmo instante');assert.equal(await p.evaluate(()=>document.activeElement.dataset.portal),'portal');
  await until(p,()=>document.getElementById('deck').hidden);
  await p.keyboard.press('Enter');assert.equal(await link.count(),1);await p.reload();await awake(p);assert.equal(await link.count(),0);
  await p.locator('[data-portal=portal]').focus();await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>document.activeElement.dataset.portal),'clips');
 },
 async 'lobby gira junto com o arraste'(open){
  const p=await open();await awake(p);await enter(p,'lobby');const a=await cards(p,'lobby'),front=a.find(c=>c.front);
  assert.equal(a.length,6);assert.equal(front.id,'gtavi');assert(a.every(c=>c===front||c.w<front.w*.8),'a carta da frente é a maior');
  await p.mouse.move(front.x,front.y);await p.mouse.down();for(let i=1;i<=12;i++){await p.mouse.move(front.x-i*20,front.y);await p.waitForTimeout(10)}
  const b=await cards(p,'lobby');assert(b.every((c,i)=>Math.hypot(c.x-a[i].x,c.y-a[i].y)>12),'todas as cartas se movem');
  const moved=front.x-b.find(c=>c.id==='gtavi').x;assert(moved>130&&moved<330,'a carta acompanha a mão: '+moved);
  await p.mouse.up();await until(p,()=>FORGLESS_QA.probe().ring.settled);const c=await cards(p,'lobby'),now=c.find(x=>x.front);
  assert.notEqual(now.id,'gtavi');assert(Math.abs(now.x-front.x)<20,'para com uma carta no centro');
  assert.equal(await p.locator('#lobby-focus .about[data-on=true] h2').textContent(),await p.locator('#lobby-list [aria-pressed=true]').textContent());
 },
 async 'lobby obedece a arraste lento e a arraste interrompido'(open){
  const p=await open();await awake(p);await enter(p,'lobby');const f=(await cards(p,'lobby')).find(c=>c.front),selected=()=>p.evaluate(()=>document.documentElement.dataset.selected);
  // Parar a mão antes de soltar tira o embalo; a posição sozinha decide.
  const slow=async dx=>{await p.mouse.move(f.x,f.y);await p.mouse.down();for(let i=1;i<=8;i++){await p.mouse.move(f.x+dx*i/8,f.y);await p.waitForTimeout(12)}await p.waitForTimeout(150);await p.mouse.up();await until(p,()=>FORGLESS_QA.probe().ring.settled);return selected()};
  assert.equal(await slow(-60),'gtavi','um toque de leve volta para a mesma carta');const next=await slow(-160);assert.notEqual(next,'gtavi','um terço do caminho passa para a próxima');assert.equal(await slow(160),'gtavi','e o caminho de volta também');
  await p.mouse.move(f.x,f.y);await p.mouse.down();await p.mouse.move(f.x-90,f.y,{steps:5});await p.keyboard.press('Escape');await p.mouse.up();await arrived(p,'map');
  await enter(p,'lobby');assert.equal(await selected(),'gtavi');await p.keyboard.press('ArrowRight');await until(p,()=>FORGLESS_QA.probe().ring.settled&&document.documentElement.dataset.selected!=='gtavi');
 },
 async 'lobby por clique, lista, setas e roda'(open){
  const p=await open();await awake(p);await enter(p,'lobby');const ids=['gtavi','roblox','gtav','valorant','fortnite','rocket'];
  const front=async id=>{await until(p,id=>{const s=FORGLESS_QA.probe().ring;return s.settled&&document.documentElement.dataset.selected===id},id)};
  const side=(await cards(p,'lobby')).find(c=>c.id==='roblox');await p.mouse.click(side.x,side.y);await front('roblox');
  await p.keyboard.press('ArrowRight');await front('gtav');await p.keyboard.press('ArrowLeft');await front('roblox');
  await p.locator('#panel-lobby [data-step="-1"]').click();await front('gtavi');await p.locator('#panel-lobby [data-step="-1"]').click();await front('rocket');
  await p.locator('#lobby-list [data-select=valorant]').click();await front('valorant');
  await p.mouse.move(400,450);await p.mouse.wheel(0,120);await front('fortnite');
  for(const id of ids)assert(await p.locator('#ring-lobby [data-select='+id+'] img').evaluate(i=>i.naturalWidth>=900&&i.naturalWidth<=960&&Math.abs(i.naturalWidth/i.naturalHeight-16/9)<.004),'arte padrão: '+id);
 },
 async 'cine com dois cartazes'(open){
  const p=await open();await awake(p);await enter(p,'cine');
  assert.deepEqual((await cards(p,'cine')).map(c=>c.id),['krampus','obsession']);await p.keyboard.press('ArrowRight');await until(p,()=>document.documentElement.dataset.selected==='obsession'&&FORGLESS_QA.probe().ring.settled);
  await p.keyboard.press('ArrowRight');await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>document.documentElement.dataset.selected),'obsession','o arco para no último');
  assert.equal(await p.locator('#ring-cine img').evaluateAll(l=>l.filter(i=>i.complete&&i.naturalWidth>400).length),2);
 },
 async 'anima mesmo com movimento reduzido no sistema'(open){
  const p=await open({reducedMotion:'reduce'});assert(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
  const first=await(await until(p,()=>{const s=window.FORGLESS_QA?.probe();return s&&s.intro>0&&{intro:s.intro,webgl:s.webgl}})).jsonValue();
  // Se a placa passar de 4 s para ficar pronta, a foto cobre a espera e a abertura é dispensada.
  if(first.webgl)assert(first.intro<1,'a abertura anima');await awake(p);
  const a=await probe(p);await p.waitForTimeout(400);assert((await probe(p)).clock>a.clock+.15);
  await press(p,'[data-portal=lobby]');assert((await probe(p)).flying,'a câmera voa');assert(await p.evaluate(()=>document.getAnimations().length>0),'o painel anima');await arrived(p,'lobby');
  await p.locator('#back').click();assert((await probe(p)).flying);assert.equal(await p.locator('#deck').getAttribute('data-leaving'),'true');
 },
 async 'pausar congela e fica guardado'(open){
  const p=await open();await awake(p);await p.locator('#pause').click();assert.equal(await p.locator('#pause').getAttribute('aria-pressed'),'true');
  const a=await probe(p);await p.waitForTimeout(400);assert.equal((await probe(p)).clock,a.clock);
  await p.reload();await awake(p);const b=await probe(p);assert(b.paused);assert.equal(await p.locator('#pause-label').textContent(),'Retomar');
  await press(p,'[data-portal=lobby]');await p.waitForTimeout(80);const c=await probe(p);assert(!c.flying&&c.ring.unfold===1,'pausado, abre direto no lugar final');
  await p.locator('#back').click();assert(await p.locator('#deck').isHidden());
  await p.locator('#pause').click();const d=await probe(p);await p.waitForTimeout(400);assert((await probe(p)).clock>d.clock);
 },
 async 'mapa: girar, zoom e vista guardada'(open){
  const p=await open();await awake(p);await drag(p,640,650,180,-60);await until(p,()=>Math.abs(FORGLESS_QA.probe().view.yaw)>.3);await p.waitForTimeout(900);
  await p.mouse.move(640,650);await p.mouse.wheel(0,-240);await until(p,()=>FORGLESS_QA.probe().view.zoom>.5);const a=(await probe(p)).view;
  await enter(p,'lobby');const s=await p.locator('#deck-scroll').boundingBox();await p.mouse.move(s.x+60,s.y+200);await p.mouse.wheel(0,200);
  await p.locator('#back').click();await arrived(p,'map');const b=(await probe(p)).view;assert(Math.abs(Math.sin((a.yaw-b.yaw)/2))<.02&&Math.abs(a.zoom-b.zoom)<1e-6,'a vista volta como estava');
  await p.locator('#orbit-surface').focus();await p.keyboard.press('Home');const c=(await probe(p)).view;assert.deepEqual([c.yaw,c.pitch],[0,0]);
  await p.keyboard.press('ArrowRight');assert((await probe(p)).view.yaw>.2);
  for(let i=0;i<6;i++)await p.keyboard.press('+');assert(await p.locator('#zoom-in').isDisabled());for(let i=0;i<8;i++)await p.keyboard.press('-');assert(await p.locator('#zoom-out').isDisabled());
  await p.locator('#orbit-toggle').click();const y=(await probe(p)).view.yaw;await p.locator('[data-orbit=left]').click();assert((await probe(p)).view.yaw<y);await p.keyboard.press('Escape');assert(await p.locator('#orbit-pad').isHidden());
 },
 async 'arrastar por cima de um portal não abre'(open){
  const p=await open();await awake(p);const b=await p.locator('[data-portal=clips]').boundingBox();await drag(p,b.x+30,b.y+20,-150,60);await p.waitForTimeout(200);
  assert.equal((await probe(p)).route,'map');await p.waitForTimeout(700);await enter(p,'clips');
 },
 async 'botão voltar do aparelho'(open){
  const p=await open();await awake(p);await enter(p,'cine');await p.goBack();await arrived(p,'map');assert(p.url().startsWith('file:'));await enter(p,'lobby');await p.locator('#back').click();await arrived(p,'map');await enter(p,'portal');await p.keyboard.press('Escape');await arrived(p,'map');
 },
 async 'troca rápida de abas'(open){
  const p=await open();await awake(p);
  for(const r of ['lobby','cine','portal','clips','lobby']){await p.evaluate(r=>document.querySelector('[data-portal='+r+']').click(),r);await p.waitForTimeout(140);await p.evaluate(()=>document.getElementById('back').click());await p.waitForTimeout(90);}
  await p.evaluate(()=>document.querySelector('[data-portal=cine]').click());await arrived(p,'cine');
  assert(await p.locator('#ring-lobby').isHidden());assert(await p.locator('#deck').isVisible());assert.equal(await p.locator('#deck').getAttribute('data-leaving'),null);assert.equal(await p.locator('a[href*="discord.gg"]').count(),0);
 },
 async 'toque: deslizar o lobby e pinçar o mapa'(open){
  const p=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),cdp=await p.context().newCDPSession(p);await awake(p);
  const touch=(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))}),z=(await probe(p)).view.zoom;
  await touch('touchStart',[170,560],[220,560]);for(let i=1;i<=10;i++){await touch('touchMove',[170-i*7,560],[220+i*7,560]);await p.waitForTimeout(12)}await touch('touchEnd');assert((await probe(p)).view.zoom>z+.1,'pinça aproxima');
  await p.evaluate(()=>document.querySelector('[data-portal=lobby]').click());await arrived(p,'lobby');
  await touch('touchStart',[230,290]);for(let i=1;i<=9;i++){await touch('touchMove',[230-i*12,290]);await p.waitForTimeout(12)}await touch('touchEnd');
  await until(p,()=>FORGLESS_QA.probe().ring.settled&&document.documentElement.dataset.selected!=='gtavi');
  const s=await p.evaluate(()=>{const s=document.getElementById('deck-scroll');return s.scrollHeight>s.clientHeight});assert(s,'o painel rola por dentro');
 },
 async 'clipes: arquivo local, prévia e lista'(open){
  const p=await open({offline:true,acceptDownloads:true});await awake(p);assert(await p.locator('#theater').isHidden());await enter(p,'clips');assert.equal(await p.locator('#clips-integrados-lista button').count(),7);assert.equal(await p.locator('#screen iframe').count(),0);
  assert.match(await p.locator('#screen').textContent(),/ABRIR-FORGLESS/);await p.locator('#clip-edit summary').click();
  // Vídeo curtinho gerado na hora, só para o teste.
  const maker=await open({},'about:blank'),webm=await maker.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=c.height=128;document.body.append(c);const x=c.getContext('2d'),r=new MediaRecorder(c.captureStream(30),{mimeType:'video/webm;codecs=vp8'}),out=[];let size=0;
   r.ondataavailable=e=>{out.push(e.data);size+=e.data.size};r.start(100);
   for(let i=0;i<24||size<1500&&i<250;i++){x.fillStyle='hsl('+i*25+',80%,50%)';x.fillRect(0,0,128,128);await new Promise(k=>setTimeout(k,40))}
   await new Promise(k=>{r.onstop=k;r.stop()});return btoa(String.fromCharCode(...new Uint8Array(await new Blob(out).arrayBuffer())));
  });
  await p.locator('input[name=title]').fill('Teste');await p.locator('input[name=video]').setInputFiles({name:'meu-clipe.webm',mimeType:'video/webm',buffer:Buffer.from(webm,'base64')});await p.locator('#clip-form button').click();
  assert.equal(await p.locator('#clip-grid video').count(),1);await p.locator('#clip-grid video').evaluate(async v=>{v.muted=true;await v.play()});
  const wait=p.waitForEvent('download');await p.locator('#manifest').click();assert.equal((await wait).suggestedFilename(),'clipes.manifesto.js');
  await p.locator('#back').click();assert(await p.locator('#clip-grid video').evaluate(v=>v.paused));
 },
 async 'clipes: player do YouTube só depois do clique'(open){
  const server=spawn(process.execPath,['scripts/serve-local.mjs'],{stdio:['ignore','pipe','inherit']});
  try{
   const base=await new Promise((ok,no)=>{let t='';server.stdout.on('data',d=>{t+=d;const m=/http:\/\/127\.0\.0\.1:\d+/.exec(t);if(m)ok(m[0])});setTimeout(()=>no(Error('servidor local não abriu: '+t)),8000)});
   const asked=[],p=await open({},null);await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();asked.push(u);return r.fulfill({contentType:'text/html',body:'<p>player</p>'})});
   await p.goto(base+'/?qa');await awake(p);await enter(p,'clips');assert.deepEqual(asked,[]);
   await p.locator('.screen-play').click();await until(p,()=>document.querySelector('#screen iframe'));const src=await p.locator('#screen iframe').getAttribute('src');assert.match(src,/^https:\/\/www\.youtube\.com\/embed\/5VYdGBJQGXo\?/);
   await p.locator('#clips-integrados-lista button').nth(3).click();assert.equal(await p.locator('#screen iframe').count(),1);assert.match(await p.locator('#screen iframe').getAttribute('src'),/rk0cRZyjSIo/);
   await p.locator('#back').click();await until(p,()=>!document.querySelector('#screen iframe'));
  }finally{server.kill()}
 },
 async 'sem WebGL continua utilizável'(open){
  const p=await open({},file,()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return/webgl/.test(t)?null:g.call(this,t,...a)}});
  await awake(p);assert.equal(await p.evaluate(()=>document.documentElement.dataset.render),'poster');assert(await p.locator('#controls').isHidden());
  await enter(p,'lobby');const a=await cards(p,'lobby');await drag(p,a[0].x,a[0].y,-160,0);await until(p,()=>FORGLESS_QA.probe().ring.settled&&document.documentElement.dataset.selected!=='gtavi');
 },
 async 'andar com Tab não desloca a página'(open){
  const p=await open({viewport:{width:760,height:420}});await awake(p);
  for(const r of ['lobby','cine','clips']){
   await enter(p,r);const seen=new Set();
   for(let i=0;i<16;i++){await p.keyboard.press('Tab');const s=await p.evaluate(()=>{const a=document.activeElement,s=document.getElementById('stage'),b=document.getElementById('brand').getBoundingClientRect();return{at:a.id||a.dataset.select||a.textContent.slice(0,20),moved:s.scrollTop+s.scrollLeft+scrollX+scrollY,top:b.top}});seen.add(s.at);assert.equal(s.moved,0,r+': '+s.at);assert(s.top>=0,r+': '+s.at)}
   assert(seen.size>5,r+' tem itens alcançáveis');await p.evaluate(()=>document.getElementById('back').click());await arrived(p,'map');
  }
 },
 async 'placa lenta: a foto cobre a espera e os portais já funcionam'(open){
  const p=await open({},file,()=>{window.pronta=false;const P=WebGL2RenderingContext.prototype,f=P.getProgramParameter;P.getProgramParameter=function(a,k){return k===0x91B1&&!window.pronta?false:f.call(this,a,k)}});
  const look=()=>p.evaluate(()=>{const s=getComputedStyle(document.getElementById('poster'));return s.visibility==='visible'?Number(s.opacity):0});
  await until(p,()=>document.querySelector('[data-portal=lobby]').dataset.lit==='true');assert.equal(await p.evaluate(()=>document.documentElement.dataset.render),'wait');assert(await look()>.9,'a foto está na tela');
  await enter(p,'lobby');await p.evaluate(()=>{window.pronta=true});await until(p,()=>document.documentElement.dataset.render==='webgl');await p.waitForTimeout(1900);assert.equal(await look(),0);assert.equal((await probe(p)).route,'lobby');
 },
 async 'máquina lenta demais troca a cena pela foto'(open){
  const p=await open({},file,()=>{window.peso=0;const raf=window.requestAnimationFrame;window.requestAnimationFrame=f=>raf.call(window,t=>{const a=performance.now();f(t);while(performance.now()-a<window.peso);})});
  await awake(p);assert((await probe(p)).webgl);
  await p.evaluate(()=>new Promise(k=>{window.peso=500;requestAnimationFrame(()=>requestAnimationFrame(()=>{window.peso=0;k()}))}));await p.waitForTimeout(500);
  assert((await probe(p)).webgl,'um tropeço só não derruba a cena');
  await p.evaluate(()=>{window.peso=300});await until(p,()=>document.documentElement.dataset.render==='poster');await p.evaluate(()=>{window.peso=0});
  assert.equal(await p.locator('#sky canvas').count(),0);await enter(p,'lobby');
 },
 async 'placa de vídeo reiniciada: a galáxia volta'(open){
  const p=await open();await awake(p);await enter(p,'lobby');
  await p.evaluate(()=>document.querySelector('#sky canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await until(p,()=>document.documentElement.dataset.render==='poster');await until(p,()=>document.documentElement.dataset.render==='webgl');
  assert.equal(await p.locator('#sky canvas').count(),1);assert.equal((await probe(p)).route,'lobby');await press(p,'#back');await arrived(p,'map');
 },
};

const list=Object.entries(cases).filter(([n])=>!filter||new RegExp(filter).test(n));let bad=0;const total=list.length;
// Três por vez: mais do que isso disputa a placa de vídeo e mede a máquina, não o site.
await Promise.all(Array.from({length:3},async()=>{
 for(let c;c=list.shift();){
  const[name,run]=c,contexts=[],errors=[];
  const open=async(options={},url=file,init)=>{
   const x=await browser.newContext({viewport:{width:1280,height:800},...options});contexts.push(x);const p=await x.newPage();
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   if(url)p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('pedido externo: '+r.url())});
   if(init)await p.addInitScript(init);if(url)await p.goto(url);return p;
  };
  try{await run(open);assert.deepEqual(errors,[]);console.log('ok     '+name)}catch(e){
   bad++;const last=contexts.at(-1)?.pages()[0],state=await last?.evaluate(()=>JSON.stringify({...document.documentElement.dataset,cena:window.FORGLESS_QA?.probe()})).catch(()=>'');
   console.log('FALHOU '+name+'\n       '+String(e.message).split('\n').slice(0,6).join('\n       ')+(errors.length?'\n       '+errors.join(' | '):'')+(state?'\n       estado: '+state.slice(0,700):''))}
  for(const x of contexts)await x.close();
 }
}));
await browser.close();console.log(bad?bad+' de '+total+' falharam.':'Todos os '+total+' comportamentos conferidos.');process.exitCode=bad?1:0;

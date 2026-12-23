import {direct,REST_ZOOM} from './director';
import {gestures} from './gesture';
import {portals,type CatalogItem,type Clip,type PortalId,type Route} from './model';
import {Ring,type Shape} from './ring';
import type {Rect} from './rig';

declare const __CATALOG__:CatalogItem[];
const INVITE='https://discord.gg/nYq7uStfzd',MOTION_KEY='forgless.motionPaused',STEP=Math.PI/12;
const root=document.documentElement;
function get<T extends Element=HTMLElement>(id:string):T{const x=document.getElementById(id);if(!x)throw new Error('Elemento ausente: '+id);return x as unknown as T}
function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls?:string,copy?:string):HTMLElementTagNameMap[K]{const a=document.createElement(tag);if(cls)a.className=cls;if(copy)a.textContent=copy;return a}
const icon=(name:string)=>'<svg aria-hidden="true"><use href="#ico-'+name+'"/></svg>';
const store={read(){try{return localStorage.getItem(MOTION_KEY)==='true'}catch{return false}},write(on:boolean){try{localStorage.setItem(MOTION_KEY,String(on))}catch{/* Sem armazenamento, o botão vale só para esta visita. */}}};

const stage=get('stage'),deck=get('deck'),scroller=get('deck-scroll'),title=get('deck-title'),mast=get('mast'),controls=get('controls'),back=get<HTMLButtonElement>('back'),pause=get<HTMLButtonElement>('pause'),hint=get('hint'),pad=get('orbit-pad'),padToggle=get<HTMLButtonElement>('orbit-toggle'),surface=get('orbit-surface'),theater=get('theater'),announcement=get('announcement');
const zoomOut=get<HTMLButtonElement>('zoom-out'),zoomIn=get<HTMLButtonElement>('zoom-in');
const catalog=__CATALOG__.map(item=>({...item,art:item.art??(item.posterPessoal?window.FORGLESS_POSTERES_PESSOAIS?.[item.posterPessoal]:undefined)}));
const shelf:{[K in 'lobby'|'cine']:CatalogItem[]}={lobby:catalog.filter(x=>x.kind==='game'),cine:catalog.filter(x=>x.kind==='film')};
const nav=get('portals'),portalButtons=portals.map(p=>nav.querySelector<HTMLButtonElement>('[data-portal='+p.id+']')!);
const stacked=matchMedia('(max-aspect-ratio:1/1)');
let route:Route='map',last:PortalId='portal',paused=store.read(),leaving=0,quietFront=false,returning=false;
const say=(text:string)=>{announcement.textContent=text};
const isShelf=(r:Route):r is 'lobby'|'cine'=>r==='lobby'||r==='cine';

/* Cartas: a mesma moldura para todas as imagens. */
function makeRing(id:'lobby'|'cine',shape:Shape){
 const host=get('ring-'+id),cards=[...host.querySelectorAll<HTMLButtonElement>('.card')];
 for(const card of cards){
  const item=catalog.find(x=>x.id===card.dataset.select),art=card.querySelector<HTMLElement>('.card-art')!;if(!item?.art)continue;
  const img=node('img');img.alt='';img.decoding='async';img.draggable=false;img.src=item.art;if(item.focus)art.dataset.focus=item.focus;art.prepend(img);card.dataset.art='true';
 }
 const ring=new Ring(host,cards,shape,i=>showItem(id,i));
 for(const[i,card]of cards.entries()){card.addEventListener('click',()=>{ring.to(i);director.refresh()});card.addEventListener('focus',()=>{if(card.matches(':focus-visible')){ring.to(i);director.refresh()}});}
 return ring;
}
const rings={lobby:makeRing('lobby',{aspect:16/9,width:1.30}),cine:makeRing('cine',{aspect:2/3,width:.80})};

// Todas as fichas ocupam o mesmo espaço; trocar de item não mexe na altura do painel.
for(const kind of ['lobby','cine'] as const)get(kind+'-focus').replaceChildren(...shelf[kind].map(item=>{
 const box=node('div','about');box.dataset.id=item.id;box.append(node('h2','',item.title));
 if(item.year)box.append(node('p','meta',(item.type??'Filme')+' de '+item.year));
 box.append(node('p','',item.detail));if(item.credit)box.append(node('p','credit',item.credit));return box;
}));
function showItem(kind:'lobby'|'cine',index:number){
 const item=shelf[kind][index];if(!item)return;
 for(const box of get(kind+'-focus').children)if(box instanceof HTMLElement)box.dataset.on=String(box.dataset.id===item.id);
 for(const b of get(kind+'-list').querySelectorAll<HTMLButtonElement>('button'))b.setAttribute('aria-pressed',String(b.dataset.select===item.id));
 for(const c of rings[kind].cards)c.setAttribute('aria-pressed',String(c.dataset.select===item.id));
 root.dataset.selected=item.id;if(!quietFront)say(item.title+', '+(index+1)+' de '+shelf[kind].length+'.');
}

function area(r:Route):Rect{
 const w=stage.clientWidth,h=stage.clientHeight,edge=12,top=mast.offsetTop+mast.offsetHeight;
 const bottom=controls.offsetHeight?controls.offsetTop:h;
 if(r==='map')return{left:edge,right:w-edge,top:top+4,bottom:Math.min(bottom,hint.offsetHeight&&stacked.matches?hint.offsetTop:h)-8};
 if(stacked.matches)return{left:edge,right:w-edge,top,bottom:deck.offsetTop-6};
 return{left:edge,right:deck.offsetLeft-edge,top,bottom:r==='portal'?bottom-8:h-20};
}
// A foto da galáxia cobre a espera quando a placa de vídeo demora, e sai de cena só depois que o 3D a cobriu.
const photo=(on:boolean)=>{root.dataset.photo=String(on)};
photo(Number(getComputedStyle(get('poster')).opacity)>.02);
let photoTimer=window.setTimeout(photo,1300,true);
const guide=(turns:boolean)=>{hint.textContent=turns?'Arraste para girar a galáxia e escolha uma estrela.':'Escolha uma estrela.'};
const director=direct({
 stage,sky:get('sky'),poster:get('poster'),leaders:get<SVGSVGElement>('label-leaders'),
 markers:portals.map((p,i)=>({id:p.id,button:portalButtons[i]!,hit:portalButtons[i]!.querySelector<HTMLElement>('.hit')!})),
 rings,area,stacked:()=>stacked.matches,floor:()=>pad.hidden?1e5:pad.getBoundingClientRect().top-stage.getBoundingClientRect().top-8,
 onMode(webgl){window.clearTimeout(photoTimer);if(webgl)photoTimer=window.setTimeout(photo,800,false);else photo(true);root.dataset.render=webgl?'webgl':'poster';surface.hidden=!webgl;controls.dataset.off=String(!webgl);if(!webgl)togglePad(false);if(route==='map')guide(webgl);},
 onArrive(r){stage.dataset.arrived=r;},
});

/* Rotas */
function placeInvite(on:boolean){
 const slot=get('invite-slot');
 if(!on){
  // O convite sai da página na hora; durante a saída fica só o desenho do botão.
  const ghost=slot.firstElementChild?node('span','primary','Entrar no Forgless'):null;slot.replaceChildren(...(ghost?[ghost]:[]));return;
 }
 const link=node('a','primary','Entrar no Forgless');link.id='discord-invite';link.href=INVITE;link.target='_blank';link.rel='noopener noreferrer';link.insertAdjacentHTML('beforeend',icon('diagonal'));slot.replaceChildren(link);
}
function openRoute(id:PortalId,record=true){
 const portal=portals.find(p=>p.id===id);if(!portal||route===id)return;
 window.clearTimeout(leaving);delete deck.dataset.leaving;touch.cancel();togglePad(false);
 last=id;route=id;nav.inert=true;root.dataset.route=id;root.style.setProperty('--hue',portal.color);
 title.textContent=portal.name;stage.setAttribute('aria-label',portal.name);
 for(const el of deck.querySelectorAll<HTMLElement>('[data-panel]'))el.hidden=el.dataset.panel!==id;
 placeInvite(id==='portal');deck.hidden=false;deck.inert=false;scroller.scrollTop=0;back.hidden=false;theater.hidden=id!=='clips';
 // Recomeça a cascata do painel mesmo quando se abre a mesma aba de novo.
 deck.style.animation='none';void deck.offsetWidth;deck.style.animation='';
 if(isShelf(id)){
  // As imagens são preparadas durante o voo da câmera, antes de as cartas aparecerem.
  for(const img of get('ring-'+id).querySelectorAll('img'))void img.decode().catch(()=>{});
  quietFront=true;rings[id].reset(0);showItem(id,0);quietFront=false;}
 hint.dataset.gone='true';
 director.go(id);syncZoom();
 if(record)try{history.pushState({forgless:id},'')}catch{/* Sem histórico, o botão Voltar do site continua valendo. */}
 say(portal.name+' aberto.');title.focus({preventScroll:true});
}
function exitRoute(restore=true,record=true){
 if(route==='map')return;
 for(const video of document.querySelectorAll<HTMLVideoElement>('#clip-grid video'))video.pause();
 touch.cancel();togglePad(false);route='map';root.dataset.route='map';stage.setAttribute('aria-label','Mapa do Forgless');
 placeInvite(false);back.hidden=true;theater.hidden=true;deck.inert=true;delete root.dataset.selected;
 const close=()=>{deck.hidden=true;delete deck.dataset.leaving;get('invite-slot').replaceChildren()};
 if(paused)close();else{deck.dataset.leaving='true';leaving=window.setTimeout(close,360);}
 guide(director.webgl);hint.dataset.gone='false';
 director.go('map');syncZoom();
 // O aviso desta volta chega depois; até lá, uma aba aberta às pressas não pode ser fechada por ele.
 if(record&&history.state?.forgless){returning=true;window.setTimeout(()=>{returning=false},800);history.back()}
 nav.inert=false;
 if(restore)portalButtons[portals.findIndex(p=>p.id===last)]?.focus({preventScroll:true});
 say('Mapa dos portais.');
}
window.addEventListener('popstate',()=>{if(returning)returning=false;else if(route!=='map')exitRoute(true,false)});
document.addEventListener('visibilitychange',()=>director.refresh());

/* Câmera */
function syncZoom(){zoomOut.disabled=director.zoom<=.01;zoomIn.disabled=director.zoom>=.99}
function zoom(by:number){director.zoomBy(by);syncZoom()}
function recenter(){director.recenter();syncZoom();say('Posição inicial.')}
function togglePad(open:boolean){if(!pad.hidden===open)return;pad.hidden=!open;if(open)used();padToggle.setAttribute('aria-expanded',String(open));padToggle.setAttribute('aria-label',open?'Esconder setas':'Mostrar setas para girar');director?.measure()}
const used=()=>{hint.dataset.gone='true'};
const touch=gestures(stage,{
 accepts:target=>director.webgl&&!!target.closest('#orbit-surface,.portal,.ring')||isShelf(route)&&!!target.closest('.ring,.stage>.space,#orbit-surface'),
 start(){director.hold();director.highlight(null);used()},move:director.drag,end:director.release,
 pinch(ratio){director.zoomBy(Math.log(ratio)*.62);syncZoom()},
});
let wheelReady=0;
stage.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||!(e.target instanceof Element)||e.target.closest('.deck,.controls,.mast,.theater'))return;
 const unit=e.deltaMode===1?16:e.deltaMode===2?400:1,dy=e.deltaY*unit,dx=e.deltaX*unit;
 if(isShelf(route)){const move=Math.abs(dx)>Math.abs(dy)?dx:dy,now=performance.now();if(Math.abs(move)<4||now<wheelReady)return;wheelReady=now+230;rings[route].move(Math.sign(move));director.refresh();used();return}
 if(dy&&Math.abs(dy)>=Math.abs(dx)){zoom(-dy/900);used()}
},{passive:true});
stage.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&route==='map'&&!paused)director.lean(e.clientX/stage.clientWidth*2-1,e.clientY/stage.clientHeight*2-1)},{passive:true});
stage.addEventListener('pointerleave',()=>director.lean(0,0),{passive:true});
// Navegadores sem overflow:clip podem rolar o palco para mostrar um item em foco; ele volta ao lugar.
stage.addEventListener('scroll',()=>stage.scrollTo(0,0),{passive:true});
const turns:Record<string,readonly [number,number]>={left:[-STEP,0],right:[STEP,0],up:[0,STEP],down:[0,-STEP]};
for(const b of pad.querySelectorAll<HTMLButtonElement>('button'))b.addEventListener('click',()=>{const t=turns[b.dataset.orbit??''];if(t){director.turn(...t);used()}});
padToggle.addEventListener('click',()=>togglePad(!!pad.hidden));
zoomOut.addEventListener('click',()=>zoom(-.2));zoomIn.addEventListener('click',()=>zoom(.2));get('zoom-reset').addEventListener('click',recenter);
surface.addEventListener('keydown',e=>{
 if(e.key==='Home'){e.preventDefault();recenter();return}
 const t=turns[e.key.replace('Arrow','').toLowerCase()];if(!t||!e.key.startsWith('Arrow'))return;
 e.preventDefault();e.stopPropagation();const k=e.shiftKey?.2:1;director.turn(t[0]*k,t[1]*k);used();
});

/* Portais */
const highlight=(id:string|null)=>{director.highlight(id);for(const b of portalButtons)b.dataset.highlight=String(b.dataset.portal===id)};
for(const[i,b]of portalButtons.entries()){
 const id=b.dataset.portal as PortalId;
 b.addEventListener('click',()=>openRoute(id));
 b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')highlight(id)});b.addEventListener('pointerleave',()=>{if(!b.matches(':focus-visible'))highlight(null)});
 b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))highlight(id)});b.addEventListener('blur',()=>highlight(null));
 b.addEventListener('keydown',e=>{const n=portalButtons.length,to=e.key==='ArrowRight'||e.key==='ArrowDown'?(i+1)%n:e.key==='ArrowLeft'||e.key==='ArrowUp'?(i+n-1)%n:-1;if(to>=0){e.preventDefault();e.stopPropagation();portalButtons[to]!.focus({preventScroll:true});}});
}
get('brand').addEventListener('click',e=>{e.preventDefault();if(route==='map')recenter();else exitRoute()});
back.addEventListener('click',()=>exitRoute());

/* Lobby e Cine */
for(const kind of ['lobby','cine'] as const){
 for(const[i,b]of [...get(kind+'-list').querySelectorAll<HTMLButtonElement>('button')].entries())b.addEventListener('click',()=>{rings[kind].to(i);director.refresh()});
 for(const b of get('panel-'+kind).querySelectorAll<HTMLButtonElement>('[data-step]'))b.addEventListener('click',()=>{rings[kind].move(Number(b.dataset.step));director.refresh()});
}

/* Pausa: vale para o site inteiro e fica guardada para a próxima visita. */
function showPause(){
 pause.setAttribute('aria-pressed',String(paused));pause.title=paused?'Retomar as animações':'Pausar as animações';get('pause-label').textContent=paused?'Retomar':'Pausar';
 get<SVGUseElement>('pause-glyph').setAttribute('href',paused?'#ico-play':'#ico-pause');root.dataset.paused=String(paused);director.pause(paused);
}
pause.addEventListener('click',()=>{paused=!paused;store.write(paused);showPause();say(paused?'Animações pausadas.':'Animações retomadas.')});

window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!pad.hidden){e.preventDefault();togglePad(false);padToggle.focus({preventScroll:true});}else if(route!=='map'){e.preventDefault();exitRoute()}return}
 if(e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLElement&&(e.target.matches('input,textarea,select,video')||e.target.isContentEditable))return;
 if(e.key==='Home'&&!isShelf(route)&&!deck.contains(document.activeElement)){e.preventDefault();recenter()}
 else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(.2)}else if(e.key==='-'){e.preventDefault();zoom(-.2)}
 else if(isShelf(route)&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
  e.preventDefault();const ring=rings[route];ring.move(e.key==='ArrowRight'?1:-1);director.refresh();
  if(document.activeElement?.closest('.ring')){const n=ring.cards.length,i=Math.round(ring.target/ring.step);ring.cards[((i%n)+n)%n]?.focus({preventScroll:true});}
 }
});
new ResizeObserver(()=>director.measure()).observe(stage);
stacked.addEventListener('change',()=>director.measure());
void document.fonts?.ready.then(()=>director.measure());
window.addEventListener('pagehide',e=>{if(!e.persisted){director.dispose();for(const u of temporary)URL.revokeObjectURL(u)}});

/* Clipes guardados na pasta "clipes" e prévia de vídeos do computador (só fora do site público). */
const temporary:string[]=[],entries:Clip[]=[],empty=get('clip-empty'),grid=get('clip-grid'),form=get<HTMLFormElement>('clip-form'),feedback=get('clip-feedback'),manifest=get<HTMLButtonElement>('manifest');
const VIDEO=/\.(mp4|webm|ogv)$/i,IMAGE=/\.(jpg|jpeg|png|webp)$/i;
get('clip-edit').hidden=location.protocol==='https:';
function localFile(input:unknown,kind:RegExp):string|null{
 if(typeof input!=='string'||!input.startsWith('clipes/')||input.length>270||/[:\\?#]/.test(input))return null;
 const parts=input.split('/');if(parts.some(s=>!s||s==='..'||s==='.'||s.includes('%'))||!kind.test(parts.at(-1)??''))return null;
 return parts.map(encodeURIComponent).join('/');
}
function addClip(c:Clip,preview?:{video:string;cover?:string}){
 const file=preview?.video??localFile(c.file,VIDEO);if(!file)return;
 const card=node('article','clip-card'),player=node('video'),problem=node('p','note','Vídeo não encontrado. Confira se ele está na pasta clipes.');
 player.controls=true;player.preload='none';player.playsInline=true;player.setAttribute('aria-label',c.title);problem.hidden=true;
 const cover=preview?.cover??localFile(c.cover,IMAGE);if(cover)player.poster=cover;player.src=file;player.addEventListener('error',()=>{problem.hidden=false});
 card.append(node('h2','',c.title),player,problem);grid.append(card);empty.hidden=true;
}
const saved=window.FORGLESS_CLIPES;
if(saved?.version===1&&Array.isArray(saved.clipes))for(const c of saved.clipes.slice(0,300))if(c&&typeof c.title==='string'&&c.title.trim()&&localFile(c.file,VIDEO)){const clean={title:c.title.trim().slice(0,90),file:c.file,cover:localFile(c.cover,IMAGE)&&c.cover?c.cover:undefined};entries.push(clean);addClip(clean)}
manifest.disabled=!entries.length;
form.addEventListener('submit',e=>{
 e.preventDefault();
 const data=new FormData(form),name=String(data.get('title')??'').trim().slice(0,90),video=data.get('video'),cover=data.get('cover');
 if(!name||!(video instanceof File)||!video.size||!localFile('clipes/'+video.name,VIDEO)||cover instanceof File&&cover.size&&!localFile('clipes/'+cover.name,IMAGE)){feedback.textContent='Escolha um título e um vídeo MP4, WebM ou Ogg. A capa pode ser JPEG, PNG ou WebP. Evite %, # e ? no nome do arquivo.';return}
 const art=cover instanceof File&&cover.size?cover:null,entry:Clip={title:name,file:'clipes/'+video.name,cover:art?'clipes/'+art.name:undefined};
 if(entries.some(c=>c.file===entry.file)){feedback.textContent='Já existe um clipe com esse nome de arquivo.';return}
 const url=URL.createObjectURL(video),poster=art?URL.createObjectURL(art):undefined;temporary.push(url);if(poster)temporary.push(poster);
 entries.push(entry);addClip(entry,{video:url,cover:poster});manifest.disabled=false;form.reset();feedback.textContent='Clipe na prévia. Para guardar, baixe a lista e copie o vídeo para a pasta clipes.';
});
manifest.addEventListener('click',()=>{
 if(!entries.length)return;
 const code='window.FORGLESS_CLIPES = '+JSON.stringify({version:1,clipes:entries},null,2)+';\n',url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})),a=node('a');
 a.href=url;a.download='clipes.manifesto.js';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 feedback.textContent='Lista baixada. Coloque-a ao lado do index.html e copie os vídeos para a pasta clipes.';
});

root.dataset.js='yes';showPause();syncZoom();
try{if(history.state?.forgless)history.replaceState(null,'')}catch{/* Nada a limpar. */}
if(new URLSearchParams(location.search).has('qa'))Object.assign(window,{FORGLESS_QA:{probe:director.probe,rest:REST_ZOOM}});

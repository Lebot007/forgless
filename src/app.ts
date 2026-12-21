import {layout,mountForgless} from './scene';
import {viewStore,defaultView,nudge,DRAG_SLOP,STEP} from './orbit';
import {layOut,type Mark,type Rect,type Metric} from './labels';
import {centerLabel,type Board} from './room-grid';
import {portals,type CatalogItem,type Clip,type PortalId,type Route} from './model';
declare const __CATALOG__:CatalogItem[];
const catalog=__CATALOG__.map(item=>({...item,art:item.art??(item.posterPessoal?window.FORGLESS_POSTERES_PESSOAIS?.[item.posterPessoal]:undefined)})),html=document.documentElement;
function get<T extends Element=HTMLElement>(id:string):T{const x=document.getElementById(id);if(!x)throw new Error('Elemento ausente '+id);return x as unknown as T}
const track=get('track'),stage=get('stage'),deck=get('deck'),title=get('deck-title'),sky=get('sky'),back=get<HTMLButtonElement>('back'),pause=get<HTMLButtonElement>('pause'),hint=get('guide-hint'),announce=get('announcement'),mapButtons=[...document.querySelectorAll<HTMLButtonElement>('[data-portal]')],itemButtons=[...document.querySelectorAll<HTMLButtonElement>('[data-select]')];
const artSession=new Map<string,string>();
const zOut=get<HTMLButtonElement>('zoom-out'),zIn=get<HTMLButtonElement>('zoom-in');
const motionKey='forgless.motionPaused';
function savedPause(){try{return localStorage.getItem(motionKey)==='true'}catch{return false}}
function savePause(paused:boolean){try{localStorage.setItem(motionKey,String(paused))}catch{/* O controle funciona nesta página mesmo sem armazenamento. */}}
const portalById=new Map(portals.map(p=>[p.id,p]));
const elementById=new Map<string,HTMLElement>();for(const b of mapButtons)elementById.set(b.dataset.portal!,b);for(const b of document.querySelectorAll<HTMLButtonElement>('.route-node'))elementById.set(b.dataset.select!,b);
const views=viewStore(),surface=get('orbit-surface'),orbitPad=get('orbit-pad'),orbitToggle=get<HTMLButtonElement>('orbit-toggle'),labelLeader=get<SVGSVGElement>('label-leaders'),directory=get<HTMLDetailsElement>('portal-directory');
let trans=0,focused:string|null=null;
let route:Route='map',lastPortal:PortalId='portal',zoom=.4,paused=savedPause(),isWebgl=false,selected:string|null=null;
function sceneSafe(active:Route):Rect{
 const root=stage.getBoundingClientRect(),m=get('mast').getBoundingClientRect(),d=deck.getBoundingClientRect();
 const c=get('navigation-controls').getBoundingClientRect(), small=innerWidth<=700, h=root.height,w=root.width,pad=9;
 const safe:Rect={left:pad,top:m.bottom-root.top+7,right:w-pad,bottom:h-17};
 const guide=get('orbit-hint').getBoundingClientRect();
 if(small&&guide.height>0&&guide.top-root.top<h*.31)safe.top=Math.max(safe.top,guide.bottom-root.top+8);
 if(active==='map'){safe.bottom=Math.min(safe.bottom,c.height?c.top-root.top-31:h-35);}
 else if(small){safe.bottom=Math.min(safe.bottom,d.top-root.top-9);}
 else{safe.right=Math.min(safe.right,d.left-root.left-10);safe.bottom=Math.min(safe.bottom,c.height?c.top-root.top-8:h-24);}
 return safe;
}
function labelsFor(active:Route){
 return active==='map'?mapButtons:active==='lobby'||active==='cine'?[...document.querySelectorAll<HTMLButtonElement>('[data-nodes="'+active+'"] button')]:[];
}
function labelMetrics(list:HTMLElement[]):Metric[]{
 return list.map(el=>{
  const id=el.dataset.portal??el.dataset.select??'', active=el===document.activeElement;
  return{id,w:el.offsetWidth+2,h:el.offsetHeight+2,priority:active?70:id===selected?55:id===focused?31:0};
 });
}
function readLobbyBoard():Board{
 return {safe:sceneSafe('lobby'),labels:labelMetrics(labelsFor('lobby')),compact:innerWidth<=700};
}
function layoutLabels(marks:Mark[]):Rect{
 const safe=sceneSafe(route),list=labelsFor(route),metrics=labelMetrics(list);
 const seats=route==='lobby'?marks.filter(m=>m.reserved):[];
 const places=seats.length?seats.map(m=>({id:m.id,...centerLabel(m.reserved!),box:m.reserved!,direct:true,fallback:false})):layOut(marks,metrics,safe,route==='map');
 const byId=new Map(places.map(o=>[o.id,o]));const lines:string[]=[];
 for(const el of list){
  const id=el.dataset.portal??el.dataset.select??'', o=byId.get(id);
  const off=String(!o);if(el.dataset.offscreen!==off)el.dataset.offscreen=off;
  if(!o)continue;
  const sx=o.x.toFixed(2)+'px',sy=o.y.toFixed(2)+'px';
  if(el.style.getPropertyValue('--x')!==sx)el.style.setProperty('--x',sx);
  if(el.style.getPropertyValue('--y')!==sy)el.style.setProperty('--y',sy);
  el.dataset.placed='true';
  const a=marks.find(x=>x.id===id);
  if(a&&!o.direct&&(el===document.activeElement||id===selected||route==='map')&&a.x>safe.left&&a.x<safe.right&&a.y>safe.top&&a.y<safe.bottom){
   lines.push('<path d="M'+a.x.toFixed(1)+' '+a.y.toFixed(1)+' L'+o.x.toFixed(1)+' '+o.y.toFixed(1)+'"/>');
  }
 }
 if(labelLeader.innerHTML!==lines.join(''))labelLeader.innerHTML=lines.join('');
 const shouldDirectory=route==='map'&&list.length>places.length;
 if(directory.hidden!==!shouldDirectory){directory.hidden=!shouldDirectory;if(directory.hidden)directory.open=false;}
 return safe;
}
const scene=mountForgless(sky,{items:catalog,onReady(){isWebgl=true;uiEngine();},onLost(){isWebgl=false;setFallbackPositions();uiEngine();stage.dataset.arrived=route;},onLabels:layoutLabels,readLobbyBoard,onArrived(r){stage.dataset.arrived=r;}});
function uiEngine(){html.dataset.render=isWebgl?'webgl':'poster';get('render-label').textContent=isWebgl?'Campo em 3D':'Campo em 2D';surface.hidden=!isWebgl;orbitToggle.hidden=!isWebgl;get('orbit-hint').hidden=!isWebgl;if(!isWebgl)setOrbitPad(false)}
function setFallbackPositions(){
 const mobile=innerWidth<=700;
 const panel=get<SVGSVGElement>('route-drawing'), svgns='http://www.w3.org/2000/svg';
 panel.replaceChildren();
 if(route==='lobby'||route==='cine'){
  const items=catalog.filter(x=>x.kind===(route==='lobby'?'game':'film'));
  const px=mobile?500:314,py=mobile?180:490;
  if(route==='lobby'){
   items.forEach((_,i)=>{const [x,y]=layout('lobby',i,items.length,mobile);const branch=document.createElementNS(svgns,'path');branch.setAttribute('d','M'+px+' '+py+' Q '+((px+x*1000)*.5)+' '+(y*700+py*.07)+' '+(x*1000)+' '+(y*1000));panel.append(branch)});
  }else{
   for(let n=0;n<3;n++){const orbit=document.createElementNS(svgns,'ellipse');orbit.setAttribute('cx',String(px));orbit.setAttribute('cy',String(mobile?270:530));orbit.setAttribute('rx',String((mobile?277:228)-n*24));orbit.setAttribute('ry',String(100+n*19));orbit.setAttribute('transform','rotate('+(-9+n*9)+' '+px+' '+(mobile?270:530)+')');panel.append(orbit);}
  }
  const node=document.createElementNS(svgns,'circle');node.setAttribute('cx',String(px));node.setAttribute('cy',String(py));node.setAttribute('r','13');panel.append(node);
 }
 const bounds=stage.getBoundingClientRect(),marks:Mark[]=[];
 if(route==='map')portals.forEach((p,i)=>{const [x,y]=layout('map',i,4,mobile);marks.push({id:p.id,x:x*bounds.width,y:y*bounds.height,depth:1,seen:true})});
 if(route==='lobby'||route==='cine'){
  const list=catalog.filter(x=>x.kind===(route==='lobby'?'game':'film'));
  list.forEach((item,i)=>{const [x,y]=layout(route,i,list.length,mobile);marks.push({id:item.id,x:x*bounds.width,y:y*bounds.height,depth:1,seen:true});});
 }
 layoutLabels(marks);
}
function showPause(){
 pause.setAttribute('aria-pressed',String(paused));get<SVGUseElement>('pause-glyph').setAttribute('href',paused?'#ico-play':'#ico-pause');get('pause-label').textContent=paused?'Retomar':'Pausar';pause.title=paused?'Retomar as animações do site':'Pausar as animações do site';html.dataset.paused=String(paused);if(paused){window.clearTimeout(trans);stage.dataset.busy='false';}scene?.setPaused(paused)
}
function zoomTo(value:number){
 zoom=Math.max(0,Math.min(1,value));views[route].zoom=zoom;
 stage.style.setProperty('--zoom-alt',String(.93+zoom*.27));html.dataset.zoom=zoom.toFixed(3);
 zOut.disabled=zoom<=.01;zIn.disabled=zoom>=.99;scene?.setZoom(zoom);
}
function setOrbitPad(open:boolean){orbitPad.hidden=!open;orbitToggle.setAttribute('aria-expanded',String(open));}
function paintView(){scene?.setOrbit(views[route].yaw,views[route].tilt,views[route].q);zoomTo(views[route].zoom)}
function changeOrbit(yaw:number,tilt:number){
 if(!isWebgl)return;
 nudge(views[route],yaw,tilt);scene?.setOrbit(views[route].yaw,views[route].tilt,views[route].q);
}
function recenter(){views[route]=defaultView();paintView();say('Câmera e zoom recentrados.')}
function placeInvite(active:boolean){
 const slot=get('invite-slot');
 if(!active){slot.replaceChildren();return}
 const link=node('a','primary','Entrar no Forgless');
 link.id='discord-invite';link.href='https://discord.gg/nYq7uStfzd';link.target='_blank';link.rel='noopener noreferrer';
 link.insertAdjacentHTML('beforeend','<svg aria-hidden="true"><use href="#ico-diagonal"/></svg>');
 slot.replaceChildren(link);
}
function settleMap(){
 placeInvite(false);const activePanel=get('panel-portal');activePanel.hidden=true;deck.hidden=true;setOrbitPad(false);cancelDrag();
 window.clearTimeout(trans);stage.dataset.busy='false';selected=null;focused=null;route='map';html.dataset.route=route;stage.setAttribute('aria-label','Mapa Forgless');get('location-name').textContent='Mapa / Forgless';back.hidden=true;deck.inert=true;
 hint.textContent='Escolha uma estrela para entrar.';scene?.setSelected(null);scene?.setFocus(null);scene?.setRoute('map',views.map);paintView();
 if(!isWebgl){setFallbackPositions();stage.dataset.arrived='map';}
}
function say(s:string){announce.textContent=s}
function openRoute(id:PortalId,focus=true){
 const portal=portalById.get(id);if(!portal)return;
 lastPortal=id;setOrbitPad(false);cancelDrag();route=id;window.clearTimeout(trans);stage.dataset.busy=paused?'false':'true';if(!paused)trans=window.setTimeout(()=>stage.dataset.busy='false',280);html.dataset.route=id;deck.hidden=false;deck.inert=false;deck.scrollTop=0;back.hidden=false;placeInvite(id==='portal');
 title.textContent=portal.name;stage.setAttribute('aria-label',portal.name);get('location-name').textContent=portal.name;get('portal-no').textContent=portal.index+' / '+portal.tag;
 for(const el of document.querySelectorAll<HTMLElement>('[data-panel]'))el.hidden=el.dataset.panel!==id;
 selected=null;scene?.setSelected(null);scene?.setFocus(null);scene?.setRoute(id,views[id]);paintView();if(!isWebgl){setFallbackPositions();stage.dataset.arrived=id;}
 if(id==='lobby'||id==='cine')activate(catalog.find(a=>a.kind===(id==='lobby'?'game':'film'))?.id??'',false);
 say(portal.name+' aberta.');if(focus)title.focus({preventScroll:true});
}
function exitRoute(restore=true){if(route==='map')return;if(route==='clips')for(const video of document.querySelectorAll<HTMLVideoElement>('#clip-grid video'))video.pause();settleMap();if(restore)elementById.get(lastPortal)?.focus({preventScroll:true});say('Voltou ao mapa dos portais.')}
function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls?:string,copy?:string):HTMLElementTagNameMap[K]{const a=document.createElement(tag);if(cls)a.className=cls;if(copy)a.textContent=copy;return a}
function activate(id:string,report=true){
 const e=catalog.find(x=>x.id===id&&(route==='lobby'?x.kind==='game':route==='cine'&&x.kind==='film'));if(!e)return;
 selected=id;html.dataset.selected=id;scene?.setSelected(id);if(!isWebgl)setFallbackPositions();
 for(const b of itemButtons)b.setAttribute('aria-pressed',String(b.dataset.select===id));
 const dest=get(route==='lobby'?'lobby-focus':'cine-focus');
 dest.replaceChildren(node('h2','',e.title));
 if(e.year)dest.append(node('p','kicker',e.year+' · '+(e.type??'Filme')));
 dest.append(node('p','',e.detail));
 const givenArt=artSession.get(id),art=givenArt??e.art;
 if(art){const frame=node('div','art-frame '+e.kind),img=node('img');img.src=art;img.dataset.asset=e.id;img.style.objectPosition=(e.artFocus??.5)*100+'% center';img.alt=e.title+(givenArt?' · imagem local':e.id==='roblox'?' · imagem enviada pelo usuário':' · arte oficial');frame.append(img);dest.append(frame);dest.append(node('p','small detail-art-credit',givenArt?'Arquivo local do usuário · prévia':e.credit??'Arte oficial · titular indicado em Fontes e Artes'));}
 else dest.append(node('p','small',e.kind==='film'?'Pôster oficial não incluído nesta cópia.':'Arte oficial não incluída nesta cópia.'));
 const reference=node('p','source-note',e.kind==='film'?'Referência do pôster: FONTES-E-ARTES.md':'Crédito e fonte: FONTES-E-ARTES.md');dest.append(reference);
 if(!e.art){
  const load=node('div','local-cover'), input=node('input'), pick=node('button','',givenArt?'Trocar capa local':'Ver capa local autorizada');
  input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true;pick.type='button';load.append(pick,input);dest.append(load);
  pick.addEventListener('click',()=>input.click());
  input.addEventListener('change',async()=>{const image=input.files?.[0];if(!image)return;if(image.size>14000000||!/^image\/(png|webp|jpeg)$/.test(image.type)){say('Escolha uma imagem JPEG, PNG ou WebP de até 14 MB.');return;}try{const bmp=await createImageBitmap(image);if(bmp.width*bmp.height>20000000){bmp.close();say('Imagem grande demais para esta prévia.');return;}bmp.close();const local=URL.createObjectURL(image);temporary.push(local);artSession.set(id,local);scene?.setCover(id,local);activate(id,false);say('Capa carregada somente nesta sessão.');}catch{say('Não foi possível abrir esta imagem.');}});
 }
 if(report){deck.scrollTop=0;if(document.activeElement?.closest('.route-list')){const h=dest.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}say(e.title+' selecionado.');}
}
function showFocus(id:string|null){focused=id;scene?.setFocus(id);if(!isWebgl)setFallbackPositions();for(const [k,b] of elementById)b.dataset.highlight=String(k===id)}
for(const b of directory.querySelectorAll<HTMLButtonElement>('button'))b.addEventListener('click',()=>openRoute(b.dataset.directory as PortalId));
for(const [i,b] of mapButtons.entries()){
 const id=b.dataset.portal as PortalId;
 b.addEventListener('click',()=>openRoute(id));b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showFocus(id)});b.addEventListener('pointerleave',()=>{if(document.activeElement!==b)showFocus(null)});b.addEventListener('focus',()=>showFocus(id));b.addEventListener('blur',()=>showFocus(null));
 b.addEventListener('keydown',e=>{const index=e.key==='ArrowRight'||e.key==='ArrowDown'?(i+1)%mapButtons.length:e.key==='ArrowLeft'||e.key==='ArrowUp'?(i+mapButtons.length-1)%mapButtons.length:-1;if(index>=0){e.preventDefault();{const candidate=mapButtons[index];if(candidate.dataset.offscreen==='true'){directory.hidden=false;directory.open=true;directory.querySelector<HTMLButtonElement>('[data-directory='+candidate.dataset.portal+']')?.focus({preventScroll:true});}else candidate.focus({preventScroll:true})}}})
}
for(const b of itemButtons){const id=b.dataset.select!;b.addEventListener('click',()=>activate(id));b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showFocus(id)});b.addEventListener('pointerleave',()=>{if(document.activeElement!==b)showFocus(null)});b.addEventListener('focus',()=>showFocus(id));b.addEventListener('blur',()=>showFocus(null));}
get('brand').addEventListener('click',e=>{e.preventDefault();if(route==='map')recenter();else exitRoute()});
back.addEventListener('click',()=>exitRoute());
pause.addEventListener('click',()=>{paused=!paused;savePause(paused);showPause();say(paused?'Movimento pausado.':'Movimento retomado.')});
zOut.addEventListener('click',()=>zoomTo(zoom-.20));zIn.addEventListener('click',()=>zoomTo(zoom+.20));get('zoom-reset').addEventListener('click',recenter);
orbitToggle.addEventListener('click',()=>setOrbitPad(orbitPad.hidden===true));
const steps={left:[-STEP,0],right:[STEP,0],up:[0,STEP],down:[0,-STEP]} as const;
for(const button of orbitPad.querySelectorAll<HTMLButtonElement>('button'))button.addEventListener('click',()=>{const d=steps[button.dataset.orbit as keyof typeof steps];if(d)changeOrbit(d[0],d[1])});
surface.addEventListener('keydown',e=>{const d=steps[e.key.slice(5).toLowerCase() as keyof typeof steps];if(e.key==='Home'){e.preventDefault();recenter();}else if(e.key.startsWith('Arrow')&&d){e.preventDefault();const precision=e.shiftKey?.20:1;changeOrbit(d[0]*precision,d[1]*precision)}});
type Drag={id:number;startX:number;startY:number;x:number;y:number;active:boolean};
let drag:Drag|null=null,cancelClickUntil=0;
function cancelDrag(){
 const id=drag?.id;drag=null;delete stage.dataset.dragging;
 if(id!==undefined&&stage.hasPointerCapture(id))stage.releasePointerCapture(id);
}
stage.addEventListener('pointerdown',e=>{
 if(!isWebgl||!e.isPrimary||e.button!==0||!(e.target instanceof Element))return;
 cancelClickUntil=0;if(!e.target.closest('#orbit-surface,.portal-link,.route-node'))return;
 drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,active:false};
},{capture:true,passive:true});
stage.addEventListener('pointermove',e=>{
 const g=drag;if(!g||g.id!==e.pointerId)return;
 if(!g.active){if(Math.hypot(e.clientX-g.startX,e.clientY-g.startY)<DRAG_SLOP)return;
  g.active=true;stage.setPointerCapture(e.pointerId);stage.dataset.dragging='true';showFocus(null);
 }
 const width=Math.max(235,stage.clientWidth*(route==='map'||innerWidth<=700?1:.62));
 const height=Math.max(170,stage.clientHeight*(route==='map'||innerWidth>700?.82:.43));
 changeOrbit(-(e.clientX-g.x)*Math.PI*2/width,(e.clientY-g.y)*Math.PI*.72/height);
 g.x=e.clientX;g.y=e.clientY;
},{capture:true,passive:true});
for(const event of ['pointerup','pointercancel'] as const)window.addEventListener(event,e=>{
 if(!drag||drag.id!==e.pointerId)return;
 if(drag.active)cancelClickUntil=performance.now()+360;
 cancelDrag();
},{capture:true,passive:true});
stage.addEventListener('click',e=>{
 if(e.detail>0&&performance.now()<cancelClickUntil&&e.target instanceof Element&&(e.target===stage||e.target.closest('#orbit-surface,.portal-link,.route-node'))){e.preventDefault();e.stopImmediatePropagation();cancelClickUntil=0;}
},true);
stage.addEventListener('lostpointercapture',e=>{if(e.target===stage&&drag?.active&&drag.id===e.pointerId&&!stage.hasPointerCapture(e.pointerId)){cancelClickUntil=performance.now()+360;cancelDrag();}});
stage.addEventListener('pointermove',e=>{if(!drag&&e.pointerType==='mouse'&&route==='map'&&!paused){const p=stage.getBoundingClientRect();scene?.setParallax((e.clientX-p.left)/p.width*2-1,(.5-(e.clientY-p.top)/p.height)*2)}},{passive:true});
stage.addEventListener('pointerleave',()=>scene?.setParallax(0,0),{passive:true});
stage.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.target instanceof Element&&e.target.closest('.deck,.controls,.mast,.orbit-pad'))return;
 const unit=e.deltaMode===1?16:e.deltaMode===2?Math.max(240,stage.clientHeight*.8):1;
 // DeltaY negativo aproxima. O gesto é passivo; a rolagem da página não é cancelada.
 zoomTo(zoom-e.deltaY*unit/620);
},{passive:true});
window.addEventListener('resize',()=>{if(!isWebgl)setFallbackPositions();zoomTo(zoom)},{passive:true});
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!orbitPad.hidden){e.preventDefault();setOrbitPad(false);orbitToggle.focus({preventScroll:true});return;}
 if(e.key==='Escape'&&route!=='map'){e.preventDefault();exitRoute()}
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.target instanceof HTMLElement&&(e.target.matches('input,textarea,select,video')||e.target.isContentEditable))return;
 if(e.key==='+'||e.key==='='){e.preventDefault();zoomTo(zoom+.2)} else if(e.key==='-'){e.preventDefault();zoomTo(zoom-.2)}
});

window.addEventListener('pagehide',e=>{if(!e.persisted){scene?.dispose();for(const u of temporary)URL.revokeObjectURL(u)}});
/* Clips use files the owner provides. The manifest is deliberately a classic
 browser script: no fetch, no CORS exception, and no writes from the page. */
const temporary:string[]=[];
const clipEmpty=get('clip-empty'),clipGrid=get('clip-grid'),clipForm=get<HTMLFormElement>('clip-form');
const clipFeedback=get('clip-feedback'),saveManifest=get<HTMLButtonElement>('manifest');
const videoRx=/\.(mp4|webm|ogv)$/i,imageRx=/\.(jpg|jpeg|png|webp)$/i;
function localFile(input:unknown,rx:RegExp):string|null{
 if(typeof input!=='string'||!input.startsWith('clipes/')||input.length>270||/[:\\?#]/.test(input))return null;
 const pieces=input.split('/');if(pieces.some(s=>!s||s==='..'||s==='.'||s.includes('%'))||!rx.test(pieces.at(-1)??''))return null;
 return pieces.map(encodeURIComponent).join('/');
}
const clipEntries:Clip[]=[];
function addClip(c:Clip,override?:{video:string;cover?:string}){
 const file=override?.video??localFile(c.file,videoRx);if(!file)return;
 const card=node('article','clip-card');card.append(node('h2','',c.title));
 const player=node('video');player.controls=true;player.preload='none';player.playsInline=true;player.setAttribute('aria-label',c.title);
 const cover=override?.cover??localFile(c.cover,imageRx);if(cover)player.poster=cover;player.src=file;
 const problem=node('p','small','Arquivo não disponível. Confira se ele está na pasta clipes.');problem.hidden=true;
 player.addEventListener('error',()=>{problem.hidden=false});card.append(player,problem);clipGrid.append(card);clipEmpty.hidden=true;
}
const pre=window.FORGLESS_CLIPES;if(pre?.version===1&&Array.isArray(pre.clipes)){for(const c of pre.clipes.slice(0,300))if(c&&typeof c.title==='string'&&c.title.trim()&&localFile(c.file,videoRx)){const clean={title:c.title.trim().slice(0,90),file:c.file,cover:localFile(c.cover,imageRx)&&c.cover?c.cover:undefined};clipEntries.push(clean);addClip(clean)}}
saveManifest.disabled=!clipEntries.length;
clipForm.addEventListener('submit',e=>{
 e.preventDefault();
 const fd=new FormData(clipForm),title=String(fd.get('title')??'').trim().slice(0,90),video=fd.get('video'),cover=fd.get('cover');
 if(!title||!(video instanceof File)||!video.size||!localFile('clipes/'+video.name,videoRx)||cover instanceof File&&cover.size&&!localFile('clipes/'+cover.name,imageRx)){clipFeedback.textContent='Escolha título, vídeo MP4/WebM/Ogg e, se quiser, capa JPEG/PNG/WebP. Evite %, # e ? no nome do arquivo.';return;}
 const coverFile=cover instanceof File&&cover.size?cover:null;
 const entry:Clip={title,file:'clipes/'+video.name,cover:coverFile?'clipes/'+coverFile.name:undefined};
 if(clipEntries.some(c=>c.file===entry.file)){clipFeedback.textContent='Já existe um clipe usando esse nome de arquivo.';return;}
 const url=URL.createObjectURL(video),poster=coverFile?URL.createObjectURL(coverFile):undefined;temporary.push(url);if(poster)temporary.push(poster);
 clipEntries.push(entry);addClip(entry,{video:url,cover:poster});saveManifest.disabled=false;clipForm.reset();
 clipFeedback.textContent='Clipe na prévia. Baixe o manifesto e copie o vídeo e a capa para clipes para guardar.';
});
saveManifest.addEventListener('click',()=>{
 if(!clipEntries.length)return;
 const code='window.FORGLESS_CLIPES = '+JSON.stringify({version:1,clipes:clipEntries},null,2)+';\n',u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 const a=node('a');a.href=u;a.download='clipes.manifesto.js';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);
 clipFeedback.textContent='Manifesto baixado. Coloque-o junto de index.html e copie os arquivos de mídia para clipes.';
});
html.dataset.js='yes';uiEngine();showPause();settleMap();


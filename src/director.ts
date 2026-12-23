import {PerspectiveCamera} from 'three';
import {createEngine,type Engine} from './galaxy/engine';
import {orbRing,orbSize,type OrbState} from './galaxy/orbs';
import {arrange,makeTag} from './labels';
import {portals,type PortalId,type Route} from './model';
import {DEG,aim,blend,clamp,easeInOut,easeOut,fit,follow,mix,project,smooth,type Pose,type Rect,type Vec3} from './rig';
import type {Ring} from './ring';

interface View{yaw:number;pitch:number;zoom:number}
export const REST_ZOOM=.32;
const rest=():View=>({yaw:0,pitch:0,zoom:REST_ZOOM});
const each=<T,>(make:()=>T):Record<Route,T>=>({map:make(),portal:make(),clips:make(),lobby:make(),cine:make()});
const HOME_PITCH=40*DEG,INTRO=2.7;
const hue=(hex:string):Vec3=>{const n=parseInt(hex.slice(1),16),f=(v:number)=>Math.pow(v/255,1.6);return[f(n>>16),f(n>>8&255),f(n&255)]};

export interface Marker{id:PortalId;button:HTMLElement;hit:HTMLElement}
export interface Options{
 stage:HTMLElement;sky:HTMLElement;poster:HTMLElement;leaders:SVGSVGElement;
 markers:readonly Marker[];rings:Partial<Record<Route,Ring>>;
 /** Parte da tela livre de cabeçalho, controles e painel. */
 area(route:Route):Rect;stacked():boolean;
 /** Até onde os rótulos podem descer: as setas abertas ocupam parte da área. */
 floor():number;
 onMode(webgl:boolean):void;onArrive(route:Route):void;
}
export type Director=ReturnType<typeof direct>;

export function direct(o:Options){
 const camera=new PerspectiveCamera(36,1,.01,80),specs=portals.map(p=>({position:p.position,color:hue(p.color)}));
 const views=each(rest),seen=each(rest),orbs:OrbState[]=portals.map(()=>({glow:0,born:0,alpha:1})),tags=portals.map(makeTag);
 let W=1,H=1,drawnW=0,drawnH=0,area:Rect={left:0,top:0,right:1,bottom:1},safe=area,home={roll:-20*DEG,focal:1000,dist:4.2};
 let route:Route='map',paused=false,engine:Engine|null=null,frame=0,last=0,clock=0,dirty=true,disposed=false,started=false;
 let intro=0,held=false,spinYaw=0,spinPitch=0,gate=0,lit=false,pointerX=0,pointerY=0,leanX=0,leanY=0,highlighted:string|null=null,arrived:Route|null=null;
 let flight:{from:Pose;t:number;dur:number;dive:number;kick:number;via:Vec3|null;tint:Vec3;glare:number}|null=null;
 const lines=portals.map(()=>{const l=document.createElementNS('http://www.w3.org/2000/svg','line');o.leaders.append(l);return l});
 const ring=()=>o.rings[route],spot=(p:Vec3)=>project(camera,W,H,p[0],p[1],p[2]);

 /* Enquadramentos */
 function poseFor(r:Route):Pose{
  const s=seen[r],cx=(area.left+area.right)/2,cy=(area.top+area.bottom)/2,w=area.right-area.left,h=area.bottom-area.top;
  // Deriva lenta da câmera: mantém a cena viva sem tirar as orbes do lugar.
  const sway=.075*Math.sin(clock*.137)+.02*Math.sin(clock*.31+1.3),nod=.030*Math.sin(clock*.171+.8),zoom=Math.exp((REST_ZOOM-s.zoom)*1.45);
  const base:Pose={yaw:s.yaw,pitch:0,roll:0,dist:1,focal:1,x:0,y:0,z:0,cx,cy,dim:1};
  const loop=o.rings[r];
  if(loop){const shift=loop.offset;return{...base,yaw:loop.angle+loop.bias+sway*.22,pitch:loop.tilt+nod*.25,dist:loop.distance,focal:loop.focal,cx:cx+shift.x,cy:cy+shift.y,dim:r==='cine'?.56:.84};}
  if(r==='map')return{...base,yaw:s.yaw+sway+leanX*.045,pitch:HOME_PITCH+s.pitch+nod+leanY*.030,roll:home.roll,dist:home.dist*zoom,focal:home.focal,dim:1};
  const small=Math.min(w,h);
  if(r==='portal'){const p=portals[0].position,focal=H*(o.stacked()?.95:1.2);return{...base,yaw:s.yaw+.52+sway*.7,pitch:.36+s.pitch+nod,roll:-6*DEG,dist:focal*.36/(small*.66)*zoom,focal,x:p[0],y:p[1],z:p[2],dim:.80}}
  const p=portals[1].position,focal=H*1.15;
  return{...base,yaw:s.yaw-.95+sway*.7,pitch:.31+s.pitch+nod,roll:-9*DEG,dist:1.9*zoom,focal,x:p[0]*.45,y:0,z:p[2]*.45,dim:.40};
 }
 function pose():Pose{
  const goal=poseFor(route);
  if(intro<1&&route==='map'){
   const t=easeOut(clamp(intro*1.04,0,1)),start:Pose={...goal,yaw:goal.yaw-1.5,pitch:78*DEG,roll:goal.roll-.75,dist:goal.dist*.34,focal:goal.focal*.86};
   return blend(start,goal,t);
  }
  if(!flight)return goal;
  const t=easeInOut(flight.t),p=blend(flight.from,goal,t),arc=Math.sin(Math.PI*t);
  p.dist*=1-flight.dive*arc;p.focal*=1-flight.kick*arc;
  if(flight.via){const k=arc*.62;p.x=mix(p.x,flight.via[0],k);p.y=mix(p.y,flight.via[1],k);p.z=mix(p.z,flight.via[2],k);}
  return p;
 }
 function depart(to:Route){
  const from=pose(),id=to==='map'?route:to,i=portals.findIndex(p=>p.id===id),spec=specs[i]??specs[0]!,back=to==='map';
  flight={from,t:0,dur:back?1.05:1.35,dive:back?.10:.34,kick:back?.10:.24,via:back||to==='portal'?null:spec.position,tint:spec.color,glare:back?.035:.13};
 }

 /* Medidas */
 function measure(){
  W=o.stage.clientWidth;H=o.stage.clientHeight;area=o.area(route);safe={...area,bottom:Math.min(area.bottom,o.floor())};
  const w=area.right-area.left,h=area.bottom-area.top,tall=1-smooth(.66,1.22,w/h),roll=mix(-20,-56,tall)*DEG,focal=1.54*Math.min(H,1.5*W);
  if(route==='map'){
   const p:Pose={yaw:0,pitch:HOME_PITCH,roll,dist:4,focal,x:0,y:0,z:0,cx:W/2,cy:H/2,dim:1};
   home={roll,focal,dist:fit(camera,p,W,H,1.16,w*mix(.92,1.20,tall),h*mix(1.0,.86,tall))};
  }
  const loop=ring();loop?.fit(w,h,o.stacked()?.30:.02,o.stacked()?.86:.68);
  for(const[i,m]of o.markers.entries()){tags[i]!.w=m.button.offsetWidth;tags[i]!.h=m.button.offsetHeight;}
  if(engine){if(W!==drawnW||H!==drawnH){engine.resize(W,H);drawnW=W;drawnH=H;}}else placePoster();dirty=true;
 }
 // Sem WebGL, a foto da galáxia assume a mesma posição e o mesmo giro da cena.
 function placePoster(){
  const p=poseFor(ring()?route:'map'),size=p.focal/p.dist*2.941;
  o.poster.style.transform='translate('+p.cx.toFixed(1)+'px,'+p.cy.toFixed(1)+'px) translate(-50%,-50%) rotate('+(home.roll/DEG).toFixed(1)+'deg) scale('+(size/1000).toFixed(4)+')';
 }

 /* Quadro a quadro */
 function light(on:boolean){if(lit===on)return;lit=on;for(const m of o.markers)m.button.dataset.lit=String(on)}
 function step(dt:number){
  const instant=paused,s=seen[route],v=views[route];
  if(started&&intro<1){intro=instant?1:Math.min(1,intro+dt/INTRO);if(intro>=1&&route==='map')arrive();}
  if(flight){flight.t=instant?1:Math.min(1,flight.t+dt/flight.dur);if(flight.t>=1){flight=null;arrive();}}
  if(!held&&!instant&&(Math.abs(spinYaw)>.002||Math.abs(spinPitch)>.002)){const k=Math.exp(-dt*3.1);v.yaw+=spinYaw*dt;v.pitch+=spinPitch*dt;spinYaw*=k;spinPitch*=k;limit(v);}
  const tau=held?.035:.10;
  if(instant){s.yaw=v.yaw;s.pitch=v.pitch;s.zoom=v.zoom}
  else{s.yaw=follow(s.yaw,v.yaw,dt,tau);s.pitch=follow(s.pitch,v.pitch,dt,tau);s.zoom=follow(s.zoom,v.zoom,dt,.14);leanX=follow(leanX,pointerX,dt,.55);leanY=follow(leanY,pointerY,dt,.55);}
  for(const[r,loop]of Object.entries(o.rings)as [Route,Ring][]){loop.opening=r===route&&(!flight||flight.t>.34);loop.update(dt,instant);}
  for(const[i,orb]of orbs.entries()){
   const id=portals[i]!.id,here=route==='map',birth=clamp((intro*INTRO-1.15-i*.15)/.95,0,1);
   const alpha=here?1:0,glow=here&&highlighted===id?1:0;
   if(instant){orb.born=1;orb.alpha=alpha;orb.glow=glow}
   else{orb.born=birth;orb.alpha=follow(orb.alpha,alpha,dt,here?.30:.20);orb.glow=follow(orb.glow,glow,dt,.11);}
  }
  const open=route==='portal'?1:0;gate=instant?open:follow(gate,open&&(!flight||flight.t>.30)?1:0,dt,open?.34:.13);
  light(route==='map'&&started&&(instant||intro*INTRO>1.45)&&(!flight||flight.t>.52));
 }
 function arrive(){if(arrived!==route){arrived=route;o.onArrive(route)}}
 function paint(){
  const p=pose();aim(camera,p,W,H);
  const stars=portals.map(q=>spot(q.position)),middle=project(camera,W,H,0,0,0);
  if(route==='map'||lit){
   const size=orbSize(W,H),gaps=stars.map(s=>orbRing(size,s.depth)+8),spots=arrange(stars,tags,safe,middle,gaps);
   for(const[i,m]of o.markers.entries()){
    const tag=tags[i]!,star=stars[i]!,ax=clamp(star.x,safe.left,safe.right),ay=clamp(star.y,safe.top,safe.bottom),seat=spots[i]!;
    const dx=seat.x-ax,dy=seat.y-ay;
    if(!tag.placed||paused){tag.dx=dx;tag.dy=dy;tag.placed=true}else{tag.dx+=(dx-tag.dx)*ease16;tag.dy+=(dy-tag.dy)*ease16}
    const x=clamp(ax+tag.dx,safe.left+tag.w/2,safe.right-tag.w/2),y=clamp(ay+tag.dy,safe.top+tag.h/2,safe.bottom-tag.h/2);
    m.button.style.transform='translate3d('+(x-tag.w/2).toFixed(2)+'px,'+(y-tag.h/2).toFixed(2)+'px,0)';
    m.hit.style.transform='translate3d('+(star.x-x+tag.w/2).toFixed(2)+'px,'+(star.y-y+tag.h/2).toFixed(2)+'px,0)';
    // Linha-guia só quando o rótulo precisou se afastar da estrela.
    const ex=clamp(star.x,x-tag.w/2,x+tag.w/2),ey=clamp(star.y,y-tag.h/2,y+tag.h/2),far=Math.hypot(star.x-ex,star.y-ey),line=lines[i]!;
    line.style.opacity=lit&&far>gaps[i]!+16?'1':'0';
    if(far>gaps[i]!){line.setAttribute('x1',star.x.toFixed(1));line.setAttribute('y1',star.y.toFixed(1));line.setAttribute('x2',ex.toFixed(1));line.setAttribute('y2',ey.toFixed(1));}
   }
  }
  for(const loop of Object.values(o.rings))loop.draw(camera,W,H);
  if(!engine)return;
  const f=flight?flight.t:1,burst=flight?flight.glare*Math.exp(-Math.pow((easeInOut(f)-.46)/.20,2)):0,tint=flight?.tint??[0,0,0],begin=route==='map'?intro:Math.max(intro,.999);
  engine.draw({time:clock,wind:begin<1?-3.1*Math.pow(1-clamp(begin*1.12,0,1),3.2):0,form:smooth(0,.62,begin),veil:smooth(0,.20,begin),dim:p.dim,flash:[tint[0]*burst,tint[1]*burst,tint[2]*burst],glowX:clamp(middle.x/W*2-1,-3,3),glowY:clamp(1-middle.y/H*2,-3,3),orbs,gate,slant:Math.abs(Math.sin(p.pitch)),closeness:1-smooth(1.0,2.3,p.dist)});
 }
 let ease16=.12;
 function tick(ms:number){
  if(disposed)return;frame=requestAnimationFrame(tick);
  const raw=last?ms-last:16;last=ms;const dt=Math.min(.1,raw/1000);
  if(paused&&!dirty)return;dirty=false;ease16=1-Math.exp(-dt/.13);
  if(!paused)clock+=dt;
  step(paused?0:dt);paint();if(engine&&!engine.pace(raw))photo();
 }
 function limit(v:View){v.pitch=clamp(v.pitch,-HOME_PITCH-62*DEG,86*DEG-HOME_PITCH)}
 function begin(){if(started||disposed)return;started=true;last=0;dirty=true;if(paused||!engine)intro=1;if(intro>=1)arrive();}

 /** A foto da galáxia assume o lugar da cena; portais, cartas e painel continuam iguais. */
 function photo(){const old=engine;engine=null;old?.dispose();o.onMode(false);placePoster();dirty=true;}
 // O sistema pode tomar a placa de vídeo da página, o que é comum no celular ao trocar de aplicativo.
 let retries=2;
 function lost(){
  photo();if(!retries--)return;
  const again=()=>{if(document.hidden||disposed)return;document.removeEventListener('visibilitychange',again);void boot()};
  window.setTimeout(()=>{document.addEventListener('visibilitychange',again);again()},700);
 }

 /* Partida: o motor gráfico carrega em paralelo e a cena não espera para sempre por ele. */
 async function boot(){
  try{
   const made=await createEngine(o.sky,camera,specs,lost);
   if(disposed){made.dispose();return}
   engine=made;made.resize(W,H);drawnW=W;drawnH=H;o.onMode(true);
  }catch{engine=null;o.onMode(false);intro=1;placePoster();}
  begin();dirty=true;
 }
 measure();frame=requestAnimationFrame(tick);void boot();
 const patience=window.setTimeout(begin,4000);

 return{
  get route(){return route},get webgl(){return !!engine},
  go(to:Route,instant=false){
   if(to===route){measure();return}
   if(intro<1){intro=1;for(const orb of orbs)orb.born=1;}
   depart(to);const leaving=route;route=to;arrived=null;held=false;spinYaw=spinPitch=0;highlighted=null;
   if(to!=='map'){views[to]=rest();seen[to]=rest()}
   if(leaving==='map'){views.map=wrap(views.map);seen.map={...views.map}}
   measure();if(instant||paused)flight=null;if(paused)arrive();dirty=true;
  },
  /** Botões, teclado e arraste passam por aqui; as unidades são pixels de tela. */
  hold(){held=true;spinYaw=spinPitch=0;const loop=ring();if(loop){loop.held=true;loop.velocity=0}},
  drag(dx:number,dy:number){
   dirty=true;const loop=ring();if(loop){loop.drag(dx,dy);return}
   const v=views[route],c=Math.cos(route==='map'?home.roll:0),s=Math.sin(route==='map'?home.roll:0),span=Math.max(300,Math.min(W,H*1.3)),zoom=.55+.65*(1-v.zoom);
   // O giro da câmera inclina os eixos; o arraste acompanha o que se vê.
   const x=dx*c+dy*s,y=dy*c-dx*s;
   v.yaw-=x*3.6*zoom/span;v.pitch+=y*2.5*zoom/span;limit(v);
  },
  release(vx:number,vy:number){
   held=false;dirty=true;const loop=ring();if(loop){loop.release(paused?0:vx);return}
   if(paused)return;const c=Math.cos(route==='map'?home.roll:0),s=Math.sin(route==='map'?home.roll:0),span=Math.max(300,Math.min(W,H*1.3)),zoom=.55+.65*(1-views[route].zoom),x=vx*c+vy*s,y=vy*c-vx*s;
   spinYaw=clamp(-x*3.6*zoom/span,-5,5);spinPitch=clamp(y*2.5*zoom/span,-3,3);
  },
  turn(yaw:number,pitch:number){dirty=true;const loop=ring();if(loop){if(yaw)loop.move(Math.sign(yaw));if(pitch)loop.lean(pitch*.5);return}const v=views[route];v.yaw+=yaw;v.pitch+=pitch;limit(v)},
  zoomBy(amount:number){if(ring())return;const v=views[route];v.zoom=clamp(v.zoom+amount,0,1);dirty=true},
  get zoom(){return views[route].zoom},
  recenter(){views[route]=rest();seen[route].yaw=Math.atan2(Math.sin(seen[route].yaw),Math.cos(seen[route].yaw));spinYaw=spinPitch=0;ring()?.reset(ring()!.index);dirty=true},
  lean(x:number,y:number){pointerX=x;pointerY=y},
  highlight(id:string|null){highlighted=id;dirty=true},
  pause(on:boolean){paused=on;if(on){intro=started?1:intro;spinYaw=spinPitch=0;}last=0;dirty=true},
  measure,refresh(){dirty=true},
  /** Situação da cena, usada pelos testes automáticos. */
  probe(){return{route,arrived,paused,intro,flying:!!flight,clock,webgl:!!engine,level:engine?.level??-1,view:{...views[route]},seen:{...seen[route]},ring:ring()?{index:ring()!.index,angle:ring()!.angle,tilt:ring()!.tilt,unfold:ring()!.unfold,settled:ring()!.settled}:null,stars:portals.map(q=>spot(q.position)),area}},
  dispose(){disposed=true;cancelAnimationFrame(frame);clearTimeout(patience);engine?.dispose()},
 };
 function wrap(v:View):View{return{...v,yaw:Math.atan2(Math.sin(v.yaw),Math.cos(v.yaw))}}
}

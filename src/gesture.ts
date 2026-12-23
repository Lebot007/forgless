const SLOP=7;
export interface Handlers{
 accepts(target:Element):boolean;
 start():void;
 move(dx:number,dy:number):void;
 end(vx:number,vy:number):void;
 pinch(ratio:number):void;
}
/**
 * Arrastar com inércia e pinçar, sem roubar cliques e sem disparar clique depois de arrastar.
 * Os tempos vêm do próprio evento: em aparelho lento, a página atrasa, mas o gesto não muda.
 */
export function gestures(surface:HTMLElement,h:Handlers){
 const fingers=new Map<number,{x:number;y:number}>();
 let active=false,sx=0,sy=0,vx=0,vy=0,last=0,spread=0,quiet=0;
 const distance=()=>{const[a,b]=[...fingers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 const finish=(now:number)=>{if(!active)return;active=false;delete surface.dataset.dragging;quiet=now+320;const idle=now-last>90;h.end(idle?0:vx,idle?0:vy)};
 surface.addEventListener('pointerdown',e=>{
  if(e.button!==0||!(e.target instanceof Element)||!h.accepts(e.target)||fingers.size>1)return;
  quiet=0;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size===1){sx=e.clientX;sy=e.clientY;vx=vy=0;last=e.timeStamp;}
  else{spread=distance();if(!active){active=true;h.start();surface.dataset.dragging='true';}for(const id of fingers.keys())surface.setPointerCapture(id);}
 },{capture:true});
 surface.addEventListener('pointermove',e=>{
  const f=fingers.get(e.pointerId);if(!f)return;
  if(e.pointerType==='mouse'&&!(e.buttons&1)){fingers.clear();finish(e.timeStamp);return}
  const dx=e.clientX-f.x,dy=e.clientY-f.y;
  if(!active){if(Math.hypot(e.clientX-sx,e.clientY-sy)<SLOP)return;active=true;surface.setPointerCapture(e.pointerId);surface.dataset.dragging='true';h.start();}
  f.x=e.clientX;f.y=e.clientY;
  if(fingers.size===2){const d=distance();if(spread>0&&d>0)h.pinch(d/spread);spread=d;vx=vy=0;return}
  const now=e.timeStamp,dt=Math.max(1,now-last)/1000,k=1-Math.exp(-dt/.05);last=now;
  vx+=(dx/dt-vx)*k;vy+=(dy/dt-vy)*k;h.move(dx,dy);
 },{capture:true,passive:true});
 const up=(e:PointerEvent)=>{if(!fingers.delete(e.pointerId))return;if(surface.hasPointerCapture(e.pointerId))surface.releasePointerCapture(e.pointerId);if(!fingers.size)finish(e.timeStamp);else{vx=vy=0;last=e.timeStamp}};
 for(const type of ['pointerup','pointercancel'] as const)window.addEventListener(type,up,{capture:true,passive:true});
 surface.addEventListener('click',e=>{if(e.detail>0&&e.timeStamp<quiet){quiet=0;e.preventDefault();e.stopImmediatePropagation();}},true);
 return{cancel(){for(const id of fingers.keys())if(surface.hasPointerCapture(id))surface.releasePointerCapture(id);fingers.clear();active=false;delete surface.dataset.dragging}};
}

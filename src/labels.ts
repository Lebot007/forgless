import {clamp,type Rect} from './rig';

export interface Tag{w:number;h:number;side:number;dx:number;dy:number;placed:boolean}
export const makeTag=():Tag=>({w:0,h:0,side:-1,dx:0,dy:0,placed:false});
const SIDES=[[1,0],[-1,0],[0,1],[0,-1]] as const;
const overlap=(a:Rect,b:Rect,gap:number)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left)+gap)*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)+gap);
const box=(x:number,y:number,w:number,h:number):Rect=>({left:x-w/2,top:y-h/2,right:x+w/2,bottom:y+h/2});

/**
 * Escolhe onde cada rótulo fica em volta da sua estrela. Nenhum rótulo sai da
 * área livre nem cobre outro; trocar de lado custa caro, para não ficar pulando.
 */
export function arrange(stars:readonly {x:number;y:number}[],tags:readonly Tag[],safe:Rect,center:{x:number;y:number},gaps:readonly number[]){
 const taken:Rect[]=[],heart=.17*Math.min(safe.right-safe.left,safe.bottom-safe.top);
 return tags.map((tag,i)=>{
  const star=stars[i]!,gap=gaps[i]!,ax=clamp(star.x,safe.left,safe.right),ay=clamp(star.y,safe.top,safe.bottom);
  const out=Math.hypot(ax-center.x,ay-center.y)||1,ox=(ax-center.x)/out,oy=(ay-center.y)/out;
  let best={cost:Infinity,x:ax,y:ay,side:0};
  const consider=(x0:number,y0:number,side:number,extra:number)=>{
   const x=clamp(x0,safe.left+tag.w/2,safe.right-tag.w/2),y=clamp(y0,safe.top+tag.h/2,safe.bottom-tag.h/2),area=box(x,y,tag.w,tag.h);
   let cost=extra+Math.hypot(x-x0,y-y0)*1.6;
   for(const other of taken){const hit=overlap(area,other,8);if(hit>0)cost+=900+hit*.4;}
   for(const [j,s] of stars.entries())if(j!==i&&s.x>area.left-14&&s.x<area.right+14&&s.y>area.top-14&&s.y<area.bottom+14)cost+=130;
   // O núcleo da galáxia fica livre sempre que houver outro lugar.
   const dx=Math.max(area.left-center.x,0,center.x-area.right),dy=Math.max(area.top-center.y,0,center.y-area.bottom);cost+=120*clamp(1-Math.hypot(dx,dy)/heart,0,1);
   if(cost<best.cost)best={cost,x,y,side};
  };
  for(const [s,[sx,sy]] of SIDES.entries()){
   const x=ax+sx*(gap+tag.w/2),y=ay+sy*(gap+tag.h/2),base=46*(1-(sx*ox+sy*oy))+(sy?16:0)+(tag.side>=0&&s!==tag.side?26:0);
   consider(x,y,s,base);
   // Alternativas deslocadas, usadas só quando as quatro posições diretas estão ocupadas.
   for(const k of [-2,-1,1,2])consider(x+(sy?k*tag.w*.55:0),y+(sx?k*(tag.h+10):0),s,base+260+90*Math.abs(k));
  }
  tag.side=best.side;taken.push(box(best.x,best.y,tag.w,tag.h));
  return{x:best.x,y:best.y};
 });
}

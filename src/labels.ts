export type Rect={left:number;top:number;right:number;bottom:number};
export type Mark={id:string;x:number;y:number;depth:number;seen:boolean;card?:Rect;reserved?:Rect};
export type Metric={id:string;w:number;h:number;priority:number};
export type Place={id:string;x:number;y:number;box:Rect;direct:boolean;fallback:boolean};
const clamp=(x:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,x));
export function boxAt(x:number,y:number,w:number,h:number):Rect{return{left:x-w/2,top:y-h/2,right:x+w/2,bottom:y+h/2}}
export function intersects(a:Rect,b:Rect,gap=0){return a.left<b.right+gap&&a.right+gap>b.left&&a.top<b.bottom+gap&&a.bottom+gap>b.top}
export function inside(a:Rect,b:Rect){return a.left>=b.left&&a.top>=b.top&&a.right<=b.right&&a.bottom<=b.bottom}
const nodes=(m:Mark,g:Metric)=>m.card?[
 [m.x,m.card.bottom+g.h/2+8],[m.x,m.card.top-g.h/2-8],
 [m.card.right+g.w/2+8,m.y],[m.card.left-g.w/2-8,m.y],
 [m.x-34,m.card.bottom+g.h/2+8],[m.x+34,m.card.bottom+g.h/2+8],
]:[[m.x,m.y],[m.x,m.y-42],[m.x,m.y+42],[m.x-49,m.y],[m.x+49,m.y]];
export function layOut(marks:Mark[],metrics:Metric[],safe:Rect,map:boolean){
 const placed:Place[]=[];
 const width=safe.right-safe.left,height=safe.bottom-safe.top;
 const ordered=metrics.slice().sort((a,b)=>b.priority-a.priority||
  (marks.find(x=>x.id===a.id)?.depth??1000)-(marks.find(x=>x.id===b.id)?.depth??1000)||a.id.localeCompare(b.id));
 for(const g of ordered){
  const m=marks.find(x=>x.id===g.id);if(!m||g.h>height||g.w>width)continue;
  const priority=g.priority>=30;
  const hiddenByNearer=!!m.card&&marks.some(o=>o.id!==m.id&&o.card&&o.seen&&o.depth+.08<m.depth&&inside(boxAt(m.x,m.y,2,2),o.card));
  if(!map&&!priority&&(!m.seen||hiddenByNearer))continue;
  const variants=nodes(m,g);
  const grid: number[][]=[];
  for(let v=0;v<6;v++)for(let u=0;u<7;u++)grid.push([safe.left+g.w/2+(width-g.w)*u/6,safe.top+g.h/2+(height-g.h)*v/5]);
  grid.sort(([x,y],[x2,y2])=>Math.hypot(x-m.x,y-m.y)-Math.hypot(x2-m.x,y2-m.y));
  if(map||priority)variants.push(...grid);
  let answer:Place|undefined;
  for(let pass=0;pass<2&&!answer;pass++){
   // Lower-priority labels never cover someone else's visible art just to
   // keep a label on the canvas; an accessible catalog remains in the panel.
   if(pass&&!map&&!priority)break;
   for(let k=0;k<variants.length;k++){
    const [x0,y0]=variants[k],x=clamp(x0,safe.left+g.w/2,safe.right-g.w/2),
      y=clamp(y0,safe.top+g.h/2,safe.bottom-g.h/2),box=boxAt(x,y,g.w,g.h);
    if(!inside(box,safe)||placed.some(p=>intersects(p.box,box,8)))continue;
    if(!pass&&marks.some(o=>o.card&&o.seen&&intersects(o.card,box,4)))continue;
    // Exact touch/keyboard targets remain separate, regardless of depth.
    answer={id:m.id,x,y,box,direct:k===0&&Math.abs(x-x0)<1&&Math.abs(y-y0)<1,fallback:k>=6};break;
   }
  }
  if(answer)placed.push(answer);
 }
 return placed;
}

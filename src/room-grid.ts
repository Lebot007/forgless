import {type Metric,type Rect} from './labels';
export interface Board{safe:Rect;labels:Metric[];compact:boolean}
export interface Bay{cell:Rect;label:Rect;x:number;y:number;width:number;height:number;column:number;row:number}
export interface Partition{cx:number;cy:number;radius:number;cells:Rect[];vertical:boolean}
const bounded=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const mid=(a:number,b:number)=>.5*(a+b);
const at=(l:number,t:number,r:number,b:number):Rect=>({left:l,right:r,top:t,bottom:b});
export function partition({safe:s,compact}:Board):Partition{
 const W=s.right-s.left,H=s.bottom-s.top,cx=mid(s.left,s.right),cy=mid(s.top,s.bottom),cells:Rect[]=[];
 const lane=bounded((compact?H:W)*(compact?.16:.20),compact?24:50,compact?59:208);
 const gutter=bounded(Math.min(W,H)*.025,5,19);
 for(let i=0;i<6;i++){
  const k=i%3,side=Math.floor(i/3);
  if(compact){
   const width=(W-2*gutter)/3,height=(H-lane)/2;
   const l=s.left+k*(width+gutter),t=side===0?s.top:cy+lane/2;
   cells.push(at(l,t,l+width,t+height));
  }else{
   const width=(W-lane)/2,height=(H-2*gutter)/3;
   const l=side===0?s.left:cx+lane/2,t=s.top+k*(height+gutter);
   cells.push(at(l,t,l+width,t+height));
  }
 }
 return {cx,cy,cells,radius:Math.max(4,lane*.5-8),vertical:compact};
}
export function reserve(p:Partition,index:number,label:Metric,offset:readonly [number,number],desired:number,ratio:number):Bay{
 const cell=p.cells[index], W=cell.right-cell.left,H=cell.bottom-cell.top;
 const pad=Math.min(6,Math.max(3,W*.038)),labelH=label.h,labelW=label.w,gap=6;
 const labelY=cell.bottom-2-labelH*.5;
 const top=cell.top+2,bottom=labelY-labelH*.5-gap;
 const availH=Math.max(1,bottom-top),maxW=Math.max(1,Math.min(W-2*pad,availH*ratio));
 // Both the art and its own label stay inside the same exclusive bay;
 // pose may move within the bay, never promote into another bay's reserve.
 const width=Math.min(maxW,Math.max(1,desired)),height=width/ratio;
 const center=mid(cell.left,cell.right);
 const dx=Math.min(Math.max(0,(maxW-width)*.5),Math.max(0,(W-labelW)*.5-2),18)*Math.tanh(offset[0]);
 const x=center+dx,y=mid(top,bottom)+Math.min(9,Math.max(0,(availH-height)*.5))*Math.tanh(offset[1]);
 return {cell,label:at(x-labelW*.5,labelY-labelH*.5,x+labelW*.5,labelY+labelH*.5),x,y,width,height,column:Math.floor(index/3),row:index%3};
}
export function centerLabel(l:Rect){return{x:mid(l.left,l.right),y:mid(l.top,l.bottom)}}


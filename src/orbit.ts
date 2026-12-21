import type {Route} from './model';
export type Attitude=readonly [number,number,number,number];
export type View={zoom:number;yaw:number;tilt:number;q:Attitude};
export const DEFAULT_ZOOM=.4;
const TAU=Math.PI*2;
const unit=(x:number)=>((x%TAU)+TAU)%TAU;
const signed=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));
export function defaultView():View{return {zoom:DEFAULT_ZOOM,yaw:0,tilt:0,q:[0,0,0,1]}}
export function viewStore():Record<Route,View>{return {map:defaultView(),portal:defaultView(),clips:defaultView(),lobby:defaultView(),cine:defaultView()}}
function product(a:Attitude,b:Attitude):Attitude{
 const [x,y,z,w]=a,[i,j,k,l]=b;
 return [w*i+x*l+y*k-z*j,w*j-x*k+y*l+z*i,w*k+x*j-y*i+z*l,w*l-x*i-y*j-z*k];
}
export function nudge(view:View,yaw:number,tilt:number){
 // Horizontal and vertical axes are local to the orbiting camera. This keeps
 // both gestures useful above and below the poles; there is no fixed world-up.
 const p=Math.hypot(yaw,tilt);
 if(p<1e-10)return;
 const s=Math.sin(p/2)/p;
 const intermediate=product(view.q,[-tilt*s,yaw*s,0,Math.cos(p/2)]);
 const n=Math.hypot(...intermediate);
 view.q=intermediate.map(a=>a/n) as unknown as Attitude;
 view.yaw=unit(view.yaw+yaw);view.tilt=signed(view.tilt+tilt);
}
export const DRAG_SLOP=7;
export const STEP=Math.PI/12;

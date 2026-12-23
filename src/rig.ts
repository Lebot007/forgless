import {Vector3,type PerspectiveCamera} from 'three';

export type Vec3=readonly [number,number,number];
export type Rect={left:number;top:number;right:number;bottom:number};
/** Enquadramento: de onde se olha, para qual ponto, com que lente e em que lugar da tela. */
export interface Pose{yaw:number;pitch:number;roll:number;dist:number;focal:number;x:number;y:number;z:number;cx:number;cy:number;dim:number}

export const DEG=Math.PI/180,TAU=Math.PI*2;
export const clamp=(x:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,x));
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
/** Ângulo equivalente a "to" mais perto de "from": evita voltas desnecessárias. */
export const nearest=(from:number,to:number)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from));
export const easeInOut=(t:number)=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
export const easeOut=(t:number)=>1-Math.pow(1-t,3);
/** Aproximação exponencial que independe da taxa de quadros. */
export const follow=(value:number,target:number,dt:number,tau:number)=>target+(value-target)*Math.exp(-dt/tau);

export function blend(a:Pose,b:Pose,t:number):Pose{
 const log=(p:number,q:number)=>Math.exp(mix(Math.log(p),Math.log(q),t));
 return{yaw:mix(a.yaw,nearest(a.yaw,b.yaw),t),pitch:mix(a.pitch,b.pitch,t),roll:mix(a.roll,nearest(a.roll,b.roll),t),
  dist:log(a.dist,b.dist),focal:log(a.focal,b.focal),x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),cx:mix(a.cx,b.cx,t),cy:mix(a.cy,b.cy,t),dim:mix(a.dim,b.dim,t)};
}
export function aim(camera:PerspectiveCamera,p:Pose,w:number,h:number){
 camera.fov=2*Math.atan(h/2/p.focal)/DEG;camera.aspect=w/h;camera.updateProjectionMatrix();
 // Desloca a lente, não a câmera: o centro muda de lugar na tela sem distorcer a cena.
 const m=camera.projectionMatrix.elements;m[8]=1-2*p.cx/w;m[9]=2*p.cy/h-1;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 const pitch=clamp(p.pitch,-88*DEG,88*DEG),c=Math.cos(pitch);
 camera.position.set(p.x+c*Math.sin(p.yaw)*p.dist,p.y+Math.sin(pitch)*p.dist,p.z+c*Math.cos(p.yaw)*p.dist);
 camera.up.set(0,1,0);camera.lookAt(p.x,p.y,p.z);camera.rotateZ(p.roll);camera.updateMatrixWorld(true);
}
const probe=new Vector3();
export function project(camera:PerspectiveCamera,w:number,h:number,x:number,y:number,z:number){
 probe.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);const depth=-probe.z;probe.applyMatrix4(camera.projectionMatrix);
 return{x:(probe.x*.5+.5)*w,y:(.5-probe.y*.5)*h,depth};
}
/** Distância em que um disco de raio "radius" cabe na caixa pedida, já com a inclinação. */
export function fit(camera:PerspectiveCamera,p:Pose,w:number,h:number,radius:number,boxW:number,boxH:number){
 let near=1.6,far=40;
 for(let i=0;i<22;i++){
  const dist=(near+far)/2;aim(camera,{...p,dist},w,h);let l=1e9,r=-1e9,t=1e9,b=-1e9;
  for(let k=0;k<32;k++){const a=k/32*TAU,q=project(camera,w,h,Math.sin(a)*radius,0,Math.cos(a)*radius);l=Math.min(l,q.x);r=Math.max(r,q.x);t=Math.min(t,q.y);b=Math.max(b,q.y);}
  if(r-l>boxW||b-t>boxH)near=dist;else far=dist;
 }
 return far;
}

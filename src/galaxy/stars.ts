import * as THREE from 'three';
import type {Sample} from './map';

export function randomizer(seed:number){
 let a=seed>>>0;
 return()=>{a=(a+0x6D2B79F5)>>>0;let x=a;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return((x^(x>>>14))>>>0)/4294967296;};
}
const TAU=Math.PI*2;
type RGB=readonly [number,number,number];
// Cores de estrelas, da mais quente para a mais fria.
const BLUE:RGB=[.46,.63,1],HOT:RGB=[.68,.80,1],WHITE:RGB=[.94,.95,1],SUN:RGB=[1,.88,.68],COOL:RGB=[1,.66,.40],PINK:RGB=[1,.46,.62];
const mixed=(a:RGB,b:RGB,t:number):RGB=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

const starVS=`precision highp float;
in vec3 position;in vec4 aTint;in vec2 aStar;
uniform mat4 modelViewMatrix,projectionMatrix;uniform float uPx,uWind,uTime,uForm,uGain;
out vec4 vC;out float vBig;
void main(){
 vec3 p=position;float r=length(p.xz);
 if(uWind!=0.){float w=-uWind/(r+.24),c=cos(w),s=sin(w);p.xz=mat2(c,-s,s,c)*p.xz;p.y*=1.+abs(uWind)*1.6;}
 vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 float near=clamp(3.6/max(.15,-v.z),.55,1.8);
 float s=aStar.x*near;
 float twinkle=1.-.30*smoothstep(1.7,3.2,aStar.x)*(.5+.5*sin(uTime*(1.1+aStar.y*2.7)+aStar.y*91.));
 // Estrela menor que um pixel perde brilho, não tamanho: evita cintilação ao girar.
 float px=s*uPx,k=min(1.,px/1.35);
 gl_PointSize=max(px,1.35)*2.;
 vBig=smoothstep(2.4,4.0,aStar.x);
 vC=vec4(aTint.rgb,aTint.a*k*k*twinkle*uForm*uGain*smoothstep(.02,.16,-v.z));
}`;
const starFS=`precision mediump float;
in vec4 vC;in float vBig;out vec4 o;
void main(){
 vec2 p=gl_PointCoord*2.-1.;float q=dot(p,p);if(q>1.)discard;
 float core=exp(-q*9.),halo=exp(-q*2.6)*.20*vBig;
 vec3 hue=mix(vC.rgb,vec3(1.),core*.55*vBig);
 o=vec4(hue*vC.a*(core+halo)*(1.-q*q),1.);
}`;

/** Estrelas resolvidas uma a uma, sorteadas pela densidade do mapa. */
export function makeStars(sample:Sample,count:number){
 const random=randomizer(0x464f5247),normal=()=>Math.sqrt(-2*Math.log(Math.max(1e-6,random())))*Math.cos(TAU*random());
 const xyz=new Float32Array(count*3),tint=new Uint8Array(count*4),star=new Float32Array(count*2);
 let n=0;
 const put=(x:number,y:number,z:number,c:RGB,power:number,size:number)=>{
  if(n>=count)return;
  xyz[n*3]=x;xyz[n*3+1]=y;xyz[n*3+2]=z;
  tint[n*4]=c[0]*255;tint[n*4+1]=c[1]*255;tint[n*4+2]=c[2]*255;tint[n*4+3]=Math.min(255,power*255);
  star[n*2]=size;star[n*2+1]=random();n++;
 };
 const arms=Math.floor(count*.56),clusters=Math.floor(count*.72),disk=Math.floor(count*.92);
 const hue=(hii:number):RGB=>{const u=random();return hii>.10&&u<.30?mixed(PINK,WHITE,random()*.35):u<.52?mixed(BLUE,HOT,random()):u<.80?mixed(HOT,WHITE,random()):u<.93?mixed(WHITE,SUN,random()):mixed(SUN,COOL,random())};
 for(let guard=0;n<arms&&guard<count*40;guard++){
  const a=TAU*random(),r=.09+1.33*Math.pow(random(),.70),x=Math.cos(a)*r,z=Math.sin(a)*r;
  const[young,dust,hii]=sample(x,z);
  if(random()>young*2.4+hii+.010)continue;
  const bright=Math.pow(random(),9),veil=Math.exp(-dust*1.5);
  const calm=.42+.58*Math.min(1,Math.max(0,(r-.10)/.42));
  put(x,normal()*.0065*(1+r),z,hue(hii),(.09+.27*random()*random()+.72*bright*calm)*veil*calm*(1.16-.34*r),.55+.45*random()+2.5*bright*calm);
 }
 // Associações: grupos apertados de estrelas azuis onde o mapa é mais denso.
 for(let guard=0;n<clusters&&guard<count*8;guard++){
  const a=TAU*random(),r=.20+1.08*Math.pow(random(),.8),x=Math.cos(a)*r,z=Math.sin(a)*r,[young,,hii]=sample(x,z);
  if(random()>young*2.2+hii*1.6-.12)continue;
  const members=6+Math.floor(26*random()*random()),spread=.0035+.011*random(),y=normal()*.005;
  for(let i=0;i<members;i++){const bright=Math.pow(random(),9);put(x+normal()*spread,y+normal()*spread*.6,z+normal()*spread,hii>.16&&random()<.3?PINK:mixed(BLUE,WHITE,.8*random()*random()),.11+.24*random()+.55*bright,.52+.42*random()+1.9*bright);}
 }
 while(n<disk){
  const a=TAU*random(),r=.04+1.36*Math.pow(random(),.82),x=Math.cos(a)*r,z=Math.sin(a)*r,[,dust]=sample(x,z);
  const bright=Math.pow(random(),11);
  put(x,normal()*.016*(1+.6*r),z,random()<.60?mixed(SUN,COOL,random()):mixed(WHITE,SUN,random()),(.06+.17*random()+.55*bright)*Math.exp(-dust*1.2)*(1.0-.38*r)*(.5+.5*Math.min(1,r/.4)),.55+.45*random()+1.9*bright);
 }
 while(n<count){
  // Halo: aglomerados globulares e estrelas velhas acima e abaixo do disco.
  const u=2*random()-1,a=TAU*random(),r=.05+1.25*Math.pow(random(),2.1),f=Math.sqrt(1-u*u);
  put(r*f*Math.cos(a),r*u*.72,r*f*Math.sin(a),mixed(SUN,COOL,random()*.8),.07+.26*Math.pow(random(),2),.55+.70*random());
 }
 // Embaralha para que um corte (telas menores) continue uniforme.
 for(let i=count-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  for(let k=0;k<3;k++){const t=xyz[i*3+k]!;xyz[i*3+k]=xyz[j*3+k]!;xyz[j*3+k]=t;}
  for(let k=0;k<4;k++){const t=tint[i*4+k]!;tint[i*4+k]=tint[j*4+k]!;tint[j*4+k]=t;}
  for(let k=0;k<2;k++){const t=star[i*2+k]!;star[i*2+k]=star[j*2+k]!;star[j*2+k]=t;}
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(xyz,3));
 geometry.setAttribute('aTint',new THREE.BufferAttribute(tint,4,true));
 geometry.setAttribute('aStar',new THREE.BufferAttribute(star,2));
 const uniforms={uPx:{value:1},uWind:{value:0},uTime:{value:0},uForm:{value:1},uGain:{value:1}};
 const material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:starVS,fragmentShader:starFS,uniforms,transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.renderOrder=10;
 return{points,uniforms,count,dispose(){geometry.dispose();material.dispose()}};
}

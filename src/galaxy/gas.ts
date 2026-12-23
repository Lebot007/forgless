import * as THREE from 'three';
import {EXTENT,pass,type GalaxyMap} from './map';

/** Cores compartilhadas entre o volume e o detalhe fino. */
export const tones=`
vec3 youngTone(float r){return mix(vec3(1.04,.90,.80),vec3(.38,.60,1.24),smoothstep(.10,.54,r));}
vec3 oldTone(float r){return mix(vec3(1.16,.80,.48),vec3(.72,.68,.80),smoothstep(.18,.80,r));}
const vec3 hiiTone=vec3(1.36,.27,.46);
`;
/**
 * Volume da galáxia: para cada pixel, um raio atravessa o disco somando luz e
 * descontando a poeira. Roda em resolução reduzida; a composição devolve o detalhe.
 */
const gasFS=`precision highp float;precision highp int;
in vec2 vP;out vec4 o;
uniform sampler2D uMap;uniform mat4 uRay;uniform vec3 uEye;uniform float uWind,uForm,uSteps;
const float R=${(EXTENT*.955).toFixed(3)},H=.052;
${tones}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec4 f=uRay*vec4(vP,1.,1.);vec3 ro=uEye,rd=normalize(f.xyz/f.w-uEye);
 vec3 sum=vec3(0.),T=vec3(1.),mid=vec3(1.);
 // Bojo: esferoide de estrelas antigas, com integral exata ao longo do raio.
 vec3 sq=vec3(1.,1.55,1.);vec3 a=ro*sq,b=rd*sq;float bb=dot(b,b),tb=max(-dot(a,b)/bb,0.);
 vec3 near=a+b*tb;float q2=dot(near,near);
 float bulge=.86/pow(1.+q2/.0026,1.62)+.235/pow(1.+q2/.0215,1.75)+.046/pow(1.+q2/.150,1.9);
 // Trecho do raio dentro do disco: fatia |y|<H e cilindro r<R.
 float t0=0.,t1=1e3;
 float iy=1./(abs(rd.y)<1e-5?1e-5:rd.y),ya=(-H-ro.y)*iy,yb=(H-ro.y)*iy;
 t0=max(t0,min(ya,yb));t1=min(t1,max(ya,yb));
 float A=dot(rd.xz,rd.xz),Bq=dot(ro.xz,rd.xz),C=dot(ro.xz,ro.xz)-R*R,disc=Bq*Bq-A*C;
 if(disc>0.&&A>1e-7){float s=sqrt(disc);t0=max(t0,(-Bq-s)/A);t1=min(t1,(-Bq+s)/A);}else if(C>0.)t1=-1.;
 if(t1>t0){
  float len=t1-t0;
  int n=int(clamp(len/(H*2.)*uSteps*.62,uSteps*.72,uSteps*2.5));
  float dt=len/float(n),t=t0+dt*ign(gl_FragCoord.xy);
  bool crossed=false;
  for(int i=0;i<n;i++){
   vec3 p=ro+rd*t;float r=length(p.xz),y=abs(p.y);
   if(!crossed&&t>tb){mid=T;crossed=true;}
   vec2 xz=p.xz;
   if(uWind!=0.){float w=uWind/(r+.24),c2=cos(w),s2=sin(w);xz=mat2(c2,-s2,s2,c2)*xz;}
   vec4 m=textureLod(uMap,xz*${(0.5/EXTENT).toFixed(6)}+.5,0.);
   float young=m.r*m.r,dust=m.g*m.g,hii=m.b*m.b;
   float flare=1.+.7*r,edge=smoothstep(R,R*.55,r)*smoothstep(H,H*.45,y);
   float thin=exp(-y/(.0072*flare)),gas=exp(-y/(.0060*flare)),thick=exp(-y/(.0165*flare));
   float fall=exp(-r*1.30),old=exp(-r*4.0)*thick*edge*(.58+.84*m.a);
   vec3 light=young*thin*fall*youngTone(r)*112.;
   light+=hii*thin*mix(1.,fall,.5)*hiiTone*78.;
   light+=old*oldTone(r)*18.;
   // Luz do bojo refletida pela poeira: as faixas ficam castanhas, nunca pretas.
   light+=dust*gas*vec3(.62,.27,.12)*exp(-r*3.0)*15.;
   vec3 k=dust*gas*vec3(168.,246.,345.);
   sum+=T*light*uForm*dt;T*=exp(-k*dt);t+=dt;
  }
  if(!crossed)mid=T;
 }
 vec3 warm=mix(vec3(1.,.72,.42),vec3(1.,.92,.79),smoothstep(.0,.55,bulge));
 sum+=bulge*warm*2.25*mix(vec3(1.),mid,.66)*mix(.35,1.,uForm);
 o=vec4(sum,dot(T,vec3(.3,.5,.2)));
}`;

export function makeGas(map:GalaxyMap,half:boolean){
 const uniforms={uMap:{value:map.texture},uRay:{value:new THREE.Matrix4()},uEye:{value:new THREE.Vector3()},uWind:{value:0},uForm:{value:1},uSteps:{value:15}};
 const p=pass(gasFS,uniforms);
 // Os níveis menores da pirâmide viram o brilho difuso na composição.
 const target=new THREE.WebGLRenderTarget(4,4,{type:half?THREE.HalfFloatType:THREE.UnsignedByteType,format:THREE.RGBAFormat,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
 const inverse=new THREE.Matrix4();
 return{target,uniforms,scene:p.scene,
  resize(w:number,h:number){target.setSize(Math.max(2,Math.round(w)),Math.max(2,Math.round(h)))},
  aim(camera:THREE.PerspectiveCamera,galaxy:THREE.Object3D){
   uniforms.uRay.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(galaxy.matrixWorld).invert();
   inverse.copy(galaxy.matrixWorld).invert();uniforms.uEye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
  },
  dispose(){target.dispose();p.dispose();}};
}

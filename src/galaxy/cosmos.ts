import * as THREE from 'three';
import {randomizer} from './stars';

const TAU=Math.PI*2;
const farVS=`precision highp float;
in vec3 position;in vec4 aTint;in vec4 aForm;
uniform mat4 modelViewMatrix,projectionMatrix;uniform float uPx,uTime,uGain;
out vec4 vC;out vec3 vF;
void main(){
 vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
 float px=aForm.x*uPx;gl_PointSize=max(px,1.3)*2.;
 float twinkle=aForm.y>0.?1.:1.-.22*(.5+.5*sin(uTime*(.6+aForm.w*2.)+aForm.w*77.));
 vC=vec4(aTint.rgb,aTint.a*min(1.,px*px/1.69)*twinkle*uGain);vF=aForm.yzw;
}`;
// aForm.y: 0 = estrela, 0..1 = galáxia distante (achatamento), 2 = estrela com cruz de difração.
const farFS=`precision highp float;
in vec4 vC;in vec3 vF;out vec4 o;
void main(){
 vec2 p=gl_PointCoord*2.-1.;float q=dot(p,p);if(q>1.)discard;
 float l;vec3 hue=vC.rgb;
 if(vF.x>1.5){
  float c=cos(vF.y),s=sin(vF.y);vec2 e=abs(mat2(c,-s,s,c)*p);
  float spike=exp(-e.y*46.)*exp(-e.x*4.6)+exp(-e.x*46.)*exp(-e.y*4.6);
  float core=exp(-q*150.);
  l=core*1.5+exp(-q*26.)*.24+spike*.55*(1.-q);hue=mix(hue,vec3(1.),core);
 }else if(vF.x>0.){
  float c=cos(vF.y),s=sin(vF.y);vec2 e=mat2(c,-s,s,c)*p;e.y/=vF.x;float d=length(e);
  float swirl=.5+.5*cos(2.*atan(e.y,e.x)-9.*log(d+.05)+vF.z*9.);
  l=(exp(-d*8.5)*1.25+exp(-d*3.4)*(.12+.34*swirl))*(1.-q);
 }else l=(exp(-q*9.)+.10*exp(-q*2.2))*(1.-q*q);
 o=vec4(hue*vC.a*l,1.);
}`;

/** Céu profundo: estrelas de fundo, algumas com cruz de difração e galáxias distantes. */
export function makeCosmos(count:number){
 const random=randomizer(281909),islands=Math.round(count*.012),flares=46,total=count+islands+flares;
 const xyz=new Float32Array(total*3),tint=new Uint8Array(total*4),form=new Float32Array(total*4);
 for(let i=0;i<total;i++){
  const u=2*random()-1,a=TAU*random(),f=Math.sqrt(1-u*u),island=i>=count&&i<count+islands,flare=i>=count+islands,d=island?26:13+13*random();
  xyz.set([d*f*Math.cos(a),d*u,d*f*Math.sin(a)],i*3);
  const heat=random(),bright=Math.pow(random(),12);
  const c=heat<.34?[.62,.75,1]:heat<.68?[.93,.95,1]:heat<.88?[1,.86,.66]:[1,.64,.44];
  const power=flare?.42+.5*random():island?.20+.36*random():.17+.40*Math.pow(random(),2.2)+.60*bright;
  tint.set([c[0]!*255,c[1]!*255,c[2]!*255,Math.min(255,power*255)],i*4);
  form.set(flare?[9+15*Math.pow(random(),2),2,.16,random()]:island?[3.5+8*Math.pow(random(),2.6),.22+.70*random(),TAU*random(),random()]:[.58+.55*random()+2.0*bright,0,0,random()],i*4);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(xyz,3));
 geometry.setAttribute('aTint',new THREE.BufferAttribute(tint,4,true));
 geometry.setAttribute('aForm',new THREE.BufferAttribute(form,4));
 const uniforms={uPx:{value:1},uTime:{value:0},uGain:{value:1}};
 const material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:farVS,fragmentShader:farFS,uniforms,transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.renderOrder=5;
 return{points,uniforms,dispose(){geometry.dispose();material.dispose()}};
}

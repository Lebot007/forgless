import * as THREE from 'three';
import type {GalaxyMap} from './map';
import {clamp,type Vec3} from '../rig';

export interface OrbState{glow:number;born:number;alpha:number}
export interface OrbSpec{position:Vec3;color:Vec3}
/** Raio de desenho da orbe e do anel em volta dela, em pixels de tela. */
export const orbSize=(w:number,h:number)=>clamp(Math.min(w,h)*.19,128,210);
export const orbRing=(size:number,depth:number)=>size*.19*clamp(3.4/Math.max(depth,.2),.82,1.9);

const orbVS=`precision highp float;
in vec2 aCorner;in float aIndex;
uniform mat4 viewMatrix,projectionMatrix;uniform vec3 uPos[4],uHue[4],uState[4];uniform vec2 uPixel;uniform float uSize;
out vec2 vQ;out vec3 vHue,vState;out float vSeed;
void main(){
 int i=int(aIndex+.5);vec4 c=projectionMatrix*viewMatrix*vec4(uPos[i],1.);
 float s=uSize*clamp(3.4/max(c.w,.2),.82,1.9)*(1.+.30*uState[i].x);
 c.xy+=aCorner*s*uPixel*c.w;gl_Position=c;vQ=aCorner;vHue=uHue[i];vState=uState[i];vSeed=float(i)*1.7;
}`;
// Estrela-portal: núcleo branco, halo colorido, cruz de difração e um anel que respira.
const orbFS=`precision highp float;
in vec2 vQ;in vec3 vHue,vState;in float vSeed;out vec4 o;uniform float uTime;
void main(){
 float q=dot(vQ,vQ);if(q>1.)discard;
 float r=sqrt(q),born=vState.y,glow=vState.x,live=smoothstep(0.,.55,born);
 float spark=exp(-pow((born-.34)/.17,2.));
 vec2 e=abs(mat2(.990,-.139,.139,.990)*vQ);
 float beat=.5+.5*sin(uTime*1.35+vSeed*2.1);
 float core=exp(-q*1500.),body=exp(-q*300.),halo=exp(-r*13.),wide=exp(-r*5.2)*(1.-r);
 float reach=4.6-1.7*glow-2.2*spark;
 float spike=(exp(-e.y*120.)*exp(-e.x*reach)+exp(-e.x*120.)*exp(-e.y*reach))*(1.-r);
 float breath=.180+.010*beat+.035*glow,ring=exp(-pow((r-breath)/(.0075+.003*glow),2.));
 float wave=fract(uTime*.16+vSeed*.31),sonar=exp(-pow((r-.185-.42*wave)/.012,2.))*(1.-wave)*(1.-wave)*.24;
 vec3 c=vHue*(body*1.7+halo*(.62+.34*glow+.10*beat)+wide*(.17+.20*glow)+spike*(.34+.42*glow));
 c+=vHue*(ring*(.42+.58*glow)+sonar)+vec3(1.)*(core*2.1+body*.55);
 c*=live;c+=mix(vHue,vec3(1.),.45)*spark*(exp(-r*7.)*1.7+spike*1.3);
 o=vec4(c*vState.z*smoothstep(1.,.72,r),1.);
}`;
const gateVS=`precision highp float;
in vec2 aCorner;uniform mat4 viewMatrix,projectionMatrix;uniform vec3 uCenter;uniform float uRadius,uTime;out vec2 vQ;
void main(){
 vec4 v=viewMatrix*vec4(uCenter,1.);float a=.34+.05*sin(uTime*.31),b=.12*sin(uTime*.23+1.);
 vec3 p=vec3(aCorner*uRadius,0.);p=vec3(p.x,p.y*cos(a),p.y*sin(a));p=vec3(p.x*cos(b),p.y,p.z+p.x*sin(b));
 v.xyz+=p;gl_Position=projectionMatrix*v;vQ=aCorner;
}`;
// Passagem: o horizonte mostra outro céu e o disco em volta usa os braços da própria galáxia.
const gateFS=`precision highp float;
in vec2 vQ;out vec4 o;uniform sampler2D uMap;uniform float uOpen,uTime;uniform vec3 uHue;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
void main(){
 float r=length(vQ);if(r>1.)discard;
 float R=.40*uOpen+1e-3,a=atan(vQ.y,vQ.x),k=r/R;
 float turn=uTime*.17/(r+.16)+1.15/(r+.22);
 float f1=texture(uMap,rot(turn)*vQ*.36+.5).r,f2=texture(uMap,rot(turn*1.22+2.1)*vQ*.47+.5).g,f3=texture(uMap,rot(turn*.8+4.)*vQ*.27+.5).b;
 float outside=smoothstep(R*.985,R*1.03,r),inside=1.-outside,fade=smoothstep(1.,.55,r);
 float disc=outside*exp(-(r-R)*4.4)*fade;
 vec3 deep=uHue*uHue*uHue*.55,white=vec3(1.,.96,1.);
 vec3 c=disc*(mix(deep,uHue,clamp(f1*1.5,0.,1.))*(.14+1.75*f1*f1*2.2)+uHue*f2*f2*.95+vec3(1.,.52,.80)*f3*1.1);
 float beat=.86+.14*sin(a*3.+uTime*.9)+.10*sin(a*7.-uTime*1.3);
 c+=uHue*exp(-pow((r-R*1.03)/.062,2.))*.52*beat+white*exp(-pow((r-R*1.015)/.0075,2.))*1.25*beat;
 c+=uHue*exp(-abs(r-R)*9.)*.24*fade;
 // Curva suave: o anel clareia sem virar uma mancha branca.
 c=c/(1.+.42*max(c.r,max(c.g,c.b)));
 // Céu do outro lado: estrelas que saem do centro, como em uma aproximação.
 float depth=log(max(k,.015));vec3 sky=mix(vec3(.030,.018,.075),uHue*.20,smoothstep(.35,1.,k))+uHue*.32*exp(-k*k*9.);
 for(int i=0;i<2;i++){
  float n=i==0?26.:44.;vec2 g=vec2((a/6.2831853+.5)*n,depth*n*.16-uTime*(.42+.22*float(i))),id=floor(g),w=fract(g)-.5;id.x=mod(id.x,n);
  vec2 z=h2(id+float(i)*37.);float d=length((w-(z-.5)*.55)*vec2(1.,1.15));
  sky+=mix(white,uHue,z.y*.6)*smoothstep(.11+.10*z.x,0.,d)*step(.60,z.x)*smoothstep(.02,.40,k)*(.35+.65*z.y);
 }
 c+=sky*inside;
 o=vec4(c*smoothstep(0.,.25,uOpen),inside*.96*smoothstep(0.,.3,uOpen));
}`;

export function makeOrbs(specs:readonly OrbSpec[],map:GalaxyMap){
 const corners=[-1,-1,1,-1,1,1,-1,1],n=specs.length,corner=new Float32Array(n*8),index=new Float32Array(n*4),order:number[]=[];
 for(let i=0;i<n;i++){corner.set(corners,i*8);index.fill(i,i*4,i*4+4);order.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);}
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('aCorner',new THREE.BufferAttribute(corner,2));geometry.setAttribute('aIndex',new THREE.BufferAttribute(index,1));geometry.setIndex(order);
 const uniforms={uPos:{value:specs.map(s=>new THREE.Vector3(...s.position))},uHue:{value:specs.map(s=>new THREE.Vector3(...s.color))},uState:{value:specs.map(()=>new THREE.Vector3())},uPixel:{value:new THREE.Vector2()},uSize:{value:120},uTime:{value:0}};
 const material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:orbVS,fragmentShader:orbFS,uniforms,transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=30;

 const quad=new THREE.BufferGeometry();quad.setAttribute('aCorner',new THREE.BufferAttribute(new Float32Array(corners),2));quad.setIndex([0,1,2,0,2,3]);
 const gate={uMap:{value:map.texture},uCenter:{value:new THREE.Vector3(...specs[0]!.position)},uHue:{value:new THREE.Vector3(...specs[0]!.color)},uRadius:{value:.36},uOpen:{value:0},uTime:uniforms.uTime};
 const gateMaterial=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:gateVS,fragmentShader:gateFS,uniforms:gate,transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendEquation:THREE.AddEquation,toneMapped:false,side:THREE.DoubleSide});
 const gateMesh=new THREE.Mesh(quad,gateMaterial);gateMesh.frustumCulled=false;gateMesh.renderOrder=40;
 return{mesh,gateMesh,uniforms,gate,dispose(){geometry.dispose();material.dispose();quad.dispose();gateMaterial.dispose()}};
}

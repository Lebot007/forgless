import * as THREE from 'three';
import {DISK_URL} from './disk.inline';
// A geometrically warped, optically thin galactic disk; no square sprite or black matte.
export function makeDust(loaded:()=>void,failed:()=>void){
 const g=new THREE.PlaneGeometry(2.84,2.84,62,62),v=g.getAttribute('position');
 for(let i=0;i<v.count;i++){const x=v.getX(i),y=v.getY(i),r=Math.hypot(x,y),a=Math.atan2(y,x);v.setXYZ(i,x,.025*r*Math.sin(2*a+.4+3.1*r)+.012*r*Math.sin(3*a-.6)+.015*Math.tanh(3*x)*r,-y);}
 v.needsUpdate=true;const plate=new THREE.TextureLoader().load(DISK_URL,loaded,undefined,failed);plate.colorSpace=THREE.NoColorSpace;plate.anisotropy=2;
 // A single material pass: coherent differential flow, gentle vertical wave,
 // and breathing core. No flickering noise, bloom or multi-sample ray marching.
 const m=new THREE.ShaderMaterial({
  uniforms:{uPlate:{value:plate},uClock:{value:0},uEnergy:{value:1}},side:THREE.DoubleSide,forceSinglePass:true,transparent:true,
  depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false,
  vertexShader:`varying vec2 t;varying float facing;uniform float uClock;
   void main(){t=uv;vec3 p=position;float r=length(p.xz);float a=atan(p.z,p.x+.0001);
   p.y+=.018*smoothstep(.18,1.,r)*sin(4.5*r-2.*a-uClock*.6)*sin(uClock*.38);
   vec4 mv=modelViewMatrix*vec4(p,1.);facing=abs(dot(normalize(normalMatrix*vec3(0.,1.,0.)),normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 t;varying float facing;uniform sampler2D uPlate;uniform float uClock,uEnergy;
   void main(){
    vec2 p=t-.5;float r=length(p)*2.84;
    float flow=.070*sin(uClock*.49)*r*(1.-smoothstep(.53,1.33,r))+.028*sin(uClock*.32+6.2*r)*smoothstep(.10,.71,r);
    float c=cos(flow),s=sin(flow);vec2 p2=mat2(c,-s,s,c)*p;
    vec3 rgb=texture2D(uPlate,p2+.5).rgb;
    float inner=exp(-6.8*r);
    float breath=1.+inner*(.12*sin(uClock*.75)+.022*sin(uClock*1.20));
    float dustGain=1.+.042*(1.-inner)*sin(12.*r-1.1*uClock+4.8*p.x);
    rgb*=breath*dustGain*mix(.92,1.,uEnergy)*mix(.14,.90,smoothstep(.07,.65,facing));
    float a=max(max(rgb.r,rgb.g),rgb.b);if(a<.006)discard;gl_FragColor=vec4(rgb/max(a,.0001),min(1.,a));
   }`
 });
 const mesh=new THREE.Mesh(g,m);mesh.renderOrder=2;return{mesh,plate};
}
export function makeEnvelope(){
 const g=new THREE.SphereGeometry(1.09,60,32);const m=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,vertexShader:'varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 n;varying vec3 p;void main(){float v=clamp(1.-abs(normalize(n).z),0.,1.);float l=.15+.85*smoothstep(-.38,.8,dot(normalize(p),vec3(-.55,.71,.42)));gl_FragColor=vec4(vec3(.46,.48,.77),(.069*pow(v,3.5)+.013*pow(v,1.6))*l);}'});
 const s=new THREE.Mesh(g,m);s.renderOrder=0;return s;
}

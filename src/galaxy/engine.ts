import * as THREE from 'three';
import {loadMap} from './load';
import {makeGas} from './gas';
import {makeCompose} from './compose';
import {makeStars} from './stars';
import {makeCosmos} from './cosmos';
import {makeOrbs,orbSize,type OrbSpec,type OrbState} from './orbs';
import type {Vec3} from '../rig';

/** Tudo o que muda de um quadro para o outro. */
export interface Frame{time:number;wind:number;form:number;veil:number;dim:number;flash:Vec3;glowX:number;glowY:number;orbs:readonly OrbState[];gate:number;slant:number;closeness:number}
// Do mais bonito ao mais leve: pixels desenhados, resolução do volume, passos por raio e estrelas.
const LEVELS=[
 {pixels:2.9e6,ratio:2,gas:.50,steps:15,stars:1},
 {pixels:1.9e6,ratio:1.5,gas:.46,steps:13,stars:.78},
 {pixels:1.25e6,ratio:1.15,gas:.42,steps:11,stars:.55},
 {pixels:.75e6,ratio:.9,gas:.38,steps:9,stars:.38},
] as const;
const STARS=62000;

export type Engine=Awaited<ReturnType<typeof createEngine>>;
export async function createEngine(host:HTMLElement,camera:THREE.PerspectiveCamera,specs:readonly OrbSpec[],onLost:()=>void){
 const canvas=document.createElement('canvas');
 const context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true}) as WebGL2RenderingContext|null;
 if(!context)throw new Error('WebGL2 indisponível');
 const renderer=new THREE.WebGLRenderer({canvas,context,antialias:false});
 renderer.autoClear=false;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
 const half=!!(context.getExtension('EXT_color_buffer_float')||context.getExtension('EXT_color_buffer_half_float'));
 const map=await loadMap(renderer,camera,Math.min(2048,renderer.capabilities.maxTextureSize));
 const gas=makeGas(map,half),compose=makeCompose(gas.target.texture,map,gas.uniforms),stars=makeStars(map.sample,STARS),cosmos=makeCosmos(15000),orbs=makeOrbs(specs,map);
 const scene=new THREE.Scene(),origin=new THREE.Object3D();
 scene.add(compose.mesh,cosmos.points,stars.points,orbs.mesh,orbs.gateMesh);
 await Promise.all([renderer.compileAsync(gas.scene,camera),renderer.compileAsync(scene,camera)]);
 orbs.gateMesh.visible=false;
 let alive=true,level=0,width=1,height=1;
 const lost=(e:Event)=>{e.preventDefault();if(alive){alive=false;onLost();}};
 canvas.addEventListener('webglcontextlost',lost);host.append(canvas);

 function resize(w=width,h=height){
  width=Math.max(1,w);height=Math.max(1,h);const q=LEVELS[level]!;
  const ratio=Math.min(devicePixelRatio||1,q.ratio,Math.sqrt(q.pixels/(width*height)));
  renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);
  gas.resize(width*ratio*q.gas,height*ratio*q.gas);gas.uniforms.uSteps.value=q.steps;
  compose.uniforms.uTexel.value.set(1/gas.target.width,1/gas.target.height);
  stars.points.geometry.setDrawRange(0,Math.round(STARS*q.stars));
  stars.uniforms.uPx.value=ratio;cosmos.uniforms.uPx.value=ratio;
  orbs.uniforms.uPixel.value.set(2/width,2/height);orbs.uniforms.uSize.value=orbSize(width,height);
 }
 // Qualidade automática: baixa um nível se faltar fôlego e volta atrás se isso não ajudar.
 const LIGHTEST=LEVELS.length-1;
 let samples=0,total=0,before=0,calm=0,settled=false,rescued=false,climbed=false,heavy=0,strain=0;
 /** Devolve false quando nem o nível mais leve dá conta; aí a foto da galáxia assume. */
 function pace(ms:number){
  // Aba em segundo plano anda devagar de propósito: não diz nada sobre a máquina.
  if(document.hidden){samples=total=heavy=strain=0;return true}
  if(ms>140){
   // Um tropeço isolado não conta. Uma sequência deles pede o nível mais leve na hora.
   heavy++;strain+=ms;samples=total=0;
   if(level===LIGHTEST)return heavy<3||strain<2500;
   if(heavy<3)return true;
   level=LIGHTEST;before=calm=heavy=strain=0;rescued=true;settled=climbed=false;resize();return true;
  }
  heavy=strain=0;if(settled)return true;
  samples++;total+=ms;if(samples<45)return true;
  const mean=total/samples;samples=total=0;
  if(before){if(mean>before*.88){level--;settled=true;resize();}before=0;return true;}
  if(mean>21&&level<LIGHTEST){if(climbed)settled=true;else before=mean;level++;calm=0;resize();}
  // O aperto passou: volta a subir, um nível por vez.
  else if(rescued&&level>0&&mean<18.5){if(++calm>1){level--;calm=0;climbed=true;resize();}}
  else if(++calm>12)settled=true;
  return true;
 }
 function draw(f:Frame){
  if(!alive)return;
  gas.aim(camera,origin);gas.uniforms.uWind.value=f.wind;gas.uniforms.uForm.value=f.form;
  const u=compose.uniforms;u.uVeil.value=f.veil;u.uDim.value=f.dim;u.uFlash.value.set(...f.flash);u.uGlow.value.set(f.glowX,f.glowY);
  // De perto o gás ocupa a tela toda: menos exposição mantém o contraste, como em uma foto.
  u.uDetail.value=1-.12*f.closeness;u.uExposure.value=.86*(1-.34*f.closeness);u.uBloom.value=.18*(1-.5*f.closeness);u.uVivid.value=1.14+.12*f.closeness;
  stars.uniforms.uWind.value=f.wind;stars.uniforms.uForm.value=f.form;stars.uniforms.uTime.value=f.time;
  stars.uniforms.uGain.value=f.veil*f.dim*(.40+.60*Math.min(1,f.slant/.6))*(1+.15*f.closeness);
  cosmos.uniforms.uTime.value=f.time;cosmos.uniforms.uGain.value=f.veil*(.45+.55*f.dim);
  orbs.uniforms.uTime.value=f.time;for(const [i,s] of f.orbs.entries())orbs.uniforms.uState.value[i]!.set(s.glow,s.born,s.alpha);
  orbs.gateMesh.visible=f.gate>.002;orbs.gate.uOpen.value=f.gate;
  renderer.setRenderTarget(gas.target);renderer.render(gas.scene,camera);
  renderer.setRenderTarget(null);renderer.render(scene,camera);
 }
 return{canvas,draw,resize,pace,get level(){return level},
  dispose(){alive=false;canvas.removeEventListener('webglcontextlost',lost);for(const x of [gas,compose,stars,cosmos,orbs,map])x.dispose();renderer.dispose();canvas.remove();}};
}

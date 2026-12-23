import * as THREE from 'three';

/**
 * Mapa da galáxia visto de cima, com lado 2*EXTENT.
 * R = estrelas jovens, G = poeira, B = regiões de hidrogênio, A = granulação.
 * Volume, detalhe fino e estrelas leem o mesmo mapa, por isso tudo se alinha.
 */
export const EXTENT=1.5;

export const fullscreenVS=`in vec3 position;out vec2 vP;
void main(){vP=position.xy;gl_Position=vec4(position.xy,0.,1.);}`;

export function triangle(){
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
 return g;
}
export function pass(fragmentShader:string,uniforms:Record<string,THREE.IUniform>,extra:Partial<THREE.ShaderMaterialParameters>={}){
 const material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:fullscreenVS,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped:false,...extra});
 const mesh=new THREE.Mesh(triangle(),material);mesh.frustumCulled=false;
 const scene=new THREE.Scene();scene.add(mesh);
 return{scene,mesh,material,dispose(){mesh.geometry.dispose();material.dispose()}};
}

export type Sample=(x:number,z:number)=>readonly [number,number,number];
export interface GalaxyMap{texture:THREE.Texture;sample:Sample}

/** Leitor em JavaScript de uma cópia pequena do mapa, para sortear as estrelas. */
export function sampler(data:Uint8Array|Uint8ClampedArray,N:number):Sample{
 return(x,z)=>{
  const u=Math.min(N-1,Math.max(0,Math.floor((x/EXTENT*.5+.5)*N))),v=Math.min(N-1,Math.max(0,Math.floor((z/EXTENT*.5+.5)*N))),i=(v*N+u)*4;
  const f=(n:number)=>{const a=data[i+n]!/255;return a*a};
  return[f(0),f(1),f(2)];
 };
}

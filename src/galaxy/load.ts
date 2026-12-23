import * as THREE from 'three';
import {pass,sampler,type GalaxyMap} from './map';
import young from '../../assets/galaxia/jovens.webp';
import dust from '../../assets/galaxia/poeira.webp';
import hydrogen from '../../assets/galaxia/hidrogenio.webp';

/** Reúne as três placas em uma textura só e acrescenta a granulação fina. */
const packFS=`precision highp float;
in vec2 vP;out vec4 o;uniform sampler2D uA,uB,uC;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 uv=vP*.5+.5,p=vP*1.5+9.;
 float y=texture(uA,uv).r,d=texture(uB,uv).r,k=texture(uC,uv).r;
 float g=vn(p*61.)*.44+vn(p.yx*127.+3.)*.32+vn(p*263.+7.)*.24;
 o=vec4(y*mix(.90,1.09,g),d*mix(.93,1.06,vn(p*171.+21.)),k,clamp(.16+.62*g+.22*y,0.,1.));
}`;
const copyFS='precision highp float;in vec2 vP;out vec4 o;uniform sampler2D uA;void main(){o=texture(uA,vP*.5+.5);}';

async function plate(url:string){
 const image=new Image();image.src=url;await image.decode();
 const texture=new THREE.Texture(image);
 texture.flipY=false;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true;
 return texture;
}
export async function loadMap(renderer:THREE.WebGLRenderer,camera:THREE.Camera,size:number):Promise<GalaxyMap&{dispose():void}>{
 const plates=await Promise.all([plate(young),plate(dust),plate(hydrogen)]);
 const options={type:THREE.UnsignedByteType,format:THREE.RGBAFormat,depthBuffer:false} as const;
 const target=new THREE.WebGLRenderTarget(size,size,{...options,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,anisotropy:Math.min(4,renderer.capabilities.getMaxAnisotropy())});
 const N=512,small=new THREE.WebGLRenderTarget(N,N,options),data=new Uint8Array(N*N*4);
 const pack=pass(packFS,{uA:{value:plates[0]},uB:{value:plates[1]},uC:{value:plates[2]}}),copy=pass(copyFS,{uA:{value:target.texture}});
 try{
  await renderer.compileAsync(pack.scene,camera);
  renderer.setRenderTarget(target);renderer.render(pack.scene,camera);
  renderer.setRenderTarget(small);renderer.render(copy.scene,camera);renderer.setRenderTarget(null);
  await renderer.readRenderTargetPixelsAsync(small,0,0,N,N,data);
 }finally{renderer.setRenderTarget(null);small.dispose();pack.dispose();copy.dispose();for(const t of plates)t.dispose();}
 return{texture:target.texture,sample:sampler(data,N),dispose(){target.dispose()}};
}

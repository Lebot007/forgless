/**
 * Gera as placas da galáxia em assets/galaxia/. Só é preciso rodar de novo se
 * src/galaxy/bake.ts mudar: node scripts/gerar-galaxia.mjs
 */
import {build} from 'esbuild';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const quality=Number(process.argv[2]??.72),out=process.argv[3]??'assets/galaxia';
const driver=`
import * as THREE from 'three';
import {makeBake} from './src/galaxy/bake';
import {pass} from './src/galaxy/map';
window.gerar=async quality=>{
 const renderer=new THREE.WebGLRenderer({antialias:false}),camera=new THREE.Camera(),bake=makeBake();
 await renderer.compileAsync(bake.scene,camera);
 // Calcula com o dobro da resolução, em blocos, e reduz: bordas mais limpas.
 const big=4096,tiles=8,options={type:THREE.UnsignedByteType,format:THREE.RGBAFormat,depthBuffer:false};
 const target=new THREE.WebGLRenderTarget(big,big,{...options,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
 target.scissorTest=true;target.texture.generateMipmaps=false;renderer.autoClear=false;
 for(let y=0;y<tiles;y++)for(let x=0;x<tiles;x++){
  const s=big/tiles;target.scissor.set(x*s,y*s,s,s);target.texture.generateMipmaps=x===tiles-1&&y===tiles-1;
  renderer.setRenderTarget(target);renderer.render(bake.scene,camera);renderer.getContext().finish();await new Promise(r=>setTimeout(r));
 }
 renderer.setRenderTarget(null);
 const copy=pass('precision highp float;in vec2 vP;out vec4 o;uniform sampler2D t;void main(){o=texture(t,vP*.5+.5);}',{t:{value:target.texture}}),files={};
 for(const [name,channel,size] of [['jovens',0,2048],['poeira',1,2048],['hidrogenio',2,1024]]){
  const small=new THREE.WebGLRenderTarget(size,size,options),raw=new Uint8Array(size*size*4);
  renderer.setRenderTarget(small);renderer.render(copy.scene,camera);renderer.readRenderTargetPixels(small,0,0,size,size,raw);renderer.setRenderTarget(null);small.dispose();
  const image=new ImageData(size,size);for(let i=0;i<raw.length;i+=4){const v=raw[i+channel];image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255;}
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;canvas.getContext('2d').putImageData(image,0,0);
  const blob=await new Promise(r=>canvas.toBlob(r,'image/webp',quality)),bytes=new Uint8Array(await blob.arrayBuffer());
  let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));files[name]=btoa(text);
 }
 return files;
};`;
const bundle=await build({stdin:{contents:driver,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'iife',write:false,target:'es2022'});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();page.on('pageerror',e=>{throw e});
 await page.setContent('<!doctype html><title>placas</title>');await page.addScriptTag({content:bundle.outputFiles[0].text});
 const files=await page.evaluate(q=>window.gerar(q),quality);await fs.mkdir(out,{recursive:true});
 for(const [name,data] of Object.entries(files)){const bytes=Buffer.from(data,'base64');await fs.writeFile(path.join(out,name+'.webp'),bytes);console.log(name+'.webp',(bytes.length/1024).toFixed(0)+' KB');}
}finally{await browser.close();}

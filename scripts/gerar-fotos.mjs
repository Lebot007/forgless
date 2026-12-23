/**
 * Fotografa a galáxia pronta: a imagem usada quando não há WebGL e a capa que
 * aparece ao compartilhar o link. Uso: node scripts/gerar-fotos.mjs
 */
import {build} from 'esbuild';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';

const driver=`
import {PerspectiveCamera} from 'three';
import {createEngine} from './src/galaxy/engine';
import {aim,DEG} from './src/rig';
window.fotografar=async({w,h,dist,roll,cx,type,quality})=>{
 const camera=new PerspectiveCamera(),host=document.createElement('div');document.body.append(host);
 Object.defineProperty(window,'devicePixelRatio',{value:1,configurable:true});
 const engine=await createEngine(host,camera,[0,1,2,3].map(()=>({position:[0,0,0],color:[0,0,0]})),()=>{throw Error('WebGL perdido')});
 engine.resize(w,h);aim(camera,{yaw:0,pitch:40*DEG,roll:roll*DEG,dist,focal:1.54*h,x:0,y:0,z:0,cx:cx*w,cy:h/2,dim:1},w,h);
 engine.draw({time:3,wind:0,form:1,veil:1,dim:1,flash:[0,0,0],glowX:cx*2-1,glowY:0,orbs:[0,1,2,3].map(()=>({glow:0,born:0,alpha:0})),gate:0,slant:.64,closeness:0});
 const blob=await new Promise(r=>engine.canvas.toBlob(r,type,quality)),bytes=new Uint8Array(await blob.arrayBuffer());engine.dispose();host.remove();
 let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);
};`;
const bundle=await build({stdin:{contents:driver,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'iife',write:false,target:'es2022',loader:{'.webp':'dataurl'}});
const font=(await fs.readFile('node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2')).toString('base64');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1200,height:630}});
 await page.setContent('<!doctype html><title>fotos</title>');await page.addScriptTag({content:bundle.outputFiles[0].text});
 const shoot=o=>page.evaluate(o=>window.fotografar(o),o);
 await fs.writeFile('assets/galaxia/foto.webp',Buffer.from(await shoot({w:1400,h:1400,dist:4.529,roll:0,cx:.5,type:'image/webp',quality:.80}),'base64'));
 const cover=await shoot({w:1200,h:630,dist:3.5,roll:-20,cx:.66,type:'image/jpeg',quality:.95});
 await page.setContent('<style>@font-face{font-family:Mona;src:url(data:font/woff2;base64,'+font+');font-weight:200 900;font-stretch:75% 125%}body{margin:0;width:1200px;height:630px;background:#000 url(data:image/jpeg;base64,'+cover+');font-family:Mona;color:#f4f2fb;display:grid;align-content:end}div{padding:0 0 58px 64px;text-shadow:0 0 40px #000,0 0 12px #000}b{display:block;font-size:92px;font-weight:800;font-stretch:125%;letter-spacing:.01em;line-height:1}span{display:block;margin-top:16px;font-size:31px;color:#d5cfe6}</style><div><b>FORGLESS</b><span>Jogos, clipes e cinema da galera</span></div>');
 await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'assets/capa.jpg',type:'jpeg',quality:86});
}finally{await browser.close();}
for(const f of ['assets/galaxia/foto.webp','assets/capa.jpg'])console.log(f,((await fs.stat(f)).size/1024).toFixed(0)+' KB');

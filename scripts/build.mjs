import {build} from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const assets=JSON.parse(await fs.readFile('media/catalogo.json','utf8'));
const source=JSON.parse(await fs.readFile('media/fontes-posteres-pessoais.json','utf8'));
const privateScript=(await fs.readFile('media/posteres-pessoais.js','utf8')).trim();
if(!privateScript.startsWith('window.FORGLESS_POSTERES_PESSOAIS = ')||!privateScript.endsWith(';'))throw Error('Manifesto pessoal inválido.');
const privateArt=JSON.parse(privateScript.slice('window.FORGLESS_POSTERES_PESSOAIS = '.length,-1));
for(const item of assets.filter(x=>x.posterPessoal)){
 const data=privateArt[item.posterPessoal],record=source[item.posterPessoal];
 if(typeof data!=='string'||!data.startsWith('data:image/jpeg;base64,')||createHash('sha256').update(Buffer.from(data.split(',')[1],'base64')).digest('hex')!==record?.sha256)throw Error('Cartaz pessoal ausente ou alterado: '+item.id);
}

const urls=new Map(),f=async(s)=>{if(!/^[-a-z0-9_.]+\.(?:png|jpg|webp)$/i.test(s))throw Error('Nome de textura inválido: '+s);
 if(!urls.has(s)){const raw=await fs.readFile(path.join('media',s));urls.set(s,'data:image/'+(s.endsWith('.webp')?'webp':s.endsWith('.png')?'png':'jpeg')+';base64,'+raw.toString('base64'))}return urls.get(s)};
const catalog=await Promise.all(assets.map(async a=>({...a,art:a.art?await f(a.art):undefined,icon:a.icon?await f(a.icon):undefined})));
const [js,css,template,disk]=await Promise.all([build({entryPoints:['src/app.ts'],bundle:true,format:'iife',platform:'browser',target:'es2020',minify:true,legalComments:'none',define:{__CATALOG__:JSON.stringify(catalog)},write:false}),build({entryPoints:['src/style.css'],bundle:true,minify:true,loader:{'.woff2':'dataurl'},write:false}),fs.readFile('src/page.html','utf8'),fs.readFile('src/galaxy/disk.inline.ts','utf8')]);
const art=disk.match(/"(data:image\/webp;base64,[^"]+)"/)?.[1];if(!art)throw Error('Placa procedural indisponível');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const icons={back:'<path d="M20 12H5m6 6-6-6 6-6"/>',diagonal:'<path d="M6 18 18 6M6 6h12v12"/>',film:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',pause:'<path d="M8 5v14m8-14v14"/>',play:'<path d="m8 5 11 7-11 7z"/>',reset:'<circle cx="12" cy="12" r="6"/><path d="M12 3v4m0 10v4M3 12h4m10 0h4"/>'};
const symbols='<svg style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">'+Object.entries(icons).map(([n,v])=>'<symbol id="ico-'+n+'" viewBox="0 0 24 24">'+v+'</symbol>').join('')+'</svg>';
let seed=5613;function r(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const round=n=>Number(n.toFixed(2));let stars='',paths='';
for(let i=0;i<205;i++){const x=round(r()*1300),y=round(r()*900),z=r();stars+='<circle cx="'+x+'" cy="'+y+'" r="'+round(.36 + z*z*1.18)+'" fill="'+(i%5===1?'#c7adff':'#f3eaff')+'" opacity="'+round(.19+z*.48)+'"/>'}
for(let n=0;n<6;n++){const a=-28+n*8;paths+='<ellipse rx="'+(412-n*11)+'" ry="'+(78+n*24)+'" transform="rotate('+a+')" fill="none" stroke="'+(n===2?'#d1b4fb':'#a983d3')+'" stroke-width=".9" opacity="'+(n===2?.39:.23)+'" '+(n%3===1?'stroke-dasharray="1 7"':'')+'/>'}
const plate='<svg viewBox="0 0 1300 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><filter id="tint-map"><feColorMatrix type="matrix" values=".51 .34 .12 0 0 .24 .51 .19 0 0 .18 .30 .58 0 0 0.24 0.46 0.30 0 0"/></filter><radialGradient id="p-map"><stop stop-color="#fff3ff" stop-opacity=".93"/><stop offset=".17" stop-color="#dfb8fd" stop-opacity=".3"/><stop offset="1" stop-color="#6b4e8e" stop-opacity="0"/></radialGradient></defs>'+stars+'<g transform="translate(650 445)"><g style="mix-blend-mode:screen" transform="rotate(24) scale(1 .63)"><image x="-501" y="-501" width="1002" height="1002" href="'+art+'" filter="url(#tint-map)"/></g>'+paths+'<ellipse rx="99" ry="50" fill="url(#p-map)" transform="rotate(17)"/></g></svg>';
const ports=[['portal','01','Entrar no Forgless',26,40],['clips','02','Clipes da Galera',66,32],['lobby','03','Lobby de Jogos',31,65],['cine','04','Cine Forgless',73,62]];
const directory=ports.map(([id,n,label])=>'<button class="plain" type="button" data-directory="'+id+'">'+label+'</button>').join('');
const portals=ports.map(([id,n,label,x,y])=>'<button class="portal-link" type="button" data-portal="'+id+'" style="--x:'+x+'%;--y:'+y+'%" aria-controls="deck"><span class="star" aria-hidden="true"></span><span class="portal-label"><span class="plate-no" aria-hidden="true">'+n+'</span> '+label+'</span></button>').join('');
const nodes=(kind,group)=>'<div class="route-nodes" data-nodes="'+group+'" aria-label="'+(group==='cine'?'Cartazes do Cine':'Ramos do Lobby')+'">'+assets.filter(x=>x.kind===kind).map((x,i)=>'<button class="route-node" type="button" style="--x:'+(20+i%3*17)+'%;--y:'+(22+Math.floor(i/3)*28)+'%" data-select="'+esc(x.id)+'" aria-pressed="false"><span aria-hidden="true"></span>'+esc(x.title)+'</button>').join('')+'</div>';
const list=(kind)=>assets.filter(x=>x.kind===kind).map(x=>'<button type="button" data-select="'+esc(x.id)+'" aria-pressed="false">'+esc(x.title)+'<span class="plate-no">'+(x.year||'')+'</span></button>').join('');
const njs='<h2>Lobby e Cine</h2><ul>'+assets.map(a=>'<li>'+esc(a.title)+(a.year?' ('+a.year+')':'')+'</li>').join('')+'</ul>';
const epic=catalog.some(a=>a.art&&['rocket','fortnite'].includes(a.id))?'<p lang="en">Portions of the materials used are trademarks and/or copyrighted works of Epic Games, Inc. All rights reserved by Epic. This material is not official and is not endorsed by Epic.</p><p>Política de conteúdo de fãs da Epic: FONTES-E-ARTES.md.</p>':'';
const riot=catalog.some(a=>a.id==='valorant'&&a.art)?'<p lang="en">Forgless was created under Riot Games’ Legal Jibber Jabber policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.</p><p>Política de criações de fãs da Riot: FONTES-E-ARTES.md.</p>':'';
const html=template.replace('/*CSS*/',()=>css.outputFiles[0].text).replace('/*JS*/',()=>js.outputFiles[0].text.replaceAll('</script','<\\/script')).replace('<!--ICONS-->',()=>symbols).replace('<!--MAP_SVG-->',()=>plate).replace('<!--PORTALS-->',()=>portals).replace('<!--DIRECTORY-->',()=>directory).replace('<!--ROUTE_NODES-->',()=>nodes('game','lobby')+nodes('film','cine')).replace('<!--LOBBY_LIST-->',()=>list('game')).replace('<!--CINE_LIST-->',()=>list('film')).replace('<!--NOJS_LIST-->',()=>njs).replace('<!--EPIC_NOTICE-->',()=>epic+riot);
await fs.writeFile('index.html',html);console.log('Forgless index.html:',Buffer.byteLength(html),'bytes;',catalog.filter(a=>a.art||a.posterPessoal).length,'artes oficiais na edição pessoal');


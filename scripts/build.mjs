/** Junta página, estilos, código, fonte e imagens em um único index.html que abre até com dois cliques. */
import {build,transform} from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';

const read=file=>fs.readFile(file,'utf8');
const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const items=JSON.parse(await read('media/catalogo.json'));
const {portals}=await import('data:text/javascript;base64,'+Buffer.from((await transform(await read('src/model.ts'),{loader:'ts'})).code).toString('base64'));

/* Os cartazes precisam ser exatamente os registrados em fontes-posteres-pessoais.json. */
const records=JSON.parse(await read('media/fontes-posteres-pessoais.json')),prefix='window.FORGLESS_POSTERES_PESSOAIS = ',script=(await read('media/posteres-pessoais.js')).trim();
if(!script.startsWith(prefix)||!script.endsWith(';'))throw Error('Manifesto de cartazes inválido.');
const posters=JSON.parse(script.slice(prefix.length,-1));
for(const item of items.filter(x=>x.posterPessoal)){
 const data=posters[item.posterPessoal],record=records[item.posterPessoal],head='data:image/jpeg;base64,';
 if(typeof data!=='string'||!data.startsWith(head)||createHash('sha256').update(Buffer.from(data.slice(head.length),'base64')).digest('hex')!==record?.sha256)throw Error('Cartaz ausente ou alterado: '+item.id);
}

/* Padrão das artes de jogos: WebP em 16:9, com até 960 px de largura. */
async function art(name){
 if(!/^[-a-z0-9_]+\.webp$/i.test(name))throw Error('A arte precisa ser um arquivo WebP: '+name);
 const raw=await fs.readFile(path.join('media',name));
 if(raw.toString('latin1',0,4)!=='RIFF'||raw.toString('latin1',8,12)!=='WEBP')throw Error('Arquivo não é WebP: '+name);
 if(raw.length>140*1024)throw Error('Arte pesada demais ('+Math.round(raw.length/1024)+' KB): '+name);
 return'data:image/webp;base64,'+raw.toString('base64');
}
const catalog=await Promise.all(items.map(async({source,...item})=>({...item,art:item.art?await art(item.art):undefined})));

const [js,css,template,photo]=await Promise.all([
 build({entryPoints:['src/app.ts'],bundle:true,format:'iife',platform:'browser',target:'es2020',minify:true,legalComments:'none',loader:{'.webp':'dataurl'},define:{__CATALOG__:JSON.stringify(catalog)},write:false}),
 build({entryPoints:['src/style.css'],bundle:true,minify:true,loader:{'.woff2':'dataurl'},write:false}),
 read('src/page.html'),fs.readFile('assets/galaxia/foto.webp'),
]);

const paths={
 back:'<path d="M20 12H5m6 6-6-6 6-6"/>',diagonal:'<path d="M7 17 17 7M8 7h9v9"/>',pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="m8 5 11 7-11 7z"/>',
 left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>',up:'<path d="m6 14 6-6 6 6"/>',down:'<path d="m6 10 6 6 6-6"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 reset:'<circle cx="12" cy="12" r="5.5"/><path d="M12 3v3.5m0 11V21M3 12h3.5m11 0H21"/>',orbit:'<ellipse cx="12" cy="12" rx="9.2" ry="4" transform="rotate(-24 12 12)"/><circle cx="12" cy="12" r="1.6"/>',
};
const icons='<svg style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">'+Object.entries(paths).map(([n,d])=>'<symbol id="ico-'+n+'" viewBox="0 0 24 24">'+d+'</symbol>').join('')+'</svg>';
const games=items.filter(x=>x.kind==='game'),films=items.filter(x=>x.kind==='film'),count=(n,one,many)=>n+' '+(n===1?one:many);
const labels={portal:['Entrar no Forgless','Servidor no Discord'],clips:['Clipes da Galera','Vídeos do grupo'],lobby:['Lobby de Jogos',count(games.length,'jogo','jogos')],cine:['Cine Forgless',count(films.length,'título','títulos')]};
const stars=portals.map(p=>'<button class="portal" type="button" data-portal="'+p.id+'" style="--tint:'+p.color+'" aria-controls="deck"><span class="hit" aria-hidden="true"></span><span class="portal-name">'+labels[p.id][0]+'</span><span class="portal-meta">'+labels[p.id][1]+'</span></button>').join('');
const cards=list=>list.map(x=>'<button class="card" type="button" data-select="'+esc(x.id)+'" aria-pressed="false"><span class="card-art"></span><span class="card-name">'+esc(x.title)+'</span></button>').join('');
const rows=list=>list.map(x=>'<button type="button" data-select="'+esc(x.id)+'" aria-pressed="false"><span>'+esc(x.title)+'</span>'+(x.year?'<span>'+x.year+'</span>':'')+'</button>').join('');
const titles='<h2>Lobby de Jogos</h2><ul>'+games.map(x=>'<li>'+esc(x.title)+'</li>').join('')+'</ul><h2>Cine Forgless</h2><ul>'+films.map(x=>'<li>'+esc(x.title)+' ('+x.year+')</li>').join('')+'</ul>';
/* Avisos exigidos pelas políticas de conteúdo de fãs da Epic e da Riot. */
const uses=ids=>games.some(x=>x.art&&ids.includes(x.id));
const notices=(uses(['rocket','fortnite'])?'<p lang="en">Portions of the materials used are trademarks and/or copyrighted works of Epic Games, Inc. All rights reserved by Epic. This material is not official and is not endorsed by Epic.</p>':'')
 +(uses(['valorant'])?'<p lang="en">Forgless was created under Riot Games’ Legal Jibber Jabber policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.</p>':'');

const parts={
 '/*CSS*/':css.outputFiles[0].text,'/*JS*/':js.outputFiles[0].text.replaceAll('</script','<\\/script'),'<!--POSTER-->':'data:image/webp;base64,'+photo.toString('base64'),'<!--ICONS-->':icons,
 '<!--PORTALS-->':stars,'<!--LOBBY_CARDS-->':cards(games),'<!--CINE_CARDS-->':cards(films),'<!--LOBBY_LIST-->':rows(games),'<!--CINE_LIST-->':rows(films),'<!--NOTICES-->':notices,'<!--NOJS_LIST-->':titles,
};
let html=template;
for(const [mark,value] of Object.entries(parts)){if(html.split(mark).length!==2)throw Error('Marcador ausente ou repetido: '+mark);html=html.replace(mark,()=>value);}
await fs.writeFile('index.html',html);
console.log('index.html: '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MB, '+games.length+' jogos e '+films.length+' títulos.');

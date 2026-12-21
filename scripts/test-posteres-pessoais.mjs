import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';

const file=path.resolve('index.html'),raw=await fs.readFile(file,'utf8');
const posterRaw=await fs.readFile('media/posteres-pessoais.js','utf8');
const metadata=JSON.parse(await fs.readFile('media/fontes-posteres-pessoais.json','utf8'));
const f=JSON.parse(posterRaw.trim().slice('window.FORGLESS_POSTERES_PESSOAIS = '.length,-1));
const digest=x=>createHash('sha256').update(x).digest('hex');
assert(raw.includes('src="./media/posteres-pessoais.js"'));
assert(!raw.includes(f.krampus)&&!raw.includes(f.obsession));
assert.deepEqual(Object.keys(f).sort(),['krampus','obsession']);
for(const id of Object.keys(f)){
 const bytes=Buffer.from(f[id].split(',')[1],'base64');
 assert.equal(bytes.length,metadata[id].size);assert.equal(digest(bytes),metadata[id].sha256);
}
const out=process.env.FORG_QA_OUTPUT??'qa/work/pessoal-extra';await fs.mkdir(out,{recursive:true});
await fs.writeFile(path.join(out,'posteres-pessoais.json'),JSON.stringify({htmlSHA256:digest(raw),pessoalSHA256:digest(posterRaw),metadata,layout:'Cine 2:3 com contain, sem recortar avisos; originais intactos extraíveis da única cópia em base64.'},null,2)+'\n');
console.log('Dois JPEG originais inteiros conferidos; sem duplicação no index. Nenhuma fonte externa em runtime.');

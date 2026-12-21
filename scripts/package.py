from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from hashlib import sha256
from PIL import Image,ImageDraw
from shutil import copyfile
import json
root=Path(__file__).resolve().parents[1]
q=root/'qa';work=q/'work'
index=sha256((root/'index.html').read_bytes()).hexdigest()
g=work/'pessoal-geral';v=work/'pessoal-grade';e=work/'pessoal-extra'
read=lambda p:json.loads(p.read_text())
reg=read(g/'geral-10x.json')
grade=read(v/'grade-volume.json')
assert reg['htmlSHA256']==grade['htmlSHA256']==index
posterSHA=sha256((root/'media/posteres-pessoais.js').read_bytes()).hexdigest()
assert reg['pessoalSHA256']==posterSHA==read(e/'posteres-pessoais.json')['pessoalSHA256']
assert reg['additional']['firefox']['passed']
assert len(reg['results'])==10 and all(x['errors']==x['externalRequests']==0 for x in reg['results']) and not reg['failures']
assert sum(x['renderer']=='WebGL2' for x in reg['results'])==8
assert all(sum('assetSHA' in k for k in x['art'])==8 for x in reg['results'])
assert all(x['galaxy'] for x in reg['results'])
assert reg['results'][0]['orbita360Graus']==360
assert set(r['name'] for r in grade['photographic'])=={'frontal','perfil','cima','baixo'}
assert len(grade['viewports'])==6 and sum(k['tested'] for k in grade['viewports'])==324 and not grade['exceptions']
assert all(not q['bad'] for v in grade['viewports'] for q in v['grid'])
for src in [g/'geral-10x.json',v/'grade-volume.json',e/'suplementar.json',e/'posteres-pessoais.json',e/'estado-por-vista.json']:
 assert read(src)['htmlSHA256']==index
 copyfile(src,q/src.name)
copyfile(g/'log.txt',q/'rodadas.log')
copyfile(v/'log.txt',q/'grade.log')
cap=q/'capturas';cap.mkdir(exist_ok=True)
def image_as(source,title,width=1440):
 im=Image.open(source).convert('RGB');im.thumbnail((width,1100),Image.Resampling.LANCZOS);im.save(cap/(title+'.jpg'),quality=93,optimize=True)
for group,name in [(1,'desktop'),(2,'mobile')]:
 for r in ['map','portal','lobby','cine-krampus','cine','clips','lobby-orbita','cine-orbita']:
  image_as(g/(str(group)+'-'+r+'.png'),name+'-'+r)
for group in [390,1440]:
 for r in ['frontal','perfil','cima','baixo']:
  image_as(v/(str(group)+'-galaxia-'+r+'.png'),str(group)+'-galaxia-'+r)
for r in ['cold-js-atrasado','cold-sem-js','reflow-200']:
 image_as(e/(r+'.png'),r)
def contact(width,cols,stem,label,items):
 im=Image.open(items[0][0]);height=round(width*im.height/im.width)
 rows=(len(items)+cols-1)//cols; xgap=14
 dst=Image.new('RGB',(cols*(width+xgap)+xgap,rows*(height+32)+xgap+32),'#140e1a')
 d=ImageDraw.Draw(dst);d.text((xgap,12),label,fill='#f7eef8')
 for k,(p,n) in enumerate(items):
  im=Image.open(p).convert('RGB').resize((width,height),Image.Resampling.LANCZOS)
  x=xgap+(k%cols)*(width+xgap);y=32+xgap+(k//cols)*(height+32)
  dst.paste(im,(x,y));d.text((x,y+height+7),n,fill='#e8d4fa')
 dst.save(root/(stem+'.png'),optimize=True)
contact(423,2,'Forgless 2.0 - Galaxia 3D','Perfil e polos · desktop 1440',[(v/('1440-galaxia-'+r+'.png'),r.title()) for r in ['frontal','perfil','cima','baixo']])
contact(167,3,'Forgless 2.0 - Revisao mobile','Mapa, portais e órbita · 390 px',[(g/('2-'+r+'.png'),r.title()) for r in ['map','portal','lobby','lobby-orbita','cine','clips']])
names=['index.html','README.md','FONTES-E-ARTES.md','clipes.manifesto.js','package.json','package-lock.json','tsconfig.json',
'scripts/build.mjs','scripts/package.py','scripts/test-volume.mjs','scripts/test-geral-2.mjs','scripts/test-cold.mjs','scripts/test-edge.mjs','scripts/test-estado.mjs','scripts/test-posteres-pessoais.mjs','scripts/test-clips.mjs',
'qa/PLANO.md','qa/RELATORIO.md','qa/geral-10x.json','qa/grade-volume.json','qa/suplementar.json','qa/posteres-pessoais.json','qa/estado-por-vista.json','qa/rodadas.log','qa/grade.log']
files={root/x for x in names}
for d in ('src','licencas','media','clipes','qa/capturas'):
 files.update(p for p in (root/d).rglob('*') if p.is_file() and not p.name.startswith('.'))
assert all(p.is_file() for p in files)
assert not any('fixture' in p.name or 'azul-obra' in p.name for p in files)
out=root/'Forgless 2.0 - Edicao pessoal.zip'
with ZipFile(out,'x') as z:
 for p in sorted(files):
  entry=ZipInfo('Forgless/2.0/'+p.relative_to(root).as_posix(),(2026,12,21,0,0,0))
  entry.compress_type=ZIP_DEFLATED;entry.external_attr=0o644<<16;z.writestr(entry,p.read_bytes(),compresslevel=7)
with ZipFile(out) as z:
 assert z.testzip() is None and len(z.namelist())==len(files)
 assert sha256(z.read('Forgless/2.0/index.html')).hexdigest()==index
print(len(files),out.stat().st_size,sha256(out.read_bytes()).hexdigest(),index)

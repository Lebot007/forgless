from pathlib import Path
from PIL import Image,ImageChops
import json,sys,math
src=Path(sys.argv[1]); j=json.loads((src/'projecao.json').read_text()); rows=[]
for r in j['pixels']:
 images={m:Image.open(src/(r['key']+'-'+m+'.png')).convert('RGB') for m in ('normal','hide','bare','bare-hide')}
 def delta(a,b):return ImageChops.difference(a,b).convert('RGB').point(lambda n: 255 if n>3 else 0).convert('L').point(lambda n:255 if n else 0)
 normal=delta(images['normal'],images['hide'])
 raw=delta(images['bare'],images['bare-hide'])
 unmask=delta(images['normal'],images['bare'])
 def amount(im):return im.histogram()[255]
 boxes=[]
 def crop(im,a):
  a=(math.ceil(a['left']+4),math.ceil(a['top']+4),math.floor(a['right']-4),math.floor(a['bottom']-4))
  if a[2]<=a[0] or a[3]<=a[1]:return 0
  return amount(im.crop(a))
 for t in r['boxes']:
  boxes.append(dict(id=t['id'],lineAbovePhoto=crop(normal,t),unmaskedLineAbovePhoto=crop(raw,t),unmaskedOrbitAbovePhoto=crop(unmask,t)))
 rows.append(dict(pose=r['key'],photoPixelsChanged=sum(k['lineAbovePhoto'] for k in boxes),visibleConnectorPixels=amount(normal),pixelsRestoredWhenMaskDisabled=sum(k['unmaskedOrbitAbovePhoto'] for k in boxes),cards=boxes))
assert rows and all(r['photoPixelsChanged']==0 and r['visibleConnectorPixels']>25 for r in rows),rows
assert any(r['pixelsRestoredWhenMaskDisabled']>0 for r in rows),rows
(src/'linhas-pixels.json').write_text(json.dumps(dict(htmlSHA256=j['htmlSHA256'],test='PNG Chromium diferencas RGB >3 com conector ligado/desligado e mascara ligada/desligada; interior da moldura com 4px de guarda',rows=rows),indent=2)+'\n')
for r in rows: print(r['pose'],r['photoPixelsChanged'],r['visibleConnectorPixels'],r['pixelsRestoredWhenMaskDisabled'])


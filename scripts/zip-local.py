"""Empacota a edicao pessoal Forgless 2.0. Use depois de npm run build e da validacao."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
import sys, json, tempfile, os
root=Path(__file__).resolve().parents[1]
if len(sys.argv)!=2: raise SystemExit('Uso: python scripts/zip-local.py CAMINHO-DO-ZIP')
out=Path(sys.argv[1]).resolve()
if out.suffix.lower()!='.zip' or out.is_relative_to(root) or out.exists(): raise SystemExit('Use um novo .zip fora da pasta 2.0.')
dig=lambda b:sha256(b).hexdigest()
proof_file=root/'qa/REVISAO-CLIPES.json'
if not proof_file.is_file(): raise SystemExit('Validacao desta revisao ausente.')
proof=json.loads(proof_file.read_text(encoding='utf-8-sig'))
if not proof.get('passed') or dig((root/'index.html').read_bytes())!=proof['htmlSHA256']: raise SystemExit('Validacao incompleta ou projeto alterado.')
for relative, expected in proof['filesSHA256'].items():
 if dig((root/relative).read_bytes())!=expected: raise SystemExit('Alterado depois da validacao: '+relative)
files={root/p for p in ['index.html','README.md','FONTES-E-ARTES.md','clipes.manifesto.js','clipes.youtube.js','clipes.youtube.css','ABRIR-FORGLESS.cmd','package.json','package-lock.json','tsconfig.json']}
for folder in ('src','media','clipes','licencas','scripts','qa/capturas','qa/hotfix-3d'):
 files.update(p for p in (root/folder).rglob('*') if p.is_file() and not any(n.startswith('.') or n=='__pycache__' for n in p.relative_to(root).parts))
files.update(p for p in (root/'qa').glob('*') if p.is_file() and not p.name.startswith('.'))
files=sorted(files)
if any(p.is_symlink() or not p.resolve().is_relative_to(root) for p in files):raise SystemExit('Arquivo fora da pasta do projeto.')
fd,tmp=tempfile.mkstemp(prefix='.forgless-',suffix='.zip',dir=out.parent);os.close(fd)
try:
 with ZipFile(tmp,'w',compression=ZIP_DEFLATED,compresslevel=8) as z:
  for p in files:z.write(p,'Forgless/2.0/'+p.relative_to(root).as_posix())
 with ZipFile(tmp) as z:
  assert z.testzip() is None and len(z.namelist())==len(files)
  assert all(dig(z.read('Forgless/2.0/'+p.relative_to(root).as_posix()))==dig(p.read_bytes()) for p in files)
 os.replace(tmp,out)
 print(f'{out}: {len(files)} arquivos; sha256={dig(out.read_bytes())}')
finally:
 if Path(tmp).exists():Path(tmp).unlink()

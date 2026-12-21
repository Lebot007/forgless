/* Sem dependências: este servidor atende somente a máquina local. */
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const files = new Set([
  '/index.html', '/clipes.manifesto.js', '/clipes.youtube.js',
  '/clipes.youtube.css', '/media/posteres-pessoais.js',
]);
const mime = Object.freeze({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.ogv': 'video/ogg', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp',
});
const media = /\.(mp4|webm|ogv|jpg|jpeg|png|webp)$/i;
function safeMedia(requestPath) {
  if (!requestPath.startsWith('/clipes/') || requestPath.length > 2500) return null;
  let parts;
  try { parts = requestPath.substring(1).split('/').map(decodeURIComponent); }
  catch { return null; }
  if (parts.some(part => !part || part === '.' || part === '..'
    || /[\/\\:%?#\x00-\x1f]/.test(part) || /[ .]$/.test(part))
    || !media.test(parts.at(-1))) return null;
  return parts.join('/');
}

function byteInterval(range, size) {
  if (!range) return undefined;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || !size) return null;
  const start = match[1] !== '' ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] !== '' && match[2] !== '' ? Math.min(size - 1, Number(match[2])) : size - 1;
  return Number.isSafeInteger(start) && Number.isSafeInteger(end)
    && start < size && start <= end ? { start, end } : null;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const deny = (status) => { res.statusCode = status; res.end(); };
  if (req.headers.host !== '127.0.0.1:' + server.address().port) return deny(421);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return deny(405);
  }
  const raw = (req.url ?? '').split('?', 1)[0];
  const input = raw === '/' ? '/index.html' : raw;
  const relative = files.has(input) ? input.substring(1) : safeMedia(input);
  if (!relative) return deny(404);
  try {
    const filename = await realpath(path.resolve(root, relative));
    const inside = path.relative(root, filename);
    if (!inside || path.isAbsolute(inside) || inside.split(path.sep).includes('..')) return deny(404);
    const file = await stat(filename);
    if (!file.isFile()) return deny(404);
    const ext = path.extname(relative).toLowerCase();
    res.setHeader('Content-Type', mime[ext]);
    res.setHeader('Accept-Ranges', 'bytes');
    const range = byteInterval(req.headers.range, file.size);
    if (range === null) {
      res.setHeader('Content-Range', 'bytes */' + file.size);
      return deny(416);
    }
    if (range) {
      res.statusCode = 206;
      res.setHeader('Content-Range', 'bytes ' + range.start + '-' + range.end + '/' + file.size);
    }
    res.setHeader('Content-Length', range ? range.end - range.start + 1 : file.size);
    if (req.method === 'HEAD') return res.end();
    const stream = createReadStream(filename, range);
    res.on('close', () => stream.destroy());
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  } catch (error) {
    if (!res.headersSent) deny(['EACCES', 'EPERM'].includes(error.code) ? 403 : 404);
    else res.destroy();
  }
});
server.on('error', (error) => {
  console.error('Nao foi possivel iniciar o Forgless local:', error.message);
  process.exitCode = 1;
});
server.listen(0, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log(url);
  console.log('Para encerrar o Forgless, feche esta janela ou pressione Ctrl+C.');
  if (process.argv.includes('--open') && process.platform === 'win32') {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, (error) => {
      if (error) console.log('Abra no navegador o endereco da primeira linha.');
    });
  }
});

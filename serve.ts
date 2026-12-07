// Local-only static server; use any static HTTP server for the released game.
import { createServer } from 'node:http';
import { createReadStream, statSync, realpathSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('./game', import.meta.url)));
const option = process.argv.indexOf('--port');
const candidate = option < 0 ? 8080 : Number(process.argv[option + 1]);
const port = Number.isInteger(candidate) && candidate > 0 && candidate < 65536 ? candidate : 8080;
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
createServer((request, response) => {
  let file: string;
  try {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    file = realpathSync(resolve(root, '.' + (path.endsWith('/') ? path + 'index.html' : path)));
  } catch { response.writeHead(404).end('Not found'); return; }
  if (!file.startsWith(root + sep)) { response.writeHead(403).end('Forbidden'); return; }
  const stat = statSync(file);
  if (!stat.isFile()) { response.writeHead(404).end('Not a file'); return; }
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'content-length': stat.size, 'cache-control': 'no-store' });
  if (request.method === 'HEAD') response.end();
  else createReadStream(file).pipe(response);
}).on('error', error => {
  console.error(`RIMBA CUP: cannot listen on 127.0.0.1:${port}: ${error.message}`);
  process.exitCode = 1;
}).listen(port, '127.0.0.1', () => console.log(`RIMBA CUP: http://localhost:${port}`));

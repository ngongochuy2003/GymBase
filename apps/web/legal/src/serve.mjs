import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Máy chủ tĩnh để xem thử `dist/` ở máy mình; triển khai thật dùng GitHub Pages hoặc nginx. */
const ROOT = fileURLToPath(new URL('../dist/', import.meta.url));
const PORT = Number(process.env.PORT ?? 5190);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8' };

createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const target = normalize(join(ROOT, pathname.endsWith('/') ? `${pathname}index.html` : pathname));
  try {
    if (!target.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) throw new Error('ngoài dist');
    const body = await readFile(target);
    response.writeHead(200, { 'Content-Type': TYPES[extname(target)] ?? 'text/plain' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Không tìm thấy');
  }
}).listen(PORT, () => console.log(`Trang pháp lý: http://localhost:${PORT}/`));

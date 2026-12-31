import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname } from 'node:path';
const root = fileURLToPath(new URL('.', import.meta.url));
const routes = new Map([
  ['/', 'public/index.html'], ['/styles.css', 'public/styles.css'],
  ['/app.mjs', 'public/app.mjs'], ['/views.mjs', 'public/views.mjs'], ['/src/model.mjs', 'src/model.mjs'],
  ['/delivery-view.mjs', 'public/delivery-view.mjs'], ['/src/delivery.mjs', 'src/delivery.mjs'],
  ['/src/weather.mjs', 'src/weather.mjs'], ['/src/icons.mjs', 'src/icons.mjs'],
  ['/favicon.svg', 'public/favicon.svg'],
  ...['barlow-400', 'barlow-500', 'barlow-condensed-800'].map(name => [`/fonts/${name}.woff2`, `public/fonts/${name}.woff2`])
]);
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.mjs':'text/javascript; charset=utf-8', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
export function createApp() {
  return createServer(async (req, res) => {
    let path;
    try { path = new URL(req.url, 'http://localhost').pathname; }
    catch { res.writeHead(400); res.end(); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
    const file = routes.get(path);
    if (!file) { res.writeHead(404); res.end('Página não encontrada'); return; }
    try {
      const body = await readFile(resolve(root, file));
      res.writeHead(200, { 'Content-Type': types[extname(file)] });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch { res.writeHead(500); res.end('Não foi possível carregar a página.'); }
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  createApp().listen(port, '127.0.0.1', () => console.log('Clima Atlas disponível em http://127.0.0.1:' + port));
}

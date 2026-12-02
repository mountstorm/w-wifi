// Local dev server: static files + the /api handlers, Vercel-style. `npm run dev:campus` fakes a campus IP.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  res.status = (c) => ((res.statusCode = c), res);
  res.json = (o) => (res.setHeader('Content-Type', 'application/json'), res.end(JSON.stringify(o)));
  try {
    if (path.startsWith('/api/')) {
      let body = ''; for await (const c of req) body += c;
      req.body = body ? JSON.parse(body) : undefined;
      return (await import(pathToFileURL(join(root, `${normalize(path)}.js`)))).default(req, res);
    }
    const file = join(root, path === '/' ? 'index.html' : normalize(path));
    if (!file.startsWith(root) || /\/(lib|api|test|scripts)\//.test(file) || file.includes('.git')) throw 0;
    res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch (e) { if (e) console.error(e); res.statusCode = 404; res.end('not found'); }
}).listen(8770, () => console.log('http://localhost:8770'));

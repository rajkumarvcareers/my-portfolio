import { once } from 'node:events';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
};

// Loopback preview only. Tests deliberately use an empty environment.
export async function startServer(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, base);
      if (url.origin !== base) return res.writeHead(400).end();
      if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
      if (url.pathname === '/lab') return res.writeHead(301, { Location: '/lab/' }).end();
      const file = resolve('dist', '.' + url.pathname.replace(/\/$/, '/index.html'));
      if (!file.startsWith(resolve('dist') + sep)) return res.writeHead(400).end();
      const bytes = await readFile(file);
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
      res.end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(port, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  return { server, base };
}

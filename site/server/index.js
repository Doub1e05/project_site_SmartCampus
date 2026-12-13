import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi, HttpError } from './api.js';
import { openOneC } from './one-c.js';
import { openStore } from './store.js';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const database = fileURLToPath(new URL('../data/campus.sqlite', import.meta.url));
const media = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

async function jsonBody(request) {
  if (!['POST', 'PATCH', 'DELETE'].includes(request.method)) return {};
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) {
    throw new HttpError(415, 'Ожидается запрос в формате JSON.');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16000) throw new HttpError(413, 'Запрос слишком длинный.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error();
    return value;
  } catch {
    throw new HttpError(400, 'Не удалось прочитать запрос.');
  }
}
function json(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(payload));
}
export function createCampusServer({ filename = database, source = openOneC() } = {}) {
  const store = openStore(filename);
  const metrics = { requests: 0, serverErrors: 0 };
  const api = createApi(store, source, metrics);
  const server = createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'same-origin');
    response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (path.startsWith('/api/')) {
        metrics.requests++;
        const origin = request.headers.origin;
        if (request.method !== 'GET' && origin && new URL(origin).host !== request.headers.host) {
          throw new HttpError(403, 'Запрос отклонён.');
        }
        return json(response, 200, api(request, response, path, await jsonBody(request)));
      }

      if (!['GET', 'HEAD'].includes(request.method)) throw new HttpError(405, 'Метод недоступен.');
      const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
      const mime = media[extname(file)];
      if (!file.startsWith(resolve(root) + sep) || !mime) throw new HttpError(404, 'Страница не найдена.');
      const data = await readFile(file).catch(error => {
        if (['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code)) throw new HttpError(404, 'Страница не найдена.');
        throw error;
      });
      response.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': data.length,
        'Cache-Control': file.includes(sep + 'assets' + sep) ? 'public, max-age=3600' : 'no-cache',
      });
      response.end(request.method === 'HEAD' ? undefined : data);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : error instanceof URIError ? 400 : 500;
      if (status === 500) {
        metrics.serverErrors++;
        console.error(error);
      }
      json(response, status, { error: status === 500 ? 'Сервис временно недоступен.' : status === 400 && error instanceof URIError ? 'Некорректный адрес.' : error.message });
    }
  });
  server.on('close', () => store.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const host = process.env.SMARTCAMPUS_HOST ?? '127.0.0.1';
  const port = Number(process.env.SMARTCAMPUS_PORT ?? 3000);
  createCampusServer().listen(port, host, function () {
    console.log(`SmartCampus · http://${host}:${this.address().port}`);
  });
}

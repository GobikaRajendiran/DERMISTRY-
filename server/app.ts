import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { ZodError } from 'zod';
import { currentUser } from './auth.ts';
import type { Config } from './config.ts';
import type { Db } from './db/index.ts';
import { HttpError, readBody, Router, sendJson, type Ctx } from './http.ts';
import { accountRoutes } from './routes/account.ts';
import { assistantRoutes } from './routes/assistant.ts';
import { catalogRoutes } from './routes/catalog.ts';
import { routineRoutes } from './routes/routine.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

export function createApp(db: Db, config: Config, webRoot = resolve('dist/web')): Server {
  const router = new Router();
  accountRoutes(router); catalogRoutes(router); routineRoutes(router); assistantRoutes(router);
  router.get('/api/health', async () => ({ ok: true }), false);

  async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
    for (const route of router.routes) {
      const match = route.method === req.method && route.pattern.exec(url.pathname);
      if (!match) continue;
      // CSRF defence: changes need a custom header, which other sites cannot send without CORS permission.
      if (req.method !== 'GET' && req.headers['x-requested-with'] !== 'dermistry') throw new HttpError(403, 'Request blocked.');
      const user = await currentUser(db, req);
      if (route.auth && !user) throw new HttpError(401, 'Please sign in.');
      const ctx: Ctx = {
        req, res, db, config, query: url.searchParams, user: user!,
        params: Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])])),
        body: async (schema) => schema.parse(await readBody(req)),
      };
      return sendJson(res, 200, await route.handler(ctx));
    }
    throw new HttpError(404, 'Not found.');
  }

  async function asset(res: ServerResponse, pathname: string) {
    let file = resolve(webRoot, '.' + decodeURIComponent(pathname));
    if (!file.startsWith(webRoot + sep) || !(await stat(file).then((s) => s.isFile(), () => false))) {
      if (extname(pathname)) throw new HttpError(404, 'Not found.');
      file = resolve(webRoot, 'index.html'); // client-side routes
    }
    const data = await readFile(file).catch(() => { throw new HttpError(503, 'Frontend not built yet. Run: npm run build'); });
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  }

  return createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
    res.setHeader('content-security-policy', CSP);
    try {
      const url = new URL(req.url || '/', 'http://local');
      if (url.pathname.startsWith('/api/')) await api(req, res, url);
      else await asset(res, url.pathname);
    } catch (error) {
      if (res.headersSent) return res.end();
      if (error instanceof ZodError) {
        const issue = error.issues[0];
        return sendJson(res, 400, { error: `${issue.path.join('.') || 'Input'}: ${issue.message}` });
      }
      if (error instanceof HttpError) return sendJson(res, error.status, { error: error.message });
      if (error instanceof URIError) return sendJson(res, 400, { error: 'Bad address.' });
      console.error(error);
      sendJson(res, 500, { error: 'Something went wrong. Please try again.' });
    }
  });
}

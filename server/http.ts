import type { IncomingMessage, ServerResponse } from 'node:http';
import type { z } from 'zod';
import type { Config } from './config.ts';
import type { Db } from './db/index.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export interface User { id: string; email: string; name: string; created_at: string }
export interface Ctx {
  req: IncomingMessage;
  res: ServerResponse;
  db: Db;
  config: Config;
  params: Record<string, string>;
  query: URLSearchParams;
  user: User;
  body<T extends z.ZodTypeAny>(schema: T): Promise<z.infer<T>>;
}
type Handler = (ctx: Ctx) => Promise<unknown>;
interface Route { method: string; pattern: RegExp; keys: string[]; handler: Handler; auth: boolean }

export class Router {
  routes: Route[] = [];
  private add(method: string, path: string, handler: Handler, auth = true) {
    const keys: string[] = [];
    const pattern = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    this.routes.push({ method, pattern, keys, handler, auth });
  }
  get(p: string, h: Handler, auth = true) { this.add('GET', p, h, auth); }
  post(p: string, h: Handler, auth = true) { this.add('POST', p, h, auth); }
  put(p: string, h: Handler, auth = true) { this.add('PUT', p, h, auth); }
  delete(p: string, h: Handler, auth = true) { this.add('DELETE', p, h, auth); }
}

export async function readBody(req: IncomingMessage, limit = 100_000): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpError(400, 'Invalid JSON.'); }
}

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

const buckets = new Map<string, { count: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number): void {
  const now = Date.now();
  if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  const bucket = buckets.get(key);
  if (!bucket || bucket.reset < now) { buckets.set(key, { count: 1, reset: now + windowMs }); return; }
  if (++bucket.count > max) throw new HttpError(429, 'Too many requests. Please wait a few minutes.');
}

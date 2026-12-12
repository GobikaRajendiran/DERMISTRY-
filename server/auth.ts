import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Config } from './config.ts';
import type { Db } from './db/index.ts';
import type { User } from './http.ts';

const SESSION_DAYS = 30;
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) =>
  scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key))));
const sha = (value: string) => createHash('sha256').update(value).digest('hex');

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  const actual = await derive(password, Buffer.from(salt, 'hex'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function cookie(config: Config, value: string, maxAge: number): string {
  const secure = config.appUrl.startsWith('https://') ? '; Secure' : '';
  return `sid=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}
const readToken = (req: IncomingMessage) => /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];

export async function createUser(db: Db, email: string, password: string, name: string): Promise<string> {
  const id = randomUUID();
  await db.query('INSERT INTO users (id,email,password_hash,name,created_at) VALUES ($1,$2,$3,$4,$5)',
    [id, email, await hashPassword(password), name, new Date().toISOString()]);
  await db.query('INSERT INTO profiles (user_id) VALUES ($1)', [id]);
  return id;
}
export async function startSession(db: Db, config: Config, res: ServerResponse, userId: string): Promise<void> {
  const token = randomBytes(32).toString('hex');
  const maxAge = SESSION_DAYS * 86400;
  await db.query('DELETE FROM sessions WHERE expires_at < $1', [new Date().toISOString()]);
  await db.query('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES ($1,$2,$3)',
    [sha(token), userId, new Date(Date.now() + maxAge * 1000).toISOString()]);
  res.setHeader('set-cookie', cookie(config, token, maxAge));
}
export async function endSession(db: Db, config: Config, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const token = readToken(req);
  if (token) await db.query('DELETE FROM sessions WHERE token_hash=$1', [sha(token)]);
  res.setHeader('set-cookie', cookie(config, '', 0));
}
export async function currentUser(db: Db, req: IncomingMessage): Promise<User | null> {
  const token = readToken(req);
  if (!token) return null;
  const rows = await db.query<User>(
    `SELECT u.id,u.email,u.name,u.created_at FROM sessions s JOIN users u ON u.id=s.user_id
     WHERE s.token_hash=$1 AND s.expires_at > $2`, [sha(token), new Date().toISOString()]);
  return rows[0] ?? null;
}

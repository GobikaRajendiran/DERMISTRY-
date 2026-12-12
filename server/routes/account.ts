import { z } from 'zod';
import { createUser, endSession, startSession, verifyPassword } from '../auth.ts';
import { HttpError, rateLimit, type Ctx, type Router } from '../http.ts';
import { isTimezone } from '../services/time.ts';
import { isPushEndpoint } from '../services/webpush.ts';
import { clock, list, required, text } from './validators.ts';

const email = z.string().trim().toLowerCase().email().max(200);
const password = z.string().min(10, 'Use at least 10 characters').max(200);

export const toProfile = (r: any) => ({
  skinType: r.skin_type, concerns: JSON.parse(r.concerns), allergies: JSON.parse(r.allergies),
  sensitivities: JSON.parse(r.sensitivities), preferredIngredients: JSON.parse(r.preferred_ingredients),
  avoidedIngredients: JSON.parse(r.avoided_ingredients), budgetMax: r.budget_max, shareWithAi: !!r.share_with_ai,
  timezone: r.timezone, remindersEnabled: !!r.reminders_enabled, routineTime: r.routine_time, checkinTime: r.checkin_time,
});
export const getProfile = async ({ db, user }: Pick<Ctx, 'db' | 'user'>) =>
  toProfile((await db.query('SELECT * FROM profiles WHERE user_id=$1', [user.id]))[0]);

const profileSchema = z.object({
  name: required(80),
  skinType: z.enum(['', 'oily', 'dry', 'combination', 'normal', 'sensitive']),
  concerns: list, allergies: list, sensitivities: list, preferredIngredients: list, avoidedIngredients: list,
  budgetMax: z.number().positive().max(1_000_000).nullable(),
  shareWithAi: z.boolean(),
  timezone: text(60).refine(isTimezone, 'Unknown time zone'),
  remindersEnabled: z.boolean(),
  routineTime: clock, checkinTime: clock,
}).refine((p) => p.routineTime < p.checkinTime, { message: 'The routine reminder must be earlier than the daily check-in.', path: ['checkinTime'] });

// Tables holding a user's own data, used for export and deletion.
const USER_TABLES = ['applications', 'journal', 'shelf', 'messages', 'memories', 'comparisons', 'notifications', 'push_subscriptions'];

export function accountRoutes(r: Router) {
  r.post('/api/auth/register', async (c) => {
    rateLimit(`register:${c.req.socket.remoteAddress}`, 20, 3600_000);
    const body = await c.body(z.object({ email, password, name: required(80), timezone: text(60).optional() }));
    if ((await c.db.query('SELECT 1 AS x FROM users WHERE email=$1', [body.email])).length)
      throw new HttpError(409, 'An account with this email already exists.');
    const id = await createUser(c.db, body.email, body.password, body.name);
    if (body.timezone && isTimezone(body.timezone)) await c.db.query('UPDATE profiles SET timezone=$1 WHERE user_id=$2', [body.timezone, id]);
    await startSession(c.db, c.config, c.res, id);
    return { ok: true };
  }, false);

  r.post('/api/auth/login', async (c) => {
    const body = await c.body(z.object({ email, password: z.string().max(200) }));
    rateLimit(`login:${c.req.socket.remoteAddress}:${body.email}`, 10, 900_000);
    const user = (await c.db.query('SELECT id,password_hash FROM users WHERE email=$1', [body.email]))[0];
    if (!user || !(await verifyPassword(body.password, user.password_hash))) throw new HttpError(401, 'Email or password is incorrect.');
    await startSession(c.db, c.config, c.res, user.id);
    return { ok: true };
  }, false);

  r.post('/api/auth/logout', async (c) => { await endSession(c.db, c.config, c.req, c.res); return { ok: true }; });
  r.get('/api/me', async (c) => ({ user: c.user, profile: await getProfile(c) }));

  r.put('/api/profile', async (c) => {
    const p = await c.body(profileSchema);
    const j = JSON.stringify;
    await c.db.query('UPDATE users SET name=$1 WHERE id=$2', [p.name, c.user.id]);
    await c.db.query(
      `UPDATE profiles SET skin_type=$1,concerns=$2,allergies=$3,sensitivities=$4,preferred_ingredients=$5,avoided_ingredients=$6,
       budget_max=$7,share_with_ai=$8,timezone=$9,reminders_enabled=$10,routine_time=$11,checkin_time=$12 WHERE user_id=$13`,
      [p.skinType, j(p.concerns), j(p.allergies), j(p.sensitivities), j(p.preferredIngredients), j(p.avoidedIngredients),
        p.budgetMax, +p.shareWithAi, p.timezone, +p.remindersEnabled, p.routineTime, p.checkinTime, c.user.id]);
    return { ok: true };
  });

  r.get('/api/notifications', async (c) => ({
    items: await c.db.query('SELECT id,kind,day,message,read FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20', [c.user.id]),
  }));
  r.post('/api/notifications/read', async (c) => { await c.db.query('UPDATE notifications SET read=1 WHERE user_id=$1', [c.user.id]); return { ok: true }; });

  r.get('/api/push/key', async (c) => ({ publicKey: c.config.vapid.publicKey && c.config.vapid.privateKey ? c.config.vapid.publicKey : null }));
  r.post('/api/push/subscribe', async (c) => {
    const s = await c.body(z.object({
      endpoint: z.string().max(1000).refine(isPushEndpoint, 'Unsupported push service'),
      keys: z.object({ p256dh: z.string().regex(/^[\w-]{80,100}$/), auth: z.string().regex(/^[\w-]{16,40}$/) }),
    }));
    await c.db.query(
      `INSERT INTO push_subscriptions (endpoint,user_id,p256dh,auth) VALUES ($1,$2,$3,$4)
       ON CONFLICT (endpoint) DO UPDATE SET user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth`,
      [s.endpoint, c.user.id, s.keys.p256dh, s.keys.auth]);
    return { ok: true };
  });
  r.post('/api/push/unsubscribe', async (c) => {
    await c.db.query('DELETE FROM push_subscriptions WHERE user_id=$1', [c.user.id]);
    return { ok: true };
  });

  r.get('/api/account/export', async (c) => {
    const data: Record<string, unknown> = { exportedAt: new Date().toISOString(), user: c.user, profile: await getProfile(c) };
    for (const table of USER_TABLES.filter((t) => t !== 'push_subscriptions'))
      data[table] = await c.db.query(`SELECT * FROM ${table} WHERE user_id=$1`, [c.user.id]);
    data.priceEntries = await c.db.query('SELECT * FROM listings WHERE owner_id=$1', [c.user.id]);
    c.res.setHeader('content-disposition', 'attachment; filename="dermistry-export.json"');
    return data;
  });

  r.post('/api/account/delete-data', async (c) => {
    for (const table of USER_TABLES) await c.db.query(`DELETE FROM ${table} WHERE user_id=$1`, [c.user.id]);
    await c.db.query('DELETE FROM listings WHERE owner_id=$1', [c.user.id]);
    await c.db.query(
      `UPDATE profiles SET skin_type='',concerns='[]',allergies='[]',sensitivities='[]',preferred_ingredients='[]',
       avoided_ingredients='[]',budget_max=NULL WHERE user_id=$1`, [c.user.id]);
    return { ok: true };
  });

  r.post('/api/account/delete', async (c) => {
    const body = await c.body(z.object({ password: z.string().max(200) }));
    rateLimit(`delete:${c.user.id}`, 5, 900_000);
    const row = (await c.db.query('SELECT password_hash FROM users WHERE id=$1', [c.user.id]))[0];
    if (!(await verifyPassword(body.password, row.password_hash))) throw new HttpError(403, 'Password is incorrect.');
    await c.db.query('DELETE FROM users WHERE id=$1', [c.user.id]); // cascades to all user data
    await endSession(c.db, c.config, c.req, c.res);
    return { ok: true };
  });
}

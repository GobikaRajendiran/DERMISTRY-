import { randomUUID } from 'node:crypto';
import type { Config } from '../config.ts';
import type { Db } from '../db/index.ts';
import { localNow } from './time.ts';
import { sendPush } from './webpush.ts';

async function notify(db: Db, config: Config, userId: string, kind: string, day: string, message: string, push: boolean): Promise<boolean> {
  const inserted = await db.query(
    `INSERT INTO notifications (id,user_id,kind,day,message,created_at) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (user_id,kind,day) DO NOTHING RETURNING id`,
    [randomUUID(), userId, kind, day, message, new Date().toISOString()]);
  if (!inserted.length) return false;
  if (push && config.vapid.publicKey && config.vapid.privateKey) {
    for (const sub of await db.query<any>('SELECT * FROM push_subscriptions WHERE user_id=$1', [userId])) {
      try {
        const status = await sendPush(sub, { title: 'DERMISTRY', body: message, url: '/journey' }, config.vapid);
        if (status === 404 || status === 410) await db.query('DELETE FROM push_subscriptions WHERE endpoint=$1', [sub.endpoint]);
      } catch (error) { console.error('[push]', (error as Error).message); }
    }
  }
  return true;
}

export async function hasEntry(db: Db, userId: string, day: string): Promise<boolean> {
  const a = await db.query('SELECT 1 AS x FROM applications WHERE user_id=$1 AND day=$2 LIMIT 1', [userId, day]);
  if (a.length) return true;
  return (await db.query('SELECT 1 AS x FROM journal WHERE user_id=$1 AND day=$2', [userId, day])).length > 0;
}

/** Runs every minute. Creates reminders and "not logged" notices; never records an application. */
export async function reminderTick(db: Db, config: Config, now = new Date()): Promise<number> {
  let created = 0;
  const users = await db.query<any>('SELECT user_id,timezone,routine_time,checkin_time FROM profiles WHERE reminders_enabled=1');
  for (const u of users) {
    const local = localNow(u.timezone, now);
    if (local.time >= u.routine_time && local.time < u.checkin_time &&
        await notify(db, config, u.user_id, 'routine', local.day, 'Time for your skincare routine. Log each step once you have done it.', true)) created++;
    if (local.time >= u.checkin_time && !(await hasEntry(db, u.user_id, local.day)) &&
        await notify(db, config, u.user_id, 'missed', local.day, 'No check-in today, so the day is marked as not logged. You can still add an entry.', true)) created++;
  }
  return created;
}

import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { HttpError, type Ctx, type Router } from '../http.ts';
import { hasEntry } from '../services/reminders.ts';
import { addDays, dayStatus, localNow } from '../services/time.ts';
import { getProfile } from './account.ts';
import { day, required, text } from './validators.ts';

const optionalDay = day.or(z.literal('')).nullable().transform((v) => v || null);
const shelfSchema = z.object({
  name: required(200), brand: text(100).default(''), purchaseDate: optionalDay.default(null),
  price: z.number().nonnegative().max(1_000_000).nullable().default(null), platform: text(60).default(''),
  startDate: optionalDay.default(null), status: z.enum(['unopened', 'in-use', 'paused', 'finished']).default('unopened'),
  notes: text(2000).default(''), inAm: z.boolean().default(false), inPm: z.boolean().default(false),
});
const toShelf = (r: any) => ({
  id: r.id, name: r.name, brand: r.brand, purchaseDate: r.purchase_date, price: r.price, platform: r.platform,
  startDate: r.start_date, status: r.status, notes: r.notes, inAm: !!r.in_am, inPm: !!r.in_pm,
});
const shelfValues = (s: z.infer<typeof shelfSchema>) =>
  [s.name, s.brand, s.purchaseDate, s.price, s.platform, s.startDate, s.status, s.notes, +s.inAm, +s.inPm];

export async function dayDetail(c: Ctx, date: string) {
  const profile = await getProfile(c);
  const now = localNow(profile.timezone);
  const logs = await c.db.query<any>('SELECT * FROM applications WHERE user_id=$1 AND day=$2', [c.user.id, date]);
  const shelf = (await c.db.query('SELECT * FROM shelf WHERE user_id=$1 ORDER BY created_at', [c.user.id])).map(toShelf);
  const active = shelf.filter((s) => s.status === 'in-use');
  const steps: { shelfId: string; name: string; slot: 'AM' | 'PM'; status: 'applied' | 'skipped' | null }[] = [];
  for (const slot of ['AM', 'PM'] as const) {
    // The current routine applies to today; past days show what was actually recorded.
    if (date === now.day) for (const s of active.filter((x) => (slot === 'AM' ? x.inAm : x.inPm)))
      steps.push({ shelfId: s.id, name: s.name, slot, status: null });
    for (const log of logs.filter((l) => l.slot === slot)) {
      const existing = steps.find((x) => x.shelfId === log.shelf_id && x.slot === slot);
      if (existing) existing.status = log.status;
      else steps.push({ shelfId: log.shelf_id, name: log.product_name, slot, status: log.status });
    }
  }
  const j = (await c.db.query<any>('SELECT * FROM journal WHERE user_id=$1 AND day=$2', [c.user.id, date]))[0];
  return {
    day: date, today: now.day, steps,
    journal: j ? { conditionRating: j.condition_rating, tags: JSON.parse(j.tags), notes: j.notes } : null,
    status: dayStatus(date, await hasEntry(c.db, c.user.id, date), now, profile.checkinTime),
  };
}

export async function timeline(c: Ctx, count: number) {
  const profile = await getProfile(c);
  const now = localNow(profile.timezone);
  const first = localNow(profile.timezone, new Date(c.user.created_at)).day;
  const since = addDays(now.day, -(count - 1));
  const logs = await c.db.query<any>('SELECT day,status FROM applications WHERE user_id=$1 AND day >= $2', [c.user.id, since]);
  const notes = await c.db.query<any>('SELECT day,condition_rating,tags,notes FROM journal WHERE user_id=$1 AND day >= $2', [c.user.id, since]);
  const days = [];
  for (let d = now.day; d >= since; d = addDays(d, -1)) {
    const mine = logs.filter((l) => l.day === d), note = notes.find((n) => n.day === d);
    if (d < first && !mine.length && !note) continue; // before the account existed
    days.push({
      day: d, status: dayStatus(d, !!(mine.length || note), now, profile.checkinTime),
      applied: mine.filter((l) => l.status === 'applied').length, skipped: mine.filter((l) => l.status === 'skipped').length,
      conditionRating: note?.condition_rating ?? null, tags: note ? JSON.parse(note.tags) : [], notes: note?.notes ?? '',
    });
  }
  return days;
}

export function routineRoutes(r: Router) {
  r.get('/api/shelf', async (c) => ({ items: (await c.db.query('SELECT * FROM shelf WHERE user_id=$1 ORDER BY created_at DESC', [c.user.id])).map(toShelf) }));
  r.post('/api/shelf', async (c) => {
    const s = await c.body(shelfSchema);
    const id = randomUUID();
    await c.db.query(
      `INSERT INTO shelf (name,brand,purchase_date,price,platform,start_date,status,notes,in_am,in_pm,id,user_id,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`, [...shelfValues(s), id, c.user.id, new Date().toISOString()]);
    return { id };
  });
  r.put('/api/shelf/:id', async (c) => {
    const s = await c.body(shelfSchema);
    const rows = await c.db.query(
      `UPDATE shelf SET name=$1,brand=$2,purchase_date=$3,price=$4,platform=$5,start_date=$6,status=$7,notes=$8,in_am=$9,in_pm=$10
       WHERE id=$11 AND user_id=$12 RETURNING id`, [...shelfValues(s), c.params.id, c.user.id]);
    if (!rows.length) throw new HttpError(404, 'Product not found on your shelf.');
    return { ok: true };
  });
  r.delete('/api/shelf/:id', async (c) => {
    await c.db.query('DELETE FROM shelf WHERE id=$1 AND user_id=$2', [c.params.id, c.user.id]);
    return { ok: true };
  });

  r.get('/api/journey', async (c) => ({ days: await timeline(c, Math.min(Math.max(Number(c.query.get('days')) || 30, 1), 365)) }));

  const notFuture = async (c: Ctx, date: string) => {
    const parsed = day.safeParse(date);
    if (!parsed.success) throw new HttpError(400, 'Invalid date.');
    if (date > localNow((await getProfile(c)).timezone).day) throw new HttpError(400, 'You cannot log a future day.');
    return date;
  };
  r.get('/api/journey/:day', async (c) => dayDetail(c, await notFuture(c, c.params.day)));

  r.put('/api/journey/:day/step', async (c) => {
    const date = await notFuture(c, c.params.day);
    const b = await c.body(z.object({ shelfId: required(100), slot: z.enum(['AM', 'PM']), status: z.enum(['applied', 'skipped']).nullable() }));
    const item = (await c.db.query<any>('SELECT name FROM shelf WHERE id=$1 AND user_id=$2', [b.shelfId, c.user.id]))[0];
    if (b.status === null) {
      await c.db.query('DELETE FROM applications WHERE user_id=$1 AND day=$2 AND shelf_id=$3 AND slot=$4', [c.user.id, date, b.shelfId, b.slot]);
    } else {
      const previous = (await c.db.query<any>('SELECT product_name FROM applications WHERE user_id=$1 AND day=$2 AND shelf_id=$3 AND slot=$4', [c.user.id, date, b.shelfId, b.slot]))[0];
      const name = item?.name ?? previous?.product_name;
      if (!name) throw new HttpError(404, 'Product not found on your shelf.');
      await c.db.query(
        `INSERT INTO applications (user_id,day,shelf_id,slot,product_name,status,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (user_id,day,shelf_id,slot) DO UPDATE SET status=excluded.status, updated_at=excluded.updated_at`,
        [c.user.id, date, b.shelfId, b.slot, name, b.status, new Date().toISOString()]);
    }
    return dayDetail(c, date);
  });

  r.put('/api/journey/:day/note', async (c) => {
    const date = await notFuture(c, c.params.day);
    const b = await c.body(z.object({ conditionRating: z.number().int().min(1).max(5).nullable(), tags: z.array(required(40)).max(10), notes: text(2000) }));
    if (b.conditionRating === null && !b.tags.length && !b.notes) {
      await c.db.query('DELETE FROM journal WHERE user_id=$1 AND day=$2', [c.user.id, date]);
    } else {
      await c.db.query(
        `INSERT INTO journal (user_id,day,condition_rating,tags,notes,updated_at) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (user_id,day) DO UPDATE SET condition_rating=excluded.condition_rating,tags=excluded.tags,notes=excluded.notes,updated_at=excluded.updated_at`,
        [c.user.id, date, b.conditionRating, JSON.stringify(b.tags), b.notes, new Date().toISOString()]);
    }
    return dayDetail(c, date);
  });

  r.get('/api/dashboard', async (c) => {
    const profile = await getProfile(c);
    const today = localNow(profile.timezone).day;
    const days = await timeline(c, 30);
    let streak = 0;
    for (const d of days) { if (d.status === 'logged') streak++; else if (d.status === 'missed') break; }
    return {
      today: await dayDetail(c, today),
      products: (await c.db.query("SELECT * FROM shelf WHERE user_id=$1 AND status='in-use' ORDER BY created_at DESC", [c.user.id])).map(toShelf),
      progress: { streak, logged: days.filter((d) => d.status === 'logged').length, total: days.filter((d) => d.status !== 'pending').length },
      recent: days.filter((d) => d.status === 'logged').slice(0, 3),
      missed: days.filter((d) => d.status === 'missed').slice(0, 5).map((d) => d.day),
      reminders: { enabled: profile.remindersEnabled, routineTime: profile.routineTime, checkinTime: profile.checkinTime, timezone: profile.timezone },
      conversations: await c.db.query("SELECT id,content,created_at FROM messages WHERE user_id=$1 AND role='user' ORDER BY created_at DESC LIMIT 3", [c.user.id]),
      comparisons: (await c.db.query<any>('SELECT id,title,product_ids FROM comparisons WHERE user_id=$1 ORDER BY created_at DESC LIMIT 3', [c.user.id]))
        .map((x) => ({ id: x.id, title: x.title, productIds: JSON.parse(x.product_ids) })),
      needsProfile: !profile.skinType,
    };
  });
}

import assert from 'node:assert/strict';
import { createECDH, createDecipheriv, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp } from '../server/app.ts';
import { getConfig } from '../server/config.ts';
import { migrate, openDb, type Db } from '../server/db/index.ts';
import { importFeed } from '../server/services/feeds.ts';
import { seedDemo } from '../server/services/products.ts';
import { reminderTick } from '../server/services/reminders.ts';
import { dayStatus, localNow } from '../server/services/time.ts';
import { encryptPayload, generateVapidKeys, isPushEndpoint, vapidHeader } from '../server/services/webpush.ts';

const config = { ...getConfig(), databaseUrl: process.env.TEST_DATABASE_URL || '', sqlitePath: ':memory:', llm: { provider: '' as const, apiKey: '', model: '', baseUrl: '' }, vapid: { publicKey: '', privateKey: '', subject: '' } };
let db: Db, base: string, server: ReturnType<typeof createApp>;

before(async () => {
  db = await openDb(config);
  await migrate(db);
  if (db.kind === 'postgres') await db.query('DELETE FROM users');
  await seedDemo(db);
  server = createApp(db, config);
  await new Promise<void>((done) => server.listen(0, done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { server.close(); await db.close(); });

function client() {
  let cookie = '';
  return async (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) => {
    const res = await fetch(base + '/api' + path, {
      method, headers: { 'x-requested-with': 'dermistry', 'content-type': 'application/json', cookie, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json() as any };
  };
}
const alice = client(), bob = client();
const profile = { name: 'Alice', skinType: 'oily', concerns: ['acne'], allergies: ['fragrance'], sensitivities: [], preferredIngredients: [], avoidedIngredients: [], budgetMax: 1000, shareWithAi: true, timezone: 'Asia/Kolkata', remindersEnabled: true, routineTime: '08:00', checkinTime: '22:00' };
const shelfItem = { name: 'Night serum', status: 'in-use', inPm: true };
let shelfId = '', today = '';

test('authentication: register, reject weak or duplicate, login, default reminders', async () => {
  assert.equal((await alice('/me')).status, 401);
  assert.equal((await alice('/auth/register', 'POST', { name: 'A', email: 'a@example.com', password: 'short' })).status, 400);
  assert.equal((await alice('/auth/register', 'POST', { name: 'Alice', email: 'a@example.com', password: 'correct-horse-1' })).status, 200);
  assert.equal((await client()('/auth/register', 'POST', { name: 'X', email: 'A@example.com', password: 'correct-horse-1' })).status, 409);
  assert.equal((await client()('/auth/login', 'POST', { email: 'a@example.com', password: 'wrong' })).status, 401);
  assert.equal((await client()('/auth/login', 'POST', { email: 'a@example.com', password: 'correct-horse-1' })).status, 200);
  await bob('/auth/register', 'POST', { name: 'Bob', email: 'b@example.com', password: 'correct-horse-2' });
  const { profile: p } = (await alice('/me')).body;
  assert.deepEqual([p.routineTime, p.checkinTime, p.remindersEnabled], ['08:00', '22:00', true]);
});

test('requests without the CSRF header are blocked', async () => {
  assert.equal((await alice('/shelf', 'POST', shelfItem, { 'x-requested-with': '' })).status, 403);
});

test('profile validation', async () => {
  assert.equal((await alice('/profile', 'PUT', { ...profile, checkinTime: '07:00' })).status, 400);
  assert.equal((await alice('/profile', 'PUT', { ...profile, timezone: 'Mars/Base' })).status, 400);
  assert.equal((await alice('/profile', 'PUT', profile)).status, 200);
});

test('ingredients search and detail', async () => {
  assert.ok((await alice('/ingredients?q=bha')).body.items.some((i: any) => i.slug === 'salicylic-acid'));
  assert.equal((await alice('/ingredients/niacinamide')).body.item.name, 'Niacinamide');
  assert.equal((await alice('/ingredients/unobtainium')).status, 404);
});

test('finder excludes allergens, including under alternative names', async () => {
  const { body } = await alice('/products/find', 'POST', {});
  assert.ok(body.excluded >= 1); // the gel moisturiser lists "Parfum"
  assert.ok(!body.matches.some((m: any) => m.product.id === 'demo-gel'));
  assert.ok(body.matches.every((m: any) => m.product.isMock && m.priceSource === 'mock'));
});

test('comparison shows no data instead of inventing it; user prices are private', async () => {
  const first = (await alice('/compare?ids=demo-bha')).body.products[0];
  assert.equal(first.platforms.length, 7);
  const myntra = first.platforms.find((p: any) => p.platform === 'myntra');
  assert.equal(myntra.listings.length, 0);
  assert.equal((await alice('/products/demo-bha/prices', 'POST', { platform: 'myntra', price: 500, url: 'javascript:alert(1)' })).status, 400);
  assert.equal((await alice('/products/demo-bha/prices', 'POST', { platform: 'myntra', price: 500, mrp: 600 })).status, 200);
  const count = async (who: typeof alice) => (await who('/compare?ids=demo-bha')).body.products[0].platforms.find((p: any) => p.platform === 'myntra').listings;
  assert.equal((await count(alice))[0].source, 'user');
  assert.equal((await count(alice))[0].discountPercent, 17);
  assert.equal((await count(bob)).length, 0);
});

test('authorised feed import is validated and shown with its timestamp', async () => {
  await assert.rejects(importFeed(db, 'purplle', { items: [{ productId: 'x' }] }));
  const updatedAt = '2026-01-02T03:04:05Z';
  const item = { productId: 'demo-bha', name: 'Sample Clarifying BHA Serum', brand: 'Demo Lab (mock)', price: 520, rating: 4.2, reviewCount: 10, updatedAt };
  await importFeed(db, 'purplle', { items: [item] });
  await importFeed(db, 'purplle', { items: [item] });
  const listings = (await alice('/compare?ids=demo-bha')).body.products[0].platforms.find((p: any) => p.platform === 'purplle').listings;
  assert.equal(listings.length, 1);
  assert.deepEqual([listings[0].updatedAt, listings[0].source], [updatedAt, 'feed']);
});

test('shelf add, edit, remove; other users cannot touch it', async () => {
  shelfId = (await alice('/shelf', 'POST', shelfItem)).body.id;
  assert.equal((await bob(`/shelf/${shelfId}`, 'PUT', shelfItem)).status, 404);
  await bob(`/shelf/${shelfId}`, 'DELETE');
  assert.equal((await alice(`/shelf/${shelfId}`, 'PUT', { ...shelfItem, notes: 'edited', price: 450 })).status, 200);
  assert.equal((await alice('/shelf')).body.items[0].notes, 'edited');
  assert.equal((await alice('/shelf', 'POST', { name: 'x', startDate: '2026-02-30' })).status, 400);
});

test('journey never assumes a product was applied', async () => {
  today = localNow('Asia/Kolkata').day;
  let detail = (await alice(`/journey/${today}`)).body;
  assert.equal(detail.steps[0].status, null);
  detail = (await alice(`/journey/${today}/step`, 'PUT', { shelfId, slot: 'PM', status: 'skipped' })).body;
  assert.deepEqual([detail.steps[0].status, detail.status], ['skipped', 'logged']);
  detail = (await alice(`/journey/${today}/step`, 'PUT', { shelfId, slot: 'PM', status: null })).body;
  assert.equal(detail.steps[0].status, null);
  await alice(`/journey/${today}/step`, 'PUT', { shelfId, slot: 'PM', status: 'applied' });
  assert.equal((await alice('/journey/2099-01-01/note', 'PUT', { conditionRating: 3, tags: [], notes: '' })).status, 400);
  await alice(`/journey/${today}/note`, 'PUT', { conditionRating: 4, tags: ['calm'], notes: 'Fine' });
  const dash = (await alice('/dashboard')).body;
  assert.equal(dash.progress.streak, 1);
  assert.equal(dash.recent[0].applied, 1);
});

test('history is kept after a product is removed from the shelf', async () => {
  await alice(`/shelf/${shelfId}`, 'DELETE');
  assert.equal((await alice(`/journey/${today}`)).body.steps[0].name, 'Night serum');
});

test('day status follows the 10 PM cutoff', () => {
  const now = { day: '2026-03-10', time: '21:59' };
  assert.equal(dayStatus('2026-03-10', false, now, '22:00'), 'pending');
  assert.equal(dayStatus('2026-03-10', false, { ...now, time: '22:00' }, '22:00'), 'missed');
  assert.equal(dayStatus('2026-03-09', false, now, '22:00'), 'missed');
  assert.equal(dayStatus('2026-03-09', true, now, '22:00'), 'logged');
});

test('scheduler sends each reminder once and records no applications', async () => {
  const bobId = (await bob('/me')).body.user.id;
  const at = (utc: string) => reminderTick(db, config, new Date(`2030-05-05T${utc}Z`));
  const mine = () => db.query('SELECT kind FROM notifications WHERE user_id=$1 AND day=$2 ORDER BY kind', [bobId, '2030-05-05']);
  await at('02:00:00'); // 07:30 in India
  assert.equal((await mine()).length, 0);
  await at('02:30:00'); // 08:00
  await at('02:31:00');
  assert.deepEqual((await mine()).map((r) => r.kind), ['routine']);
  await at('16:30:00'); // 22:00
  await at('16:31:00');
  assert.deepEqual((await mine()).map((r) => r.kind), ['missed', 'routine']);
  assert.equal((await db.query('SELECT 1 AS x FROM applications WHERE user_id=$1', [bobId])).length, 0);
});

test('assistant: follow-up questions, grounded answers, safety, approved memory only', async () => {
  const ask = async (message: string) => (await bob('/assistant', 'POST', { message })).body;
  assert.match((await ask('Suggest a routine')).reply, /little more/);
  assert.match((await ask('oily skin with acne')).reply, /starting routine for oily skin/);
  assert.match((await ask('Can I use retinol with glycolic acid?')).reply, /be careful with/);
  assert.equal((await ask('My throat is swelling after a cream')).mode, 'safety');
  const res = await ask('I have sensitive skin.');
  assert.deepEqual(res.suggestions, ['I have sensitive skin']);
  assert.equal((await bob('/assistant')).body.memories.length, 0);
  await bob('/memories', 'POST', { content: res.suggestions[0] });
  assert.equal((await bob('/assistant')).body.memories.length, 1);
});

test('allergies stated in chat are respected in suggestions', async () => {
  const carol = client();
  await carol('/auth/register', 'POST', { name: 'Carol', email: 'c@example.com', password: 'correct-horse-3' });
  const { body } = await carol('/assistant', 'POST', { message: 'I am allergic to niacinamide. Suggest a routine for oily skin with acne' });
  assert.ok(!/• Niacinamide|Niacinamide Serum|BHA Serum/.test(body.reply), body.reply);
});

test('comparisons can be saved and are private', async () => {
  await alice('/comparisons', 'POST', { title: 'Serums', productIds: ['demo-bha', 'demo-niacin'] });
  assert.equal((await alice('/comparisons')).body.items.length, 1);
  assert.equal((await bob('/comparisons')).body.items.length, 0);
});

test('export, delete data and delete account', async () => {
  const data = (await alice('/account/export')).body;
  assert.ok(data.journal.length && data.applications.length && data.priceEntries.length);
  assert.ok(!JSON.stringify(data).includes('password'));
  await alice('/account/delete-data', 'POST');
  assert.equal((await alice('/account/export')).body.journal.length, 0);
  assert.equal((await alice('/account/delete', 'POST', { password: 'nope' })).status, 403);
  assert.equal((await alice('/account/delete', 'POST', { password: 'correct-horse-1' })).status, 200);
  assert.equal((await alice('/me')).status, 401);
});

test('web push: payload decrypts, VAPID signature verifies, unknown hosts rejected', () => {
  const browser = createECDH('prime256v1'); browser.generateKeys();
  const auth = randomBytes(16);
  const body = encryptPayload('hello', browser.getPublicKey().toString('base64url'), auth.toString('base64url'));
  const salt = body.subarray(0, 16), serverKey = body.subarray(21, 86), cipherText = body.subarray(86);
  const ikm = Buffer.from(hkdfSync('sha256', browser.computeSecret(serverKey), auth, Buffer.concat([Buffer.from('WebPush: info\0'), browser.getPublicKey(), serverKey]), 32));
  const key = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
  const d = createDecipheriv('aes-128-gcm', key, nonce);
  d.setAuthTag(cipherText.subarray(-16));
  const plain = Buffer.concat([d.update(cipherText.subarray(0, -16)), d.final()]);
  assert.equal(plain.subarray(0, -1).toString(), 'hello');

  const keys = { ...generateVapidKeys(), subject: 'mailto:a@example.com' };
  const [, jwt] = /t=([^,]+)/.exec(vapidHeader('https://fcm.googleapis.com/x', keys))!;
  const [h, p, s] = jwt.split('.');
  const pub = Buffer.from(keys.publicKey, 'base64url');
  const publicKey = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') } });
  assert.ok(verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
  assert.ok(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(!isPushEndpoint('https://localhost/x') && !isPushEndpoint('http://fcm.googleapis.com/x'));
});

test('static files cannot be read outside the web root', async () => {
  const res = await fetch(`${base}/..%2f..%2fpackage.json`);
  assert.ok(!(await res.text()).includes('"dependencies"'));
});

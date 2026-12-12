import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { findIngredient, INGREDIENTS } from '../data/ingredients.ts';
import { HttpError, type Router } from '../http.ts';
import { configuredFeeds, searchLink } from '../services/feeds.ts';
import { containsTerm, findProducts, PLATFORMS, toListing, toProduct } from '../services/products.ts';
import { getProfile } from './account.ts';
import { list, required, text } from './validators.ts';

const httpsUrl = z.string().url().max(2000).refine((u) => u.startsWith('https://'), 'Use a link starting with https://');

export function catalogRoutes(r: Router) {
  r.get('/api/ingredients', async (c) => {
    const q = (c.query.get('q') || '').toLowerCase().slice(0, 80);
    const concern = c.query.get('concern') || '';
    return {
      items: INGREDIENTS.filter((i) => (!q || [i.name, ...i.aliases, i.purpose, ...i.concerns].join(' ').toLowerCase().includes(q)) &&
        (!concern || i.concerns.includes(concern))),
    };
  });
  r.get('/api/ingredients/:slug', async (c) => {
    const item = findIngredient(c.params.slug);
    if (!item) throw new HttpError(404, 'Ingredient not found.');
    const products = (await c.db.query('SELECT * FROM products')).map(toProduct)
      .filter((p) => containsTerm(p.ingredients, item.slug)).map((p) => ({ id: p.id, name: p.name, isMock: p.isMock }));
    return { item, products };
  });

  r.post('/api/products/find', async (c) => {
    const f = await c.body(z.object({
      q: text(80).optional(), category: text(40).optional(),
      skinType: text(20).optional(), concerns: list.default([]), include: list.default([]), exclude: list.default([]),
      budget: z.number().positive().nullable().optional(), useProfile: z.boolean().default(true),
    }));
    const profile = await getProfile(c);
    const shelf = await c.db.query<{ name: string }>('SELECT name FROM shelf WHERE user_id=$1', [c.user.id]);
    // Allergies are always applied, whether or not the rest of the profile is used.
    const exclude = [...f.exclude, ...profile.allergies, ...profile.sensitivities, ...(f.useProfile ? profile.avoidedIngredients : [])];
    return findProducts(c.db, c.user.id, {
      q: f.q, category: f.category, shelfNames: shelf.map((s) => s.name), exclude,
      skinType: f.skinType || (f.useProfile ? profile.skinType : ''),
      concerns: f.concerns.length ? f.concerns : f.useProfile ? profile.concerns : [],
      include: f.include.length ? f.include : f.useProfile ? profile.preferredIngredients : [],
      budget: f.budget ?? (f.useProfile ? profile.budgetMax : null),
    });
  });

  r.get('/api/products', async (c) => ({ items: (await c.db.query('SELECT * FROM products ORDER BY name')).map(toProduct) }));

  r.get('/api/products/:id', async (c) => {
    const row = (await c.db.query('SELECT * FROM products WHERE id=$1', [c.params.id]))[0];
    if (!row) throw new HttpError(404, 'Product not found.');
    const product = toProduct(row);
    const listings = (await c.db.query('SELECT * FROM listings WHERE product_id=$1 AND (owner_id IS NULL OR owner_id=$2)', [product.id, c.user.id])).map(toListing);
    const profile = await getProfile(c);
    const allergens = [...profile.allergies, ...profile.sensitivities].filter((a) => containsTerm(product.ingredients, a));
    return { product, listings, allergens };
  });

  r.get('/api/compare', async (c) => {
    const ids = [...new Set((c.query.get('ids') || '').split(',').filter(Boolean))].slice(0, 3);
    const profile = await getProfile(c);
    const products = [];
    for (const id of ids) {
      const row = (await c.db.query('SELECT * FROM products WHERE id=$1', [id]))[0];
      if (!row) continue;
      const product = toProduct(row);
      const listings = (await c.db.query('SELECT * FROM listings WHERE product_id=$1 AND (owner_id IS NULL OR owner_id=$2)', [id, c.user.id])).map(toListing);
      products.push({
        product,
        allergens: [...profile.allergies, ...profile.sensitivities].filter((a) => containsTerm(product.ingredients, a)),
        platforms: PLATFORMS.map((platform) => ({
          platform,
          listings: listings.filter((l) => l.platform === platform),
          searchUrl: searchLink(platform, `${product.isMock ? '' : product.brand} ${product.name}`.trim()),
        })),
      });
    }
    return { products, liveFeeds: configuredFeeds() };
  });

  // Products and prices a user records themselves. Always labelled as unverified and private for prices.
  r.post('/api/products', async (c) => {
    const p = await c.body(z.object({ name: required(200), brand: required(100), category: required(40), size: text(40).default(''), ingredients: z.array(required(100)).max(200).default([]) }));
    const id = randomUUID();
    await c.db.query(
      `INSERT INTO products (id,name,brand,category,ingredients,size,source,is_mock) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, p.name, p.brand, p.category, JSON.stringify(p.ingredients), p.size || null, 'Added by a user (unverified)', 0]);
    return { id };
  });

  r.post('/api/products/:id/prices', async (c) => {
    const p = await c.body(z.object({
      platform: z.enum(PLATFORMS), price: z.number().positive().max(1_000_000),
      mrp: z.number().positive().max(1_000_000).nullable().default(null), coupon: text(200).default(''), url: httpsUrl.or(z.literal('')).default(''),
    }));
    if (!(await c.db.query('SELECT 1 AS x FROM products WHERE id=$1', [c.params.id])).length) throw new HttpError(404, 'Product not found.');
    await c.db.query(
      `INSERT INTO listings (id,product_id,owner_id,platform,price,mrp,coupon,url,source,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [randomUUID(), c.params.id, c.user.id, p.platform, p.price, p.mrp, p.coupon || null, p.url || null, 'user', new Date().toISOString()]);
    return { ok: true };
  });
  r.delete('/api/prices/:id', async (c) => {
    await c.db.query('DELETE FROM listings WHERE id=$1 AND owner_id=$2', [c.params.id, c.user.id]);
    return { ok: true };
  });

  r.get('/api/comparisons', async (c) => ({
    items: (await c.db.query('SELECT * FROM comparisons WHERE user_id=$1 ORDER BY created_at DESC', [c.user.id]))
      .map((x: any) => ({ id: x.id, title: x.title, productIds: JSON.parse(x.product_ids), createdAt: x.created_at })),
  }));
  r.post('/api/comparisons', async (c) => {
    const b = await c.body(z.object({ title: required(200), productIds: z.array(required(100)).min(1).max(3) }));
    await c.db.query('INSERT INTO comparisons (id,user_id,title,product_ids,created_at) VALUES ($1,$2,$3,$4,$5)',
      [randomUUID(), c.user.id, b.title, JSON.stringify(b.productIds), new Date().toISOString()]);
    return { ok: true };
  });
  r.delete('/api/comparisons/:id', async (c) => {
    await c.db.query('DELETE FROM comparisons WHERE id=$1 AND user_id=$2', [c.params.id, c.user.id]);
    return { ok: true };
  });
}

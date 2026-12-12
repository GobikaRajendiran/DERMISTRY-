import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Db } from '../db/index.ts';
import { PLATFORMS, type Platform } from './products.ts';

const httpsUrl = z.string().url().max(2000).refine((u) => u.startsWith('https://'), 'Links must start with https://');
export const feedSchema = z.object({
  items: z.array(z.object({
    productId: z.string().min(1).max(100),
    name: z.string().min(1).max(200),
    brand: z.string().min(1).max(100),
    category: z.string().max(50).default('other'),
    ingredients: z.array(z.string().max(100)).max(200).default([]),
    size: z.string().max(40).nullish(),
    benefits: z.string().max(1000).nullish(),
    limitations: z.string().max(1000).nullish(),
    skinTypes: z.array(z.string().max(30)).default([]),
    concerns: z.array(z.string().max(40)).default([]),
    price: z.number().nonnegative().nullish(),
    mrp: z.number().nonnegative().nullish(),
    coupon: z.string().max(200).nullish(),
    rating: z.number().min(0).max(5).nullish(),
    reviewCount: z.number().int().nonnegative().nullish(),
    availability: z.string().max(100).nullish(),
    shipping: z.string().max(300).nullish(),
    verifiedReviews: z.array(z.object({ text: z.string().max(2000), rating: z.number().min(0).max(5).optional() })).max(20).default([]),
    url: httpsUrl.nullish(),
    updatedAt: z.string().datetime({ offset: true }),
  })).max(5000),
});
export type Feed = z.infer<typeof feedSchema>;

/** Load a feed you are authorised to use. Products with the same productId are matched across platforms. */
export async function importFeed(db: Db, platform: Platform, input: unknown): Promise<number> {
  const feed = feedSchema.parse(input);
  for (const i of feed.items) {
    await db.query(
      `INSERT INTO products (id,name,brand,category,ingredients,size,benefits,limitations,skin_types,concerns,source,is_mock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (id) DO UPDATE SET name=excluded.name, brand=excluded.brand, category=excluded.category,
       ingredients=CASE WHEN excluded.ingredients='[]' THEN products.ingredients ELSE excluded.ingredients END`,
      [i.productId, i.name, i.brand, i.category, JSON.stringify(i.ingredients), i.size ?? null, i.benefits ?? null,
        i.limitations ?? null, JSON.stringify(i.skinTypes), JSON.stringify(i.concerns), `${platform} feed`, 0]);
    const id = createHash('sha256').update(`${platform}:${i.productId}`).digest('hex').slice(0, 32);
    await db.query('DELETE FROM listings WHERE id=$1', [id]);
    await db.query(
      `INSERT INTO listings (id,product_id,platform,price,mrp,coupon,rating,review_count,availability,shipping,reviews,url,source,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [id, i.productId, platform, i.price ?? null, i.mrp ?? null, i.coupon ?? null, i.rating ?? null, i.reviewCount ?? null,
        i.availability ?? null, i.shipping ?? null, JSON.stringify(i.verifiedReviews), i.url ?? null, 'feed', i.updatedAt]);
  }
  return feed.items.length;
}

export const configuredFeeds = () => PLATFORMS.filter((p) => process.env[`FEED_URL_${p.toUpperCase()}`]);

export async function refreshFeeds(db: Db): Promise<void> {
  for (const platform of configuredFeeds()) {
    const key = platform.toUpperCase();
    try {
      const token = process.env[`FEED_TOKEN_${key}`];
      const res = await fetch(process.env[`FEED_URL_${key}`]!, {
        headers: token ? { authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      console.log(`[feeds] ${platform}: imported ${await importFeed(db, platform, await res.json())} items`);
    } catch (error) {
      console.error(`[feeds] ${platform} failed:`, (error as Error).message);
    }
  }
}

/** Search pages only; these are not price data. */
export function searchLink(platform: Platform, query: string): string {
  const q = encodeURIComponent(query);
  const links: Record<Platform, string> = {
    nykaa: `https://www.nykaa.com/search/result/?q=${q}`,
    amazon: `https://www.amazon.in/s?k=${q}`,
    flipkart: `https://www.flipkart.com/search?q=${q}`,
    myntra: `https://www.myntra.com/${q}?rawQuery=${q}`,
    purplle: `https://www.purplle.com/search?q=${q}`,
    smytten: 'https://smytten.com/',
    brand: `https://www.google.com/search?q=${q}+official+site`,
  };
  return links[platform];
}

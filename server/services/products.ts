import type { Db } from '../db/index.ts';
import { findIngredient } from '../data/ingredients.ts';
import { DEMO_BRAND, DEMO_PRODUCTS } from '../data/sample-products.ts';

export const PLATFORMS = ['nykaa', 'amazon', 'flipkart', 'myntra', 'purplle', 'smytten', 'brand'] as const;
export type Platform = (typeof PLATFORMS)[number];

export interface Product {
  id: string; name: string; brand: string; category: string; ingredients: string[]; size: string | null;
  benefits: string | null; limitations: string | null; skinTypes: string[]; concerns: string[];
  source: string; isMock: boolean;
}
export const toProduct = (r: any): Product => ({
  id: r.id, name: r.name, brand: r.brand, category: r.category, ingredients: JSON.parse(r.ingredients),
  size: r.size, benefits: r.benefits, limitations: r.limitations, skinTypes: JSON.parse(r.skin_types),
  concerns: JSON.parse(r.concerns), source: r.source, isMock: !!r.is_mock,
});
export const toListing = (r: any) => ({
  id: r.id as string, productId: r.product_id as string, platform: r.platform as Platform,
  price: r.price as number | null, mrp: r.mrp as number | null,
  discountPercent: r.price != null && r.mrp != null && r.mrp > r.price ? Math.round((1 - r.price / r.mrp) * 100) : null,
  coupon: r.coupon as string | null, rating: r.rating as number | null, reviewCount: r.review_count as number | null,
  availability: r.availability as string | null, shipping: r.shipping as string | null,
  reviews: JSON.parse(r.reviews) as { text: string; rating?: number }[],
  url: r.url as string | null, source: r.source as 'mock' | 'feed' | 'user', updatedAt: r.updated_at as string,
});

export async function seedDemo(db: Db): Promise<void> {
  const now = new Date().toISOString();
  for (const p of DEMO_PRODUCTS) {
    await db.query(
      `INSERT INTO products (id,name,brand,category,ingredients,size,benefits,limitations,skin_types,concerns,source,is_mock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (id) DO NOTHING`,
      [p.id, p.name, DEMO_BRAND, p.category, JSON.stringify(p.ingredients), p.size, p.benefits, p.limitations,
        JSON.stringify(p.skinTypes), JSON.stringify(p.concerns), 'Built-in mock data', 1]);
    for (const [index, platform] of (['nykaa', 'amazon', 'flipkart'] as const).entries()) {
      await db.query(
        `INSERT INTO listings (id,product_id,platform,price,mrp,availability,source,updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
        [`${p.id}-${platform}`, p.id, platform, p.price + [0, -20, 15][index], p.price + 50, 'Mock: in stock', 'mock', now]);
    }
  }
}

// Removing demo data when SEED_DEMO_DATA=false keeps mock entries out of a real deployment.
export async function removeDemo(db: Db): Promise<void> {
  await db.query("DELETE FROM listings WHERE source = 'mock'");
  await db.query('DELETE FROM products WHERE is_mock = $1', [1]);
}

/** All the ways a user-entered term might appear in an ingredient list. */
export function termVariants(term: string): string[] {
  const t = term.toLowerCase().trim();
  const known = findIngredient(t);
  return [...new Set([t, ...(known ? [known.name.toLowerCase().replace(/ \(.*\)/, ''), ...known.aliases] : [])])].filter(Boolean);
}
export function containsTerm(ingredients: string[], term: string): boolean {
  return termVariants(term).some((v) => ingredients.some((i) => i.toLowerCase().includes(v)));
}

export interface FindCriteria {
  skinType?: string; concerns?: string[]; include?: string[]; exclude?: string[]; budget?: number | null;
  category?: string; q?: string; shelfNames?: string[];
}
export interface Match {
  product: Product; price: number | null; priceSource: string | null; url: string | null;
  reasons: string[]; warnings: string[]; score: number;
}

export async function findProducts(db: Db, userId: string, c: FindCriteria): Promise<{ matches: Match[]; excluded: number }> {
  const products = (await db.query('SELECT * FROM products ORDER BY name')).map(toProduct);
  const listings = (await db.query('SELECT * FROM listings WHERE owner_id IS NULL OR owner_id = $1', [userId])).map(toListing);
  let excluded = 0;
  const matches: Match[] = [];
  for (const product of products) {
    const q = c.q?.toLowerCase();
    if (q && !`${product.name} ${product.brand} ${product.ingredients.join(' ')}`.toLowerCase().includes(q)) continue;
    if (c.category && product.category !== c.category) continue;
    if ((c.exclude ?? []).some((term) => containsTerm(product.ingredients, term))) { excluded++; continue; }
    const priced = listings.filter((l) => l.productId === product.id && l.price != null).sort((a, b) => a.price! - b.price!)[0];
    if (c.budget != null && priced && priced.price! > c.budget) continue;
    const reasons: string[] = [], warnings: string[] = [];
    let score = 0;
    if (c.skinType) {
      if (product.skinTypes.includes(c.skinType)) { score += 2; reasons.push(`Listed as suitable for ${c.skinType} skin.`); }
      else if (product.skinTypes.length) { score -= 2; warnings.push(`Not listed for ${c.skinType} skin.`); }
    }
    const shared = (c.concerns ?? []).filter((x) => product.concerns.includes(x));
    if (shared.length) { score += shared.length * 2; reasons.push(`Targets: ${shared.join(', ')}.`); }
    const liked = (c.include ?? []).filter((x) => containsTerm(product.ingredients, x));
    if (liked.length) { score += liked.length * 2; reasons.push(`Contains ${liked.join(', ')}.`); }
    if (!product.ingredients.length && c.exclude?.length) warnings.push('No ingredient list available, so allergens cannot be checked.');
    if (c.budget != null && !priced) warnings.push('No price available, so budget cannot be checked.');
    if (c.shelfNames?.some((n) => n.toLowerCase() === product.name.toLowerCase())) { warnings.push('Already on your shelf.'); score -= 1; }
    matches.push({ product, price: priced?.price ?? null, priceSource: priced?.source ?? null, url: priced?.url ?? null, reasons, warnings, score });
  }
  matches.sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
  return { matches, excluded };
}

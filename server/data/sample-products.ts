/** MOCK DATA. Every brand, product, price and listing here is invented for demonstration. */
export const DEMO_BRAND = 'Demo Lab (mock)';
const p = (id: string, name: string, category: string, ingredients: string[], size: string, price: number,
  skinTypes: string[], concerns: string[], benefits: string, limitations: string) =>
  ({ id, name, category, ingredients, size, price, skinTypes, concerns, benefits, limitations });
const all = ['oily', 'dry', 'combination', 'normal', 'sensitive'];

export const DEMO_PRODUCTS = [
  p('demo-cleanser', 'Sample Gentle Gel Cleanser', 'cleanser', ['Aqua', 'Glycerin', 'Panthenol'], '150 ml', 349, all, ['dryness', 'sensitivity'], 'Mild daily cleanse.', 'Will not remove heavy sunscreen on its own.'),
  p('demo-bha', 'Sample Clarifying BHA Serum', 'serum', ['Aqua', 'Salicylic Acid', 'Niacinamide', 'Glycerin'], '30 ml', 549, ['oily', 'combination'], ['acne', 'blackheads', 'oiliness'], 'Helps unclog pores.', 'Can dry the skin; contains salicylates.'),
  p('demo-niacin', 'Sample Balance Niacinamide Serum', 'serum', ['Aqua', 'Niacinamide', 'Zinc PCA', 'Glycerin'], '30 ml', 499, all, ['oiliness', 'pigmentation', 'large pores'], 'Supports oil balance and tone.', 'May cause flushing in some people.'),
  p('demo-cream', 'Sample Barrier Cream', 'moisturiser', ['Aqua', 'Glycerin', 'Ceramide NP', 'Squalane', 'Panthenol'], '50 g', 599, ['dry', 'normal', 'sensitive', 'combination'], ['dryness', 'barrier damage', 'sensitivity'], 'Richer barrier support.', 'May feel heavy on oily skin.'),
  p('demo-gel', 'Sample Water Gel Moisturiser', 'moisturiser', ['Aqua', 'Sodium Hyaluronate', 'Glycerin', 'Parfum'], '50 g', 449, ['oily', 'combination', 'normal'], ['dehydration', 'oiliness'], 'Light hydration.', 'Contains fragrance.'),
  p('demo-spf', 'Sample Mineral Sunscreen SPF 50', 'sunscreen', ['Aqua', 'Zinc Oxide', 'Titanium Dioxide', 'Glycerin'], '50 ml', 649, all, ['sun protection', 'pigmentation'], 'Mineral filters.', 'May leave a white cast.'),
  p('demo-retinol', 'Sample Night Retinol 0.2%', 'treatment', ['Aqua', 'Squalane', 'Retinol', 'Ceramide NP'], '30 ml', 799, ['normal', 'oily', 'combination', 'dry'], ['fine lines', 'texture', 'acne'], 'Low-strength retinol to start with.', 'Not for pregnancy; needs daily sunscreen.'),
  p('demo-arbutin', 'Sample Even Tone Serum', 'serum', ['Aqua', 'Alpha Arbutin', 'Niacinamide', 'Sodium Hyaluronate'], '30 ml', 575, all, ['pigmentation', 'dark spots', 'dullness'], 'Targets uneven tone.', 'Takes weeks of steady use.'),
];

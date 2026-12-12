// Editorial summaries written for this project from general cosmetic-science knowledge.
// They are not individually cited and have not been reviewed by a clinician.
// Have a qualified professional review them before offering the app to the public.
export interface Ingredient {
  slug: string; name: string; aliases: string[]; purpose: string; concerns: string[]; skinTypes: string[];
  sideEffects: string; precautions: string; caution: string[]; pairsWith: string[]; usage: string;
  evidence: 'Strong' | 'Moderate' | 'Limited';
}
export const INGREDIENTS: Ingredient[] = [
 {
  "slug": "niacinamide",
  "name": "Niacinamide",
  "aliases": [
   "vitamin b3",
   "nicotinamide"
  ],
  "purpose": "Supports the skin barrier, helps with oil balance and uneven tone.",
  "concerns": [
   "oiliness",
   "pigmentation",
   "redness",
   "large pores",
   "dryness"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Mild flushing or stinging in some people, more often at high strengths.",
  "precautions": "Start at 2–5% if your skin is reactive.",
  "caution": [],
  "pairsWith": [
   "hyaluronic acid",
   "ceramides",
   "retinol",
   "salicylic acid"
  ],
  "usage": "Once or twice daily after cleansing, before moisturiser.",
  "evidence": "Moderate"
 },
 {
  "slug": "hyaluronic-acid",
  "name": "Hyaluronic Acid",
  "aliases": [
   "sodium hyaluronate",
   "hydrolyzed hyaluronic acid"
  ],
  "purpose": "A humectant that draws water into the upper skin layers.",
  "concerns": [
   "dryness",
   "dehydration",
   "fine lines"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Uncommon; rare irritation from the overall formula.",
  "precautions": "Follow with a moisturiser to help hold water in.",
  "caution": [],
  "pairsWith": [
   "niacinamide",
   "ceramides",
   "retinol",
   "vitamin c"
  ],
  "usage": "On slightly damp skin, once or twice daily.",
  "evidence": "Moderate"
 },
 {
  "slug": "glycerin",
  "name": "Glycerin",
  "aliases": [
   "glycerol"
  ],
  "purpose": "A well-established humectant that keeps skin hydrated.",
  "concerns": [
   "dryness",
   "dehydration"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Very uncommon.",
  "precautions": "Sticky feel at high amounts.",
  "caution": [],
  "pairsWith": [
   "ceramides",
   "hyaluronic acid"
  ],
  "usage": "Any step; found in most moisturisers.",
  "evidence": "Strong"
 },
 {
  "slug": "ceramides",
  "name": "Ceramides",
  "aliases": [
   "ceramide np",
   "ceramide ap",
   "ceramide eop"
  ],
  "purpose": "Lipids that are part of the skin barrier.",
  "concerns": [
   "dryness",
   "sensitivity",
   "barrier damage"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Very uncommon.",
  "precautions": "Heavier creams may feel rich on oily skin.",
  "caution": [],
  "pairsWith": [
   "niacinamide",
   "retinol",
   "salicylic acid"
  ],
  "usage": "Moisturiser step, morning and night.",
  "evidence": "Moderate"
 },
 {
  "slug": "panthenol",
  "name": "Panthenol",
  "aliases": [
   "d-panthenol",
   "provitamin b5"
  ],
  "purpose": "Soothes and hydrates.",
  "concerns": [
   "dryness",
   "sensitivity",
   "redness",
   "barrier damage"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Rare contact allergy.",
  "precautions": "Stop if you notice an itchy rash.",
  "caution": [],
  "pairsWith": [
   "ceramides",
   "glycerin"
  ],
  "usage": "Once or twice daily.",
  "evidence": "Moderate"
 },
 {
  "slug": "centella-asiatica",
  "name": "Centella Asiatica",
  "aliases": [
   "cica",
   "madecassoside",
   "asiaticoside",
   "centella asiatica extract"
  ],
  "purpose": "Plant extract used to calm skin and support recovery.",
  "concerns": [
   "redness",
   "sensitivity",
   "barrier damage"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Contact allergy is possible.",
  "precautions": "Patch test, especially with plant allergies.",
  "caution": [],
  "pairsWith": [
   "niacinamide",
   "panthenol"
  ],
  "usage": "Serum or cream, once or twice daily.",
  "evidence": "Limited"
 },
 {
  "slug": "salicylic-acid",
  "name": "Salicylic Acid",
  "aliases": [
   "bha",
   "beta hydroxy acid"
  ],
  "purpose": "Oil-soluble exfoliant that helps unclog pores.",
  "concerns": [
   "acne",
   "blackheads",
   "oiliness",
   "large pores"
  ],
  "skinTypes": [
   "oily",
   "combination",
   "normal"
  ],
  "sideEffects": "Dryness, peeling, stinging.",
  "precautions": "Do not use if allergic to aspirin or salicylates without medical advice. Ask a doctor before use in pregnancy. Use sunscreen.",
  "caution": [
   "retinol",
   "glycolic acid",
   "benzoyl peroxide"
  ],
  "pairsWith": [
   "niacinamide",
   "hyaluronic acid"
  ],
  "usage": "Start 2–3 times a week; 0.5–2% is typical.",
  "evidence": "Strong"
 },
 {
  "slug": "glycolic-acid",
  "name": "Glycolic Acid",
  "aliases": [
   "aha"
  ],
  "purpose": "Water-soluble exfoliant that smooths texture and brightens.",
  "concerns": [
   "dullness",
   "texture",
   "pigmentation",
   "fine lines"
  ],
  "skinTypes": [
   "normal",
   "oily",
   "combination",
   "dry"
  ],
  "sideEffects": "Stinging, redness, peeling, more sun sensitivity.",
  "precautions": "Daily sunscreen is essential. Avoid on broken skin.",
  "caution": [
   "retinol",
   "salicylic acid",
   "vitamin c"
  ],
  "pairsWith": [
   "hyaluronic acid",
   "ceramides"
  ],
  "usage": "At night, 1–3 times a week.",
  "evidence": "Strong"
 },
 {
  "slug": "lactic-acid",
  "name": "Lactic Acid",
  "aliases": [
   "sodium lactate"
  ],
  "purpose": "A gentler AHA that exfoliates and hydrates.",
  "concerns": [
   "dullness",
   "texture",
   "dryness",
   "pigmentation"
  ],
  "skinTypes": [
   "normal",
   "dry",
   "combination"
  ],
  "sideEffects": "Mild stinging, sun sensitivity.",
  "precautions": "Use sunscreen.",
  "caution": [
   "retinol",
   "glycolic acid"
  ],
  "pairsWith": [
   "ceramides",
   "hyaluronic acid"
  ],
  "usage": "At night, 2–3 times a week.",
  "evidence": "Moderate"
 },
 {
  "slug": "retinol",
  "name": "Retinol",
  "aliases": [
   "retinyl palmitate",
   "retinal",
   "retinaldehyde",
   "retinoid"
  ],
  "purpose": "Vitamin A derivative that speeds cell turnover and supports collagen.",
  "concerns": [
   "fine lines",
   "acne",
   "texture",
   "pigmentation"
  ],
  "skinTypes": [
   "normal",
   "oily",
   "combination",
   "dry"
  ],
  "sideEffects": "Dryness, peeling, redness, purging at first.",
  "precautions": "Avoid in pregnancy and while breastfeeding unless your doctor says otherwise. Use sunscreen.",
  "caution": [
   "glycolic acid",
   "salicylic acid",
   "lactic acid",
   "benzoyl peroxide"
  ],
  "pairsWith": [
   "niacinamide",
   "ceramides",
   "hyaluronic acid"
  ],
  "usage": "A pea-sized amount at night, starting twice a week.",
  "evidence": "Strong"
 },
 {
  "slug": "vitamin-c",
  "name": "Vitamin C (Ascorbic Acid)",
  "aliases": [
   "ascorbic acid",
   "l-ascorbic acid",
   "ethyl ascorbic acid",
   "sodium ascorbyl phosphate"
  ],
  "purpose": "Antioxidant that helps brighten and supports collagen.",
  "concerns": [
   "pigmentation",
   "dullness",
   "fine lines"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Tingling or irritation, especially at low pH.",
  "precautions": "A darkened, brown product has oxidised. Patch test.",
  "caution": [
   "glycolic acid",
   "benzoyl peroxide"
  ],
  "pairsWith": [
   "vitamin e",
   "ferulic acid",
   "hyaluronic acid"
  ],
  "usage": "Morning, before moisturiser and sunscreen.",
  "evidence": "Moderate"
 },
 {
  "slug": "alpha-arbutin",
  "name": "Alpha Arbutin",
  "aliases": [
   "arbutin"
  ],
  "purpose": "Helps reduce the look of dark spots.",
  "concerns": [
   "pigmentation",
   "dark spots"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Uncommon mild irritation.",
  "precautions": "Results take weeks; sunscreen is essential.",
  "caution": [],
  "pairsWith": [
   "niacinamide",
   "vitamin c"
  ],
  "usage": "Once or twice daily.",
  "evidence": "Moderate"
 },
 {
  "slug": "kojic-acid",
  "name": "Kojic Acid",
  "aliases": [
   "kojic dipalmitate"
  ],
  "purpose": "Helps limit excess pigment formation.",
  "concerns": [
   "pigmentation",
   "dark spots"
  ],
  "skinTypes": [
   "normal",
   "oily",
   "combination"
  ],
  "sideEffects": "Contact dermatitis is possible.",
  "precautions": "Patch test; use sunscreen.",
  "caution": [
   "glycolic acid"
  ],
  "pairsWith": [
   "niacinamide"
  ],
  "usage": "Start a few times a week.",
  "evidence": "Moderate"
 },
 {
  "slug": "tranexamic-acid",
  "name": "Tranexamic Acid",
  "aliases": [],
  "purpose": "Topical ingredient studied for stubborn discolouration such as melasma.",
  "concerns": [
   "pigmentation",
   "dark spots",
   "melasma"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Mild irritation or dryness.",
  "precautions": "See a dermatologist for melasma. This refers to skin products, not tablets.",
  "caution": [],
  "pairsWith": [
   "niacinamide"
  ],
  "usage": "Once or twice daily with sunscreen.",
  "evidence": "Moderate"
 },
 {
  "slug": "azelaic-acid",
  "name": "Azelaic Acid",
  "aliases": [],
  "purpose": "Helps with breakouts, redness and post-acne marks.",
  "concerns": [
   "acne",
   "redness",
   "pigmentation"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Itching, tingling or burning at first.",
  "precautions": "Introduce slowly.",
  "caution": [],
  "pairsWith": [
   "niacinamide",
   "ceramides"
  ],
  "usage": "Once daily at first, then twice if tolerated.",
  "evidence": "Strong"
 },
 {
  "slug": "benzoyl-peroxide",
  "name": "Benzoyl Peroxide",
  "aliases": [],
  "purpose": "Antibacterial acne treatment.",
  "concerns": [
   "acne"
  ],
  "skinTypes": [
   "oily",
   "combination",
   "normal"
  ],
  "sideEffects": "Dryness, peeling, irritation; bleaches fabric.",
  "precautions": "Allergy is possible; stop if swelling occurs.",
  "caution": [
   "retinol",
   "vitamin c",
   "salicylic acid"
  ],
  "pairsWith": [
   "ceramides",
   "hyaluronic acid"
  ],
  "usage": "2.5% is a gentle start, on affected areas.",
  "evidence": "Strong"
 },
 {
  "slug": "zinc-pca",
  "name": "Zinc PCA",
  "aliases": [
   "zinc"
  ],
  "purpose": "Helps reduce the look of oiliness.",
  "concerns": [
   "oiliness",
   "acne"
  ],
  "skinTypes": [
   "oily",
   "combination"
  ],
  "sideEffects": "Occasional dryness.",
  "precautions": "Stop if irritated.",
  "caution": [],
  "pairsWith": [
   "niacinamide"
  ],
  "usage": "Once or twice daily.",
  "evidence": "Limited"
 },
 {
  "slug": "squalane",
  "name": "Squalane",
  "aliases": [],
  "purpose": "Lightweight emollient that softens and reduces water loss.",
  "concerns": [
   "dryness",
   "barrier damage"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Very uncommon.",
  "precautions": "Patch test if acne-prone.",
  "caution": [],
  "pairsWith": [
   "retinol",
   "hyaluronic acid"
  ],
  "usage": "After water-based serums.",
  "evidence": "Moderate"
 },
 {
  "slug": "peptides",
  "name": "Peptides",
  "aliases": [
   "palmitoyl tripeptide-1",
   "palmitoyl tetrapeptide-7",
   "acetyl hexapeptide-8",
   "copper tripeptide-1"
  ],
  "purpose": "Short amino-acid chains used in products aimed at firmness.",
  "concerns": [
   "fine lines",
   "firmness"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "Uncommon irritation.",
  "precautions": "Effects vary widely between peptides.",
  "caution": [],
  "pairsWith": [
   "hyaluronic acid",
   "niacinamide"
  ],
  "usage": "Once or twice daily.",
  "evidence": "Limited"
 },
 {
  "slug": "zinc-oxide",
  "name": "Zinc Oxide",
  "aliases": [],
  "purpose": "Mineral UV filter covering UVA and UVB.",
  "concerns": [
   "sun protection",
   "sensitivity",
   "pigmentation"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "May leave a white cast.",
  "precautions": "Apply enough and reapply every two hours outdoors.",
  "caution": [],
  "pairsWith": [
   "niacinamide"
  ],
  "usage": "Last morning step.",
  "evidence": "Strong"
 },
 {
  "slug": "titanium-dioxide",
  "name": "Titanium Dioxide",
  "aliases": [],
  "purpose": "Mineral UV filter, mainly UVB and short UVA.",
  "concerns": [
   "sun protection"
  ],
  "skinTypes": [
   "oily",
   "dry",
   "combination",
   "normal",
   "sensitive"
  ],
  "sideEffects": "White cast.",
  "precautions": "Avoid inhaling powder or spray forms.",
  "caution": [],
  "pairsWith": [
   "zinc oxide"
  ],
  "usage": "Last morning step.",
  "evidence": "Strong"
 },
 {
  "slug": "fragrance",
  "name": "Fragrance",
  "aliases": [
   "parfum",
   "perfume"
  ],
  "purpose": "Added for scent; offers no skin benefit.",
  "concerns": [],
  "skinTypes": [
   "normal",
   "oily",
   "combination"
  ],
  "sideEffects": "A common cause of irritation and contact allergy.",
  "precautions": "Avoid if your skin is sensitive or you have a fragrance allergy.",
  "caution": [],
  "pairsWith": [],
  "usage": "Not needed in a routine.",
  "evidence": "Strong"
 }
];

export const findIngredient = (term: string): Ingredient | undefined => {
  const t = term.toLowerCase().trim();
  return INGREDIENTS.find((i) => i.slug === t || i.name.toLowerCase() === t || i.aliases.includes(t));
};
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Ingredients named anywhere in a piece of free text. */
export function mentionedIngredients(text: string): Ingredient[] {
  const lower = text.toLowerCase();
  return INGREDIENTS.filter((i) => [i.name.toLowerCase().replace(/ \(.*\)/, ''), ...i.aliases]
    .some((n) => new RegExp(`(^|[^a-z0-9])${escape(n)}($|[^a-z0-9])`).test(lower)));
}

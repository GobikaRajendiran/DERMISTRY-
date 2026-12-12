# Product feeds

DERMISTRY never scrapes shops. It shows prices from three sources, each labelled in the app:

| Label | Source |
|---|---|
| From authorised feed | Data you are permitted to use, in the format below |
| Entered by you, not verified | A user typed a price they saw (private to that user) |
| MOCK data | Built-in demo entries (`SEED_DEMO_DATA=true`) |

## Connecting a platform
Set `FEED_URL_<PLATFORM>` (and optionally `FEED_TOKEN_<PLATFORM>`, sent as a Bearer token) in `.env`.
The server imports it at start and every 6 hours. Or import a file:

    npm run import:products -- nykaa docs/example-feed.json

Retailers' own APIs do not return this format. For each one you are approved for, write a small
converter that outputs it. As far as we know, Amazon (and possibly Flipkart) run affiliate APIs with
approval requirements, while Nykaa, Myntra, Purplle and Smytten offer no public product API; you would
need a partnership or affiliate-network feed. Check each company's current terms.

## Format
`{ "items": [ ... ] }`. Required: `productId`, `name`, `brand`, `updatedAt` (ISO 8601).
Optional: `category`, `ingredients[]`, `size`, `benefits`, `limitations`, `skinTypes[]`, `concerns[]`,
`price`, `mrp`, `coupon`, `rating` (0-5), `reviewCount`, `availability`, `shipping`,
`verifiedReviews[] {text, rating}`, `url` (https only).

Use the **same `productId` for the same product on every platform** so they line up in comparisons.
Anything you omit is shown as "Not available". Only include reviews you have the right to display.

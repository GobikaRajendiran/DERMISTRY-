# Module status

## Implemented
- Authentication (scrypt password hashing, HttpOnly session cookie, CSRF header check, login rate limit)
- AI assistant: server-side Anthropic or OpenAI-compatible integration, offline guide mode, safety notices, user-approved memory
- Ingredient database (22 entries), search and detail pages
- Product finder with allergy exclusion
- Comparison across 7 platforms, saved comparisons, manual price entry, feed import
- My Shelf, journey tracker and timeline, dashboard
- Reminders: in-app, browser notification, Web Push
- Profile, privacy controls, export, data and account deletion

## Needs external setup
- AI answers: an LLM API key (paid) or a local OpenAI-compatible model
- Live prices, ratings, reviews: authorised feeds (none included)
- Background push: VAPID keys, HTTPS in production, and a server that stays running
- PostgreSQL / Supabase: your own database

## Not built
- Password reset and email verification (needs an email service)
- Password or email change
- Admin screen and moderation for user-added products
- Photo tracking
- Offline use (the service worker only handles notifications)

## Before public launch
- Have a qualified professional review the ingredient content and safety rules
- Add a privacy policy and terms (India: check DPDP Act obligations)
- Run behind HTTPS; rate limits are in memory and per server, so add proxy-level limits

import { createApp } from './app.ts';
import { getConfig, loadEnvFile } from './config.ts';
import { migrate, openDb } from './db/index.ts';
import { llmConfigured } from './services/assistant.ts';
import { configuredFeeds, refreshFeeds } from './services/feeds.ts';
import { removeDemo, seedDemo } from './services/products.ts';
import { reminderTick } from './services/reminders.ts';

loadEnvFile();
const config = getConfig();
const db = await openDb(config);
await migrate(db);
if (config.seedDemo) await seedDemo(db); else await removeDemo(db);

createApp(db, config).listen(config.port, () => {
  console.log(`DERMISTRY running at http://localhost:${config.port}`);
  console.log(`Database: ${db.kind} | AI: ${llmConfigured(config) ? config.llm.provider : 'guide mode (no key)'} | Push: ${config.vapid.publicKey ? 'on' : 'off'} | Feeds: ${configuredFeeds().join(', ') || 'none'}`);
});

const tick = () => reminderTick(db, config).catch((e) => console.error('[reminders]', e));
void tick();
setInterval(tick, 60_000);
void refreshFeeds(db);
setInterval(() => void refreshFeeds(db), 6 * 3600_000);

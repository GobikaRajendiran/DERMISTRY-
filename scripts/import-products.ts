import { readFile } from 'node:fs/promises';
import { getConfig, loadEnvFile } from '../server/config.ts';
import { migrate, openDb } from '../server/db/index.ts';
import { importFeed } from '../server/services/feeds.ts';
import { PLATFORMS, type Platform } from '../server/services/products.ts';

const [platform, file] = process.argv.slice(2);
if (!PLATFORMS.includes(platform as Platform) || !file) {
  console.error(`Usage: npm run import:products -- <${PLATFORMS.join('|')}> <feed.json>`);
  process.exit(1);
}
loadEnvFile();
const db = await openDb(getConfig());
await migrate(db);
console.log(`Imported ${await importFeed(db, platform as Platform, JSON.parse(await readFile(file, 'utf8')))} items.`);
await db.close();

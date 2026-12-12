import { existsSync, readFileSync } from 'node:fs';

export function loadEnvFile(path = '.env'): void {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}

export function getConfig() {
  const e = process.env;
  return {
    port: Number(e.PORT || 3000),
    appUrl: (e.APP_URL || `http://localhost:${e.PORT || 3000}`).replace(/\/$/, ''),
    production: e.NODE_ENV === 'production',
    databaseUrl: e.DATABASE_URL || '',
    databaseSsl: e.DATABASE_SSL === 'true',
    sqlitePath: e.SQLITE_PATH || './data/dermistry.db',
    seedDemo: e.SEED_DEMO_DATA !== 'false',
    llm: {
      provider: (e.LLM_PROVIDER || '') as '' | 'anthropic' | 'openai',
      apiKey: e.LLM_API_KEY || '',
      model: e.LLM_MODEL || '',
      baseUrl: (e.LLM_BASE_URL || '').replace(/\/$/, ''),
    },
    vapid: {
      publicKey: e.VAPID_PUBLIC_KEY || '',
      privateKey: e.VAPID_PRIVATE_KEY || '',
      subject: e.VAPID_SUBJECT || 'mailto:admin@example.com',
    },
  };
}
export type Config = ReturnType<typeof getConfig>;

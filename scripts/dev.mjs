import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { buildCss, copyStatic, watchWeb } from './build.mjs';

await copyStatic();
await watchWeb();
await buildCss();
let timer;
watch('web/src', { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(() => buildCss().catch((e) => console.error(e.message)), 200);
});
const server = spawn(process.execPath, ['--import', 'tsx', '--watch', 'server/index.ts'], { stdio: 'inherit' });
server.on('exit', (code) => process.exit(code ?? 0));
process.on('SIGINT', () => { server.kill('SIGINT'); process.exit(0); });
console.log('Watching for changes. Refresh the browser after editing.');

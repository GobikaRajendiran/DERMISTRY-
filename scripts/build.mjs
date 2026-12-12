import { build, context } from 'esbuild';
import { compile } from 'tailwindcss';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

async function sources(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map((e) => (e.isDirectory() ? sources(join(dir, e.name)) : [join(dir, e.name)])))).flat();
}

export async function buildCss() {
  const compiler = await compile(await readFile('web/src/styles.css', 'utf8'), {
    async loadStylesheet(id, base) {
      const path = id === 'tailwindcss' ? require.resolve('tailwindcss/index.css') : join(base, id);
      return { path, base: dirname(path), content: await readFile(path, 'utf8') };
    },
  });
  const text = (await Promise.all((await sources('web/src')).filter((f) => f.endsWith('.tsx')).map((f) => readFile(f, 'utf8')))).join('\n');
  // Every token that could be a class name; Tailwind ignores the rest.
  const candidates = new Set(text.split(/[\s"'`{}<>=]+/).filter(Boolean));
  await writeFile('dist/web/assets/app.css', compiler.build([...candidates]));
}

const webOptions = {
  entryPoints: ['web/src/main.tsx'], bundle: true, format: 'esm', jsx: 'automatic', target: 'es2022',
  outfile: 'dist/web/assets/app.js', logLevel: 'warning',
};

export async function copyStatic() {
  await mkdir('dist/web/assets', { recursive: true });
  await cp('web/public', 'dist/web', { recursive: true });
  await cp('web/index.html', 'dist/web/index.html');
}

export async function watchWeb() {
  const ctx = await context({ ...webOptions, define: { 'process.env.NODE_ENV': '"development"' }, sourcemap: true });
  await ctx.watch();
}

async function main() {
  await rm('dist', { recursive: true, force: true });
  await copyStatic();
  await build({ ...webOptions, minify: true, define: { 'process.env.NODE_ENV': '"production"' } });
  await buildCss();
  await build({
    entryPoints: ['server/index.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node22',
    outfile: 'dist/server/index.js', external: ['pg'], logLevel: 'warning',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
  await cp('server/db/schema.sql', 'dist/server/schema.sql');
  console.log('Build complete: dist/');
}

if (process.argv[1]?.endsWith('build.mjs')) await main();

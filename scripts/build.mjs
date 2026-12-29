import { watch } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { buildUserscriptHeader } from '../src/config/meta.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const isWatch = process.argv.includes('--watch');

async function buildStudioClientCode() {
  const result = await esbuild.build({
    entryPoints: [path.join(ROOT_DIR, 'src/preview/studio-client.js')],
    bundle: true,
    format: 'iife',
    target: ['es2020'],
    minify: false,
    write: false,
  });
  return result.outputFiles[0].text;
}

async function buildAll() {
  const startTime = Date.now();
  await fs.mkdir(DIST_DIR, { recursive: true });

  const studioClientCode = await buildStudioClientCode();
  const header = buildUserscriptHeader();

  const result = await esbuild.build({
    entryPoints: [path.join(ROOT_DIR, 'src/main.js')],
    bundle: true,
    format: 'iife',
    target: ['es2020'],
    minify: false,
    write: false,
    define: {
      __STUDIO_CLIENT_CODE__: JSON.stringify(studioClientCode),
    },
    banner: {
      js: header,
    },
  });

  const bundledCode = result.outputFiles[0].text;
  const distFile = path.join(DIST_DIR, 'xuekewang.user.js');
  const rootFile = path.join(ROOT_DIR, 'user.js');
  const rootUserscriptFile = path.join(ROOT_DIR, 'xuekewang.user.js');

  await Promise.all([
    fs.writeFile(distFile, bundledCode, 'utf8'),
    fs.writeFile(rootFile, bundledCode, 'utf8'),
    fs.writeFile(rootUserscriptFile, bundledCode, 'utf8'),
  ]);

  const sizeKb = (Buffer.byteLength(bundledCode, 'utf8') / 1024).toFixed(1);
  console.log(`[build] Built xuekewang.user.js, user.js & dist/xuekewang.user.js (${sizeKb} KB) in ${Date.now() - startTime}ms`);
}

await buildAll();

if (isWatch) {
  console.log('[build] Watching src/ for changes...');
  const srcDir = path.join(ROOT_DIR, 'src');
  let timer = null;
  watch(srcDir, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      buildAll().catch((err) => console.error('[build] Error:', err));
    }, 150);
  });
}

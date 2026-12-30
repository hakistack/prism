#!/usr/bin/env node
/**
 * Consumer smoke test for @hakistack/solid-daisyui: pack the BUILT package, install it into a clean Vite + Solid app
 * outside the repository, typecheck and build it. Asserts that nothing from Angular came along, that Tailwind found
 * the kit's classes in the shipped source, and an initial-JS budget (tree-shaking regressions).
 *
 *   npm run build:solid && npm run test:consumer:solid
 */
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = join(ROOT, 'dist/hakistack/solid-daisyui');
const MAX_GZIP_KB = 60;
if (!existsSync(join(DIST, 'package.json'))) {
  console.error('dist/hakistack/solid-daisyui is missing — run `npm run build:solid` first.');
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), 'solid-consumer-'));
const run = (cmd) => execSync(cmd, { cwd: work, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();
try {
  cpSync(join(ROOT, 'tests/consumer-smoke-solid'), work, { recursive: true });
  const tarball = run(`npm pack ${JSON.stringify(DIST)} --pack-destination ${JSON.stringify(work)} --silent`).split('\n').pop();
  run(`npm install --no-audit --no-fund --silent --prefer-offline ${JSON.stringify(join(work, tarball))}`);
  if (existsSync(join(work, 'node_modules/@angular'))) throw new Error('Angular was installed with the Solid package');
  run('npm run build');

  const assets = readdirSync(join(work, 'dist/assets'));
  const css = assets.filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(work, 'dist/assets', f), 'utf8')).join('');
  for (const rule of ['.hk-popover', '.table', '.checkbox', '.min-w-0']) if (!css.includes(rule)) throw new Error(`CSS lacks ${rule}: Tailwind did not scan the package`);
  const entry = readFileSync(join(work, 'dist/index.html'), 'utf8').match(/assets\/(index-[^"]+\.js)/)?.[1];
  const kb = gzipSync(readFileSync(join(work, 'dist/assets', entry))).length / 1024;
  if (kb > MAX_GZIP_KB) throw new Error(`initial JS is ${kb.toFixed(1)} KB gzip, budget ${MAX_GZIP_KB} KB`);
  console.log(`✓ @hakistack/solid-daisyui installs, typechecks and builds in a clean app (${kb.toFixed(1)} KB gzip initial JS)`);
} finally {
  rmSync(work, { recursive: true, force: true });
}

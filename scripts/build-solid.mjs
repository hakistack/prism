#!/usr/bin/env node
/**
 * Builds @hakistack/solid-daisyui into dist/hakistack/solid-daisyui:
 *   1. `vite build` → index.js, the compiled client-only `import` condition;
 *   2. `tsc -p tsconfig.build.json` → source/, JSX source + declarations, the `solid` condition. Solid compiles JSX
 *      per target (client, SSR, hydration), so the consuming app must be able to compile it itself;
 *   3. manifest (without devDependencies/scripts), styles and docs next to it.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = resolve(ROOT, 'packages/solid-daisyui');
const OUT = resolve(ROOT, 'dist/hakistack/solid-daisyui');
const run = (args) => execFileSync('npx', args, { stdio: 'inherit', cwd: SRC });

run(['vite', 'build']);
run(['tsc', '-p', 'tsconfig.build.json']);

const { scripts: _scripts, devDependencies: _dev, ...manifest } = JSON.parse(readFileSync(resolve(SRC, 'package.json'), 'utf8'));
writeFileSync(resolve(OUT, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
for (const file of ['README.md', 'CHANGELOG.md', 'LICENSE']) cpSync(resolve(SRC, file), resolve(OUT, file));
cpSync(resolve(SRC, 'src/styles.css'), resolve(OUT, 'styles.css'));
console.log(`✓ ${OUT.replace(ROOT + '/', '')}`);

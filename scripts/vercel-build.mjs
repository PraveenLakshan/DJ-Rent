import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(rootDir, 'platform-ui', 'dist');

// 1. Build the Vite + React + Three.js application in ./platform-ui
execSync('npm --prefix platform-ui run build', {
  cwd: rootDir,
  stdio: 'inherit',
});

// 2. Copy static proposal folders (docs/, dj-configurator/, assets/) into dist/
//    so Vercel serves both the new React platform AND all proposal files & prototypes.
for (const folder of ['docs', 'dj-configurator', 'assets']) {
  const src = resolve(rootDir, folder);
  const dest = resolve(distDir, folder);
  if (existsSync(src)) {
    mkdirSync(dest, { recursive: true });
    cpSync(src, dest, { recursive: true, force: true });
  }
}

console.log('✓ Bundled platform-ui + docs + dj-configurator + assets into platform-ui/dist');

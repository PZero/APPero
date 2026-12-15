// Runs after `astro build`: serves the kit files and stamps the service worker version.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.resolve(root, '..');
const dist = path.join(root, 'dist');

// /APPero/schema/appero.v1.json  and  /APPero/APPERO.md
if (existsSync(path.join(repo, 'kit/schema'))) cpSync(path.join(repo, 'kit/schema'), path.join(dist, 'schema'), { recursive: true });
if (existsSync(path.join(repo, 'docs/kit/APPERO.md'))) {
  mkdirSync(dist, { recursive: true });
  cpSync(path.join(repo, 'docs/kit/APPERO.md'), path.join(dist, 'APPERO.md'));
}

// Service worker cache name changes with every build.
const build = JSON.parse(readFileSync(path.join(root, 'public/build.json'), 'utf8'));
const swPath = path.join(dist, 'sw.js');
const stamp = `${build.dataHash}-${Date.parse(build.builtAt).toString(36)}`;
writeFileSync(swPath, readFileSync(swPath, 'utf8').replaceAll('__BUILD_ID__', stamp));
console.log(`[postbuild] kit files copied, sw version ${stamp}`);

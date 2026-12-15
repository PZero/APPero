// Runs before `astro build`: loads the public data once, caches it for the pages and
// writes public/build.json = { builtAt, dataHash } (compared by the Pages workflow).
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { loadPublicData, hashPublicData } from '../src/data/load.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = await loadPublicData();
const dataHash = hashPublicData(data);
mkdirSync(path.join(root, '.cache'), { recursive: true });
writeFileSync(path.join(root, '.cache/public-data.json'), JSON.stringify(data));
writeFileSync(path.join(root, 'public/build.json'), JSON.stringify({ builtAt: new Date().toISOString(), dataHash }) + '\n');
console.log(`[prebuild] source=${data.source} apps=${data.apps.length} dataHash=${dataHash}`);

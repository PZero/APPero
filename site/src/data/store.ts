// Pages read data through here. scripts/prebuild.mjs loads it once and caches it
// (so every page of a build sees the same snapshot and build.json matches it).
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { loadPublicData } from './load.mjs';
import type { PublicData } from './types';

const cacheFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.cache/public-data.json');

let memo: Promise<PublicData> | undefined;

export function getData(): Promise<PublicData> {
  memo ??= (async () => {
    if (existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, 'utf8')) as PublicData;
    return (await loadPublicData()) as PublicData;
  })();
  return memo;
}

import { readFileSync } from 'node:fs';
import { CATEGORIES_PATH } from './paths.js';

export function loadCategories(file = CATEGORIES_PATH) {
  const { categories } = JSON.parse(readFileSync(file, 'utf8'));
  return {
    all: categories,
    topLevel: categories.filter((c) => !c.parent).map((c) => c.id),
    gameGenres: categories.filter((c) => c.parent === 'games').map((c) => c.id.replace(/^games-/, '')),
  };
}

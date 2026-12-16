import { readFileSync } from 'node:fs';
import defaultCategories from '../../kit/categories.json' with { type: 'json' };

// The default list is imported (not read at run time) so bundlers can inline it (Cloud Functions).
export function loadCategories(file) {
  const { categories } = file ? JSON.parse(readFileSync(file, 'utf8')) : defaultCategories;
  return {
    all: categories,
    topLevel: categories.filter((c) => !c.parent).map((c) => c.id),
    gameGenres: categories.filter((c) => c.parent === 'games').map((c) => c.id.replace(/^games-/, '')),
  };
}

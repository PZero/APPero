import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SCHEMA_PATH = path.join(ROOT, 'kit', 'schema', 'appero.v1.json');
export const CATEGORIES_PATH = path.join(ROOT, 'kit', 'categories.json');

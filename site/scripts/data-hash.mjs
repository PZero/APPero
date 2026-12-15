// Prints the current public data hash (from Firestore if FIREBASE_SERVICE_ACCOUNT is set).
// Used by .github/workflows/pages.yml to decide whether a scheduled run must rebuild.
import { appendFileSync } from 'node:fs';
import { loadPublicData, hashPublicData } from '../src/data/load.mjs';

const data = await loadPublicData();
const hash = hashPublicData(data);
console.log(hash);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `hash=${hash}\nsource=${data.source}\n`);

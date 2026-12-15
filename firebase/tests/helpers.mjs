import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const [shost, sport] = (process.env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199').split(':');

export async function makeEnv(projectId) {
  return initializeTestEnvironment({
    projectId,
    firestore: { host, port: Number(port), rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
    storage: { host: shost, port: Number(sport), rules: readFileSync(new URL('../storage.rules', import.meta.url), 'utf8') },
  });
}

export const ctx = {
  anon: (env) => env.unauthenticatedContext().firestore(),
  user: (env, uid = 'u1') => env.authenticatedContext(uid).firestore(),
  admin: (env) => env.authenticatedContext('adm', { admin: true }).firestore(),
  reviewer: (env, uid = 'rev') => env.authenticatedContext(uid, { reviewer: true }).firestore(),
};

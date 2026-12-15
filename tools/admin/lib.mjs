// Shared Admin SDK bootstrap. Credentials come from GOOGLE_APPLICATION_CREDENTIALS
// (real project) or from the emulator env vars (FIRESTORE_EMULATOR_HOST,
// FIREBASE_AUTH_EMULATOR_HOST). Never hardcode keys here.
import { initializeApp, getApps, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

export function isEmulator() {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);
}

export function init() {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID || (isEmulator() ? 'demo-appero' : 'appero-store');
    if (isEmulator()) initializeApp({ projectId });
    else {
      if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        throw new Error('Set GOOGLE_APPLICATION_CREDENTIALS (service account file) or use the emulators (FIRESTORE_EMULATOR_HOST).');
      }
      initializeApp({ projectId, credential: applicationDefault() });
    }
  }
  return { db: getFirestore(), auth: getAuth() };
}

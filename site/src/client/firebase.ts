// Firebase web SDK, initialised lazily. Config is public by design (PUBLIC_FIREBASE_*).
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { firebaseWebConfig as base } from '../firebase.config';

const env = import.meta.env;
export const DEMO = env.PUBLIC_DEMO_ADMIN === 'true';
export const USE_EMULATORS = env.PUBLIC_USE_EMULATORS === 'true';

export const firebaseConfigured = (): boolean => true;

let wired = false;
export function firebaseApp() {
  if (getApps().length) return getApp();
  return initializeApp(USE_EMULATORS
    ? { apiKey: 'demo-key', projectId: 'demo-appero' }
    : {
        apiKey: env.PUBLIC_FIREBASE_API_KEY || base.apiKey,
        authDomain: env.PUBLIC_FIREBASE_AUTH_DOMAIN || base.authDomain,
        projectId: env.PUBLIC_FIREBASE_PROJECT_ID || base.projectId,
        storageBucket: env.PUBLIC_FIREBASE_STORAGE_BUCKET || base.storageBucket,
        messagingSenderId: env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID || base.messagingSenderId,
        appId: env.PUBLIC_FIREBASE_APP_ID || base.appId,
      });}
export function auth() {
  const a = getAuth(firebaseApp());
  wire();
  return a;
}
export function db() {
  const d = getFirestore(firebaseApp());
  wire();
  return d;
}
function wire() {
  if (wired || !USE_EMULATORS) return;
  wired = true;
  connectAuthEmulator(getAuth(firebaseApp()), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(getFirestore(firebaseApp()), '127.0.0.1', 8080);
}

// Firebase web config of the production project. Public by design: access is
// enforced by Firestore rules, not by hiding these values. PUBLIC_FIREBASE_*
// env vars override them (e.g. for a staging project).
// Analytics is intentionally not used: the store does not track its visitors.
export const firebaseWebConfig = {
  apiKey: 'AIzaSyAvsXmGNU9F-LcPIhOYtmEPDzL0hD7Xe1s',
  authDomain: 'appero-store.firebaseapp.com',
  projectId: 'appero-store',
  storageBucket: 'appero-store.firebasestorage.app',
  messagingSenderId: '203462908202',
  appId: '1:203462908202:web:53193fa961e1ea04ace653',
};

// Session state for the auth islands (sign-in, personal area, admin).
// Public pages never load Firebase: the header reads the small profile cache below.
import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, DEMO, firebaseConfigured } from './firebase';
import { lang } from './dom';

export interface Session {
  uid: string;
  name: string;
  photo: string;
  provider: 'github' | 'google';
  login?: string;
  admin: boolean;
  reviewer: boolean;
}
export const CACHE_KEY = 'appero.user';

function cache(s: Session | null) {
  try {
    if (s) localStorage.setItem(CACHE_KEY, JSON.stringify({ uid: s.uid, name: s.name, photo: s.photo, provider: s.provider, login: s.login, staff: s.admin || s.reviewer }));
    else localStorage.removeItem(CACHE_KEY);
  } catch { /* storage unavailable */ }
}

export const demoSession: Session = { uid: 'demo-admin', name: 'Demo Admin', photo: '', provider: 'github', login: 'demo-admin', admin: true, reviewer: false };

async function fromUser(u: User): Promise<Session> {
  const tok = await u.getIdTokenResult();
  const pid = u.providerData[0]?.providerId ?? '';
  return {
    uid: u.uid, name: u.displayName || u.email || 'APPerò', photo: u.photoURL ?? '',
    provider: pid.includes('github') ? 'github' : 'google',
    login: (u as unknown as { reloadUserInfo?: { screenName?: string } }).reloadUserInfo?.screenName,
    admin: tok.claims.admin === true, reviewer: tok.claims.reviewer === true,
  };
}

/** Calls cb(null) when signed out, cb(session) when signed in. Returns unsubscribe. */
export function watchSession(cb: (s: Session | null) => void): () => void {
  if (DEMO) { cache(demoSession); queueMicrotask(() => cb(demoSession)); return () => {}; }
  if (!firebaseConfigured()) { queueMicrotask(() => cb(null)); return () => {}; }
  return onAuthStateChanged(auth(), async (u) => {
    if (!u) { cache(null); cb(null); return; }
    const s = await fromUser(u);
    cache(s);
    cb(s);
    syncProfile(u, s).catch(() => {});
  });
}

/** Keeps users/{uid} in step with the profile and the language chosen on the site. */
async function syncProfile(u: User, s: Session) {
  const l = (localStorage.getItem('appero.lang') as 'it' | 'en' | null) ?? lang();
  const ref = doc(db(), 'users', u.uid);
  const exists = (await getDoc(ref)).exists();
  await setDoc(ref, {
    displayName: s.name, photoURL: s.photo, ...(s.login ? { githubLogin: s.login } : {}), lang: l, ...(exists ? {} : { createdAt: serverTimestamp() }),
  }, { merge: true });
}

export async function saveLang(uid: string, l: 'it' | 'en') {
  try { localStorage.setItem('appero.lang', l); } catch { /* ignore */ }
  if (DEMO || !firebaseConfigured()) return;
  await setDoc(doc(db(), 'users', uid), { lang: l }, { merge: true });
}

export async function signOut() {
  cache(null);
  if (!DEMO && firebaseConfigured()) await fbSignOut(auth());
}

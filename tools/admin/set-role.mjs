// Set store roles (custom claims) on a Firebase Auth user.
// Usage: npm run admin:set-role -- --email you@example.com --role admin
//        npm run admin:set-role -- --uid <uid> --role reviewer
//        --role none removes both roles. Existing unrelated claims are preserved.
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { init } from './lib.mjs';

export const ROLES = ['admin', 'reviewer', 'none'];

export async function setRole(auth, { email, uid, role }) {
  email = email?.trim() || undefined; uid = uid?.trim() || undefined;
  if (!ROLES.includes(role)) throw new Error(`--role must be one of: ${ROLES.join(', ')}`);
  if (uid && uid.includes('@')) { email = email || uid; uid = undefined; } // an email typed in the uid field
  if (!email && !uid) throw new Error('Provide --email or --uid');
  const user = uid ? await auth.getUser(uid) : await auth.getUserByEmail(email);
  const claims = { ...(user.customClaims || {}) };
  delete claims.admin;
  delete claims.reviewer;
  if (role !== 'none') claims[role] = true;
  await auth.setCustomUserClaims(user.uid, claims);
  return { uid: user.uid, claims };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { email: { type: 'string' }, uid: { type: 'string' }, role: { type: 'string' } } });
  const { auth } = init();
  const res = await setRole(auth, values);
  console.log(`uid ${res.uid}: claims now ${JSON.stringify(res.claims)} (the user must sign out and in again)`);
}

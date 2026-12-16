import { describe, it, before, after } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { ref, getBytes, uploadBytes, deleteObject } from 'firebase/storage';
import { makeEnv } from './helpers.mjs';

let env;
before(async () => {
  env = await makeEnv('demo-appero-st');
  // The system (Admin SDK) writes the screenshots: simulate it with the rules disabled.
  await env.withSecurityRulesDisabled(async (c) => {
    await uploadBytes(ref(c.storage(), 'reviews/acme--rev/r0001/01-home-mobile.jpg'), new Uint8Array([0xff, 0xd8, 0xff]), { contentType: 'image/jpeg' });
    await uploadBytes(ref(c.storage(), 'other/file.png'), new Uint8Array([1, 2, 3]));
  });
});
after(async () => { await env.cleanup(); });

const SHOT = 'reviews/acme--rev/r0001/01-home-mobile.jpg';
const ctxs = {
  anon: () => env.unauthenticatedContext(),
  user: () => env.authenticatedContext('u1'),
  reviewer: () => env.authenticatedContext('rev', { reviewer: true }),
  admin: () => env.authenticatedContext('adm', { admin: true }),
};

describe('storage: only the review screenshots are public, nobody writes from a client', () => {
  for (const [name, get] of Object.entries(ctxs)) {
    it(`${name} reads a review screenshot`, () => assertSucceeds(getBytes(ref(get().storage(), SHOT))));
    it(`${name} cannot write or delete a review screenshot`, async () => {
      await assertFails(uploadBytes(ref(get().storage(), SHOT), new Uint8Array([1, 2, 3])));
      await assertFails(uploadBytes(ref(get().storage(), 'reviews/acme--rev/r0002/new.jpg'), new Uint8Array([1, 2, 3])));
      await assertFails(deleteObject(ref(get().storage(), SHOT)));
    });
    it(`${name} cannot read or write any other path`, async () => {
      await assertFails(getBytes(ref(get().storage(), 'other/file.png')));
      await assertFails(uploadBytes(ref(get().storage(), 'other/file.png'), new Uint8Array([1, 2, 3])));
      await assertFails(getBytes(ref(get().storage(), 'reviews/acme--rev/loose.jpg')));
    });
  }
});

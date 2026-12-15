import { describe, it, before, after } from 'node:test';
import { assertFails } from '@firebase/rules-unit-testing';
import { ref, getBytes, uploadBytes } from 'firebase/storage';
import { makeEnv } from './helpers.mjs';

let env;
before(async () => { env = await makeEnv('demo-appero-st'); });
after(async () => { await env.cleanup(); });

describe('storage (denied everywhere in Phase 0)', () => {
  const ctxs = {
    anon: () => env.unauthenticatedContext(),
    user: () => env.authenticatedContext('u1'),
    admin: () => env.authenticatedContext('adm', { admin: true }),
  };
  for (const [name, get] of Object.entries(ctxs)) {
    it(`${name} cannot read`, () => assertFails(getBytes(ref(get().storage(), 'any/file.png'))));
    it(`${name} cannot write`, () => assertFails(uploadBytes(ref(get().storage(), 'any/file.png'), new Uint8Array([1, 2, 3]))));
  }
});

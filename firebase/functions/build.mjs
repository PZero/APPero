// Bundles src/ (and the shared quality engine in tools/lib, the schema and the category list)
// into a single dist/index.js, so `firebase deploy --only functions` uploads everything it needs
// without duplicating logic and without reaching outside this folder.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [path.join(here, 'src/index.js')],
  outfile: path.join(here, 'dist/index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // Installed by the Cloud Functions build from package.json "dependencies".
  external: ['firebase-admin', 'firebase-admin/*', 'firebase-functions', 'firebase-functions/*', 'google-auth-library'],
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  legalComments: 'none',
  logLevel: 'info',
});

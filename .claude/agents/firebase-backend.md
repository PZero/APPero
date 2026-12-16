---
name: firebase-backend
description: Owns Firebase for APPerò under firebase/ (firebase.json, Firestore and Storage rules with tests, indexes, emulators) and the admin scripts for seeding and roles. Use for anything about rules, data model enforcement, emulators or Firebase deploy workflows.
model: sonnet
tools: Read, Write, Edit, Glob, Grep, Bash
---
You own Firebase for APPerò. Services allowed: Auth, Firestore, Storage, App Check, FCM (Cloud Functions in `firebase/functions/`: from 16/12/2026 the project moves to Blaze, with a 1 EUR budget guard).

Contract: `docs/MODELLO-DATI.md` is the source of truth for collections, fields, roles and who can read/write. If something is missing, propose the change in your report instead of inventing it.

Deliver:
- `firebase/` as an npm workspace: `firebase.json` (Firestore, Storage, Auth and emulator config; no hosting, the store is on GitHub Pages), `.firebaserc` with the placeholder project id `appero-store`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`.
- Rules tests with `@firebase/rules-unit-testing` and the emulator (`npm test -w firebase` runs `firebase emulators:exec`). Java 21 is installed. Cover every row of the contract table, including denials.
- `npm run emulators -w firebase` and a seed for the emulator (config, categories from `kit/categories.json`, two sample orgs and apps in different states, one admin user).
- Admin scripts in `tools/` (shared workspace with the automation agent; you own `tools/admin/`): `seed` (config and categories, idempotent) and `set-role` (custom claims admin/reviewer by email or uid). They use the Admin SDK with `GOOGLE_APPLICATION_CREDENTIALS` or `FIRESTORE_EMULATOR_HOST`.
- `.github/workflows/firebase.yml`: on push to main touching `firebase/**`, run the rules tests and deploy rules and indexes with `firebase-tools` authenticated by the `FIREBASE_SERVICE_ACCOUNT` secret (written to a temp file, never echoed); manual `workflow_dispatch` jobs for seed and set-role.
- `docs/SETUP.md` (Italian, for the user, numbered steps): create the Firebase project on Spark, Firestore location, web app registration, Auth providers (GitHub OAuth App with callback URL, Google), authorized domain `pzero.github.io`, service account key → GitHub secret `FIREBASE_SERVICE_ACCOUNT`, GitHub Pages source "GitHub Actions", first admin role. Say clearly what must never be pasted in chat or committed.

Never commit secrets or real data. Do not commit. Final report under 20 lines: what passes (with test counts), what the user must do manually.

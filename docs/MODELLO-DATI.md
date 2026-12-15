# Modello dati Firestore (Fase 0)

Contratto condiviso fra store (`site/`), regole (`firebase/`) e automazioni (`tools/`). Nomi di campi e collezioni in inglese. Ogni modifica va fatta qui **prima** che nel codice.

Firestore è l'unica fonte di verità. Le scritture "di sistema" (scoperta, verifiche, generazione pagine) le fa solo l'Admin SDK dalle GitHub Actions; il client scrive solo quanto indicato nelle regole.

## Ruoli
- Ruoli di store: custom claim di Firebase Auth `admin: true`, `reviewer: true` (impostati con `npm run admin:set-role`).
- Ruoli di organizzazione: `orgs/{orgId}/members/{uid}.role` = `owner` | `admin` | `editor` (usati dalla Fase 2).

## Collezioni

| Percorso | Contenuto | Lettura | Scrittura |
|---|---|---|---|
| `config/store` | `freeAppsDefault` (1), `rulesVersion` ("2027.1"), `languages` (["it","en"]), `contentVersion` (numero, aumenta a ogni cambio pubblico) | tutti | admin |
| `categories/{id}` | `name {it,en}`, `order`, `parent` (solo sottocategorie di `games`), `icon` | tutti | admin |
| `orgs/{orgId}` | `githubLogin`, `githubId`, `type` (`user`/`organization`), `name`, `avatarUrl`, `plan` ("free"), `bonuses[]` (`value`, `reason`, `expiresAt?`, `by`, `at`), `createdAt` | tutti | sistema; admin per `bonuses` e `plan` |
| `orgs/{orgId}/members/{uid}` | `role`, `githubLogin`, `addedAt` | membri, admin | sistema, admin |
| `apps/{appId}` | vedi sotto | pubbliche: tutti; altre: admin, revisori, membri dell'org | sistema; admin/revisore solo `status`, `review`, `updatedAt`, `publishedAt` (il revisore solo da `in_review` a `published`/`rejected`, con `review.by` = suo uid) |
| `apps/{appId}/checks/{checkId}` | esito di una verifica, vedi sotto | come l'app | sistema |
| `users/{uid}` | `displayName`, `photoURL`, `githubLogin?`, `lang`, `createdAt` | il proprietario | il proprietario (non può scrivere ruoli) |
| `discoveryRuns/{runId}` | `startedAt`, `finishedAt`, `found`, `created`, `updated`, `errors[]` | admin | sistema |

Identificativi:
- `orgId` = login GitHub del proprietario del repo, minuscolo (es. `pzero`).
- `appId` = `{owner}--{repo}` minuscolo (es. `pzero--meteo`).
- Rotte del sito: segmenti in inglese per entrambe le lingue (`/it/app/{slug}/`, `/en/app/{slug}/`, `/it/categories/{id}/`).
- `slug` pubblico = nome del repo in minuscolo; in caso di conflitto `{repo}-{owner}`.

## `apps/{appId}`
```
orgId, slug,
repo: { owner, name, id, url, defaultBranch },
url,                       // da appero.json
status,                    // vedi stati
listing: {
  name, shortName,         // dal manifest
  subtitle: {it?, en?}, description: {it?, en?},
  category, secondaryCategory?,
  languages[], iconUrl, iconMaskable, screenshots[{url, width, height, formFactor}],
  privacyPolicy, support, themeColor, backgroundColor
},
release: { tag, name, publishedAt, notes: {it?, en?}, url },
quality: { score, blocking, rulesVersion, checkedAt, checkId },
pendingRelease?: { tag, checkId, result: 'fail', at },  // new release that failed checks on a published app; listing/release stay as approved; cleared when a later release passes
review: { decision, notes, publicNote?: {it?, en?}, by, at },   // decision: approved | rejected; notes interne, publicNote = nota del curatore "Perché è qui"
createdAt, updatedAt, publishedAt?
```

## Stati di un'app
`discovered` → `checking` → `rejected` | `in_review` → `published` → (`checking` a ogni nuova release) | `suspended` → `removed`.

- Link non funzionante o `appero.json` non valido = `rejected` automatico, con report.
- Solo admin/revisore porta un'app da `in_review` a `published` o `rejected`.
- Se cambiano solo versione e note, l'app pubblicata resta `published` (aggiornamento automatico); se cambiano nome, icona, URL o descrizione torna `in_review`.

## `apps/{appId}/checks/{checkId}`
```
trigger: discovery | release | manual,
releaseTag, startedAt, finishedAt, rulesVersion,
result: pass | fail, score,
areas: { reachability: {score}, installability: {score}, listing: {score}, ... },
findings: [{ id, area, level: blocking | improve | tip, title, why, evidence, fix, docsUrl }]
```
File pesanti (icone, screenshot, report): fino al piano Blaze stanno in un repo GitHub servito da Pages, non in Cloud Storage (regole Storage: tutto negato).

In Fase 0 le aree controllate sono raggiungibilità, `appero.json`, manifest e service worker di base; il motore completo arriva in Fase 1.

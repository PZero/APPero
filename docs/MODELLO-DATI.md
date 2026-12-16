# Modello dati Firestore (Fase 0)

Contratto condiviso fra store (`site/`), regole (`firebase/`) e automazioni (`tools/`). Nomi di campi e collezioni in inglese. Ogni modifica va fatta qui **prima** che nel codice.

Firestore è l'unica fonte di verità. Le scritture "di sistema" (scoperta, verifiche, generazione pagine) le fa solo l'Admin SDK, dalle GitHub Actions o dalle Cloud Functions (piano Blaze, dal 16/12/2026: server MCP, orologio, ricontrolli notturni); il client scrive solo quanto indicato nelle regole.

## Ruoli
- Ruoli di store: custom claim di Firebase Auth `admin: true`, `reviewer: true` (impostati con `npm run admin:set-role`).
- Ruoli di organizzazione: `orgs/{orgId}/members/{uid}.role` = `owner` | `admin` | `editor` (usati dalla Fase 2).

## Collezioni

| Percorso | Contenuto | Lettura | Scrittura |
|---|---|---|---|
| `config/store` | `freeAppsDefault` (1), `freeReviewRounds` (2, giri di revisione AI gratuiti per app), `rulesVersion` ("2027.1"), `languages` (["it","en"]), `contentVersion` (numero, aumenta a ogni cambio pubblico) | tutti | admin |
| `categories/{id}` | `name {it,en}`, `order`, `parent` (solo sottocategorie di `games`), `icon` | tutti | admin |
| `orgs/{orgId}` | `githubLogin`, `githubId`, `type` (`user`/`organization`), `name`, `avatarUrl`, `plan` ("free"), `bonuses[]` (`value`, `reason`, `expiresAt?`, `by`, `at`), `createdAt` | tutti | sistema; admin per `bonuses` e `plan` |
| `orgs/{orgId}/members/{uid}` | `role`, `githubLogin`, `addedAt` | membri, admin | sistema, admin |
| `apps/{appId}` | vedi sotto | pubbliche: tutti; altre: admin, revisori, membri dell'org | sistema; admin/revisore solo `status`, `review`, `updatedAt`, `publishedAt` (il revisore solo da `in_review` a `published`/`rejected`, con `review.by` = suo uid) |
| `apps/{appId}/checks/{checkId}` | esito di una verifica, vedi sotto | come l'app | sistema |
| `apps/{appId}/reviews/{roundId}` | giro di revisione AI, vedi "Revisore AI" | tutti (dato pubblico, stessa politica di `get_status`) | sistema; admin solo il campo `approval` di un giro `awaiting_approval` |
| `apps/{appId}/reviews/{roundId}/private/admin` | parte riservata di un giro (note grezze, sospetto di iniezione di prompt) | admin, revisori | solo sistema |
| `users/{uid}` | `displayName`, `photoURL`, `githubLogin?`, `lang`, `createdAt` | il proprietario | il proprietario (non può scrivere ruoli) |
| `discoveryRuns/{runId}` | `startedAt`, `finishedAt`, `found`, `created`, `updated`, `errors[]` | admin | sistema |
| `verifications/{siteKey}` | prova di proprietà dei siti web, vedi sotto | nessuno (solo server) | solo server |
| `rateLimits/{key}` | contatori anti-abuso del server MCP, vedi sotto | nessuno (solo server) | solo server |

Identificativi:
- `orgId` = login GitHub del proprietario del repo, minuscolo (es. `pzero`).
- `appId` = `{owner}--{repo}` minuscolo (es. `pzero--meteo`).
- Ingresso web (sito https qualsiasi, senza GitHub): `orgId` = `web--{host}` (host minuscolo, i punti diventano `-`, es. `web--meteo-example-com`); `appId` = `{orgId}--{pathslug}` dove `pathslug` è il percorso dell'URL dell'app minuscolo con i segmenti uniti da `-` (caratteri non alfanumerici ridotti a `-`), oppure `root` se il percorso è `/` (es. `web--meteo-example-com--root`). Gli id GitHub restano invariati. Un sito con un solo file well-known ospita una sola app (quella indicata in `url`).
- Rotte del sito: segmenti in inglese per entrambe le lingue (`/it/app/{slug}/`, `/en/app/{slug}/`, `/it/categories/{id}/`).
- `slug` pubblico (ingresso GitHub) = nome del repo in minuscolo; in caso di conflitto `{repo}-{owner}`.
- `slug` pubblico (ingresso web) = nome dell'app (dal manifest) trasformato in slug; in caso di conflitto si aggiunge `-2`, `-3`, ...

## `apps/{appId}`
```
orgId, slug,
source: { type: 'github', owner, repo }                  // ingresso GitHub (percorso esistente)
      | { type: 'web', origin, startUrl, manifestUrl },   // ingresso web: origine https, URL dell'app, URL del manifest
repo: { owner, name, id, url, defaultBranch },  // solo ingresso GitHub; assente per le app web
url,                       // da appero.json
status,                    // vedi stati
listing: {
  name, shortName,         // dal manifest
  subtitle: {it?, en?}, description: {it?, en?},
  category, secondaryCategory?,
  languages[], iconUrl, iconMaskable, screenshots[{url, width, height, formFactor}],
  privacyPolicy, support, themeColor, backgroundColor
},
release: { tag, name, publishedAt, notes: {it?, en?}, url },   // app web: tag = `version` del file well-known, url = '' (nessuna release GitHub)
quality: { score, blocking, rulesVersion, checkedAt, checkId },
pendingRelease?: { tag, checkId, result: 'fail', at },  // new release that failed checks on a published app; listing/release stay as approved; cleared when a later release passes
reviewRounds?: { used, freeLimit, total, resetAt, latest: { id, status, appVersion } },   // contatori dei giri di revisione AI, scritti solo dal sistema
review: { decision, notes, publicNote?: {it?, en?}, by, at },   // decision: approved | rejected; notes interne, publicNote = nota del curatore "Perché è qui"
createdAt, updatedAt, publishedAt?
```

## Stati di un'app
`discovered` → `checking` → `rejected` | `in_review` → `published` → (`checking` a ogni nuova release) | `suspended` → `removed`.

- Link non funzionante o `appero.json` non valido = `rejected` automatico, con report.
- Solo admin/revisore porta un'app da `in_review` a `published` o `rejected`.
- Se cambiano solo versione e note, l'app pubblicata resta `published` (aggiornamento automatico); se cambiano nome, icona, URL o descrizione torna `in_review`.
- App web: una `version` diversa nel file well-known di un'app pubblicata si comporta come una nuova Release GitHub (stessa logica di `pendingRelease`: se i controlli falliscono l'app resta pubblicata con la scheda approvata e si registra `pendingRelease`). Il ricontrollo avviene alla prossima richiesta `submit_app` o nel giro notturno.

## `apps/{appId}/checks/{checkId}`
```
trigger: discovery | release | manual,
releaseTag, startedAt, finishedAt, rulesVersion,
result: pass | fail, score,
areas: { reachability: {score}, installability: {score}, listing: {score}, ... },
findings: [{ id, area, level: blocking | improve | tip, title, why, evidence, fix, docsUrl }]
```
File pesanti (icone, screenshot, report): icone e immagini della scheda stanno nel repo dell'app; **Cloud Storage** ospita solo gli screenshot dei giri di revisione AI (`reviews/{appId}/{roundId}/`, sezione "Revisore AI"), tutto il resto è negato.

In Fase 0 le aree controllate sono raggiungibilità, `appero.json`, manifest e service worker di base; il motore completo arriva in Fase 1.

## Ingresso web (senza GitHub)
Seconda porta d'ingresso, usata dal server MCP (`firebase/functions/`). L'app deve comunque essere una PWA installabile sulla propria origine https (porta 443, niente credenziali nell'URL, niente IP).

**Prova di proprietà**: il file `{origin}/.well-known/appero.json` ha lo stesso schema di `appero.json` (`kit/schema/appero.v1.json`) con due campi opzionali in più, `verification` (stringa `appero-<token>`) e `version` (stringa, es. `1.0.0`). Il percorso GitHub continua a funzionare senza questi campi. Per l'ingresso web:
- `verification` è obbligatorio e deve coincidere con il token emesso da `start_verification`;
- `url` deve avere la stessa origine del file e coincidere con l'URL inviato;
- i file `description` (Markdown) sono percorsi relativi risolti rispetto a `url` (es. `https://sito/app/` + `store/description.it.md`);
- `version` è consigliata: senza, il controllo emette un'indicazione "improve" e l'app non riceve aggiornamenti automatici.

**`verifications/{siteKey}`** (`siteKey` = `orgId` web). Solo server, ai client è negato tutto.
```
origin, nonce, tokenHash,    // token = "appero-" + 32 esadecimali derivati da nonce+siteKey; si salva l'hash SHA-256
createdAt, expiresAt,        // scadenza 14 giorni; start_verification è idempotente finché non scade
verifiedAt?                  // impostato al primo invio riuscito; da allora il token non scade ma deve restare nel file
```

**`orgs/{orgId}` per le organizzazioni web**: `type: 'web'`, `name` (host), `origin`, `plan`, `bonuses[]`, `createdAt`; senza `githubLogin`/`githubId`.

**`rateLimits/{key}`** (solo server): `{ count, windowStart, windowMs, updatedAt }`. Chiavi: `{azione}:ip:{hash}` (l'IP è salvato solo come hash SHA-256 troncato) e `{azione}:site:{siteKey}`.
Limiti: `check_app` 30/ora per IP; `start_verification` 20/giorno per IP; `submit_app` 10/giorno per sito e 30/giorno per IP; `get_status` 120/ora per IP; tetto globale 3000 chiamate/ora.

**Soglia gratuita**: un'org web (come quelle GitHub) non può avere più app attive (`checking`, `in_review`, `published`) di `config/store.freeAppsDefault` più i bonus validi; oltre il limite `submit_app` non crea la nuova app e lo dice.

**Lettura dello stato**: `get_status` è leggibile da chiunque conosca l'URL dell'app. È a bassa sensibilità: restituisce solo stato, punteggio, esito dei controlli automatici (che descrivono un sito già pubblico) e la nota pubblica del revisore (`review.publicNote`); mai `review.notes`, `review.by` o altri campi privati.


## Revisore AI (16/12/2026)
Un agente AI (Claude, tramite l'API di Anthropic, nel workflow `.github/workflows/ai-review.yml`) esegue i controlli di giudizio di `docs/qualita/CHECKLIST.md` e **propone** un esito per ogni controllo, con prove. L'admin decide solo: Approva / Chiedi modifiche. Elenco macchina dei controlli: `kit/review/controls.json`, generato dalla checklist con `npm run review:controls -w tools` (un test fallisce se i due divergono). Ogni controllo ha `kind`: `ai` (lo giudica l'AI), `device` (serve un dispositivo reale: esito sempre `needs_human`), `auto` (motore automatico, non lo giudica l'AI).

### Giri di revisione
- Id del giro: `r0001`, `r0002`, ... (numero progressivo per app, non riparte mai).
- **I primi 2 giri per app sono gratuiti e partono da soli** (`config/store.freeReviewRounds`). Dal terzo il giro nasce `awaiting_approval` e parte solo dopo l'approvazione di un admin. Il contatore `apps.reviewRounds.used` riparte da 0 quando l'app viene **pubblicata** (così gli aggiornamenti hanno di nuovo 2 giri gratuiti).
- Un giro nasce quando l'app è `in_review` e: lo sviluppatore chiama `submit_app` (`trigger: submit` la prima volta, `resubmit` dopo), oppure la scoperta/giro notturno trova un'app in revisione senza giro per quella versione (`nightly`). `admin`: giro creato dal sistema su richiesta dell'admin, sempre gratuito.
- Non nasce un nuovo giro se ce n'è uno attivo (`queued`, `awaiting_approval`, `running`), né se la versione è già stata rivista e non è cambiato nulla (un `submit_app` identico non consuma giri).
- Un giro `failed` per colpa nostra (chiave mancante, errore tecnico) restituisce il giro gratuito (`used` scende di 1).

### `apps/{appId}/reviews/{roundId}`
```
number, cycleNumber,               // progressivo assoluto; posizione nel ciclo (1 = primo giro dopo l'ultima pubblicazione)
free,                              // false se serve l'approvazione
trigger,                           // submit | resubmit | nightly | admin
status,                            // queued | awaiting_approval | running | done | failed
appVersion, model,
app?: { name, iconUrl },           // copia dei soli dati pubblici della scheda (nome dal manifest, URL https assoluto dell'icona, '' se assente), scritta alla creazione e aggiornata alla pubblicazione: la pagina del report mostra nome e icona anche di un'app non ancora pubblicata
createdAt, dispatchedAt?, startedAt, finishedAt,
approval?: { by, at },             // scritto dal pannello admin (solo se status = awaiting_approval); una Cloud Function mette il giro in `queued` e lo avvia
failReason?,                       // es. "revisore AI non configurato"
results: [{ id, area, outcome, confidence, rationale: {it, en}, evidence: [{ type, ref, note }] }],
                                   // outcome: pass | improve | blocking | tip | not_applicable | needs_human; confidence 0..1;
                                   // evidence.type: screenshot | network | text | dom; per screenshot, ref = nome file in `screenshots`
areaScores: { FUN?, INS?, ... },   // 0..100, solo aree con almeno un controllo giudicato
overall,                           // 0..100 oppure null; media pesata come nella checklist
counts: { pass, improve, blocking, tip, not_applicable, needs_human },
summary: { it, en },
screenshots: [{ name, path, viewport, caption, width, height, bytes }],   // path in Firebase Storage
inventory: { thirdPartyHosts: [{host, count, types[]}], cookiesBeforeConsent: [{name, domain, days}],
             storageKeys: {local[], session[]}, cookieBanner: {detected, vendor, hasReject, hasAccept, bannerAfterReload},
             offline: {works}, consoleErrors },       // mai valori di cookie o di storage
usage: { calls, inputTokens, outputTokens, cacheReadTokens, cacheCreationTokens, estimatedCostUsd, tokenCap, capReached }
```
`results` contiene solo i controlli `ai` e `device`. I punteggi li ricalcola il sistema dai risultati, non si fida del file. `apps/{appId}/reviews/{roundId}/private/admin`: `{ injectionSuspected, notes, createdAt }` (solo admin e revisori).

### Screenshot (Storage)
`reviews/{appId}/{roundId}/{nn-nome}.jpg`: JPEG, al massimo 200 KB l'uno e 12 per giro (Playwright non produce WebP). Lettura pubblica solo per questo percorso; scrittura solo dal sistema (Admin SDK). Ogni altro percorso resta negato.

### Cosa vede chi conosce l'URL (`get_status`)
Oltre ai campi già indicati: `reviewRounds { used, freeLimit, freeLeft, awaitingApproval, latestStatus }`, `latestReview { roundId, number, overall, counts, summary, areaScores }` (se l'ultimo giro è `done`) e `reportUrl { it, en }` = `https://pzero.github.io/APPero/{lang}/report/{appId}/`. Nessun campo riservato.

### Sicurezza e costi
- Il contenuto dell'app è dato non fidato: il prompt di sistema lo dice, l'output è vincolato da uno schema (`outcome` in un elenco chiuso, id solo di quel lotto, nessun campo di azione) e rivalidato prima di scrivere; gli esiti non possono essere più severi del livello del controllo.
- Tre job: `prepare` e `publish` hanno la chiave Firebase, `review` ha solo `ANTHROPIC_API_KEY` (e il browser gira in un passo senza segreti).
- Modello unico in `tools/review/model.js`, tetto rigido di token per giro, uso e costo stimato registrati in `usage`.

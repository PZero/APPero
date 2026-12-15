<p align="center">
  <img src="docs/assets/banner.svg" alt="APPerò — Progressive Web App boutique" width="100%">
</p>

<p align="center">
  <img alt="Stato: fase 0 in corso" src="https://img.shields.io/badge/stato-fase%200%20in%20corso-FF7A59?style=for-the-badge">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-only-6C5CFF?style=for-the-badge&logo=pwa&logoColor=white">
  <img alt="Firebase" src="https://img.shields.io/badge/Firebase-backend-FFCA28?style=for-the-badge&logo=firebase&logoColor=black">
  <img alt="GitHub Pages" src="https://img.shields.io/badge/GitHub%20Pages-hosting-222222?style=for-the-badge&logo=github&logoColor=white">
  <img alt="IT · EN" src="https://img.shields.io/badge/lingue-IT%20%C2%B7%20EN-3DDC97?style=for-the-badge">
</p>

<p align="center">
  <a href="#-italiano"><b>🇮🇹 Italiano</b></a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#-english"><b>🇬🇧 English</b></a>
</p>

---

## 🇮🇹 Italiano

> **APPerò** /ap·pe·ˈrɔ/ — *app* + *“ah, però!”*: l'esclamazione che ti scappa davanti a una cosa fatta davvero bene.

APPerò è una **boutique di Progressive Web App**. In vetrina entrano solo le app che superano **controlli tecnici automatici molto severi** e una **revisione umana**. Chi non passa riceve un report dettagliato per migliorare e riprovare.

### 🗺️ Stato e roadmap

Siamo in **Fase 0 · Fondamenta** (dal 15/12/2026). Il cancello della fase: un'app di prova attraversa tutto il flusso, dalla scoperta alla pagina pubblicata.

- [x] **Progettazione funzionale** · architettura, flussi, motore di qualità, vetrine e piani
- [ ] **Fase 0 · Fondamenta** · Firebase, GitHub Pages, Auth, modello dati, auto-discovery e Kit APPerò *(in corso)*
- [ ] **Fase 1 · MVP** · prime app in vetrina, motore di qualità completo, pagine IT/EN indicizzate
- [ ] **Fase 2 · Apertura agli sviluppatori** · report completo, recensioni, vetrina Studio
- [ ] **Fase 3 · Esperienza boutique** · tutti i layout, badge verificati, collezioni, notifiche
- [ ] **Fase 4 · Sostenibilità** · piani per sviluppatori e vetrine

Il flusso della Fase 0:

```mermaid
flowchart LR
    A([Repo con topic appero-pwa]) --> B[Scoperta notturna<br/>GitHub Actions]
    B --> C[Verifiche base<br/>raggiungibilità · appero.json · manifest · service worker]
    C -- non superate --> R[Report allo sviluppatore]
    C -- superate --> F[(Firestore<br/>stato: in revisione)]
    F --> H[Revisione nel pannello admin]
    H -- approvata --> P([Pagine statiche su GitHub Pages])
    H -- rifiutata --> R
```

### 🛠️ Come entra un'app

Lo store **trova da solo** le app pronte: niente moduli, niente registrazione. Il repo deve essere pubblico e avere:

1. **App online** su HTTPS, con manifest completo e service worker.
2. **Un file `appero.json`** nella root del repo, solo con quello che il manifest non dice.
3. **Il workflow `.github/workflows/appero.yml`**, che esegue i controlli a ogni push.
4. **Il topic `appero-pwa`** sul repo, e una **GitHub Release** per ogni nuova versione.

Guida unica per persone e AI: **[`docs/kit/APPERO.md`](docs/kit/APPERO.md)** (bozza). Lo starter pronto è in [`kit/starter/`](kit/starter/); il repo modello separato `APPero-starter` è in arrivo.

### 📁 Struttura del progetto

```
site/       store Astro statico IT/EN (GitHub Pages), PWA, accesso e pannello di revisione
firebase/   regole Firestore e Storage, indici, emulatori, test delle regole
tools/      scoperta notturna, verifiche base, seed e ruoli (script Node)
kit/        file per gli sviluppatori: schema appero.json, categorie, starter
docs/       stato, decisioni, modello dati, setup, guida APPERO.md, design
.github/    workflow: CI, scoperta, verifiche, Firebase, GitHub Pages
```

### 💻 Sviluppo locale

Servono Node 22 (e Java 21 per gli emulatori Firebase). Dalla radice del repo:

```bash
npm install                          # una volta sola
npm run dev                          # store in locale (di norma http://localhost:4321/APPero/)
npm run build                        # build statico in site/dist
npm test                             # test di tools e regole Firebase
npm run emulators                    # emulatori Firebase, interfaccia su http://localhost:4000
npm run seed:emulator -w firebase    # dati demo, con gli emulatori attivi
npm run admin:seed                   # config e categorie (serve un account di servizio o gli emulatori)
npm run admin:set-role -- --email tu@example.com --role admin
```

La configurazione una tantum del progetto Firebase è in **[`docs/SETUP.md`](docs/SETUP.md)**.

### 🤝 Contribuire

Apri prima una issue per discutere il cambiamento. Le regole di progetto sono in [`CLAUDE.md`](CLAUDE.md) e il contratto dei dati in [`docs/MODELLO-DATI.md`](docs/MODELLO-DATI.md). Mai committare chiavi, token, file `.env` o account di servizio.

<p align="right"><a href="#-english">🇬🇧 English ↓</a></p>

---

## 🇬🇧 English

> **APPerò** /ap·pe·ˈrɔ/ — *app* + *“ah, però!”*: the Italian “ah, wow!” you can't hold back when something is done really well.

APPerò is a **Progressive Web App boutique**. Only apps that pass **very strict automated technical checks** and a **human review** make it to the showcase. Apps that don't pass get a detailed report with what they need to improve and try again.

### 🗺️ Status and roadmap

We are in **Phase 0 · Foundations** (since 15/12/2026). The gate for this phase: a test app goes through the whole flow, from discovery to a published page.

- [x] **Functional design** · architecture, flows, quality engine, storefronts and plans
- [ ] **Phase 0 · Foundations** · Firebase, GitHub Pages, Auth, data model, auto-discovery and APPerò Kit *(in progress)*
- [ ] **Phase 1 · MVP** · first apps in the showcase, full quality engine, indexed IT/EN pages
- [ ] **Phase 2 · Opening to developers** · full report, ratings, Studio storefront
- [ ] **Phase 3 · Boutique experience** · all layouts, verified badges, collections, notifications
- [ ] **Phase 4 · Sustainability** · plans for developers and storefronts

The Phase 0 flow:

```mermaid
flowchart LR
    A([Repo with appero-pwa topic]) --> B[Nightly discovery<br/>GitHub Actions]
    B --> C[Basic checks<br/>reachability · appero.json · manifest · service worker]
    C -- not passed --> R[Report to the developer]
    C -- passed --> F[(Firestore<br/>status: in review)]
    F --> H[Review in the admin panel]
    H -- approved --> P([Static pages on GitHub Pages])
    H -- rejected --> R
```

### 🛠️ How an app gets in

The store **finds ready apps on its own**: no forms, no sign-up. The repo must be public and have:

1. **Your app online** over HTTPS, with a complete manifest and a service worker.
2. **An `appero.json` file** at the root of the repo, with only what the manifest doesn't say.
3. **The `.github/workflows/appero.yml` workflow**, which runs the checks on every push.
4. **The `appero-pwa` topic** on the repo, and a **GitHub Release** for every new version.

One guide for people and AI: **[`docs/kit/APPERO.md`](docs/kit/APPERO.md)** (draft). The starter is in [`kit/starter/`](kit/starter/); the separate `APPero-starter` template repo is coming soon.

### 📁 Project structure

```
site/       static Astro store IT/EN (GitHub Pages), PWA, sign-in and review panel
firebase/   Firestore and Storage rules, indexes, emulators, rules tests
tools/      nightly discovery, basic checks, seed and roles (Node scripts)
kit/        files for developers: appero.json schema, categories, starter
docs/       status, decisions, data model, setup, APPERO.md guide, design
.github/    workflows: CI, discovery, checks, Firebase, GitHub Pages
```

### 💻 Local development

You need Node 22 (and Java 21 for the Firebase emulators). From the repo root:

```bash
npm install                          # once
npm run dev                          # store locally (usually http://localhost:4321/APPero/)
npm run build                        # static build in site/dist
npm test                             # tools and Firebase rules tests
npm run emulators                    # Firebase emulators, UI on http://localhost:4000
npm run seed:emulator -w firebase    # demo data, with the emulators running
npm run admin:seed                   # config and categories (needs a service account or the emulators)
npm run admin:set-role -- --email you@example.com --role admin
```

The one-time Firebase project setup is in **[`docs/SETUP.md`](docs/SETUP.md)** (Italian).

### 🤝 Contributing

Please open an issue first to discuss the change. Project rules are in [`CLAUDE.md`](CLAUDE.md) and the data contract in [`docs/MODELLO-DATI.md`](docs/MODELLO-DATI.md). Never commit keys, tokens, `.env` files or service accounts.

<p align="right"><a href="#-italiano">🇮🇹 Italiano ↑</a></p>

---

<p align="center">
  <sub>Fatto con cura in Italia · Crafted with care in Italy</sub><br>
  <sub><b>APPerò</b> — ah, però!</sub>
</p>

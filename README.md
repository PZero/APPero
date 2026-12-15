<p align="center">
  <img src="docs/assets/banner.svg" alt="APPerò — Progressive Web App boutique" width="100%">
</p>

<p align="center">
  <img alt="Stato: in progettazione" src="https://img.shields.io/badge/stato-in%20progettazione-FF7A59?style=for-the-badge">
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

APPerò è una **boutique di Progressive Web App**. Non è un catalogo infinito: in vetrina entrano solo le app che superano **controlli tecnici automatici molto severi** e una **revisione umana**. Chi non passa riceve un report dettagliato con tutto ciò che serve per migliorare e riprovare.

### ✨ Perché APPerò

<table>
  <tr>
    <td width="33%" valign="top">
      <h4>💎 Qualità in vetrina</h4>
      Poche app, tutte verificate e verificate di nuovo nel tempo. Se un'app peggiora, esce dalla vetrina.
    </td>
    <td width="33%" valign="top">
      <h4>🔬 Controlli da laboratorio</h4>
      Browser automatici su Chromium, WebKit e Firefox misurano offline, prestazioni, accessibilità, sicurezza e privacy.
    </td>
    <td width="33%" valign="top">
      <h4>🧭 Un report che insegna</h4>
      Ogni segnalazione dice cosa non va, perché conta, la prova misurata e come risolverla. Anche quando l'app viene rifiutata.
    </td>
  </tr>
</table>

### 🛍️ Per chi cerca app

- **Vetrina in stile App Store**: icone, schede curate, screenshot, novità, cronologia delle versioni e recensioni moderate.
- **Badge verificati**, non dichiarati: *funziona offline*, *nessun tracciamento*, *senza pubblicità*, *nessun account*, *accessibile*, *open source*.
- **Apri e prova subito**: una PWA non va scaricata per essere provata.
- **Guida all'installazione** su misura per il tuo dispositivo e browser.
- **Segui** le tue app preferite e ricevi una notifica a ogni novità.

### 🛠️ Per chi sviluppa

Lo store **trova da solo** le app pronte: niente moduli, niente registrazione. Il repo deve essere pubblico e avere:

1. **App online** su HTTPS, con manifest completo e service worker.
2. **Un file `appero.json`** nella root del repo, solo con quello che il manifest non dice.
3. **Il workflow `.github/workflows/appero.yml`**: a ogni push esegue il motore di qualità e ti mostra il report.
4. **Il topic `appero-pwa`** sul repo.
5. **Una GitHub Release** per ogni nuova versione: le note di rilascio diventano la sezione “Novità”.

Per prepararlo c'è una guida unica, **`APPERO.md`**, che va bene per progetti nuovi e già avviati e che puoi far seguire anche alla tua AI: *“Segui APPERO.md e prepara questo progetto per APPerò”*. Se parti da zero, il repo modello **`APPero-starter`** ha già tutto: basta “Use this template”.

```json
{
  "url": "https://mario.github.io/meteo/",
  "category": "weather",
  "subtitle": { "it": "Previsioni semplici e offline", "en": "Simple offline forecasts" },
  "description": { "it": "store/description.it.md", "en": "store/description.en.md" },
  "privacyPolicy": "https://mario.github.io/meteo/privacy.html",
  "languages": ["it", "en"]
}
```

```mermaid
flowchart LR
    A([Nuova release]) --> B[Controlli automatici]
    B --> C{Bloccanti?}
    C -- no --> D[Revisione umana]
    C -- sì --> R[Report nel workflow e sullo store]
    D --> E{Approvata?}
    E -- sì --> V([⭐ In vetrina])
    E -- no --> R
    R -. correggi e rilascia .-> A
```

Grazie al workflow riceverai anche lo **stato di qualità su ogni commit** (es. `APPerò Quality: 86/100`), una **pagina sviluppatore** e, se vuoi, una **vetrina brandizzata** con layout disegnati dallo store.

### 🔬 Il motore di qualità

| Area | Cosa misuriamo |
|---|---|
| 🌐 Raggiungibilità | HTTPS, certificato, risposte, stabilità per più giorni |
| 📲 Installabilità | Manifest completo, icone `maskable`, criteri del browser, iPhone |
| 🔌 Offline | Rete scollegata, app ricaricata: deve mostrare contenuto vero |
| ⚡ Prestazioni | Lighthouse su mobile, mediana di 3 esecuzioni: LCP, CLS, reattività, peso |
| ♿ Accessibilità | axe-core, contrasto, lingua, zoom, tastiera |
| 🔐 Sicurezza | Header, contenuti misti, librerie vulnerabili, segreti nel repo |
| 🕵️ Privacy | Tracker di terze parti, cookie prima del consenso, permessi all'apertura |
| 🧩 Compatibilità | Chromium, WebKit e Firefox, telefono, tablet e desktop |
| 📝 Scheda | Testi IT/EN, screenshot, icone, privacy policy |

Ogni area ha un punteggio da 0 a 100 e un minimo da superare. Le regole hanno un numero di versione, e quando diventano più severe le app hanno un periodo per adeguarsi.

### 🏗️ Architettura

```mermaid
flowchart LR
    subgraph Dev[Progetto candidato]
        R[Repo GitHub<br/>appero.json · topic · release]
        L[App pubblicata<br/>HTTPS · service worker]
    end
    subgraph GH[GitHub · lato store]
        DS[Scoperta notturna<br/>GitHub Actions]
        AC[GitHub Actions<br/>motore di qualità]
        GP[GitHub Pages<br/>store statico IT/EN]
    end
    subgraph FB[Firebase]
        FS[(Firestore)]
        ST[(Cloud Storage)]
        US[Auth · App Check · FCM]
    end
    R -- topic appero-pwa --> DS --> AC
    AC --> L
    AC --> FS
    AC --> ST
    AC --> GP
    GP <--> FS
    GP <--> US
    U([Utenti e Google]) --> GP
```

### 🗺️ Roadmap

- [x] **Progettazione funzionale** · architettura, flussi, motore di qualità, vetrine e piani
- [ ] **Fase 0 · Fondamenta** · Firebase, GitHub Pages, Auth, modello dati, auto-discovery e Kit APPerò
- [ ] **Fase 1 · MVP** · prime app in vetrina, motore di qualità base, pagine IT/EN indicizzate
- [ ] **Fase 2 · Apertura agli sviluppatori** · report completo, revisione, recensioni, vetrina Studio
- [ ] **Fase 3 · Esperienza boutique** · tutti i layout, editor visivo, badge verificati, collezioni, notifiche
- [ ] **Fase 4 · Sostenibilità** · piani per sviluppatori e vetrine

<p align="right"><a href="#-english">🇬🇧 English ↓</a></p>

---

## 🇬🇧 English

> **APPerò** /ap·pe·ˈrɔ/ — *app* + *“ah, però!”*: the Italian “ah, wow!” you can't hold back when something is done really well.

APPerò is a **Progressive Web App boutique**. It is not an endless catalogue: only apps that pass **very strict automated technical checks** and a **human review** make it to the showcase. Apps that don't pass get a detailed report with everything they need to improve and try again.

### ✨ Why APPerò

<table>
  <tr>
    <td width="33%" valign="top">
      <h4>💎 A curated showcase</h4>
      Few apps, all verified, and verified again over time. If an app gets worse, it leaves the showcase.
    </td>
    <td width="33%" valign="top">
      <h4>🔬 Lab-grade checks</h4>
      Automated browsers on Chromium, WebKit and Firefox measure offline support, performance, accessibility, security and privacy.
    </td>
    <td width="33%" valign="top">
      <h4>🧭 A report that teaches</h4>
      Every finding says what is wrong, why it matters, the measured evidence and how to fix it. Even when the app is rejected.
    </td>
  </tr>
</table>

### 🛍️ For people looking for apps

- **An App Store–style showcase**: icons, curated pages, screenshots, what's new, version history and moderated reviews.
- **Verified badges**, not self-declared: *works offline*, *no tracking*, *no ads*, *no account needed*, *accessible*, *open source*.
- **Open and try right away**: a PWA doesn't need a download to be tried.
- **Install guide** tailored to your device and browser.
- **Follow** your favourite apps and get notified about every update.

### 🛠️ For developers

The store **finds ready apps on its own**: no forms, no sign-up. The repo must be public and have:

1. **Your app online** over HTTPS, with a complete manifest and a service worker.
2. **An `appero.json` file** at the root of the repo, with only what the manifest doesn't say.
3. **The `.github/workflows/appero.yml` workflow**: it runs the quality engine on every push and shows you the report.
4. **The `appero-pwa` topic** on the repo.
5. **A GitHub Release** for every new version: the release notes become the “What's new” section.

One guide, **`APPERO.md`**, covers both new and existing projects, and your AI can follow it too: *“Follow APPERO.md and get this project ready for APPerò”*. Starting from scratch? The **`APPero-starter`** template repo has everything: just “Use this template”.

```json
{
  "url": "https://mario.github.io/weather/",
  "category": "weather",
  "subtitle": { "it": "Previsioni semplici e offline", "en": "Simple offline forecasts" },
  "description": { "it": "store/description.it.md", "en": "store/description.en.md" },
  "privacyPolicy": "https://mario.github.io/weather/privacy.html",
  "languages": ["it", "en"]
}
```

```mermaid
flowchart LR
    A([New release]) --> B[Automated checks]
    B --> C{Blocking issues?}
    C -- no --> D[Human review]
    C -- yes --> R[Report in the workflow and on the store]
    D --> E{Approved?}
    E -- yes --> V([⭐ In the showcase])
    E -- no --> R
    R -. fix and release .-> A
```

Thanks to the workflow you also get a **quality status on every commit** (e.g. `APPerò Quality: 86/100`), a **developer page** and, if you like, a **branded storefront** with layouts designed by the store.

### 🔬 The quality engine

| Area | What we measure |
|---|---|
| 🌐 Reachability | HTTPS, certificate, responses, stability over several days |
| 📲 Installability | Complete manifest, `maskable` icons, browser criteria, iPhone |
| 🔌 Offline | Network unplugged, app reloaded: it must show real content |
| ⚡ Performance | Lighthouse on mobile, median of 3 runs: LCP, CLS, responsiveness, weight |
| ♿ Accessibility | axe-core, contrast, language, zoom, keyboard |
| 🔐 Security | Headers, mixed content, vulnerable libraries, secrets in the repo |
| 🕵️ Privacy | Third-party trackers, cookies before consent, permissions on load |
| 🧩 Compatibility | Chromium, WebKit and Firefox, phone, tablet and desktop |
| 📝 Listing | IT/EN texts, screenshots, icons, privacy policy |

Each area has a score from 0 to 100 and a minimum to pass. Rules are versioned, and when they get stricter, apps get time to catch up.

### 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Dev[Candidate project]
        R[GitHub repo<br/>appero.json · topic · releases]
        L[Live app<br/>HTTPS · service worker]
    end
    subgraph GH[GitHub · store side]
        DS[Nightly discovery<br/>GitHub Actions]
        AC[GitHub Actions<br/>quality engine]
        GP[GitHub Pages<br/>static store IT/EN]
    end
    subgraph FB[Firebase]
        FS[(Firestore)]
        ST[(Cloud Storage)]
        US[Auth · App Check · FCM]
    end
    R -- topic appero-pwa --> DS --> AC
    AC --> L
    AC --> FS
    AC --> ST
    AC --> GP
    GP <--> FS
    GP <--> US
    U([Users and Google]) --> GP
```

### 🗺️ Roadmap

- [x] **Functional design** · architecture, flows, quality engine, storefronts and plans
- [ ] **Phase 0 · Foundations** · Firebase, GitHub Pages, Auth, data model, auto-discovery and APPerò Kit
- [ ] **Phase 1 · MVP** · first apps in the showcase, core quality engine, indexed IT/EN pages
- [ ] **Phase 2 · Opening to developers** · full report, review, ratings, Studio storefront
- [ ] **Phase 3 · Boutique experience** · all layouts, visual editor, verified badges, collections, notifications
- [ ] **Phase 4 · Sustainability** · plans for developers and storefronts

<p align="right"><a href="#-italiano">🇮🇹 Italiano ↑</a></p>

---

<p align="center">
  <sub>Fatto con cura in Italia · Crafted with care in Italy</sub><br>
  <sub><b>APPerò</b> — ah, però!</sub>
</p>

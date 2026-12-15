# Pagine della Fase 0

Convenzioni valide per tutte le pagine:
- Larghezze di riferimento **360 / 768 / 1280**; contenitore `.container` (max 1200 px, gutter 16/24/40). Le tre colonne di layout sotto sono "@360 / @768 / @1280".
- Rotte proposte (base `/APPero`, segmenti in inglese in entrambe le lingue così il cambio lingua sostituisce solo il prefisso): `/{lang}/`, `/{lang}/categories/`, `/{lang}/categories/{id}/`, `/{lang}/app/{slug}/`, `/{lang}/signin/`, `/{lang}/me/`, `/{lang}/admin/`. `lang` = `it` | `en`. `/` → script che sceglie la lingua (preferenza salvata, poi `navigator.language`), con link visibili IT/EN in `<noscript>`.
- Ogni pagina: `<html lang>`, `<title>` "{Pagina} · APPerò", meta description per lingua, `hreflang` reciproci + `x-default`, link "Salta al contenuto" (`.skip-link`) come primo elemento focalizzabile, un solo `<h1>`.
- Stati comuni: **loading** = skeleton della forma finale (solo parti client: auth, admin); **errore** = Empty state variante `error` con "Riprova"; **offline** = toast "Sei offline. Mostriamo l'ultima versione salvata." / "You're offline. Showing the last saved version." e pagina offline se la pagina non è in cache.
- Testi tra virgolette: IT / EN.

## 1. Header e navigazione
**Layout.** Barra sticky alta `--header-h` (56/64/64), sfondo `--color-bg` all'88% con `backdrop-filter: blur(12px) saturate(1.4)`; bordo inferiore `--color-border` che appare solo dopo 8 px di scroll (classe aggiunta da IntersectionObserver su un sentinel, niente listener di scroll).
- @360: wordmark a sinistra; a destra solo Language switch compatto ("IT"/"EN"); l'account sta nella tab bar ("Tu"). Navigazione principale in una **tab bar in basso** (fissa, 64 px + `env(safe-area-inset-bottom)`): "Scopri"/"Discover" (home), "Categorie"/"Categories", "Tu"/"You" (area personale o accesso). Icona 24 px + etichetta `--text-xs`, attivo = `--color-text`, stroke icona 2.25 e pallino 4 px sotto l'etichetta, inattivo = `--color-text-2`.
- @768: niente tab bar; voci inline accanto al wordmark ("Scopri", "Categorie"), a destra Lingua + "Accedi" (Button secondary small) o avatar.
- @1280: come 768, contenuto allineato al `.container`.

**Wordmark.** "APP" peso 800 colore `--wordmark-app` (luce: terracotta; buio: gradiente) + "erò" colore `--color-text`, Inter 800, 22 px, `letter-spacing: -0.02em`. È un link alla home con `aria-label="APPerò, home"`.

**Account** (@768+ nell'header, @360 voce "Tu"). Disconnesso: "Accedi" / "Sign in" → `/signin/?next={pagina}`. Connesso: avatar → menu (Dialog variante `menu` ancorato): nome, "La tua area"/"Your area", "Pannello revisione"/"Review panel" (solo con claim `admin` o `reviewer`), "Esci"/"Sign out". Stato auth sconosciuto (primo caricamento): cerchio skeleton 32 px, mai il pulsante "Accedi" che poi scompare.

**A11y.** `<header>` + `<nav aria-label="Principale"/"Main">`; voce attiva `aria-current="page"`; la tab bar è un secondo `<nav aria-label="Sezioni"/"Sections">`. Ordine focus: skip link → wordmark → voci → lingua → account.

## 2. Footer
Sfondo `--color-surface-2`, padding `--space-7` sopra. Colonne: 1 @360, 3 @768/1280.
1. Wordmark + "Poche app. Tutte fatte bene." / "Few apps. All made well."
2. "Per sviluppatori" / "For developers": "Porta la tua PWA" (→ Kit `APPERO.md` sullo store), "Come valutiamo le app" / "How we rate apps" (→ regole del motore), "Codice del motore" (GitHub).
3. "Lo store": "Privacy", "Contatti" / "Contact", Language switch esteso.
Riga finale `--text-xs`: "© 2026 APPerò · Regole 2027.1". @360 lasciare spazio per la tab bar (padding-bottom = altezza tab bar).

## 3. Home ("Scopri")
Obiettivo: far aprire un'app; con poche app, far capire che è una boutique che sta aprendo, non un negozio vuoto.

**Blocchi, in ordine** (la composizione dipende da N = app pubblicate):
1. **Hero editoriale** (sempre). Eyebrow "Boutique di Progressive Web App" / "Progressive Web App boutique"; titolo `.display` Fraunces: "Poche app. *Tutte fatte bene.*" / "Few apps. *All made well.*" (seconda frase in corsivo, colore `--color-accent`); lead: "Ogni app supera controlli tecnici severi e la revisione di una persona. Il punteggio è pubblico." / "Every app passes strict technical checks and a human review. The score is public." @360 allineato a sinistra, padding-top `--space-7`; @768/1280 max 760 px. Nessuna immagine: la tipografia è l'immagine.
2. **In vetrina** (N ≥ 1): Featured card dell'app più recente pubblicata (o scelta dall'admin in futuro). Card `--radius-xl`, sfondo `--brand-night` in entrambi i temi, testo chiaro; icona 96/128/128, nome, sottotitolo, Score badge "large", pulsanti "Apri" + "Dettagli". @1280 a destra il primo screenshot in `.shot` (h 400). @360 screenshot nascosto.
3. **Nuove arrivate / New arrivals** (N ≥ 2): N 2–5 → lista di App row (1 colonna @360, 2 colonne @768/1280). N ≥ 6 → griglia di App tile (3 / 4 / 6 colonne), massimo 12, link "Vedi tutte"/"See all" (→ Categorie).
4. **Come scegliamo / How we choose** (sempre; sotto le app se N ≥ 1, subito dopo l'hero se N = 0). Tre passi in riga (colonna @360): 1 "Controlli automatici" — "Velocità, offline, accessibilità, sicurezza e privacy, misurati." 2 "Revisione umana" — "Una persona prova l'app prima che entri." 3 "Punteggio pubblico" — "Vedi cosa funziona bene, area per area." Numeri in Fraunces 40 px `--color-accent`.
5. **Categorie con app** (N ≥ 1): chip orizzontali delle sole categorie con ≥ 1 app, con conteggio.
6. **Invito sviluppatori** (sempre): pannello `--color-surface`, "Hai una PWA fatta bene?" / "Built a great PWA?" + "Ti diciamo esattamente cosa migliorare, gratis." / "We'll tell you exactly what to improve, for free." + Button secondary "Porta la tua app" / "Bring your app" → Kit.

**N = 0 ("la boutique apre").** Dopo l'hero, Empty state variante `opening`: tre squircle fantasma 80 px (`--color-surface-2`, bordo tratteggiato 1.5 px `--color-border-strong`, leggermente ruotati −4°/0°/4°), titolo Fraunces "Gli scaffali si stanno riempiendo." / "The shelves are filling up.", testo "Stiamo provando le prime app una per una. Torna presto." / "We're trying the first apps one by one. Come back soon.", azione primaria "Porta la tua app" / "Bring your app". Poi blocchi 4 e 6.

**Interazioni.** Tile e row interi cliccabili (→ pagina app); i pulsanti "Apri" interni restano azioni separate (vedi COMPONENTI, App row). Nessun carosello automatico.

## 4. Categorie (elenco)
`<h1>` "Categorie" / "Categories". Due gruppi:
1. **"Con app" / "With apps"**: Category card (icona 24 px in quadrato `--radius-sm` `--color-accent-soft`, nome, "3 app"). Griglia 1 / 2 / 3 colonne, ordine per `order`.
2. **"In attesa della prima app" / "Waiting for their first app"**: elenco compatto (2 / 3 / 4 colonne) di link testuali `--color-text-2` con icona 20 px. Le sottocategorie di Giochi compaiono solo nella pagina Giochi.
Con N = 0 il gruppo 1 è assente e sopra c'è la riga "Le prime app arrivano presto." / "The first apps are coming soon.".

Icone (Lucide, ISC, SVG inline al build): books `book-open`, business `briefcase`, developer-tools `code`, education `graduation-cap`, entertainment `clapperboard`, finance `wallet`, food-drink `utensils`, games `gamepad-2`, graphics-design `pen-tool`, health-fitness `heart-pulse`, kids `baby`, lifestyle `sofa`, magazines-newspapers `newspaper`, medical `stethoscope`, music `music`, navigation `compass`, news `radio`, photo-video `camera`, productivity `check-square`, reference `library`, shopping `shopping-bag`, social-networking `message-circle`, sports `trophy`, travel `plane`, utilities `wrench`, weather `cloud-sun`; sottocategorie di giochi: `gamepad-2`.

## 5. Pagina categoria
Breadcrumb `--text-sm` "Categorie › Giochi"; `<h1>` nome. Giochi: riga di chip delle sottocategorie (scroll orizzontale @360) con "Tutti" attivo.
- N ≥ 1: lista App row (1 / 2 / 2 colonne), ordine: più recenti. Nessuna paginazione in Fase 0.
- N = 0: Empty state `category`: icona categoria 48 px, "Ancora nessuna app in {Categoria}." / "No apps in {Category} yet.", "Le aggiungiamo solo quando superano i nostri controlli." / "We only add them once they pass our checks.", azioni "Scopri le altre app" (primary, → home) e "Hai un'app di questo tipo?" (link → Kit). Pagina con `<meta name="robots" content="noindex">` finché vuota.

## 6. Pagina app
Obiettivo: decidere in 10 secondi e aprire/installare.

**Testata.**
- @360: icona 96 a sinistra, a destra nome (`--text-2xl` semibold, max 2 righe), "di {org.name}" / "by {org.name}" (`.meta`, testo, non link in Fase 0), sottotitolo (`--text-md` `--color-text-2`, max 2 righe). Sotto, a tutta larghezza: riga azioni [Installa (primary) | Apri (secondary)] 50/50, alte 48. Poi **riga fatti** scorrevole orizzontalmente, separatori verticali: Punteggio "94/100 Eccellente", Categoria, Lingue "IT · EN", Versione "v1.4".
- @768: icona 128, azioni accanto al testo (allineate in basso, larghezza auto), riga fatti intera.
- @1280: come 768; contenuto in colonna principale 760 px + colonna laterale 320 px (dal blocco Screenshot in giù la colonna laterale ospita Qualità e Informazioni, sticky top `--header-h + 24px`).

**Sezioni** (separate da `.divider`, titoli `h2` `--text-2xl`):
1. **Screenshot**: `.shot-rail` con tutte le immagini `narrow` (o `wide` @1280 se presenti, altrimenti narrow). Frecce prev/next solo @768+ (Button icon, `aria-controls` rail); click su uno screenshot → Dialog `fullscreen` con immagine e frecce/swipe, Esc chiude.
2. **Descrizione**: `.prose`, testo troncato a 6 righe con "Altro" / "More" (button che espande, `aria-expanded`). Se manca nella lingua corrente: Badge info "Disponibile solo in inglese" / "Only available in Italian" sopra il testo, e `lang="en"` sul blocco.
3. **Novità / What's new**: "Versione {tag} · {data relativa}", note della release (max 4 righe + "Altro"), link "Note complete su GitHub".
4. **Qualità / Quality**: Score ring 96 px + etichetta + "Regole 2027.1 · verificata {data}" / "Rules 2027.1 · checked {date}"; poi Area bar per ogni area con punteggio (solo le aree controllate; in Fase 0: Raggiungibilità, Installabilità, Contenuti della scheda); link "Come calcoliamo il punteggio" / "How we score". Nessun dettaglio dei finding al pubblico in Fase 0.
5. **Informazioni / Information**: lista definizioni: Sviluppato da, Categoria (link), Lingue, Versione, Aggiornata, Sito dell'app (dominio), "Informativa privacy" (link esterno), "Assistenza" (link esterno), "Codice sorgente" (repo). Link esterni con icona ↗ e testo visually-hidden "(si apre in una nuova scheda)" / "(opens in a new tab)".

**Installa / Apri.**
- **Apri**: `<a href="{url}?ref=appero" target="_blank" rel="noopener">`; registra il click (beacon, non blocca).
- **Installa**: apre l'**Install sheet** (COMPONENTI) già sul dispositivo rilevato; nel sheet il pulsante primario "Apri e installa" / "Open and install" apre l'app in nuova scheda (stesso link) e il sheet resta aperto nella scheda dello store con "Fatto? Torna qui quando vuoi." Rilevazione dal client (`navigator.userAgentData` poi UA): iPhone/iPad Safari · iPhone/iPad altri browser · Android Chrome/Edge/Samsung · Android Firefox · Computer Chrome/Edge · Mac Safari 17+ · Computer Firefox (non installabile: "Su Firefox per computer usala nel browser, o aprila con Chrome, Edge o Safari per installarla.") · Altro. Se lo store gira già come app installata (`display-mode: standalone`) mostrare comunque i passi.
- I due pulsanti sono `<a>`/`<button>` reali anche senza JS: senza JS "Installa" è un link alla stessa pagina con `#installa` che mostra i passi in un `<details>`.

**Stati.** App non più pubblicata (pagina statica rimossa) → 404 con testo dedicato se la rotta era nota ("Questa app non è più in vetrina." / "This app is no longer in the store.").

**SEO/a11y.** JSON-LD `SoftwareApplication` (name, operatingSystem "Web", applicationCategory, url, image). Icona `alt=""` (il nome è accanto); screenshot `alt="{nome}, schermata {i} di {n}"`. Ordine focus: Installa → Apri → screenshot rail → Altro → link.

## 7. Accedi
Pagina centrata, card `--color-surface` max 400 px, `--radius-lg`, padding `--space-6` (@360: senza card, a tutta larghezza).
- `h1` "Accedi ad APPerò" / "Sign in to APPerò"; testo "Per salvare le preferenze e, se sviluppi, seguire le tue app." / "To save your preferences and, if you build apps, follow them."
- Pulsanti a tutta larghezza, altezza 48, icona 20 px a sinistra: "Continua con GitHub" / "Continue with GitHub" (secondary, primo), "Continua con Google" / "Continue with Google" (secondary). Nota `.caption`: "Sviluppi app? Usa GitHub: colleghiamo le tue app automaticamente." / "Build apps? Use GitHub: we link your apps automatically."
- Stati: in corso → pulsante scelto con skeleton/progress interno e testo "Accesso in corso…", l'altro disabilitato; popup bloccato → ripiego su redirect; errore → messaggio inline `role="alert"` sopra i pulsanti ("Accesso non riuscito. Riprova." / "Sign-in didn't work. Try again."); account già esistente con altro provider → "Hai già un account con {provider}. Accedi con quello." Dopo il successo → `next` o area personale, Toast "Bentornato, {nome}" / "Welcome back, {name}".
- Link `.caption` a privacy.

## 8. Area personale ("Tu")
Disconnesso: Empty state `signin` ("Accedi per salvare le tue preferenze." + "Accedi"). Connesso, colonna singola max 640 px:
1. Profilo: avatar 64, nome, account collegato ("Accesso con GitHub · @login").
2. **Preferenze**: Lingua (radio IT/EN, salva su `users/{uid}.lang` e cookie/localStorage; Toast "Preferenza salvata").
3. **Sviluppi app?**: se `githubLogin`: "Le app dei tuoi repo arriveranno qui." + link Kit. (Elenco app per organizzazione dalla Fase 2.)
4. Se claim admin/reviewer: riga link "Pannello revisione".
5. "Esci" (Button ghost danger-text) — conferma non necessaria.
Loading: skeleton di avatar + 3 righe.

## 9. Pannello revisione (admin/revisori)
Solo client, `noindex`, lingua dell'utente. Senza claim: Empty state `forbidden` ("Questa area è riservata ai revisori." + "Torna alla home").

**Coda.** `h1` "Revisione" / "Review". Tabs per stato con conteggio: **In revisione** (default), In verifica, Rifiutate, Pubblicate, Sospese, Scoperte. Ogni riga (Review row): icona 40, nome, org, "release v1.2 · 2 ore fa", Score badge, conteggio finding per livello (es. "0 bloccanti · 3 da migliorare"). Ordine: più vecchie prima in "In revisione" (FIFO), più recenti altrove.
- @360/@768: lista → tocco apre la pagina dettaglio (`/admin/app/{appId}`), back ritorna alla coda conservando tab e scroll.
- @1024+: due pannelli, lista 400 px a sinistra, dettaglio a destra; selezione con frecce ↑/↓ e Invio.
- Vuoto: "Nessuna app in revisione. Ottimo lavoro." / "Nothing to review. Nice work." (per gli altri tab: "Nessuna app in questo stato.").

**Dettaglio.** Testata come pagina app (icona, nome, org, URL cliccabile, repo, release, stato Badge). Poi:
1. **Esito controlli**: Score ring 72 + aree (Area bar) + "Regole 2027.1 · {data}" + link al report completo/issue.
2. **Segnalazioni**: tre gruppi in ordine Bloccanti, Da migliorare, Consigli, ognuno con intestazione e conteggio; Finding card espandibili (chiuse di default, le bloccanti aperte). Se nessuna: "Nessuna segnalazione."
3. **Scheda come la vedrà il pubblico**: anteprima compatta (icona, nome, sottotitolo IT/EN affiancati @768+, screenshot rail, descrizione) con evidenza dei campi mancanti in una lingua.
4. **Decisione** (barra sticky in basso @360, card laterale @1024+): textarea "Note per lo sviluppatore" / "Notes for the developer" (obbligatoria se rifiuti, 4 righe, contatore), pulsanti "Rifiuta" (secondary danger) e "Approva e pubblica" (primary). Con finding bloccanti "Approva" è disabilitato con spiegazione visibile "Ci sono segnalazioni bloccanti." Conferma via Dialog `confirm`: "Pubblicare {nome}? Sarà visibile a tutti entro la prossima generazione del sito." / "Rifiutare {nome}? Lo sviluppatore riceverà le tue note." Esito: Toast + ritorno alla coda alla riga successiva. Errore di scrittura: Toast `error` con "Riprova", la nota non si perde (bozza in sessionStorage).

## 10. 404 e offline
**404**: Empty state `notfound`: titolo Fraunces "Ah, però… qui non c'è niente." / "Well… there's nothing here.", testo "La pagina potrebbe essere stata spostata." / "The page may have moved.", azioni "Torna alla home" (primary), "Sfoglia le categorie". Pagina bilingue se la lingua non si deduce dall'URL (entrambi i testi, IT sopra).
**Offline** (`offline.html` in precache dal service worker): wordmark, icona nuvola barrata 48 px, "Sei offline." / "You're offline.", "Le pagine che hai già visto restano disponibili. Le app si aprono quando torna la rete." / "Pages you've already seen stay available. Apps open when you're back online.", "Riprova" (ricarica). Bilingue, nessuna risorsa esterna, CSS inline.

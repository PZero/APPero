# Pagine (Meraviglia)

Specifiche per pagina della direzione **Meraviglia**. Principi e voce: `PRINCIPI.md`. Componenti e classi: `COMPONENTI.md`. Token e CSS condiviso (già pronti): `site/src/styles/`.
Riferimento visivo: mockup B (home e pagina app) approvato il 15/12/2026.

Convenzioni valide per tutte le pagine:
- Larghezze di riferimento **360 / 390 / 768 / 1280**; `.container` (max 1200, gutter 16/24/40). "@360 / @768 / @1280" = layout per larghezza.
- Rotte invariate (`/{lang}/…`, base `/APPero`). Ogni pagina: `<html lang>`, `<title>` "{Pagina} · APPerò", meta description, `hreflang`, skip link, un solo `<h1>`.
- Sfondo: la nebbia pastello (`--mesh`) è già su `body` (base.css), nessun markup. Le decorazioni (sfere, icone fluttuanti) vanno in un `<div class="deco" aria-hidden="true">` dentro la sezione, che ha `position:relative; isolation:isolate`.
- Testi: chiavi i18n tra parentesi; IT / EN già scritti in `site/src/i18n/`.
- Stati comuni: loading = skeleton della forma finale; errore = Empty state `error` con "Riprova"; offline = toast (`common.offline`).

---
## 1. Header e navigazione
**Layout.** Header sticky alto `--header-h`. Dentro, una **pillola di vetro** (`--color-glass`, `backdrop-filter: blur(16px)`, raggio pill, ombra `--shadow-2`, anello 1 px `--color-glass-edge`), larga quanto il container, staccata 12 px dal bordo superiore (@768+ 18 px). Lo sfondo dell'header è trasparente: la nebbia passa sotto.
- @360: wordmark a sinistra; a destra lingua ("EN") e, se disconnesso, niente "Accedi" (sta nella tab bar "Tu"). Tab bar in basso invariata nella struttura: vetro, voce attiva in inchiostro con pallino violetto 6 px.
- @768+: wordmark, voci "Scopri" / "Categorie" come pillole (attiva: fondo inchiostro, testo `--color-bg`), a destra lingua + "Accedi" (`btn--primary btn--sm`) o avatar.
**Wordmark**: `.wm` (Unbounded 800, pallina viola lucida, "APP" a gradiente). Già pronto via CSS.
**A11y** invariata (nav principale + nav sezioni, `aria-current`).

## 2. Footer
Prima del footer, in tutte le pagine pubbliche tranne sviluppatori e admin, la **CTA band** (`.cta-band`): "Hai fatto un'app che fa dire «ah, però»?" (`home.dev.title`) + "Proponila" (`btn--on-dark btn--lg`, → pagina sviluppatori), due sfere in `.deco` (viola 160 px in alto a destra, limone 60 px in basso). Footer: sfondo trasparente sulla notte della pagina (niente blocco grigio), colonne invariate, tagline `footer.tagline` "Apri. Prova. Ah, però!".

## 3. Home ("Scopri")
Obiettivo: far provare un'app entro il primo schermo.

1. **Hero** (sempre). Centrato a tutte le larghezze, max 960 px.
   - `span.sticker` con `home.eyebrow` "Ogni app provata da una persona vera".
   - `h1.display`: `home.title1` + `<em>` `home.title2` → "Apri. Prova. *Ah, però!*" (l'`em` prende lo stile `.wow`, nessuna classe in più). @360 44 px, @1280 96 px.
   - `p.lead` `home.lead`. Azioni: `btn--primary btn--lg` "Vedi le sorprese" (`home.cta`, → `#oggi`) + `btn--secondary btn--lg` "Come scegliamo" (`home.cta2`, → `#come`). @360 i due pulsanti a tutta larghezza uno per riga se non stanno.
   - **Icone fluttuanti delle app vere**: le prime 3 app pubblicate (ordine home), `img.app-icon.float-icon.floaty` dentro `.deco.deco--visible`, `alt=""`. @1280: 112/96/84 px a sinistra in alto (−12°), a destra in alto (10°), a destra in basso (−6°). @360/@768: piccole (60/54/50 px) in fila sopra lo sticker, centrate (vedi mockup), padding-top dell'hero 104 px per farle stare. Più 3 sfere (corallo 70/30 px, limone 44/26 px, capsula menta solo ≥ 768). Con 0 app: solo sfere. Con 1–2 app: le icone che ci sono + sfere.
   - Il fumetto **"Ah, però!" non va nell'hero** (c'è già nel titolo).
2. **Le sorprese di oggi** (`id="oggi"`, N ≥ 1). Testa di sezione: `h2` `home.new` + `p.meta` `home.new.sub`, a destra "Tutte le app" (`home.seeAll`, `btn--secondary btn--sm`, → categorie) solo se N ≥ 4. Poi `ul.app-cards` con **App card tinte** (tutte fino a 6; prima la più recente, la stessa che oggi è "In vetrina"). Con N = 1: una card sola, @768+ larga 2 colonne (`grid-column: span 2`) con schermata a destra. N ≥ 7: dopo 6 card, griglia di App tile (max 12).
3. **Come arriva qui un'app** (`id="come"`, sempre). `h2` `home.how`, `ol.step-card`×3 (`home.how1..3`).
4. **Scegli una categoria** (N ≥ 1): `.chips` con `chip__dot` colorato per categoria.
5. **CTA band** (vedi §2).
**N = 0**: dopo l'hero Empty state `opening` (tre tessere lucide fluttuanti, `home.empty.title`/`body`, azione "Proponila"), poi 3 e 5.
**Interazioni**: card intere cliccabili (nome stirato) + "Provala" separato. Nessun carosello.

## 4. Categorie (elenco)
`h1` "Categorie". Gruppo "Con app": `soft-card` per categoria (icona in squircle pastello 44 px, nome Unbounded 18, conteggio). Griglia 1/2/3. Gruppo "In attesa della prima app": chip `--quiet` che vanno a capo. N = 0: riga `cats.soon` sopra.

## 5. Pagina categoria
Briciole invariate. Testa: icona categoria in squircle pastello 56 px con sfera decorativa, `h1`.
- N ≥ 1: `ul.app-cards` con App card **compatte** (`app-card--compact`, senza schermata) se N ≤ 6; oltre, righe App row dentro una `soft-card`.
- N = 0: Empty state `category` (tessere lucide), `cats.empty.*`, azioni "Vedi le altre app" (primary) + "Hai un'app così? Proponila" (ghost).

## 6. Pagina app
Obiettivo: decidere in 10 secondi e provarla.

**Stage (testata)** `section.stage` con `style="--app-tint:{themeColor valido}"`, raggio 44, dentro il container, margine top 16 (@768+ 28).
- Colonna sinistra `.stage__l`: icona (`AppIcon` con `class="stage__icon"`, eager), `h1` nome (`--text-4xl`, Unbounded 800), `p.stage__sub` sottotitolo, `p.meta` "di {org}", `.stage__meta`: Medal md + chip (`chip`) categoria (link) + chip lingue. Azioni: "Provala ora" (`btn--primary btn--lg`, esterno, `data-open-app`) + "Come si installa" (`btn--secondary btn--lg`, `data-install-open`, apre l'Install sheet). @360 il secondo pulsante resta visibile sotto il primo a tutta larghezza (tocco ≥ 44, niente nascosto).
- Colonna destra `.stage__r` (`aria-hidden`): due schermate narrow ruotate (−8°/7°) con cornice bianca + `span.bubble.stage__bubble` "Ah, però!" (`home.sticker`). Senza schermate: tre sfere al posto delle schermate. @360: sotto il testo, alta 288 px.
- @1024+: due colonne, altezza min 540.

**Corpo** (griglia `.two`-like: 1 colonna < 1024; @1024+ `1.15fr 1fr`, gap 24, ogni blocco in `soft-card`):
1. **Perché ci ha stupito** (se c'è la nota nella lingua): `h2` `app.curator`, nota come fumetto (`p` su `--color-surface-2`, raggio "6px 24px 24px 24px", 18 px) con avatar-sfera pesca con iniziale del revisore se disponibile, altrimenti senza avatar. Sotto, se non c'è nota, la **Descrizione** prende il posto.
2. **La pagella**: Medal lg (`medal--pop`) con `h2` `app.quality` e `small` `app.rulesChecked`; poi `ul.grades` con le sole aree del controllo, nomi da `grade.{area}` e sottotesti `grade.{area}.d`; link "Come diamo i voti" (`app.howScore`).
3. **Schermate**: `.shot-rail` invariato (frecce @768+, lightbox).
4. **Descrizione** (`.prose` troncata a 6 righe + "Altro"), badge "Disponibile solo in…" invariato.
5. **Novità**, **Informazioni**: invariati nei contenuti, dentro `soft-card`.
6. **Tienila sul telefono** (`app.keep`): tre `step-card` con i passi del dispositivo rilevato (stessi testi dell'Install sheet, 3 passi) + link "Altri dispositivi" che apre lo sheet.

**Try bar** (< 768): `.try-bar` come ultimo figlio del `<main>`: icona 44, nome + `app.tryBar` ("Voto 96 · Da applauso"), "Provala" (`app.try`). Compare (scorrendo dal basso, ferma con movimento ridotto) solo quando "Provala ora" della testata è uscito dallo schermo o è finito sotto l'header: al primo caricamento non copre mai "Come si installa" né la testata. Senza JS resta sempre visibile. Il toast si sposta sopra da solo; `scroll-padding-bottom` tiene focus e ancore sopra tab bar e try bar.
**SEO/a11y/Installa**: invariati (JSON-LD, alt delle schermate, Install sheet con menu nativo dispositivi). Ordine focus: Provala ora → Come si installa → card → schermate → … → try bar.

## 7. Sviluppatori
Stessa struttura di oggi, nuovo vestito:
- Hero: sticker "Per sviluppatori", `h1.display` `dev.title1` + `<em>` `dev.title2` ("Fai dire a tutti *ah, però!*"), lead, CTA "Inizia in 5 passi" (`btn--lg`) + link. Decorazione: una medaglia oro xl finta ("100", `aria-hidden`) che fluttua a destra @1024+, due sfere.
- Offerte: tre `soft-card` con icona in squircle pastello (lilla/limone/menta).
- 5 passi: `step-card` (numero in squircle pastello, non più corsivo serif); "Dove" come `.tag--glass`.
- Box AI: resta card notte (`--brand-night`), pulsante oro "Copia".
- Come diamo i voti: livelli in `soft-card`; aree "Controlliamo oggi" come chip con spunta; "In arrivo" come chip `--quiet` (bordo pieno, nessun tratteggio).
- Guida: sommario a numeri in cerchi lilla (Unbounded), `h3` della guida Unbounded 24.

## 8. Accedi, Area personale
Accedi: `soft-card` centrata max 420 con due sfere dietro (`.deco`), `h1` 36 px, pulsanti GitHub/Google `btn--secondary btn--full`. Area personale: profilo con avatar-sfera, sezioni in `panel`. Testi invariati salvo `signin.welcome` "Ciao, {name}!" e `me.signinEmpty.title`.

## 9. Pannello revisione (admin)
Funzioni invariate (vedi AUDIT-MOBILE.md). Aspetto già applicato dal CSS: griglia stati a riquadri con numeri Unbounded (selezionato violetto pieno), righe come card bianche, finding con barra di livello interna, barra decisione di vetro fissa, dialog raggio 28. Da fare nel markup: dialog di conferma con titolo breve ("Pubblicare {nome}?") + testo sotto (oggi è tutto nel titolo).

## 10. Stati vuoti, 404, offline
- **Vuoti**: sempre `.empty` con tre `ghost-squircle` (ora tessere lucide colorate, niente tratteggi), titolo Unbounded, una frase, un'azione primaria.
- **404** (`site/src/pages/404.astro`): header con `.wm` (togliere stili inline), `.empty.empty--big`: tessera centrale con "?" Unbounded + `span.bubble` "Ah, però…" ruotato sopra (`aria-hidden`), `h1` `notfound.title`, corpo `notfound.body`, azioni "Torna alla home" (primary) + "Sfoglia le categorie" (secondary). IT sopra, EN sotto (invariato). Togliere `.nf__q` (accent-soft con bordo) e usare la tessera lucida.
- **Offline** (`site/public/offline.html`, CSS inline, nessuna risorsa esterna): sfondo `#FBF9FF` con nebbia (stessi 4 radial-gradient di `--mesh`), di notte `#140A24` con nebbia alfa; wordmark con pallina viola CSS; tre sfere CSS (viola, limone, corallo) al posto dell'icona nuvola; `h1` `font-family: "Unbounded Variable", system-ui` (il font c'è solo se in cache: va bene il ripiego); pulsante primario violetto (scuro: lilla con testo `#1A0B2E`), secondario "soft". Testi invariati.

---
## Lavoro sul markup (per l'agente frontend, file per file)
Il CSS è già pronto: con il solo CSS le pagine sono già Meraviglia e nulla si rompe. Questo elenco porta il markup alla direzione completa.

**Layout e shell**
1. `layouts/Layout.astro`: `<meta name="theme-color">` → `#FBF9FF` (chiaro) e `#140A24` (scuro). Inserire la CTA band prima del `<Footer>` (prop `cta={false}` per sviluppatori/admin/accedi). (Font e preload già cambiati.)
2. `public/manifest.webmanifest`: `background_color`/`theme_color` `#FBF9FF`; descrizione IT/EN con `footer.tagline`.
3. `components/Header.astro`: pillola di vetro (§1) dentro `.hdr`; `.hdr` sfondo trasparente; voci nav a pillola con attiva inchiostro; "Accedi" → `btn--primary btn--sm`. Togliere `.wm` scoped `font-size/weight` (lasciare 20–22 px).
4. `components/Footer.astro`: sfondo trasparente (togliere `--color-surface-2`), resto invariato.
5. `components/TabBar.astro`: vetro (`--color-glass` + blur), pallino attivo violetto (`--color-accent`).

**Nuovi componenti**
6. `components/Medal.astro` (COMPONENTI, Medal) — usa `bandLabel`/`scoreAria` di `lib/score.ts` (soglie invariate).
7. `components/AppCard.astro` (App card) — `--app-tint` da `listing.themeColor` validato con `/^#([0-9a-f]{3}|[0-9a-f]{6})$/i`, altrimenti nessuno stile inline. Icona `AppIcon size={56}`.
8. `components/StepCard.astro` (oppure markup diretto con `.step-card`).
9. `components/Deco.astro` (opzionale): sfere ed icone fluttuanti con `aria-hidden`.

**Componenti esistenti**
10. `components/Button.astro`: prop `size="lg"` → `btn--lg`.
11. `components/AppRow.astro`, `AppTile.astro`: `ScoreBadge` → `Medal size="sm"`; AppRow: azione "Provala" invariata (`app.open` ora dice "Provala").
12. `components/FeaturedCard.astro`: non più usata in home (sostituita da AppCard); eliminarla o lasciarla inutilizzata.
13. `components/AppIcon.astro`: fallback iniziale su sfera (`--sphere-*` scelto da hash del nome), Unbounded 800; accettare prop `class`.
14. `components/ScoreRing.astro`: solo admin d'ora in poi; nessun cambio richiesto.
15. `components/InstallSheet.astro`: passi in `step-card` compatte; titolo già nuovo da i18n.
16. `components/EmptyState.astro`: invariato (il CSS rifà le tessere). Rimuovere eventuali ghost-squircle dove non servono.

**Pagine**
17. `pages/[lang]/index.astro`: hero §3.1 (sticker, display con `<em>`, CTA, `.deco` con icone delle prime 3 app + sfere); sezione "Le sorprese di oggi" con `ul.app-cards` + `AppCard` (al posto di FeaturedCard + AppRow); "Come arriva qui un'app" con `step-card`; chip con `chip__dot`; togliere `.invite` (ora CTA band nel layout). Togliere dagli stili scoped `font-style: italic`, `.serif`, `.how__n`, `.invite__h`.
18. `pages/[lang]/app/[slug].astro`: testata → `section.stage` (§6) con "Provala ora" + "Come si installa"; `dl.facts` eliminata (i fatti vanno nelle chip dello stage e in Informazioni); corpo in `soft-card` a due colonne @1024+; Qualità → "La pagella" con `Medal size="lg" pop` + `ul.grades` (`grade.*`); nota curatore a fumetto; sezione "Tienila sul telefono" con 3 `step-card`; `.try-bar` in fondo al main. Togliere `.serif-italic` dalla nota.
19. `pages/[lang]/categories/index.astro` e `components/CategoryCard.astro`: `soft-card`, icona in squircle pastello.
20. `pages/[lang]/categories/[id].astro`: lista con `app-cards` compatte (≤ 6) o AppRow in `soft-card`; testa con squircle pastello.
21. `pages/[lang]/developers.astro`: §7; togliere `serif`, `serif-italic`, `font-style: italic` e `font-family: var(--font-display)` con `font-style` dagli scoped; `.area-chip--soon` senza tratteggio; passi in `step-card`.
22. `pages/[lang]/signin.astro`, `me.astro`: §8.
23. `client/admin.ts`: dialog di conferma con titolo breve + testo (§9); `ScoreBadge` invariato.
24. `pages/404.astro`: §10 (`.wm`, bubble, tessera "?", niente stili inline).
25. `public/offline.html`: §10.
26. `pages/index.astro` (scelta lingua): usa `.wm` e i nuovi pulsanti (già da CSS).

---
## 11. Report di revisione (16/12/2026)
Rotta `/{lang}/report/{appId}/`, `noindex`, senza CTA band. Dati: `apps/{appId}/reviews` (lettura pubblica) + campi pubblici dell'app (schede pubblicate dal build; per le altre `apps/{appId}` solo se chi legge è membro o staff, altrimenti "La tua app"). Demo: `PUBLIC_DEMO_ADMIN=true` o `?demo=1` (fixture `site/src/data/fixtures/review-demo.json`).
**Rotta dinamica su GitHub Pages**: le app pubblicate hanno la pagina generata al build (200). Per ogni altro id GitHub Pages serve `404.html`, il cui script inline (prima del disegno) reindirizza a `/{lang}/report/?app={appId}`; lo shell legge l'id e rimette l'URL bello con `history.replaceState` (anche il link di lingua). Id ammessi: `[a-z0-9][a-z0-9._-]*`.
Ordine (mobile, una colonna; @1024 due colonne):
1. **Testata** `soft-card` tinta col `themeColor`: icona 72, eyebrow, `h1` nome; Medal lg (voto del giro mostrato + "Giro N · data"); pillola del giro più recente ("Giro 2 di 2 gratuiti" / "Giro 3 · In attesa di approvazione" / "In corso…" / "Non riuscito: motivo", solo IT per il motivo) + "Versione · data"; se il giro recente non è finito, riquadro d'attesa e "qui sotto l'ultimo giro completato"; verdetto (bloccanti = fondo rosso tenue con icona; altrimenti menta); "In breve" = riassunto del revisore AI + "Decide sempre una persona".
2. **Grafici** (metodo dataviz; colori `--viz-*` in `styles/report.css`, validati chiaro e scuro):
   - *Esiti*: barra segmentata sottile (14 px, varco 2 px) + legenda con icona, nome e numero: è una parte-del-tutto con ≤ 5 parti, la legenda porta le cifre. "Non si applica" in una riga di testo.
   - *Area per area*: lista di misuratori (un solo colore, valore a fine riga in Unbounded, linea tratteggiata "Minimo 60"; sotto 60 etichetta rossa con icona). Barra sotto il nome < 768, sulla stessa riga da 768. Aree non valutate in una riga di testo.
   - *Giro dopo giro* (solo con ≥ 2 giri completati): linea 2 px con punti e valori, riferimento tratteggiato "Buona · 70", tabella "Vedi i numeri".
   Tooltip solo col mouse; ogni valore è anche testo.
3. **Da sistemare prima**: filtri Area ed Esito (select nativi, uno sotto l'altro su telefono); di base bloccanti → da migliorare → consigli; le voci "da verificare a mano" dietro un pulsante. Ogni voce: Cosa abbiamo visto (motivazione AI), Perché conta (per area), Cosa chiediamo (regola della lista, solo IT), Le prove (miniature → lightbox, rete e cookie con l'inventario, testo/struttura), certezza con tre puntini, codice della voce. I bloccanti sono aperti.
4. **Cosa va già bene**: superati per area, chiusi. 5. **Cosa abbiamo visto al primo avvio**: servizi esterni, cookie prima del consenso, banner (c'è? Rifiuta/X, Accetta, non ricompare), senza rete, errori console, chiavi salvate (mai valori).
6. **Come funzionano i giri** (regola + pallini dei giri gratuiti usati) e **E adesso?** (passi, frase per l'assistente AI su card notte, guida, pagina dell'app se pubblicata).
Stati: skeleton; vuoto ("Il primo giro non è ancora partito"); non trovato; errore con "Riprova". Mai chiavi o JSON a schermo.
Admin: nel dettaglio app la sezione "Revisore AI" (stato del giro, giri gratuiti usati, ultimo giro completato con anello e conteggi, "Apri il report"); per un giro `awaiting_approval` il pulsante "Approva il giro" (solo admin, con conferma) scrive solo `approval: { by, at }`. Nella lista, tag "Giro da approvare".

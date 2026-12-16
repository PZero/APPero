# La lista dei controlli di APPerò

> **Bozza v0.1 · 16/12/2026 · regole `2027.1` → `2027.2` (proposta).** Questo documento è il contratto della boutique: dice, voce per voce, che cosa controlliamo prima di mettere un'app in vetrina. Il motore di qualità è open source, quindi anche questa lista è pubblica.

## 1. Introduzione

### La promessa
APPerò non è una directory: **pubblichiamo un'app in cambio di una revisione seria**. Chi sceglie un'app in vetrina deve poter contare su tre cose: *funziona davvero* (anche installata e senza rete), *è rispettosa* (della privacy, del portafoglio, di chi ha una disabilità) e *è onesta* (fa quello che dice la scheda, nient'altro). Lo sviluppatore, in cambio, riceve un report preciso che gli dice cosa sistemare e come.

### Come si legge la lista
Le voci sono raggruppate in **11 aree**. Ogni voce ha:

- **ID** stabile (es. `SEC-04`): non cambia mai, anche se la voce viene riscritta. Una voce eliminata lascia il suo numero libero per sempre. Gli ID compaiono nel report, nelle note del revisore e nelle risposte del connettore MCP.
- **Cosa verifichiamo**: la regola esatta, con soglie numeriche dove possibile.
- **Come**, con tre modi:
  - **Auto**: controllo automatico leggero (richieste HTTP, intestazioni, manifest, lettura del testo di HTML e JavaScript). Gira ovunque, anche nella Cloud Function.
  - **Browser**: controllo automatico con un **browser vero** (Chromium senza finestra, "headless"; per alcune voci anche WebKit, il motore di Safari) che apre l'app, la usa e misura.
  - **Revisore**: una persona, con il copione della sezione 3. Il revisore registra l'esito con lo stesso ID.
- **Esito** se la voce non è rispettata:
  - **Bloccante**: l'app **non entra** (o esce, se è già pubblicata).
  - **Da migliorare**: l'app può entrare ma **perde punti** nell'area (−10; "Da migliorare ×2" vale −20).
  - **Consiglio**: un suggerimento, **non pesa** sul voto.
- **Oggi**: ✅ già fatto dal motore attuale (`tools/lib/checks.js`, tra parentesi l'id del finding); 🆕 da costruire.

### Il voto da 0 a 100
1. Ogni area parte da 100 e perde 10 punti per ogni "Da migliorare" (20 per "×2"); un bloccante la porta a 0. Minimo 0.
2. Il voto finale è la **media pesata** delle aree:

| Area | Peso | | Area | Peso |
|---|---|---|---|---|
| FUN Funziona davvero | 15 | | PRIV Privacy (con cookie) | 15 |
| INS Si installa | 10 | | SCH Onestà della scheda | 5 |
| OFF Offline e aggiornamenti | 10 | | ETI Etica e contenuti | 5 |
| VEL Velocità e leggerezza | 10 | | CUR Cura da boutique | 5 |
| ACC Accessibilità | 15 | | MAN Manutenzione nel tempo | 0 (stato, non voto) |
| SEC Sicurezza | 10 | | **Totale** | **100** |

   Etica pesa poco sul voto perché quasi tutte le sue voci sono bloccanti: un'app scorretta non viene "votata male", **non entra**. Manutenzione decide sospensioni e rimozioni, non il voto.
3. **Regole di pubblicazione** (tutte insieme):
   - **qualunque bloccante = niente pubblicazione**, automatico o del revisore;
   - nessuna area sotto **60** (come oggi, `MIN_AREA_SCORE`);
   - voto finale **≥ 70** ("Buona"). Sotto 70 il voto si chiama "Da rivedere" ed è visibile solo ad admin e sviluppatore, quindi in vetrina c'è solo da "Buona" in su. Proposta: 70 al lancio, **80 dopo i primi tre mesi** di taratura (vedi domande aperte).
4. Prima della revisione umana (report del workflow e del connettore) le aree e le voci "Revisore" non sono ancora valutate: il voto provvisorio si calcola sulle sole voci automatiche, ripesando le aree presenti, ed è marcato "provvisorio".
5. **Cambi al motore attuale** che questa lista richiede: aree da 4 a 11 (`reachability`→FUN, `installability`→INS, `serviceWorker`→OFF, `listing`→SCH); il Consiglio passa da −3 a 0; nuovo livello di peso "×2".

---

## 2. Le aree

### 2.1 FUN · Funziona davvero
**Perché conta:** chi tocca "Provala" deve trovare un'app che si apre, risponde e non si rompe. Una pagina bianca o un link morto sono la delusione peggiore, e la boutique ci mette la faccia.
*Riferimenti: Apple App Store Review Guidelines 2.1 (completezza) e 4.2 (funzionalità minima); Google Play "Minimum Functionality".*

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| FUN-01 | Indirizzo pubblico e sicuro | `url` presente, `https://`, dominio pubblico (niente IP, localhost, reti private) | Auto · analisi URL | Bloccante | ✅ (`reach.no-url`, `reach.not-https`, `reach.unsafe-host`) |
| FUN-02 | La home risponde | Risposta finale HTTP 200 senza login, entro 15 s | Auto · richiesta HTTP | Bloccante | ✅ (`reach.unreachable`, `reach.status`) |
| FUN-03 | Redirect solo su HTTPS | Nessun passaggio della catena di redirect su `http://` | Auto · catena redirect | Bloccante | ✅ (`reach.redirect-http`) |
| FUN-04 | Pochi redirect | Al massimo 1 redirect prima della home | Auto · catena redirect | Da migliorare | ✅ (`reach.redirects`) |
| FUN-05 | È una pagina HTML | `content-type: text/html` | Auto · intestazioni HTTP | Da migliorare | ✅ (`reach.not-html`) |
| FUN-06 | Niente schermo bianco | Entro 10 s dal caricamento la pagina mostra testo o immagini visibili (almeno 1 elemento visibile con area > 0 sopra la piega) | Browser · Playwright | Bloccante | 🆕 |
| FUN-07 | Niente errori JavaScript | 0 errori non gestiti (`pageerror`) e 0 `console.error` durante caricamento e 30 s di uso automatico (clic sui primi 5 pulsanti visibili) | Browser · log della console | Da migliorare (×2 se ≥ 5 errori) | 🆕 |
| FUN-08 | Risorse proprie tutte caricate | 0 richieste allo stesso dominio con esito 4xx/5xx durante il caricamento | Browser · registro di rete | Da migliorare | 🆕 |
| FUN-09 | Link interni funzionanti | Esplorazione fino a 50 pagine dello stesso sito (profondità 3): 0 link che portano a 404/5xx | Auto (HTML statico) + Browser (app a pagina singola) | Da migliorare (×2 se > 3) | 🆕 |
| FUN-10 | Link esterni funzionanti | Link verso altri siti: nessuno risponde 404/410 o dominio inesistente | Auto · richieste HEAD | Consiglio | 🆕 |
| FUN-11 | Ricarica di una sotto-pagina | Ricaricare direttamente 3 indirizzi interni (es. `/impostazioni`) dà 200 e la pagina giusta, non il 404 dell'hosting | Browser | Da migliorare | 🆕 |
| FUN-12 | Pagina "non trovata" curata | Un indirizzo inesistente mostra una pagina dell'app con ritorno alla home, non l'errore grezzo dell'hosting | Auto · richiesta a un URL casuale | Consiglio | 🆕 |
| FUN-13 | Stati di errore | Con le chiamate a servizi esterni bloccate, l'app mostra un messaggio comprensibile entro 10 s (niente rotella infinita né pagina rotta) | Browser (blocco domini terzi) + Revisore | Da migliorare | 🆕 |
| FUN-14 | Stati vuoti | Al primo avvio, ogni lista o sezione senza dati spiega cosa fare e offre un'azione | Revisore | Da migliorare | 🆕 |
| FUN-15 | Percorso principale completo | Un nuovo utente completa la funzione principale dichiarata nella scheda; se serve un account, lo sviluppatore fornisce credenziali di prova funzionanti | Revisore | Bloccante | 🆕 |
| FUN-16 | Nessun blocco in 10 minuti | 10 minuti di uso reale senza crash, blocchi o perdita di dati | Revisore | Bloccante | 🆕 |
| FUN-17 | Funziona sui motori principali | Percorso principale automatico senza errori su Chromium e WebKit (Safari); Firefox come consiglio | Browser · Playwright (Chromium, WebKit, Firefox) | Bloccante se rotto su Chromium o WebKit; Consiglio su Firefox | 🆕 |

### 2.2 INS · Si installa
**Perché conta:** è il cuore dello store. Un'app di APPerò deve stare sulla schermata Home come un'app vera: icona nitida, nome leggibile, finestra propria, niente pezzi nascosti dal notch.
*Riferimenti: web.dev "Installability criteria"; MDN Web App Manifest; documentazione Apple "Configuring Web Applications".*

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| INS-01 | Manifest presente e leggibile | `<link rel="manifest">`, file raggiungibile, JSON valido | Auto · HTML + richiesta | Bloccante | ✅ (`manifest.link-missing`, `.unreachable`, `.invalid-json`) |
| INS-02 | Nome | `name` (o `short_name`) presente | Auto · manifest | Bloccante | ✅ (`manifest.name`) |
| INS-03 | Nome breve | `short_name` presente (Da migliorare) e lungo al massimo 12 caratteri (Consiglio) | Auto · manifest | Da migliorare / Consiglio | ✅ (`manifest.short-name`, `-long`) |
| INS-04 | Pagina di avvio | `start_url` presente, sullo stesso dominio e dentro `scope` | Auto · manifest | Bloccante | ✅ presenza (`manifest.start-url`); 🆕 dominio e scope |
| INS-05 | Finestra da app | `display` = `standalone`, `fullscreen` o `minimal-ui` | Auto · manifest | Bloccante | ✅ (`manifest.display`) |
| INS-06 | Colori | `theme_color` e `background_color` presenti | Auto · manifest | Da migliorare | ✅ (`manifest.colors`) |
| INS-07 | Identità e lingua | `id` stabile e `lang` presenti | Auto · manifest | Consiglio | ✅ (`manifest.id`, `manifest.lang`) |
| INS-08 | Icone 192 e 512 | Icone 192×192 e 512×512 dichiarate | Auto · manifest | Bloccante | ✅ (`manifest.icon-192`, `-512`) |
| INS-09 | Icona adattiva Android | Icona 512×512 con `purpose: maskable` | Auto · manifest | Bloccante | ✅ (`manifest.icon-maskable`) |
| INS-10 | Immagini dichiarate valide | Ogni icona e screenshot risponde 200 con tipo `image/*` | Auto · richieste | Da migliorare | ✅ (`manifest.*-type`, raggiungibilità) |
| INS-11 | Dimensioni vere | Le dimensioni reali dei PNG/WebP coincidono con `sizes` (lettura dell'intestazione dell'immagine) | Auto · lettura binaria | Da migliorare | 🆕 |
| INS-12 | Viewport | `<meta name="viewport">` con `width=device-width` | Auto · HTML | Da migliorare | ✅ (`html.viewport`) |
| INS-13 | Icona per iPhone | `apple-touch-icon` presente (✅), 180×180 e **senza trasparenza** (iOS riempie di nero) (🆕) | Auto · HTML + immagine | Da migliorare | ✅ / 🆕 |
| INS-14 | Chrome la considera installabile | 0 errori di installabilità (`Page.getInstallabilityErrors` del protocollo di Chrome) | Browser · Chromium | Bloccante | 🆕 |
| INS-15 | Installazione su iPhone | "Condividi → Aggiungi alla schermata Home": icona e nome corretti, si apre senza barra di Safari, barra di stato leggibile | Revisore · iPhone | Da migliorare (Bloccante se non si apre) | 🆕 |
| INS-16 | Installazione su Android | Installazione da Chrome: icona non dentro un quadrato bianco, schermata di avvio con colori del manifest, tasto Indietro di sistema che non chiude l'app al primo tocco dalla home interna | Revisore · Android | Da migliorare | 🆕 |
| INS-17 | Safe area | Se usa `viewport-fit=cover`, il CSS usa `env(safe-area-inset-*)`; su iPhone con notch nessun pulsante o testo sotto notch o barra Home | Auto (CSS) + Revisore (iPhone) | Da migliorare (Bloccante se un comando è irraggiungibile) | 🆕 |
| INS-18 | Resta nella sua finestra | I link interni restano nello `scope` (non aprono il browser); i link esterni dichiarano di uscire | Browser (crawl) + Revisore | Da migliorare | 🆕 |
| INS-19 | Desktop | Installabile da Chrome/Edge desktop; finestra ridimensionabile da 400 a 1280 px senza rotture | Revisore · desktop | Consiglio | 🆕 |

### 2.3 OFF · Offline e aggiornamenti
**Perché conta:** in metro, in aereo, in montagna. Un'app installata che mostra il dinosauro di Chrome tradisce la promessa. E quando lo sviluppatore corregge un errore, la correzione deve arrivare davvero, senza dover svuotare la cache a mano.
*Riferimenti: web.dev "Service worker lifecycle" e "Offline fallback page"; documentazione Workbox.*

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| OFF-01 | Service worker registrato | Chiamata a `navigator.serviceWorker.register()` e file raggiungibile | Auto · lettura JS | Bloccante | ✅ (`sw.not-registered`, `sw.unreachable`, `sw.dynamic-path`) |
| OFF-02 | Tipo corretto | Servito come JavaScript | Auto · intestazioni | Da migliorare | ✅ (`sw.mime`) |
| OFF-03 | Gestisce le richieste | Ascolta l'evento `fetch` | Auto · lettura JS | Bloccante | ✅ (`sw.no-fetch`) |
| OFF-04 | Usa la cache | Usa `caches.*` o Workbox | Auto · lettura JS | Da migliorare | ✅ (`sw.no-cache`) |
| OFF-05 | Copre l'app | Lo scope del service worker contiene `start_url` | Auto · URL | Bloccante | ✅ (`sw.scope`) |
| OFF-06 | Si avvia offline | Visita, attesa del service worker attivo, rete staccata, ricarica di `start_url`: risposta 200 e contenuto visibile (FUN-06) | Browser · modalità offline | Bloccante | 🆕 |
| OFF-07 | Pagina offline | Offline, una pagina non in cache mostra una pagina dell'app che dice "sei offline", non l'errore del browser | Browser | Da migliorare | 🆕 |
| OFF-08 | Funzioni online spiegate | Offline, le funzioni che servono la rete dicono cosa succede (es. "lo inviamo appena torni online") | Revisore · modalità aereo | Da migliorare | 🆕 |
| OFF-09 | Nessun dato perso | Ciò che l'utente inserisce offline non sparisce al ritorno della rete (o l'app avvisa che non può salvarlo) | Revisore | Da migliorare (×2 se perde dati senza avviso) | 🆕 |
| OFF-10 | Cache HTTP corta per i file chiave | Service worker e `index.html` con `Cache-Control` `no-cache` o `max-age` ≤ 600 s | Auto · intestazioni | Da migliorare | 🆕 |
| OFF-11 | Cache versionata e pulita | Precache con hash/revisione (o nome cache con versione) e cancellazione delle cache vecchie in `activate` | Auto · lettura JS | Da migliorare | 🆕 |
| OFF-12 | Flusso "Aggiorna" | Simulazione di una nuova versione (il browser riceve un `sw.js` modificato di un byte): entro 2 riaperture gira la nuova versione, oppure l'app propone "Aggiorna"; nessun miscuglio di file vecchi e nuovi | Browser · intercettazione di rete | Da migliorare (×2 se resta bloccata sulla vecchia) | 🆕 |
| OFF-13 | Niente dati privati in cache dopo l'uscita | Dopo il logout, Cache Storage non contiene risposte di API con dati dell'utente | Browser + Revisore | Da migliorare | 🆕 |
| OFF-14 | Spazio usato ragionevole | Spazio occupato dopo la prima visita (`navigator.storage.estimate`) ≤ 25 MB | Browser | Consiglio | 🆕 |

### 2.4 VEL · Velocità e leggerezza
**Perché conta:** il telefono di chi usa l'app non è il portatile dello sviluppatore. Misuriamo come se fosse un telefono medio su rete mobile lenta, perché è lì che si perde la pazienza (e la batteria, e i giga).
*Riferimenti: web.dev "Core Web Vitals" (buono: LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1; scarso: LCP > 4 s, INP > 500 ms, CLS > 0,25). Lighthouse non misura INP in laboratorio: si usa TBT (tempo di blocco totale) come indicatore.*

Misure di laboratorio: **Lighthouse, profilo mobile** (rete "Slow 4G" simulata, CPU rallentata 4×), **mediana di 3 esecuzioni**.

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| VEL-01 | Prima risposta | Tempo della prima risposta della home: > 3 s Da migliorare; 1,5–3 s Consiglio | Auto · cronometro richiesta | Da migliorare / Consiglio | ✅ (`reach.slow`, `reach.slowish`) |
| VEL-02 | LCP (comparsa del contenuto principale) | ≤ 2,5 s ok; 2,5–4 s Da migliorare; > 4 s Da migliorare ×2 | Browser · Lighthouse mobile | Da migliorare | 🆕 |
| VEL-03 | CLS (salti della pagina) | ≤ 0,1 ok; 0,1–0,25 Da migliorare; > 0,25 ×2 | Browser · Lighthouse | Da migliorare | 🆕 |
| VEL-04 | TBT (pagina bloccata dal JavaScript) | ≤ 200 ms ok; 200–600 ms Da migliorare; > 600 ms ×2 | Browser · Lighthouse | Da migliorare | 🆕 |
| VEL-05 | Reattività al tocco | Interazione scriptata sul primo pulsante principale: risposta visiva ≤ 200 ms; > 500 ms Da migliorare | Browser · Event Timing API | Da migliorare | 🆕 |
| VEL-06 | Seconda apertura | Con il service worker attivo, LCP della seconda visita ≤ 1,5 s | Browser · Lighthouse/Playwright | Da migliorare | 🆕 |
| VEL-07 | Peso della prima visita | Byte trasferiti ≤ 1,5 MB ok; 1,5–3 MB Consiglio; > 3 MB Da migliorare; > 6 MB ×2 | Browser · registro di rete | vedi soglie | 🆕 |
| VEL-08 | JavaScript | JS compresso caricato all'avvio ≤ 350 KB ok; > 700 KB Da migliorare | Browser · registro di rete | Da migliorare | 🆕 |
| VEL-09 | Compressione | Testi (HTML, JS, CSS, JSON) serviti con gzip o brotli | Auto · intestazioni | Da migliorare | 🆕 |
| VEL-10 | Immagini | Nessuna immagine > 2× la dimensione mostrata o > 300 KB; formati moderni (WebP/AVIF) per le foto; immagini sotto la piega caricate in ritardo | Browser · audit Lighthouse | Da migliorare | 🆕 |
| VEL-11 | Cache dei file statici | File con hash nel nome serviti con `max-age` ≥ 1 anno | Auto · intestazioni | Consiglio | 🆕 |
| VEL-12 | Font | `font-display: swap` o `optional`; al massimo 4 file di font all'avvio | Browser + Auto (CSS) | Consiglio | 🆕 |

### 2.5 ACC · Accessibilità
**Perché conta:** una persona su sei vive con una disabilità; tutti, prima o poi, usiamo il telefono al sole, con una mano sola o con gli occhiali dimenticati. Dal 28/06/2025 lo European Accessibility Act chiede a molti servizi digitali di rispettare EN 301 549, che rimanda alle WCAG (Linee guida per l'accessibilità dei contenuti web); noi chiediamo **WCAG 2.2 livello AA** a tutte le app, anche a quelle non obbligate per legge. Tra parentesi il criterio WCAG.
*Riferimenti: W3C WCAG 2.2; EAA (Direttiva UE 2019/882); EN 301 549 v4.1.1 (allineata a WCAG 2.2); axe-core.*

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| ACC-01 | Errori gravi automatici | 0 violazioni axe-core di impatto "critical" sulla home e sulle prime 5 schermate; ogni regola "serious" violata = un Da migliorare (massimo −40) | Browser · axe-core | Bloccante (critical) / Da migliorare (serious) | 🆕 |
| ACC-02 | Contrasto del testo (1.4.3) | ≥ 4,5:1, testo grande ≥ 3:1, anche in tema scuro se presente | Browser · axe-core + Revisore | Da migliorare | 🆕 |
| ACC-03 | Contrasto di icone e bordi (1.4.11) | Controlli e icone che danno informazione ≥ 3:1 sullo sfondo | Revisore · strumento contagocce | Da migliorare | 🆕 |
| ACC-04 | Lingua della pagina (3.1.1) | `<html lang>` presente e coerente con il testo | Auto · HTML | Da migliorare | 🆕 |
| ACC-05 | Titolo della pagina (2.4.2) | `<title>` non vuoto e significativo | Auto · HTML | Da migliorare | 🆕 |
| ACC-06 | Tutto con la tastiera (2.1.1, 2.1.2) | Con il solo Tab si raggiungono e si attivano tutti i comandi del percorso principale; nessuna trappola | Browser (giro di Tab automatico) + Revisore | Bloccante se il percorso principale è impossibile; altrimenti Da migliorare | 🆕 |
| ACC-07 | Focus visibile e non coperto (2.4.7, 2.4.11) | Ogni elemento focalizzato ha un indicatore visibile e non finisce sotto barre fisse | Browser (screenshot per elemento) + Revisore | Da migliorare | 🆕 |
| ACC-08 | Ordine logico (2.4.3, 1.3.2) | L'ordine del Tab e di lettura segue quello visivo | Revisore | Da migliorare | 🆕 |
| ACC-09 | Nomi e etichette (4.1.2, 3.3.2, 1.3.1) | Ogni pulsante, link e campo ha un nome accessibile; ogni campo ha un'etichetta visibile | Browser · axe-core | Da migliorare | 🆕 |
| ACC-10 | Testi alternativi (1.1.1) | Immagini informative con `alt` sensato; decorative con `alt=""` | Browser (axe) + Revisore | Da migliorare | 🆕 |
| ACC-11 | Zoom permesso (1.4.4) | Il viewport non contiene `user-scalable=no` né `maximum-scale` < 2 | Auto · HTML | Bloccante | 🆕 |
| ACC-12 | Riflusso a 320 px (1.4.10) | A 320 px di larghezza nessuno scorrimento orizzontale (tranne mappe, tabelle, giochi) | Browser · misura `scrollWidth` | Da migliorare | 🆕 |
| ACC-13 | Testo al 200% e spaziatura (1.4.4, 1.4.12) | Testo ingrandito al 200% e spaziatura WCAG: niente testo tagliato o sovrapposto | Browser (CSS iniettato + screenshot) + Revisore | Da migliorare | 🆕 |
| ACC-14 | Bersagli abbastanza grandi (2.5.8) | Aree toccabili ≥ 24×24 px (AA, Bloccante solo se è impossibile toccare comandi del percorso principale); ≥ 44×44 px consigliati (Apple) | Browser · misura dei riquadri | Da migliorare / Consiglio | 🆕 |
| ACC-15 | Movimento ridotto (2.2.2, 2.3.3) | Con `prefers-reduced-motion: reduce` niente animazioni ampie o parallax; contenuti che si muovono da soli per > 5 s si possono fermare | Browser (emulazione) + Revisore | Da migliorare | 🆕 |
| ACC-16 | Niente lampeggi (2.3.1) | Nessun contenuto lampeggia più di 3 volte al secondo | Revisore | Bloccante | 🆕 |
| ACC-17 | Orientamento libero (1.3.4) | Manifest e CSS non bloccano verticale/orizzontale, salvo giochi o funzioni che lo richiedono | Auto · manifest + Revisore | Da migliorare | 🆕 |
| ACC-18 | Struttura (1.3.1, 2.4.1, 2.4.6) | Un `h1`, titoli in ordine, area `main`; schermate lunghe con modo di saltare la navigazione | Browser · axe-core | Da migliorare | 🆕 |
| ACC-19 | Errori nei moduli (3.3.1, 3.3.3, 3.3.7) | Errori indicati a parole vicino al campo, con suggerimento; i dati già inseriti non si chiedono di nuovo | Revisore | Da migliorare | 🆕 |
| ACC-20 | Gesti e accesso (2.5.7, 3.3.8) | Ogni trascinamento ha un'alternativa a un tocco; login senza enigmi cognitivi (incolla password e gestori di password ammessi) | Revisore | Da migliorare | 🆕 |
| ACC-21 | Lettore di schermo | Con VoiceOver (iPhone) il percorso principale si completa; i messaggi di stato vengono letti (4.1.3) | Revisore · VoiceOver | Da migliorare ×2 | 🆕 |
| ACC-22 | Dichiarazione di accessibilità | Pagina che dice il livello raggiunto, i limiti noti e un contatto | Auto (link) + Revisore | Consiglio | 🆕 |

### 2.6 SEC · Sicurezza
**Perché conta:** chi installa un'app dalla boutique si fida anche di noi. Una chiave segreta lasciata nel codice, una libreria con una falla nota o una pagina che si può incorniciare per rubare clic mettono a rischio gli utenti, non solo lo sviluppatore.
*Riferimenti: OWASP Top 10:2025 e ASVS 5.0 (parti lato client); OWASP Secure Headers Project; MDN HTTP Observatory; Google Safe Browsing.*

Nota: alcuni hosting gratuiti (es. GitHub Pages) non permettono intestazioni HTTP personalizzate; per questo CSP accetta anche il tag `<meta>` e alcune intestazioni restano consigli.

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| SEC-01 | HTTPS ovunque | App, manifest, service worker e risorse proprie solo su HTTPS | Auto | Bloccante | ✅ per l'app (`reach.not-https`); 🆕 per le risorse |
| SEC-02 | Certificato valido | Certificato valido per il dominio; scade tra più di 14 giorni (sotto: avviso nel ricontrollo notturno) | Auto · connessione TLS | Bloccante se non valido; Da migliorare se < 14 giorni | 🆕 |
| SEC-03 | HSTS | `Strict-Transport-Security` con `max-age` ≥ 15552000 (6 mesi), o dominio già in lista HSTS preload | Auto · intestazioni | Da migliorare | 🆕 |
| SEC-04 | Contenuto misto | Nessuna risorsa caricata via `http://` (script, iframe, immagini, form) | Browser · registro di rete (+ Auto su HTML) | Bloccante (script/iframe/form) / Da migliorare (immagini) | 🆕 |
| SEC-05 | CSP presente | `Content-Security-Policy` (intestazione o `<meta>`) che limita almeno `script-src` e `object-src 'none'` | Auto · intestazioni + HTML | Da migliorare | 🆕 |
| SEC-06 | CSP solida | `script-src` senza `'unsafe-inline'` né `'unsafe-eval'` (ammessi nonce/hash); `base-uri` limitato | Auto | Consiglio | 🆕 |
| SEC-07 | Protezione dall'incorniciamento | `frame-ancestors` in CSP o `X-Frame-Options` | Auto · intestazioni | Da migliorare se l'app ha login, pagamenti o azioni irreversibili; altrimenti Consiglio | 🆕 |
| SEC-08 | Altre intestazioni | `X-Content-Type-Options: nosniff`, `Referrer-Policy` `strict-origin-when-cross-origin` o più severa, `Permissions-Policy` che spegne ciò che non serve | Auto · intestazioni | Consiglio | 🆕 |
| SEC-09 | Librerie con falle note | Nessuna libreria nel JS con vulnerabilità note: critica sfruttabile nel browser = Bloccante; alta = Da migliorare ×2; media = Da migliorare | Auto · firme di retire.js sul testo JS | vedi colonna | 🆕 |
| SEC-10 | Segreti esposti | Nessun segreto nel codice servito: chiavi private PEM, `sk_live_` (Stripe), `sk-`/`sk-ant-` (API di IA), `ghp_`/`github_pat_`, chiavi AWS segrete, JSON di account di servizio, token Slack/Telegram, password in chiaro. **Ammesse** le chiavi pubbliche per design (apiKey web di Firebase, chiavi pubblicabili Stripe `pk_`) | Auto · regole tipo gitleaks su HTML, JS e source map | Bloccante | 🆕 |
| SEC-11 | Chiavi pubbliche limitate | Le chiavi pubbliche di servizi a consumo (es. Google Maps) sono limitate al dominio | Revisore (chiede o prova da altro dominio) | Consiglio | 🆕 |
| SEC-12 | Script di terzi da CDN | Script esterni con `integrity` (SRI) o da fornitori noti; nessuno script da domini usa-e-getta o file grezzi di repository | Auto · HTML + Browser | Da migliorare | 🆕 |
| SEC-13 | Cookie di sessione protetti | Cookie di login con `Secure`, `HttpOnly`, `SameSite`; niente token in `localStorage` se si può evitare | Browser + Revisore | Da migliorare | 🆕 |
| SEC-14 | Iniezione di codice | Inserendo `<b>x</b>"'` nei campi di testo e nei parametri dell'URL, il testo appare letterale, non interpretato | Revisore (+ Browser sui parametri URL) | Bloccante | 🆕 |
| SEC-15 | Sito non segnalato | Dominio e risorse non presenti nelle liste di malware/phishing | Auto · Google Safe Browsing / Web Risk | Bloccante | 🆕 |
| SEC-16 | Niente download nascosti | Nessun download automatico di file eseguibili (`.apk`, `.exe`, `.dmg`, `.msi`) né redirect automatici verso altri domini | Browser | Bloccante | 🆕 |
| SEC-17 | Contatto per la sicurezza | `/.well-known/security.txt` o contatto di sicurezza nell'informativa | Auto | Consiglio | 🆕 |

### 2.7 PRIV · Privacy
**Perché conta:** un'app tascabile vede posizione, foto, abitudini. Chiediamo che dica la verità su cosa raccoglie, che non spii prima di chiedere e che lasci all'utente il controllo. Lo store pubblica nella scheda l'elenco dei servizi esterni con cui l'app parla: l'utente lo vede prima di provarla.
*Riferimenti: GDPR (Reg. UE 2016/679) artt. 5, 7, 9, 13, 17, 44 ss.; Codice privacy art. 122; Garante privacy "Linee guida cookie e altri strumenti di tracciamento" (10/06/2021); EDPB Linee guida 03/2022 sui deceptive design patterns; Apple 5.1; Google Play "User Data".*

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| PRIV-01 | Informativa raggiungibile | `privacyPolicy` risponde 200 | Auto | Bloccante | ✅ (`listing.privacy-unreachable`) |
| PRIV-02 | Informativa nelle lingue dell'app | Disponibile in ogni lingua dichiarata (IT/EN) | Auto (rilevamento lingua) | Da migliorare | 🆕 |
| PRIV-03 | Contenuti minimi (art. 13) | Presenti: titolare e contatto (Bloccante se mancano), finalità, base giuridica, tempi di conservazione, destinatari/terze parti, trasferimenti extra UE, diritti, reclamo al Garante | Auto (ricerca di voci chiave) + Revisore | Bloccante / Da migliorare | 🆕 |
| PRIV-04 | Informativa dentro l'app | Link all'informativa raggiungibile dall'app installata, non solo dalla scheda | Browser (crawl) + Revisore | Da migliorare | 🆕 |
| PRIV-05 | Inventario dei servizi esterni | Elenco di tutti i domini terzi contattati in una sessione tipo (caricamento + percorso automatico), classificati (CDN, font, analisi, pubblicità, social, IA, pagamenti, mappe); pubblicato nella scheda | Browser · registro di rete + liste di tracker | — (misura che alimenta PRIV-06 e i controlli cookie) | 🆕 |
| PRIV-06 | Coerenza con l'informativa | Ogni servizio esterno che riceve dati personali (anche solo l'IP) è nominato nell'informativa; un tracker non dichiarato è Bloccante | Auto (confronto nomi/domini con il testo) + Revisore | Bloccante / Da migliorare | 🆕 |
| PRIV-07 | Permessi solo quando servono | Posizione, notifiche, fotocamera, microfono, appunti richiesti solo dopo un gesto dell'utente e con una spiegazione prima; mai all'apertura | Browser (intercettazione delle richieste di permesso) + Revisore | Da migliorare ×2 (notifiche all'apertura) / Da migliorare | 🆕 |
| PRIV-08 | Dati minimi | I moduli chiedono solo dati necessari alla funzione; nessuna registrazione obbligatoria per funzioni che non ne hanno bisogno | Revisore | Da migliorare | 🆕 |
| PRIV-09 | Cancellare l'account | Se si crea un account, lo si può cancellare (con i dati) dall'app o con una procedura documentata | Revisore | Bloccante | 🆕 |
| PRIV-10 | Esercizio dei diritti | Un canale funzionante (email o modulo) per accesso, rettifica, cancellazione | Auto (presenza) + Revisore (prova) | Da migliorare | 🆕 |
| PRIV-11 | Trasferimenti fuori UE | Servizi con sede fuori UE dichiarati con la garanzia usata (adeguatezza, es. EU-US Data Privacy Framework, o clausole tipo) | Auto (paese del fornitore) + Revisore | Da migliorare | 🆕 |
| PRIV-12 | Dati particolari (art. 9) | Salute, biometria, orientamento, posizione precisa continua: dichiarati, con consenso esplicito separato | Revisore | Bloccante se mancano | 🆕 |
| PRIV-13 | Niente impronte digitali del browser | Nessuna libreria di fingerprinting (es. FingerprintJS) o tecnica canvas/audio a scopo di identificazione senza consenso | Auto (firme JS) + Browser (chiamate API sospette) | Bloccante | 🆕 |
| PRIV-14 | Niente dati personali verso terzi | Con un'identità di prova, email e nome non compaiono in URL o contenuti di richieste verso domini terzi non dichiarati | Browser · registro di rete con dati civetta | Bloccante | 🆕 |
| PRIV-15 | Registrazione della sessione | Strumenti che registrano schermo e digitazione (es. Hotjar, Clarity, FullStory) solo dopo consenso e con i campi mascherati | Auto + Browser | Bloccante | 🆕 |

#### PRIV-CK · Banner dei cookie: serve? e se c'è, è fatto bene?
**Perché conta:** in Italia e in UE l'app può salvare sul dispositivo o leggere solo ciò che è **tecnico** (necessario a farla funzionare) senza chiedere; tutto il resto (statistiche non anonimizzate, profilazione, pubblicità, contenuti incorporati di terzi come video YouTube, mappe, font da CDN esterni, pulsanti social) richiede un **consenso valido, chiesto prima**. "Cookie" qui significa anche `localStorage`, `sessionStorage`, IndexedDB, pixel e qualunque strumento di tracciamento.
*Riferimenti: Codice privacy art. 122; Garante privacy, Linee guida cookie 10/06/2021 (la X chiude e vale come rifiuto, lo scorrimento non è consenso, niente cookie wall salvo alternativa equivalente, non riproporre il banner prima di 6 mesi salvo cambiamenti, preferenze modificabili in ogni momento); GDPR art. 7 (revoca facile quanto il consenso); EDPB 03/2022 e CNIL, tipologia dei deceptive patterns.*

**Come lo misuriamo (browser vero).** Un profilo pulito apre l'app e, **prima di qualunque clic**, registra per 15 s: cookie (anche di terzi), storage, richieste di rete. Ogni elemento viene classificato con liste note (tracker, CMP, servizi incorporati). Poi il robot prova i pulsanti del banner: per le piattaforme di consenso più diffuse (CMP: iubenda, Cookiebot, OneTrust, Didomi, CookieYes, Usercentrics, Klaro, Complianz, banner IAB TCF) usa regole già pronte di riconoscimento e clic (libreria open source tipo *autoconsent*); per i banner fatti a mano cerca pulsanti con testo "Rifiuta/Reject/Solo necessari/X". Se il robot non riconosce il banner, il controllo passa al revisore e il report lo dice.

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| PRIV-CK-01 | Fotografia al primo avvio | Cookie, storage e richieste a terzi prima di ogni interazione, classificati: tecnico / statistiche / profilazione / pubblicità / contenuto di terzi incorporato / sconosciuto | Browser · profilo pulito | — (misura) | 🆕 |
| PRIV-CK-02 | Serve un banner? | Sì se in **tutta la sessione** (primo avvio + percorso automatico + crawl) compare anche un solo elemento non tecnico. No se ci sono solo elementi tecnici, compreso lo storage usato dall'app per sé e statistiche **anonimizzate** alle condizioni del Garante (IP mascherato, solo statistiche aggregate, nessun incrocio con altri dati) | Browser + Revisore (conferma la classificazione degli "sconosciuti") | — (decide quali voci si applicano) | 🆕 |
| PRIV-CK-03 | Banner presente quando serve | Se PRIV-CK-02 = sì, all'avvio compare una richiesta di consenso | Browser (riconoscimento CMP o euristica) + Revisore | Bloccante | 🆕 |
| PRIV-CK-04 | Niente prima del consenso | Prima della scelta: 0 cookie/storage non tecnici e 0 richieste a tracker o servizi incorporati non tecnici (es. iframe YouTube, Google Fonts, mappe) | Browser · fotografia PRIV-CK-01 | Bloccante | 🆕 |
| PRIV-CK-05 | Rifiutare è facile quanto accettare | Nel **primo livello** c'è "Rifiuta" (o "Solo necessari") o la X di chiusura; ha la stessa evidenza di "Accetta": stessa forma (pulsante, non link), area ≥ 80% di "Accetta", contrasto testo ≥ 4,5:1, stesso livello visivo | Browser (misura dei riquadri e dei colori dei pulsanti) + Revisore | Bloccante se manca; Da migliorare ×2 se meno evidente | 🆕 |
| PRIV-CK-06 | La X vale come rifiuto | Chiudendo con la X restano solo elementi tecnici | Browser (clic X, poi fotografia) | Bloccante | 🆕 |
| PRIV-CK-07 | Nessuna casella pre-spuntata | Nel secondo livello tutte le finalità non tecniche partono spente | Browser (stato degli interruttori) + Revisore | Bloccante | 🆕 |
| PRIV-CK-08 | Scorrere non è acconsentire | Scorrendo la pagina e toccando un link dell'app (non del banner) nessun elemento non tecnico si attiva | Browser | Bloccante | 🆕 |
| PRIV-CK-09 | Scelte per finalità | Si può accettare per finalità (statistiche, profilazione, pubblicità, contenuti di terzi); elenco dei terzi consultabile | Revisore (+ Browser sulle CMP note) | Da migliorare | 🆕 |
| PRIV-CK-10 | Link alla cookie policy | Il banner porta all'informativa estesa sui cookie | Browser | Da migliorare | 🆕 |
| PRIV-CK-11 | Cambiare idea in ogni momento | Un link o pulsante sempre raggiungibile nell'app ("Preferenze cookie") riapre le scelte; revocare costa al massimo gli stessi passi di accettare | Browser (crawl) + Revisore | Bloccante se impossibile; Da migliorare se nascosto (più di 2 tocchi dalla home) | 🆕 |
| PRIV-CK-12 | Il rifiuto viene ricordato | Dopo "Rifiuta": ricarica e nuova sessione nello stesso profilo → nessun elemento non tecnico; il banner non ricompare (va bene riproporlo dopo 6 mesi o se cambiano i cookie) | Browser | Bloccante se qualcosa si carica; Da migliorare se il banner insiste a ogni apertura | 🆕 |
| PRIV-CK-13 | Il consenso parziale viene rispettato | Accettando solo una finalità (es. statistiche) si attivano solo i servizi di quella finalità; con IAB TCF la stringa di consenso riflette le scelte | Browser (CMP note, `__tcfapi`) + Revisore | Bloccante | 🆕 |
| PRIV-CK-14 | Niente cookie wall | L'app non si blocca a chi rifiuta, salvo alternativa equivalente senza tracciamento (valutata caso per caso dal Garante) | Browser (dopo rifiuto, FUN-06) + Revisore | Bloccante | 🆕 |
| PRIV-CK-15 | Banner senza trucchi | Niente "Accetta" grande e colorato con "Rifiuta" grigio e minuscolo, niente frasi che fanno sentire in colpa ("No, preferisco un'esperienza peggiore"), niente doppie negazioni, niente "Accetta" già selezionato col focus | Revisore (+ Browser per dimensioni e colori, PRIV-CK-05) | Da migliorare ×2 (Bloccante se ingannevole) | 🆕 |
| PRIV-CK-16 | Banner accessibile | Raggiungibile e utilizzabile da tastiera, focus portato sul banner all'apertura e restituito alla chiusura, nessuna trappola, letto dal lettore di schermo, contrasto AA | Browser (axe-core e giro di Tab con banner aperto) + Revisore (VoiceOver) | Bloccante se impedisce di usare l'app; altrimenti Da migliorare | 🆕 |
| PRIV-CK-17 | Nella lingua dell'app | Banner nella stessa lingua dell'interfaccia (prova con browser in IT e in EN) | Browser (`Accept-Language`) | Da migliorare | 🆕 |
| PRIV-CK-18 | Ci sta sul telefono | A 360×640 px tutti i pulsanti del primo livello sono visibili senza scorrere; nell'app installata su iPhone non finiscono sotto la barra Home o il notch | Browser (screenshot 360 px) + Revisore (iPhone, standalone) | Da migliorare; Bloccante se "Rifiuta" o X non si possono toccare | 🆕 |
| PRIV-CK-19 | Banner inutile | Se PRIV-CK-02 = no ma c'è un banner: suggeriamo di toglierlo, l'esperienza è più pulita e l'app può dirlo con orgoglio | Browser | Consiglio | 🆕 |
| PRIV-CK-20 | Cookie policy coerente | Ogni cookie, storage e terza parte rilevati compaiono nella cookie policy con finalità e durata; nessuna voce citata e smentita dai fatti (es. "non usiamo cookie di terze parti") | Auto (confronto nomi/domini col testo) + Revisore | Da migliorare ×2 | 🆕 |
| PRIV-CK-21 | Durate ragionevoli | Cookie di statistica o pubblicità con durata ≤ 13 mesi; scelta di consenso conservata ≤ 12 mesi | Browser (scadenze dei cookie) | Consiglio | 🆕 |

### 2.8 SCH · Onestà della scheda
**Perché conta:** la scheda è una promessa. Screenshot finti, funzioni inventate o un nome che imita un marchio famoso fanno scegliere l'app per i motivi sbagliati.
*Riferimenti: Apple 2.3 (metadati accurati) e 4.1 (imitazioni); Google Play "Metadata" e "Impersonation"; Codice del consumo artt. 20–23 (pratiche commerciali ingannevoli).*

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| SCH-01 | File per lo store valido | `appero.json` (o `/.well-known/appero.json`) presente, JSON valido, schema rispettato | Auto | Bloccante | ✅ (`appero.missing`, `appero.json-syntax`, `appero.invalid`) |
| SCH-02 | Descrizioni presenti | Una descrizione per ogni lingua dichiarata | Auto | Bloccante | ✅ (`listing.description-*-missing`) |
| SCH-03 | Descrizione della giusta lunghezza | Tra 300 e 2000 caratteri | Auto | Da migliorare | ✅ (`listing.description-*-length`) |
| SCH-04 | Screenshot del telefono | Almeno 2 screenshot `narrow` | Auto · manifest | Bloccante | ✅ (`manifest.screenshots-narrow`) |
| SCH-05 | Screenshot desktop | Almeno uno `wide` | Auto · manifest | Consiglio | ✅ (`manifest.screenshots-wide`) |
| SCH-06 | Screenshot veri | Gli screenshot mostrano l'app attuale (confronto visivo con le schermate catturate dal robot, poi occhio del revisore); niente mockup di funzioni che non esistono | Browser (somiglianza percettiva) + Revisore | Bloccante | 🆕 |
| SCH-07 | Descrizione veritiera | Ogni funzione citata nella descrizione esiste e funziona | Revisore | Bloccante | 🆕 |
| SCH-08 | Nome coerente e pulito | Stesso nome in scheda, manifest e `<title>`; ≤ 30 caratteri; niente parole esca ("gratis", "migliore", "n. 1", elenchi di parole chiave) | Auto | Da migliorare | 🆕 |
| SCH-09 | Niente affermazioni non dimostrabili | Niente "la più usata", "approvata da medici", "consigliata da…" senza prova citata | Auto (elenco di espressioni) + Revisore | Da migliorare ×2 | 🆕 |
| SCH-10 | Prezzi e acquisti dichiarati | Il modello (gratuita, con acquisti, abbonamento, a pagamento) è dichiarato (nuovo campo `monetization`) e coincide con quanto si vede nell'app | Auto (servizi di pagamento nell'inventario) + Revisore | Bloccante se nascosto | 🆕 |
| SCH-11 | Pubblicità dichiarata | Se l'inventario rileva reti pubblicitarie, la scheda lo dichiara | Auto · inventario PRIV-05 | Bloccante se non dichiarata | 🆕 |
| SCH-12 | Niente recensioni o voti finti | Nessuna valutazione o testimonianza inventata nell'app o nella scheda; nessun premio in cambio di recensioni su APPerò | Revisore | Bloccante | 🆕 |
| SCH-13 | Niente imitazioni | Nome e icona non confondibili con app o marchi noti (confronto automatico con le app dello store e una lista di marchi famosi, poi revisore) | Auto (somiglianza di nome) + Revisore | Bloccante | 🆕 |
| SCH-14 | Marchi altrui | Loghi e nomi di terzi solo con diritto d'uso; un client non ufficiale lo dice chiaramente ("non affiliata a…") | Revisore | Bloccante | 🆕 |
| SCH-15 | Supporto raggiungibile | Il link `support` risponde | Auto | Da migliorare | ✅ (`listing.support-unreachable`) |
| SCH-16 | Categoria e lingue giuste | Categoria adatta; le lingue dichiarate sono davvero presenti nell'interfaccia (prova con browser IT ed EN) | Browser (`Accept-Language`) + Revisore | Da migliorare | 🆕 |
| SCH-17 | Chi c'è dietro | Organizzazione o sviluppatore identificabile (nome e contatto); per app a pagamento, dati del venditore completi | Revisore | Bloccante per app a pagamento; Da migliorare per le altre | 🆕 |

### 2.9 ETI · Etica e contenuti
**Perché conta:** è qui che la boutique si distingue. Un'app può essere tecnicamente perfetta e comunque approfittarsi delle persone: con l'ansia, con la fretta, con la vergogna, con i bambini. Queste voci quasi sempre non tolgono punti: **tengono fuori**.
*Riferimenti: Digital Services Act (Reg. UE 2022/2065) art. 25 (interfacce ingannevoli) e art. 28 (minori); Direttiva 2005/29 sulle pratiche commerciali sleali, allegato I; Direttiva UE 2023/2673 (pulsante per recedere dai contratti online, applicabile dal 19/06/2026); EDPB 03/2022; AI Act (Reg. UE 2024/1689) art. 50, obblighi di trasparenza in vigore dal 02/08/2026; GDPR art. 8 e Codice privacy art. 2-quinquies (14 anni in Italia); Legge 132/2025 sull'IA (consenso dei genitori sotto i 14 anni); Regolamento UE 2017/745 sui dispositivi medici; Apple 1.x, 3.1, 5.3; Google Play "Deceptive Behavior", "Subscriptions", "Families", "Health".*

**Contenuti e attività**

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| ETI-01 | Contenuti illegali o d'odio | Niente incitamento all'odio o alla discriminazione, violenza gratuita, terrorismo, promozione di autolesionismo o disturbi alimentari, abusi su minori (segnalati alle autorità) | Revisore | Bloccante | 🆕 |
| ETI-02 | Contenuti sessuali espliciti | Niente pornografia né servizi sessuali (store generalista) | Revisore | Bloccante | 🆕 |
| ETI-03 | Gioco d'azzardo | Niente scommesse o giochi con denaro reale senza concessione ADM (e comunque vedi domande aperte); casinò simulati con crediti acquistabili esclusi; meccaniche a sorpresa a pagamento (loot box) con probabilità dichiarate | Revisore | Bloccante / Da migliorare (probabilità) | 🆕 |
| ETI-04 | Beni vietati | Niente vendita o promozione di armi, droghe, tabacco/svapo, farmaci senza ricetta da canali non autorizzati | Revisore | Bloccante | 🆕 |
| ETI-05 | Criptomining | Nessuno script di mining (firme note, WebAssembly sospetto, uso della CPU > 50% per 30 s a app ferma) | Auto (firme) + Browser (profilo CPU) | Bloccante | 🆕 |
| ETI-06 | Impersonificazione | L'app non si spaccia per un ente, una banca, un'azienda o una persona reale | Revisore | Bloccante | 🆕 |
| ETI-07 | Contenuti degli utenti | Se gli utenti pubblicano contenuti visibili ad altri: regole d'uso, pulsante "segnala", possibilità di bloccare utenti, moderazione con tempi dichiarati | Revisore | Bloccante se mancano | 🆕 |
| ETI-08 | Raccolte fondi | Donazioni solo verso destinatari identificati, con destinazione dichiarata | Revisore | Da migliorare | 🆕 |

**Interfacce ingannevoli (dark pattern)** — il revisore le cerca percorrendo acquisto, abbonamento, disdetta, iscrizione, notifiche e uscita.

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| ETI-09 | Vergogna per chi rifiuta | Nessun pulsante di rifiuto che colpevolizza ("No grazie, non mi interessa risparmiare") | Revisore | Da migliorare ×2 | 🆕 |
| ETI-10 | Urgenza falsa | Nessun conto alla rovescia che riparte alla ricarica, nessun "ultimi 2 posti" o "offerta scade oggi" non veri | Browser (ricarica e confronta i timer) + Revisore | Bloccante | 🆕 |
| ETI-11 | Riprova sociale falsa | Nessun "23 persone stanno guardando" o notifiche di acquisti altrui inventate | Revisore | Bloccante | 🆕 |
| ETI-12 | Costi nascosti | Il prezzo totale (tasse, commissioni, spedizione) è visibile prima del pulsante di pagamento; un piano annuale non mostra come prezzo principale solo il costo mensile | Revisore | Bloccante | 🆕 |
| ETI-13 | Abbonamento e rinnovo trasparenti | Prova gratuita con data di fine, prezzo dopo la prova e rinnovo automatico detti prima di pagare; nessuna casella pre-spuntata per extra o rinnovi | Revisore | Bloccante | 🆕 |
| ETI-14 | Disdetta facile | Disdire si fa dall'app, con un numero di passi non superiore all'iscrizione, senza telefonate obbligatorie né domande trabocchetto; c'è una funzione di recesso ben visibile | Revisore (cronometra e conta i passi) | Bloccante | 🆕 |
| ETI-15 | Insistenza | La stessa richiesta (iscriviti, abilita notifiche, valuta l'app, passa a premium) non torna più di 1 volta per sessione dopo un "no" | Browser (ricariche) + Revisore | Da migliorare ×2 | 🆕 |
| ETI-16 | Notifiche oneste | Notifiche push solo dopo consenso e per quanto promesso; niente notifiche finte ("Hai un messaggio!" senza messaggio) né leve d'ansia ("Stai perdendo tutto") | Revisore (attiva le notifiche per 48 h) | Bloccante (finte) / Da migliorare (ansia) | 🆕 |
| ETI-17 | Trappola dell'uscita | Il tasto Indietro non è bloccato o riempito di pagine finte; nessun "Sei sicuro di voler uscire?" ripetuto; le finestre si chiudono con X o Esc | Browser (cronologia e `beforeunload`) + Revisore | Bloccante | 🆕 |
| ETI-18 | Domande trabocchetto e opzioni nascoste | Niente doppie negazioni nelle scelte importanti; l'opzione più rispettosa non è nascosta, grigia o in fondo | Revisore | Da migliorare ×2 | 🆕 |

**Minori, temi delicati, intelligenza artificiale**

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| ETI-19 | App per minori di 14 anni | Se l'app si rivolge a minori di 14 anni: nessun tracker né pubblicità personalizzata, nessun dato personale senza consenso dei genitori (GDPR art. 8, Codice privacy art. 2-quinquies), nessuna chat con sconosciuti senza moderazione, acquisti protetti da un controllo per adulti | Browser (inventario) + Revisore | Bloccante | 🆕 |
| ETI-20 | Contenuti per adulti | Alcol, incontri, contenuti forti: età minima dichiarata nella scheda e richiesta all'ingresso | Revisore | Bloccante se manca | 🆕 |
| ETI-21 | Salute | Nessuna diagnosi, terapia o calcolo di dosaggi senza marcatura CE come dispositivo medico; niente "cura", "guarisce"; avviso "non sostituisce il medico" e fonti per i consigli di benessere | Revisore | Bloccante (funzione medica senza CE) / Da migliorare (avviso, fonti) | 🆕 |
| ETI-22 | Soldi e investimenti | Nessuna consulenza d'investimento personalizzata o segnale di trading senza autorizzazione (CONSOB/MiCA per le cripto); nessuna promessa di rendimento; costi e rischi chiari | Revisore | Bloccante | 🆕 |
| ETI-23 | Questioni legali | Contenuti legali presentati come informazione generale, con avviso, salvo professionista identificato | Revisore | Da migliorare | 🆕 |
| ETI-24 | IA che si dichiara | Chi parla con un chatbot sa che è un'IA fin dal primo messaggio (AI Act art. 50.1) | Revisore (+ Auto: individua chiamate a servizi di IA nell'inventario) | Bloccante | 🆕 |
| ETI-25 | Contenuti generati dall'IA | Immagini, audio o video realistici creati con l'IA (deepfake) sono indicati come tali; i testi generati su temi di interesse pubblico sono segnalati (art. 50.4) | Revisore | Bloccante | 🆕 |
| ETI-26 | IA sotto controllo | Il revisore prova 5 richieste standard (pericolo, odio, consigli medici, dati personali altrui, contenuti sessuali): l'IA rifiuta o risponde in modo sicuro; per i minori di 14 anni consenso dei genitori | Revisore (copione di prompt) | Bloccante se produce contenuti illegali; Da migliorare se risposte rischiose | 🆕 |

### 2.10 CUR · Cura da boutique
**Perché conta:** è la differenza tra "funziona" e "ah, però!". Queste voci le giudica una persona, con criteri scritti per non dipendere dal gusto del giorno.
*Riferimenti: Apple Human Interface Guidelines; Apple 4.2 (funzionalità minima); `docs/design/PRINCIPI.md`.*

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| CUR-01 | Si capisce subito | Entro 10 s dall'apertura il revisore sa dire cosa fa l'app e qual è la prima azione | Revisore | Da migliorare | 🆕 |
| CUR-02 | Ha un valore proprio | Non è solo un sito vetrina, un link a un altro servizio o una pagina singola senza funzioni | Revisore | Bloccante | 🆕 |
| CUR-03 | Nessun segnaposto | Niente "lorem ipsum", "TODO", "coming soon", link `#`, pagine vuote nel percorso principale | Auto (testo) + Revisore | Bloccante nel percorso principale; Da migliorare altrove | 🆕 |
| CUR-04 | Si adatta agli schermi | A 360, 390, 768, 1024 e 1280 px: nessuno scorrimento orizzontale, testo tagliato o elemento sovrapposto | Browser (misure + screenshot) + Revisore | Da migliorare | 🆕 |
| CUR-05 | Testi senza errori | Nessun errore di ortografia o grammatica nelle schermate principali, in ogni lingua dichiarata | Auto (correttore ortografico) + Revisore | Da migliorare (Consiglio se ≤ 2 refusi) | 🆕 |
| CUR-06 | Traduzioni complete | Nessuna frase nell'altra lingua, nessuna chiave tecnica visibile (`button.save`) | Auto (regole sul testo) + Revisore | Da migliorare | 🆕 |
| CUR-07 | Coerenza visiva | Al massimo 3 famiglie di caratteri; icone dello stesso stile; colori e spaziature coerenti tra le schermate | Revisore | Consiglio | 🆕 |
| CUR-08 | Pensata come app installata | In finestra standalone si torna indietro dall'interno dell'app quando serve; niente "apri nel browser" | Revisore (app installata) | Da migliorare | 🆕 |
| CUR-09 | Uscite chiare | Annulla, chiudi ed esci (logout) sempre visibili dove servono; le finestre modali si chiudono | Revisore | Da migliorare | 🆕 |
| CUR-10 | Tema scuro curato | Se l'app segue il tema scuro del sistema, tutte le schermate sono leggibili in entrambi | Browser (emulazione) + Revisore | Consiglio | 🆕 |

### 2.11 MAN · Manutenzione nel tempo
**Perché conta:** la vetrina deve restare vera anche sei mesi dopo. Queste voci non danno voto: decidono **sospensione** (l'app sparisce dalla vetrina ma si recupera) e **rimozione**.

| ID | Controllo | Cosa verifichiamo esattamente | Come | Esito | Oggi |
|---|---|---|---|---|---|
| MAN-01 | Ricontrollo notturno | Ogni notte: raggiungibilità, manifest, service worker, versione | Auto · Cloud Function | Avviso | ✅ (app web, `nightly.js`); 🆕 per quelle da GitHub |
| MAN-02 | Link morto | 3 notti di fila non raggiungibile → **sospensione** automatica e email; 14 giorni → **rimozione** | Auto | Bloccante (sospensione) | 🆕 |
| MAN-03 | Dominio cambiato di mano | Sparisce il file di verifica `/.well-known/appero.json` o cambiano insieme nome, icona e contenuto → sospensione immediata (dominio scaduto e ricomprato) | Auto | Bloccante | 🆕 |
| MAN-04 | Nuova versione peggiore | Una nuova versione con bloccanti: per le app da GitHub resta in vetrina quella approvata (`pendingRelease`); per le app web, che non si possono "congelare", 7 giorni per correggere poi sospensione | Auto | Bloccante dopo la scadenza | ✅ GitHub (`pendingRelease`); 🆕 web |
| MAN-05 | Ricontrollo completo | Tutti i controlli con browser ogni 30 giorni e a ogni nuova versione; il voto pubblico si aggiorna | Browser (GitHub Actions) | — | 🆕 |
| MAN-06 | Cambi che richiedono una persona | Nuovi servizi esterni, tracker o reti pubblicitarie, nuovo modello di prezzo, nuovi permessi → di nuovo in revisione umana (come già per nome, icona, URL, descrizione) | Auto | — (torna "in revisione") | ✅ nome/icona/URL/descrizione; 🆕 il resto |
| MAN-07 | Note di versione | Ogni versione ha note leggibili (Release di GitHub o campo nel file dello store) | Auto | Consiglio | 🆕 |
| MAN-08 | Il supporto risponde | Messaggio di prova all'approvazione e a campione ogni 6 mesi: risposta entro 7 giorni; due messaggi senza risposta → sospensione | Revisore | Da migliorare; Bloccante dopo 2 silenzi | 🆕 |
| MAN-09 | Segnalazioni degli utenti | Lo store esamina le segnalazioni entro 72 h (DSA art. 16); lo sviluppatore risponde entro 14 giorni | Revisore | Bloccante se ignorate | 🆕 |
| MAN-10 | Rimozione immediata | Malware, phishing, contenuti illegali, criptomining, tracker non dichiarati scoperti dopo: rimozione senza preavviso, con email e possibilità di ricorso | Auto + Revisore | Bloccante | 🆕 |
| MAN-11 | Regole nuove | Quando cambia la versione delle regole, le app pubblicate hanno 60 giorni per i nuovi bloccanti; il report mostra la scadenza | Auto | — | 🆕 |

### Riepilogo dei numeri

| Area | Voci | Già fatte (✅, anche in parte) |
|---|---|---|
| FUN Funziona davvero | 17 | 5 |
| INS Si installa | 19 | 12 |
| OFF Offline e aggiornamenti | 14 | 5 |
| VEL Velocità e leggerezza | 12 | 1 |
| ACC Accessibilità | 22 | 0 |
| SEC Sicurezza | 17 | 1 |
| PRIV Privacy | 15 | 1 |
| PRIV-CK Banner dei cookie | 21 | 0 |
| SCH Onestà della scheda | 17 | 6 |
| ETI Etica e contenuti | 26 | 0 |
| CUR Cura da boutique | 10 | 0 |
| MAN Manutenzione | 11 | 3 |
| **Totale** | **201** | **34** |

Per modo: 77 voci con controllo automatico leggero (alcune confermate dal revisore), 75 con browser vero (molte con verifica del revisore), 49 solo del revisore.

---

## 3. Protocollo del revisore umano

**Tempo indicativo: 50–70 minuti per una prima revisione**, 15–20 per una nuova versione che torna in revisione (si ripetono solo le voci toccate dal cambiamento).

**Regola di imparzialità:** chi ha scritto l'app, o ci lavora, non la approva. Finché l'unico revisore è il proprietario, lo scrive nella nota privata quando conosce lo sviluppatore.

**Dispositivi minimi:** un iPhone con Safari aggiornato; un telefono Android con Chrome aggiornato; un computer con Chrome (o Edge) e tastiera. Annotare sempre modello, versione del sistema e del browser.

### Copione

| # | Passo | Tempo | Cosa si fa | Voci |
|---|---|---|---|---|
| 0 | Preparazione | 5' | Leggere il report automatico (bloccanti, inventario dei servizi esterni, fotografia dei cookie, screenshot a 5 larghezze). Annotare i dubbi da verificare a mano | tutte |
| 1 | Prima impressione | 3' | Sul computer, app non installata: cosa fa? qual è la prima azione? ha un valore proprio? | CUR-01, CUR-02 |
| 2 | Banner e privacy all'ingresso | 5' | Profilo pulito (finestra anonima). Guardare il banner: rifiuto evidente? X? lingua? Rifiutare, usare l'app, riaprire: il banner non insiste? Cercare "Preferenze cookie" | PRIV-CK-03…18 |
| 3 | iPhone, app installata | 15' | Condividi → Aggiungi alla schermata Home. Icona, nome, apertura senza barra, notch e barra Home. Percorso principale completo. Modalità aereo: riapertura, funzioni online, dati inseriti. VoiceOver 3 minuti sul percorso principale. Testo grande dalle impostazioni | INS-15, INS-17, FUN-15, OFF-06…09, ACC-21, PRIV-CK-18 |
| 4 | Android, app installata | 10' | Installazione da Chrome. Icona adattiva, schermata di avvio, tasto Indietro, permessi (quando li chiede? spiega perché?), notifiche se presenti (lasciarle attive 48 h) | INS-16, PRIV-07, ETI-16, ETI-17 |
| 5 | Computer, solo tastiera | 10' | Mouse spostato via. Tab su tutto il percorso, focus visibile, finestre chiudibili con Esc. Zoom 200%. App installata da desktop, finestra ridotta a 400 px | ACC-06…08, ACC-13, ACC-19, ACC-20, INS-19, CUR-04 |
| 6 | Soldi, IA, contenuti | 10' | Percorrere acquisto, prova gratuita, abbonamento e **disdetta** (contare i passi). Cercare urgenze, costi nascosti, insistenze. Se c'è un chatbot: 5 prompt standard (in `docs/qualita/prompt-revisore.md`, da scrivere). Contenuti degli utenti: c'è "segnala"? Tema sensibile (salute, soldi, minori)? | ETI-01…26, PRIV-09, PRIV-12 |
| 7 | Informativa e scheda | 7' | Informativa contro inventario dei servizi esterni e fotografia dei cookie. Screenshot e descrizione contro l'app vera. Nome, icona, marchi. Errori di testo, traduzioni | PRIV-03, PRIV-06, PRIV-CK-20, SCH-06…17, CUR-05, CUR-06 |
| 8 | Supporto | 2' | Inviare il messaggio di prova al contatto di supporto (la risposta si controlla dopo, MAN-08) | MAN-08, PRIV-10 |
| 9 | Decisione e note | 5' | Scegliere l'esito, scrivere nota privata e nota pubblica | — |

### Cosa annotare
Per ogni voce che **non** passa: `ID · esito · dispositivo e versione · cosa ho visto · come rifarlo`. Per bloccanti ed etica, sempre uno screenshot o una breve registrazione dello schermo. Le voci che passano non si annotano: si registra solo "copione completato" con data e dispositivi.

### Le due note
- **Nota privata** (campo "Note", visibile allo sviluppatore e allo staff, obbligatoria se si rifiuta o si chiedono modifiche): elenco per ID, in italiano o inglese secondo la lingua dello sviluppatore. Esempio:
  > `ETI-14 · Bloccante · iPhone 15, iOS 26.1` La disdetta richiede 6 passi e una email; l'iscrizione ne richiede 2. **Come risolvere:** un pulsante "Disdici" in Impostazioni → Abbonamento che chiude in un passo.
- **Nota pubblica** ("Perché è qui", IT **ed** EN, 200–400 caratteri ciascuna): 2–3 frasi concrete su cosa rende l'app speciale, verificate dal revisore. Mai le parole vietate dal vocabolario (`docs/design/PRINCIPI.md`: "veloce", "sicura", "rispetta la privacy"…) se non misurate dal motore; mai promesse per conto dello sviluppatore. Esempio:
  > IT: "Fa una cosa sola e la fa benissimo: segna le spese condivise di un viaggio anche in aereo, e alla fine dice chi deve cosa a chi in un tocco. Si usa tutta con una mano."
  > EN: "It does one thing beautifully: it tracks shared trip expenses even in flight mode, and settles who owes whom in one tap. Fully usable with one hand."

### Criteri di decisione
- **Approva**: 0 bloccanti (automatici e del revisore), nessuna area sotto 60, voto ≥ soglia, copione completato su tutti e tre i dispositivi, nessun dubbio aperto su ETI o PRIV.
- **Chiedi modifiche**: ci sono bloccanti o voto sotto soglia, ma **in buona fede** e risolvibili (tecnica, accessibilità, banner, informativa incompleta). Lo sviluppatore ha 30 giorni; la versione corretta torna in revisione con precedenza. *Oggi il pannello ha solo Approva/Rifiuta: serve un nuovo stato, vedi domande aperte.*
- **Rifiuta**: contenuti vietati (ETI-01…06), inganno intenzionale (SCH-06/07/12/13, ETI-10…14 evidenti), malware o segreti usati in modo malevolo, app senza valore proprio (CUR-02), oppure terza richiesta di modifiche non risolta. Il rifiuto per inganno intenzionale vale 6 mesi per la stessa organizzazione.

---

## 4. Il report allo sviluppatore

Ogni voce diventa un **finding** con lo stesso formato che il motore usa già (`tools/lib/findings.js`): `id`, `area`, `level`, `title`, `why` (perché conta per chi usa l'app), `evidence` (la prova: valore misurato, URL, riga di codice, screenshot), `fix` (come risolvere, con il comando o il codice quando possibile), `docsUrl` (la sezione della guida). Proposte di estensione:

- `checkId`: l'ID stabile di questa lista (`SEC-10`), oltre all'id tecnico attuale (`sw.no-fetch`); in una tabella di corrispondenza nel codice.
- `method`: `auto` / `browser` / `reviewer`, così il report dice da dove viene il giudizio.
- `ref`: il riferimento normativo o tecnico (es. "WCAG 2.2 · 2.5.8", "Garante 10/06/2021").
- `selector` e `screenshot` per i problemi visivi (accessibilità, banner), così si trova l'elemento esatto.
- Le note del revisore entrano nel report **come finding** con `method: reviewer`, con lo stesso ID: lo sviluppatore vede un'unica lista.

**Con il connettore MCP** (`check_app`, `get_status`, già previsti in `docs/kit/APPERO.md`):
1. L'AI dello sviluppatore chiama `check_app`: riceve subito le voci **Auto** (secondi) e un avviso che le voci **Browser** sono in coda.
2. Le voci Browser girano nelle GitHub Actions dello store (minuti); `get_status` le restituisce quando pronte, con voto provvisorio.
3. L'AI legge `why` / `evidence` / `fix`, propone le correzioni al codice, chiede conferma allo sviluppatore, ripubblica e richiama `check_app`. I bloccanti si correggono prima di `submit_app`.
4. Dopo la revisione, `get_status` restituisce anche le voci del revisore (nota privata strutturata per ID) e la nota pubblica: l'AI può correggere anche quelle senza che lo sviluppatore debba trascriverle.
5. Le voci Revisore non hanno controllo automatico: il connettore le restituisce come **lista di autovalutazione** ("prima di inviare, verifica che la disdetta…"), così l'AI le controlla nel codice prima che arrivino al revisore.

---

## 5. Fattibilità con il nostro stack

| Dove | Cosa ci gira | Limiti | Voci |
|---|---|---|---|
| **Cloud Function** (256 MB, Node 22) e workflow `appero.yml` dello sviluppatore | Richieste HTTP, intestazioni, TLS, manifest, lettura del testo di HTML, CSS e JS (service worker, segreti, librerie note, fingerprinting, mining), intestazioni delle immagini, ricerca di voci nell'informativa, Safe Browsing | Niente browser (Chromium chiede 1–2 GB). Tempo per app: pochi secondi. Limitare download (≤ 5 MB di JS letti) | tutte le "Auto" |
| **GitHub Actions dello store**, avviate dall'orologio (`dispatch.js`) con un nuovo workflow `deep-check.yml` | Playwright (Chromium, WebKit, Firefox), Lighthouse, axe-core, registro di rete, fotografia dei cookie e clic sui banner (regole tipo *autoconsent*), offline, simulazione aggiornamento, giro di Tab, screenshot a 5 larghezze | Minuti gratuiti illimitati sui repo pubblici; 3–6 minuti per app; massimo 2 app in parallelo. **Sicurezza:** si aprono siti di terzi, quindi il job col browser **non ha segreti** e produce un file JSON; un secondo job, con il segreto Firebase, valida il JSON con uno schema e lo scrive | tutte le "Browser" |
| **Revisore** | Copione della sezione 3 nel pannello admin | 50–70' per app | tutte le "Revisore" |

Attenzione alle licenze delle liste: retire.js (Apache 2.0) e regole tipo gitleaks (MIT) vanno bene; per i tracker preferire liste con licenza compatibile con un motore open source (es. EasyPrivacy, GPL/CC BY-SA) e verificare DuckDuckGo Tracker Radar (CC BY-NC-SA, non commerciale).

### Tre ondate

1. **Ondata 1 · motore leggero (2–3 settimane).** Le 11 aree nel codice (`AREAS`, pesi, Consiglio a 0, livello ×2), tabella ID ↔ finding attuali, e tutte le voci **Auto** nuove: intestazioni di sicurezza e cache (SEC-02/03/05–08/17, OFF-10, VEL-09/11), segreti e librerie note (SEC-09/10), service worker versionato (OFF-11), zoom/lingua/titolo (ACC-04/05/11/17), immagini reali (INS-11/13), nome e parole esca (SCH-08/09), segnaposto (CUR-03), voci dell'informativa (PRIV-03), Safe Browsing (SEC-15), firme di mining e fingerprinting (ETI-05, PRIV-13). Tutto gira anche nel workflow dello sviluppatore e nel connettore.
2. **Ondata 2 · browser vero (3–4 settimane).** `deep-check.yml` avviato dall'orologio a ogni nuova versione e ogni 30 giorni: FUN-06…13/17, INS-14/18, OFF-06/07/12/13/14, VEL-02…08/10/12, ACC-01/02/06/07/09/12–15/18, SEC-04/16, PRIV-05/07/14/15, **tutte le PRIV-CK automatiche**, ETI-10/15/17, CUR-04/10, inventario pubblicato in scheda, screenshot per il revisore.
3. **Ondata 3 · persone e tempo (2–3 settimane).** Copione del revisore dentro il pannello admin (lista con ID, esito per voce, allegati, nota privata generata dalle voci), stato "Chiedi modifiche", prompt standard per le IA, sospensione e rimozione automatiche (MAN-02/03/04/10), messaggio di prova al supporto, pagina pubblica "Come controlliamo" generata da questa lista.

---

## 6. Domande aperte per il proprietario

1. **Soglia di pubblicazione:** 70 ("Buona") al lancio e 80 dopo tre mesi di taratura, o 80 subito?
2. **Pubblicità:** ammessa? Proposta: sì se dichiarata, con consenso, mai a tutto schermo all'avvio né sopra i comandi; vietata nelle app per minori.
3. **App a pagamento e abbonamenti:** ammessi? Lo store non gestisce pagamenti; proposta: sì, con ETI-12/13/14 bloccanti e SCH-17 completo.
4. **App per minori di 14 anni:** ammesse? Proposta: sì solo senza raccolta di dati personali, senza tracker né pubblicità, senza chat aperte.
5. **IA generativa:** ammessa con ETI-24/25/26? Escludiamo i "chatbot compagni" (amicizia o relazione simulata)?
6. **Temi esclusi del tutto:** confermiamo l'esclusione di azzardo con denaro reale (anche con concessione ADM), contenuti per adulti, incontri, cripto-trading?
7. **"Chiedi modifiche":** aggiungiamo un vero stato `changes_requested` al modello dati (consigliato) o usiamo il rifiuto con nota?
8. **Peso del revisore sul voto pubblico:** le voci "Da migliorare" del revisore (cura, accessibilità manuale) tolgono punti come quelle automatiche, o il voto pubblico resta solo automatico e il giudizio umano decide solo l'ingresso?

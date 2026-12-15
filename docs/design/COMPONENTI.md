# Componenti

Un componente Astro per voce (`site/src/components/`), stili scoped che usano solo token. JS solo dove indicato ("isola"). Tutti: tema chiaro/scuro via token, `prefers-reduced-motion` via token di durata, testi da file i18n (`it`/`en`), nessun testo cablato.

## Button
Props: `variant` primary | secondary | ghost | danger · `size` md (48 px alto, padding 0 20, `--text-md` semibold) | sm (40 px visivi, area di tocco 44 con pseudo-elemento, padding 0 16, `--text-sm`) · `href?` (rende `<a>`) · `external?` (aggiunge `target=_blank rel=noopener`, icona ↗ 16 px e testo nascosto "si apre in una nuova scheda") · `icon?` (sinistra, 20 px) · `iconOnly?` (richiede `label` → `aria-label`, quadrato 44) · `fullWidth?` · `loading?` · `disabled?`.
- Forma `--radius-pill`. primary: bg `--color-primary`, testo `--color-on-primary`, hover `--color-primary-hover`. secondary: bg `--color-surface`, bordo 1 px `--color-border-strong`, testo `--color-text`, hover bg `--color-surface-2`. ghost: trasparente, testo `--color-accent`, hover bg `--color-accent-soft`. danger: bg `--color-surface`, bordo e testo `--color-danger`, hover bg `--color-danger-soft`.
- Press: `transform: scale(0.97)` in `--dur-instant`; transizioni colore `--dur-fast --ease-standard`.
- loading: testo mantenuto ma `opacity: 0` sotto a 3 punti che pulsano (opacità, non movimento), `aria-busy="true"`, non cliccabile. disabled: opacità 0.45, `aria-disabled="true"` (non `disabled` se serve il focus per leggere la spiegazione accanto, es. "Approva").

## App icon
Vedi `.app-icon` in `base.css`. Props: `src`, `size` 40 | 48 | 64 | 80 | 96 | 128, `maskable` (bool, se false usa `.app-icon--padded` con `backgroundColor`). `alt=""` quando il nome è accanto. `loading="lazy"` tranne nella testata della pagina app e nella Featured card. Errore di caricamento → squircle `--color-surface-2` con l'iniziale del nome (Inter 700, 40% della dimensione).

## App tile (griglie)
Props: `app` (slug, name, subtitle, iconUrl, score, category). Verticale, centrato: icona 64 (@360) / 80 (@768+), nome `--text-sm` semibold 1 riga ellissi, sottotitolo `.caption` 1 riga, Score badge `sm`. Larghezza = colonna; padding `--space-3`, `--radius-md`, hover bg `--color-surface` + `--shadow-1`. Tutto il tile è un `<a>` alla pagina app; accessible name = nome dell'app (sottotitolo e punteggio in `aria-describedby`).

## App row (liste)
Props: `app`, `showAction` (default true). Griglia `48px 1fr auto`, gap `--space-3`, altezza min 72, separatore `--color-border` fra le righe (non dopo l'ultima). Colonna testo: nome `--text-md` semibold, sottotitolo `.meta` 1 riga, sotto Score badge `sm` + categoria `.caption`. Azione: Button secondary sm "Apri" (external). Struttura: `<li>` con link "stretched" sul nome (pseudo-elemento su tutta la riga) e pulsante "Apri" sopra al link (`position: relative; z-index: 1`), così sono due target separati e due fermate di tab.

## Featured card
Props: `app`, `screenshot?`. Usata in home "In vetrina". Sfondo `--brand-night` in entrambi i temi, testo `#F5F1EA` (≥ 15.2:1 su tutto il gradiente) e secondario `#B6B1CF` (≥ 8.3:1), `--radius-xl`, padding `--space-5`/`--space-6`/`--space-7`. Eyebrow "In vetrina" / "Featured" colore `--brand-gold`. Azioni: Button "Apri" con colori del tema scuro forzati (oro, testo inchiostro) + Button ghost chiaro "Dettagli" / "Details". @1280 griglia `1fr auto` con `.shot` a destra, leggermente ruotato di 2° (statico, nessuna animazione).

## Category card / chip
Card: icona Lucide 24 px in quadrato 40 `--radius-sm` `--color-accent-soft`/`--color-accent`, nome `--text-md` semibold, conteggio `.meta` ("1 app" / "3 app"; EN "1 app" / "3 apps", con `Intl.PluralRules`). Chip: pill 36 px visivi (44 di tocco), bordo `--color-border-strong`, `aria-current="page"` se attivo con bg `--color-primary` e testo `--color-on-primary`.

## Score ring (il sigillo)
Props: `score` 0–100, `size` 56 | 72 | 96, `animate` (default true), `context` public | admin.
- SVG: traccia 100% `--color-surface-2`, arco del punteggio con stroke `size/12`, terminali arrotondati, inizio a ore 12, senso orario. Colore arco: `context=public` → gradiente lineare `--seal-from` → `--seal-to` (`<stop style="stop-color: var(--seal-from)">`; chiaro ocra → terracotta ≥ 3.28:1, scuro oro → corallo del marchio; dentro la Featured card usare sempre i valori scuri); `context=admin` → per fascia (vedi sotto).
- Centro: numero Inter 700 `tabular-nums` (`size*0.32`), sotto "/100" `.caption`. Etichetta di fascia accanto o sotto, sempre testuale.
- Fasce: 90–100 "Eccellente"/"Excellent" (`--color-success`), 80–89 "Ottima"/"Great" (`--color-success`), 70–79 "Buona"/"Good" (`--color-warning`), < 70 "Insufficiente"/"Below bar" (`--color-danger`, solo admin). Le soglie di pubblicazione vengono da configurazione; le fasce sono solo comunicative.
- Animazione: `stroke-dashoffset` da 0 al valore in `--dur-slower --ease-out` quando entra in viewport (una volta). Reduced motion: disegnato subito.
- A11y: `role="img"`, `aria-label="Punteggio di qualità 94 su 100, eccellente"` / "Quality score 94 out of 100, excellent". SVG interno `aria-hidden`.

## Score badge
Versione compatta per liste: pill alta 24 (sm) / 32 (lg), icona sigillo 14 px (cerchio con spunta) + "94" `tabular-nums` semibold; lg aggiunge l'etichetta di fascia. Bg `--color-surface-2`, testo `--color-text`. `aria-label` come Score ring.

## Area bar
Props: `area` (id), `score`. Riga: nome area `--text-sm` (larghezza fissa 160 @768+, sopra la barra @360), barra alta 8 `--radius-pill` traccia `--color-surface-2` riempimento `--color-text` (pubblico) o colore di fascia (admin), valore `tabular-nums` a destra. `<meter min=0 max=100 low=70 high=90 optimum=100>` stilizzato, con `aria-label` nome area. Nomi: reachability "Raggiungibilità"/"Reachability", installability "Installabilità"/"Installability", offline "Offline", performance "Prestazioni"/"Performance", accessibility "Accessibilità"/"Accessibility", security "Sicurezza"/"Security", privacy "Privacy", compatibility "Compatibilità"/"Compatibility", listing "Scheda"/"Listing".

## Finding card (admin, poi area sviluppatore)
Props: `finding` {id, area, level, title, why, evidence, fix, docsUrl}, `open?`.
- `<details>` con `<summary>`: icona di livello 20 px + etichetta testuale di livello (Badge) + titolo `--text-md` semibold + area `.caption` a destra. Livelli: blocking → icona ottagono con "!" `--color-danger`, badge "Bloccante"/"Blocking" su `--color-danger-soft`; improve → triangolo `--color-warning` "Da migliorare"/"Improve"; tip → lampadina `--color-info` "Consiglio"/"Tip". Bordo sinistro 3 px del colore di livello (in aggiunta a icona e testo, mai da solo).
- Corpo: "Perché conta"/"Why it matters" (`why`), "Prova"/"Evidence" (`evidence` in `<pre>` `--font-mono` `--text-sm` su `--color-surface-2`, scroll orizzontale, URL e valori misurati), "Come risolvere"/"How to fix" (`fix`, markdown semplice), link "Documentazione" (`docsUrl`, external). `id` del finding in `.caption` mono, copiabile.
- Apertura: altezza animata con `interpolate-size: allow-keywords` dove supportato, `--dur-base`; altrimenti istantanea.

## Badge (stato e informazione)
Pill 24 px, `--text-xs` semibold, icona 12 px opzionale. Varianti: neutral (`--color-surface-2`/`--color-text-2`), info, success, warning, danger (testo colore pieno su fondo `-soft`, contrasti nei token). Stati app: discovered "Scoperta"/"Discovered" neutral · checking "In verifica"/"Checking" info · in_review "In revisione"/"In review" warning · published "Pubblicata"/"Published" success · rejected "Rifiutata"/"Rejected" danger · suspended "Sospesa"/"Suspended" danger · removed "Rimossa"/"Removed" neutral.

## Sheet / Dialog
Base: `<dialog>` nativo con `showModal()` (focus trap, Esc, `inert` del resto gratis). Props: `variant` sheet | center | fullscreen | confirm | menu, `title` (sempre, `aria-labelledby`), `dismissible` (default true).
- sheet: @360 dal basso, larghezza 100%, `--radius-lg` solo in alto, maniglia 36×4 decorativa, altezza max 88dvh con scroll interno, padding-bottom `safe-area`; @768+ diventa center. Entrata `translateY(100%)→0` `--dur-slow --ease-out`; uscita `--ease-in` 240 ms. Reduced motion: dissolvenza 120 ms.
- center: max 480 px, `--radius-lg`, `--shadow-3`, scala 0.96→1 + opacità. Scrim `--color-scrim`; click sullo scrim chiude se `dismissible`.
- confirm: center con titolo, testo, [Annulla (secondary) | Azione (primary o danger)]; focus iniziale su Annulla.
- menu: ancorato al trigger (popover API, `popover="auto"`), `--radius-md`, `--shadow-2`, voci 44 px, frecce ↑/↓.
- fullscreen: screenshot; sfondo `#000` 92%, frecce e "Chiudi" 44 px, swipe orizzontale.
- Alla chiusura il focus torna al trigger. Sempre un pulsante "Chiudi"/"Close" visibile (icona × con `aria-label`).

### Install sheet (isola JS)
Titolo "Installa {nome}" / "Install {name}". Riga: icona 48 + nome + dominio. Selettore dispositivo: Tabs variante `segmented` scorrevole con il dispositivo rilevato preselezionato e marcato "Il tuo"/"Yours". Passi: lista numerata (max 3) con pittogramma dell'elemento d'interfaccia da toccare (icone SVG nostre: Condividi iOS, menu ⋮, icona installa) e testo, es. iPhone Safari: 1 "Tocca **Condividi** in basso." 2 "Scegli **Aggiungi alla schermata Home**." 3 "Tocca **Aggiungi**." / EN "Tap **Share**…", "Choose **Add to Home Screen**", "Tap **Add**". Primario "Apri e installa"/"Open and install" (external). Nota `.caption`: "L'app si apre in una nuova scheda: segui lì i passi." Caso non installabile: testo dedicato + primario "Apri nel browser". I testi dei passi per ogni dispositivo stanno nei file i18n (chiave `install.{device}.{n}`).

## Tabs
Props: `items[{id,label,count?}]`, `variant` underline | segmented, `selected`. Pattern ARIA tabs (`tablist`/`tab`/`tabpanel`, frecce ←/→, Home/End, attivazione automatica). underline: etichette `--text-sm` semibold, indicatore 2 px `--color-text` che scorre `--dur-base`; overflow orizzontale con scroll, nessun "Altro". segmented: contenitore `--color-surface-2` pill, voce attiva `--color-surface` + `--shadow-1`. Conteggio dentro Badge neutral. Lo stato selezionato va nell'URL (`?tab=`) dove la pagina è condivisibile (admin).

## Toast
Isola globale, regione `role="status" aria-live="polite"` (variante error: `role="alert"`). Posizione: @360 in basso sopra la tab bar, larghezza gutter-gutter; @768+ in basso al centro, max 420. Bg `--color-text`, testo `--color-bg` (inversione, 16.6:1), `--radius-md`, `--shadow-3`. Varianti: neutral, success (icona spunta), error (icona !, azione "Riprova"). Durata 4 s (6 s con azione), pausa su hover/focus, pulsante × 44 px. Entrata `translateY(8px)`+opacità `--dur-base`. Massimo 1 visibile: il nuovo sostituisce il vecchio.

## Skeleton
Classe `.skeleton` (`base.css`). Varianti pronte: `text` (altezza = line-height, larghezze 100/80/60%), `icon` (squircle), `row` (App row), `tile`, `avatar`. Contenitore con `aria-busy="true"` e testo visually-hidden "Caricamento…"/"Loading…". Mostrare solo dopo 150 ms (niente lampi), sostituire con dissolvenza 120 ms.

## Empty state
Props: `variant` opening | category | signin | forbidden | notfound | offline | error | queue, `title`, `body`, `primary`, `secondary?`, `illustration?`. Centrato, max 480 px, padding `--space-7`; illustrazione 80–120 px (squircle fantasma, icona categoria o pittogramma lineare 1.5 px `--color-text-2`, mai immagini raster); titolo Fraunces `--text-2xl` (o `--text-3xl` per opening/notfound); corpo `.lead`; azioni in `.cluster`. Ogni variante ha sempre almeno un'azione.

## Language switch
Props: `variant` compact (header @360/@768+: pulsante "IT"/"EN" che mostra la lingua **di destinazione**, `aria-label="Read in English"` / "Leggi in italiano", `lang` sull'etichetta) | full (footer e area personale: due link "Italiano" · "English", attivo con `aria-current="true"` e peso semibold). È un link (`<a hreflang>`) alla stessa pagina nell'altra lingua (stessi segmenti, cambia il prefisso), funziona senza JS; con JS salva la preferenza (localStorage `appero.lang`, e `users/{uid}.lang` se connesso).

## Review row (admin)
Come App row con icona 40, aggiunge Badge di stato, Score badge con fascia colorata, conteggi finding con icona di livello ("1 bloccante"), tempo in coda `.caption`. Selezionata (@1024+): bg `--color-accent-soft`, `aria-selected` in una `listbox`.

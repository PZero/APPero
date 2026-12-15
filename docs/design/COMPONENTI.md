# Componenti (Meraviglia)

Un componente Astro per voce (`site/src/components/`). Gli stili condivisi stanno in `site/src/styles/components.css` (già pronti: il markup deve solo usare le classi); gli stili scoped dei componenti contengono **solo layout locale**, mai colori o font cablati: solo token. Testi dai file i18n. Tema chiaro/scuro via token; movimento ridotto via token e `.floaty`.
Legenda: **[nuovo]** = classe nuova da adottare; **[restyle]** = classe esistente già ridisegnata in CSS, il markup resta com'è salvo nota.

## Button [restyle]
Classi: `.btn` + `--primary | --secondary | --ghost | --danger | --on-dark | --ghost-on-dark`, taglie `--sm` (40, tocco 44), default 48, `--lg` 58 **[nuovo]** (hero e "Provala ora" in testata app), `--full`, `--icon`.
- Pillola, DM Sans 700. primary: violetto lucido (`--glow-primary` + `--gloss`), di notte lilla luminoso con testo prugna. secondary ("soft"): superficie bianca con anello 1.5 px `--color-border-strong` e ombra. ghost: testo violetto. on-dark: oro con inchiostro (12.23:1).
- Hover (solo puntatore fine, solo movimento consentito): sale di 2 px e scala 1.03 con molla. Press: scala 0.96 in 80 ms.
- Il componente `Button.astro`: aggiungere prop `size="lg"` → `btn--lg`. Esterni: icona ↗ e testo nascosto "si apre in una nuova scheda" (invariato).

## Medal (il voto) [nuovo] — sostituisce Score badge e Score ring nelle pagine pubbliche
Nuovo componente `Medal.astro`. Props: `score`, `lang`, `size` sm | md | lg | xl, `showLabel` (default true; false solo in sm dentro righe strette), `sub?` (sottotitolo per lg, es. "Controllata il 12 dic"), `pop?` (animazione d'ingresso, solo pagina app).
```html
<span class="medal medal--lg medal--pop" role="img" aria-label="Voto 96 su 100: da applauso">
  <span class="medal__disc" aria-hidden="true">96</span>
  <span class="medal__label" aria-hidden="true">Da applauso<small>Controllata il 12 dic 2026</small></span>
</span>
```
- Disco oro (`--medal`) 32 / 42 / 84 / 112 px, numero Unbounded 800 inchiostro, alone `--glow-medal`. Etichetta DM Sans 700 accanto.
- Usi: sm nelle righe e tile; md nelle card e nelle chip della testata; lg nella pagella; xl non usato in Fase 0.
- `ScoreBadge.astro` e `ScoreRing.astro` restano (restyle: pillola con mini medaglia; anello con disco oro al centro) per admin e area sviluppatore. In admin l'arco dell'anello usa il colore di fascia.

## App card (tinta) [nuovo] — sostituisce Featured card e App row in home
Nuovo componente `AppCard.astro`. Props: `app`, `lang`, `category?`, `showShot` (default true), `sample?` (mostra il tag "App di esempio").
```html
<li class="app-card" style="--app-tint:#6C5CFF">
  <span class="tag tag--glass app-card__cat">Salute e benessere</span>
  <img class="app-card__shot" src width height alt="" aria-hidden="true" loading="lazy">
  <div class="app-card__panel">
    <img class="app-icon" src width="56" height="56" alt="">
    <h3 class="app-card__name"><a class="link-plain" href="/it/app/respiro/">Respiro</a></h3>
    <p class="app-card__sub">Respira meglio, anche offline</p>
    <div class="app-card__row"><Medal size="md"/><a class="btn btn--primary btn--sm" href="…?ref=appero" target="_blank" rel="noopener">Provala</a></div>
  </div>
</li>
```
- **Tinta**: `--app-tint` = `listing.themeColor` se è un esadecimale valido `#rgb`/`#rrggbb` (validare al build con regex, altrimenti niente stile inline → fallback `--pastel-lilac`). Il CSS mescola la tinta col bianco (34%) di giorno e con la superficie prugna (26%) di notte (`color-mix(in oklab)`): qualunque colore, anche nerissimo o fluo, diventa un pastello. Il testo sta **solo** sul pannello di vetro (`--color-glass`): chiaro ≥ 15:1, scuro ≥ 9:1.
- Schermata: prima `narrow`, ruotata ±4° (alternata), cornice bianca 5 px; se manca la card resta tinta con il pannello in basso e `app-card--compact`.
- **Lingua dell'app**: se l'app non è disponibile nella lingua della pagina (`listing.languages`), tag `tag--glass app-card__tag` in alto a sinistra "In inglese" / "In Italian" (`app.langTag`); il sottotitolo in lingua diversa resta marcato con `lang`. Stessa informazione come `caption` nella App row.
- Due target: il nome è un link "stirato" su tutto il pannello (pagina app), "Provala" è un pulsante separato sopra (apre l'app). Focus visibile sull'intera card.
- Griglia `.app-cards`: 1 colonna < 768, 2 da 768, 3 da 1024. Altezza minima 384–416 px.

## App stage (testata pagina app) [nuovo]
Markup in `pages/[lang]/app/[slug].astro`, vedi PAGINE §6. Classi: `.stage` (con `--app-tint`), `.stage__l`, `.stage__icon` (sull'`img.app-icon`), `.stage__sub`, `.stage__meta`, `.stage__r`, `.stage__shot` (max 2), `.bubble.stage__bubble`.

## Try bar ("Provala" fissa su mobile) [nuovo]
`<div class="try-bar">` **dentro** `<main>`, come ultimo figlio (il CSS aggiunge spazio in fondo al main con `:has`). Contiene icona 44, `p.try-bar__t` (nome + `<span>` "Voto 96 · Da applauso"), `btn btn--primary` "Provala" esterno. Visibile solo < 768 px, sopra la tab bar, vetro sfocato, e solo dopo che "Provala ora" della testata è uscito dallo schermo (`.is-on` da `client/app-page.ts`, IntersectionObserver; senza JS sempre visibile). Ha `role="region"` con `aria-label` = nome app; è un duplicato visivo, quindi il pulsante ha lo stesso testo accessibile del primario in testata.

## Decorazioni [nuovo]
- `.deco` contenitore assoluto `aria-hidden="true"` dietro al contenuto (`z-index:-1`, `overflow:hidden`; `.deco--visible` per farle uscire). Il genitore deve avere `position:relative; isolation:isolate`.
- `.sphere` + `--violet | --lemon | --coral | --mint | --sky | --peach`, `--pill` (capsula ruotata). Dimensione con `style="--s:70px"`.
- `.float-icon` su un `img.app-icon`: assoluto, ruotato con `--r`, ombra `--shadow-float`.
- `.floaty` su qualunque decorazione: fluttua (6/7/8 s sfasati); fermo con movimento ridotto.
- `.sticker`: pillola bianca con pallina menta (riga sopra il titolo hero).
- `.bubble`: fumetto "Ah, però!" Unbounded ruotato 6°.
- `.wow` (o qualunque `<em>` dentro `.display`): parola violetta ruotata −3° con evidenziatore limone (di notte violetto).

## App icon [restyle]
`.app-icon` squircle 28% (superellisse dove supportata), ombra morbida. Props invariate. Fallback iniziale: Unbounded 800 su `--sphere-*` scelto dal nome (hash) invece del grigio.

## App row [restyle, uso ridotto]
Resta per liste lunghe (categoria, admin, ricerca futura). Ora: righe dentro una `soft-card`, separatori `--color-border`, azione "Provala" (secondary sm), Medal sm al posto di Score badge.

## App tile [restyle]
Per griglie dense (N ≥ 7 in home, categorie). Medal sm sotto il nome.

## Category chip [restyle] e Category card
`.chip`: pillola bianca con ombra, DM Sans 700, 40 px (tocco 44). Opzionale **[nuovo]** `span.chip__dot.sphere--{colore}` all'inizio: un colore per categoria macro (giochi violet, salute mint, produttività lemon, cibo coral, educazione sky, altri peach). Attiva (`aria-current`): inchiostro pieno. `.chips` va sempre a capo.
Category card: `soft-card` con icona in squircle pastello 44 px.

## Step card [nuovo]
`<li class="step-card"><span class="step-card__n" aria-hidden="true">1</span><h3 class="step-card__t">…</h3><p class="step-card__d">…</p></li>` in `<ol role="list">` a griglia (1 colonna < 1024 orizzontale numero+testo, 3 colonne da 1024 verticale). Numeri in squircle lilla / limone / menta.

## Soft card, CTA band [nuovo]
`.soft-card`: superficie bianca (prugna di notte), raggio 28, ombra viola. `.cta-band`: card notte con sfere in `.deco`, titolo Unbounded chiaro, pulsante `btn--on-dark`. Usata in fondo alla home ("Hai fatto un'app che fa dire «ah, però»?") e nella pagina sviluppatori.

## Grades (la pagella) [nuovo]
`<ul class="grades" role="list">` con `li.grade` → `span.grade__n` (voto dell'area, Unbounded) + `span.grade__t` (nome umano da `grade.{area}` + `<small>` da `grade.{area}.d`). 1 colonna < 480, 2 da 480. Solo le aree presenti nel controllo. `AreaBar` resta per admin e sviluppatori.

## Badge [restyle], Tag [nuovo]
Badge stato: pillola 26 px, DM Sans 700, colori `-soft`. Stati invariati. `.tag` pillola inchiostro (es. "App di esempio"), `.tag--glass` vetro (categoria sulla card).

## Finding card [restyle]
Card bianca raggio 20, barra di livello 4 px interna a sinistra (in aggiunta a icona e testo). Contenuti invariati.

## Sheet / Dialog [restyle]
Sheet dal basso raggio 36 in alto, maniglia 40×5, scrim prugna sfocato; center raggio 28. Titolo Unbounded 20. Comportamento invariato.
**Install sheet**: titolo `install.title` "Tieni {nome} sul telefono"; menu nativo dispositivo (invariato, `select` ora a pillola); passi come `step-card` compatte; primario "Aprila e installala".

## Tabs e status grid [restyle]
Tabs underline: indicatore violetto 3 px arrotondato. Segmented: pozzetto lilla, voce attiva bianca. Status grid admin (`.stabs/.stab`): riquadri bianchi con numero Unbounded 800; selezionato = violetto pieno con testo bianco (6.15:1; di notte lilla con prugna 8.43:1); a zero = trasparente quieto.

## Toast [restyle]
Pillola prugna `#23103A` in entrambi i temi (di notte `#3B1670` con alone lilla); azione limone; ingresso a molla. Comportamento invariato.

## Form [restyle]
Input e textarea: superficie, anello 1.5 px `--color-border-strong`, raggio 12, focus = anello violetto 2 px + alone lilla. Select a pillola. Radio-row: pillole, selezionata con fondo lilla e anello violetto. Errore: `aria-invalid="true"` → anello rosso + `.field__err`.

## Empty state [restyle] — mai tratteggi
`.empty` con `.empty__art`: tre `span.ghost-squircle` diventano tessere pastello lucide (limone con sfera corallo, lilla con sfera viola, menta con sfera cielo) ruotate ±8°, fluttuanti. Una tessera con contenuto (es. "?") mostra il contenuto. Titolo Unbounded 24/38. Sempre un'azione primaria.

## Wordmark [restyle]
`.wm`: Unbounded 800, pallina viola lucida prima del nome (via `::before`, nessun markup in più), "APP" con gradiente `--wordmark-app`. La 404 deve usare `.wm` (oggi ha stili inline).

## Review row, panel, panel-link, account menu [restyle]
Righe admin come card bianche raggio 20; selezionata = fondo lilla con anello violetto. Panel e panel-link: `soft-card`, icona in squircle lilla. Avatar senza foto: sfera pesca con iniziale Unbounded. Barra decisione: vetro sfocato fisso in basso.

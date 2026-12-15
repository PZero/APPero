# Principi di design: Meraviglia

Direzione scelta dal product owner il 15/12/2026 (direzione **B · Meraviglia**), sostituisce "carta e inchiostro".
Fonte per `site/`. Token: `site/src/styles/tokens.css`; base: `base.css`; componenti condivisi: `components.css`. Pagine: `PAGINE.md`. Componenti: `COMPONENTI.md`.

## Identità
APPerò è lo **stupore reso visibile**: il momento in cui apri una piccola app e ti scappa un "ah, però!". Non una bottega silenziosa ma una vetrina che sorride: colori pastello, forme lucide e morbide che sembrano giocattoli di design, icone delle app che galleggiano, una medaglia d'oro per il voto.
Restiamo una boutique: poche app, scelte una per una, provate da una persona. La gioia sta nella forma, la serietà nei fatti.

| Rispetto a | Cosa prendiamo | Cosa ci distingue |
|---|---|---|
| App Store di Apple | Gerarchia icona → nome → azione, schermate protagoniste | Il voto è **pubblico e spiegato** (la pagella). Niente classifiche di vendita, niente pubblicità. |
| Directory di PWA | Apertura immediata nel browser | Selezione severa, revisione umana, schede curate, guida all'installazione per dispositivo. |

**Segni distintivi** (usarli sempre, non inventarne altri):
1. **Inchiostro prugna e violetto**: testo `#23103A` (prugna), azione `#6A2CFF` (violetto). Di notte: **notte prugna** `#140A24` con pastelli che si accendono (lilla `#B9A0FF`, limone `#FFE27A`).
2. **Il cielo pastello**: in cima a ogni pagina una nebbia di pesca, lilla, menta e limone (`--mesh`, solo CSS) che sfuma nello sfondo.
3. **Forme lucide**: sfere e pillole con riflesso in alto a sinistra (`.sphere--*`), icone delle app che fluttuano ruotate. Sempre decorative, mai sopra un comando, ferme con `prefers-reduced-motion`.
4. **La medaglia**: il voto è un disco d'oro con il numero in Unbounded (`.medal`). È l'unico oggetto oro del sito.
5. **Il fumetto "Ah, però!"**: la firma. Compare nell'hero, sulla testata della pagina app e nella 404. Mai altrove.
6. **Due voci tipografiche**: **Unbounded** (rotondo, largo) per titoli, numeri e medaglie; **DM Sans** per tutto il resto. Unbounded mai sotto 14 px, mai per testo corrente.
7. **Card tinte**: ogni app ha la sua card colorata con il suo `themeColor`, il testo sta sempre su un pannello di vetro chiaro (o scuro di notte).

## Principi
1. **Una sorpresa per schermata, non dieci.** Un hero, una medaglia, un fumetto. Le decorazioni stanno ai margini; il contenuto (app, voto, azione) al centro.
2. **Prova subito.** L'azione principale è sempre "Provala": apre l'app in una nuova scheda. Installare viene dopo, con calma ("Tienila sul telefono").
3. **Il voto si vede e si spiega.** Numero + fascia testuale sempre insieme ("96 · Da applauso"), mai un colore o una medaglia senza testo. La pagella dice voce per voce cosa abbiamo controllato.
4. **Diciamo solo quello che controlliamo davvero.** Oggi il motore verifica: l'app si apre (raggiungibilità), si installa (manifest e installabilità), ha un service worker, ha una scheda completa. Non promettiamo "veloce", "accessibile", "sicura" o "funziona offline" finché il motore non lo misura (vedi Fatti e testi).
5. **Leggerezza vera.** Niente immagini decorative: sfere, nebbie e lucidi sono gradienti CSS. JS solo dove serve. Font self-hosted (2 file latin precaricati). Immagini con `width`/`height`, skeleton invece di spinner.
6. **Accessibile per costruzione.** WCAG 2.2 AA: contrasti calcolati nei token (scritti accanto a ogni colore), target ≥ 44 px, focus visibile (violetto di giorno, limone di notte, 3 px), tastiera completa, movimento ridotto rispettato (niente fluttuazioni, niente rimbalzi).
7. **Due lingue, stessa cura.** Italiano prima, inglese naturale (non tradotto parola per parola). "Ah, però!" resta in italiano anche in inglese: è la nostra firma, come il nome.
8. **Ogni pagina dice cosa fare dopo**, anche vuota, in errore o offline. Gli stati vuoti sono momenti disegnati (forme lucide che galleggiano), mai riquadri tratteggiati.

## Colore
Tutti i valori e i rapporti di contrasto sono in `tokens.css`. Sintesi:

| Ruolo | Chiaro | Scuro (notte prugna) |
|---|---|---|
| Sfondo `--color-bg` | `#FBF9FF` | `#140A24` |
| Superficie / pozzetto | `#FFFFFF` / `#F3EEFF` | `#1F1236` / `#2A1A47` |
| Testo | `#23103A` (16.65:1) | `#F6F0FF` (17.14:1) |
| Testo secondario | `#5B4A70` (7.56:1) | `#C4B5DD` (10.01:1) |
| Link e accento | `#6A2CFF` (5.88:1) | `#B9A0FF` (8.68:1) |
| Pulsante primario | `#6A2CFF`, testo bianco 6.15:1 | `#B9A0FF` con alone, testo `#1A0B2E` 8.43:1 |
| Bordo di controllo | `#8E80A6` (3.47:1) | `#7A6A9E` (3.66:1 su superficie) |
| Focus | `#6A2CFF` | `#FFE27A` (14.94:1) |
| Medaglia | oro `--medal`, numero `#23103A` ≥ 7.91:1 | uguale, con alone dorato |

Pastelli (`--pastel-*`): lilla, pesca, menta, limone, cielo. Inchiostro su ciascuno ≥ 11.6:1. Usati per numeri dei passi, card tinte, nebbia, puntini delle chip.
Il notte-card (`--brand-night`, prugna → violetto con aloni) è identico nei due temi: testo `#F6F0FF`, secondario `#C4B5DD` (≥ 7.17:1), pulsante oro.

## Movimento
- Molla (`--ease-spring`) per pulsanti al passaggio del mouse, medaglia che appare, toast. Durate dai token.
- Fluttuazione (`.floaty`): 6–8 s, ±10 px, alternata, sfasata. Solo con `prefers-reduced-motion: no-preference`; con movimento ridotto tutto è fermo e le molle diventano curve standard.
- Nessun effetto legato all'hover sui dispositivi touch (`@media (hover: hover) and (pointer: fine)`).

## Voce e tono
Come un amico che ti fa provare una cosa bella: **caldo, breve, sorpreso il giusto**. Dà del **tu** (IT) e usa *you* (EN). Una sola esclamazione per schermata, e di solito è "Ah, però!". Mai gergo tecnico con le persone; con gli sviluppatori precisione tecnica, con gentilezza e una soluzione.

| Regola | Sì | No |
|---|---|---|
| Inviti, non istruzioni | "Provala" / "Try it" | "Clicca qui per aprire l'applicazione" |
| Sorpresa misurata | "Apri. Prova. Ah, però!" | "WOW!!! Le app più incredibili di sempre 🚀" |
| Caldo, non sdolcinato | "Le prime sorprese stanno arrivando." | "Ops! Qui è tutto vuoto, che tristezza :(" |
| Umano, non tecnico | "Si installa" · "Puoi metterla nella Home" | "Installability check passed" |
| Fatti veri | "Controlliamo che si apra e che si installi davvero." | "Veloce, sicura e accessibile al 100%." (non lo misuriamo ancora) |
| Errori: cosa è successo + cosa fare | "Qualcosa non è andato. Riprova tra poco." / "Something went wrong. Try again in a moment." | "Errore 500" |
| Niente colpe | "Questo link non risponde." | "Hai sbagliato link." |
| Inglese naturale | "Why it wowed us" · "Report card" · "Send it in" | "Why it amazed us" · "The report" · "Propose it" |

Regole di scrittura: frasi ≤ 16 parole; pulsanti con verbo, max 3 parole; titoli ≤ 6 parole; maiuscola solo a inizio frase (anche EN); virgolette basse «» in IT e nelle citazioni della firma anche in EN; numeri con `Intl.NumberFormat`; date relative fino a 7 giorni, poi data breve.

### Fatti e testi (cosa possiamo dire oggi)
| Controllo del motore | Detto alle persone | Detto agli sviluppatori |
|---|---|---|
| `reachability` | "Si apre" · "Risponde al suo indirizzo" | Raggiungibilità |
| `installability` | "Si installa" · "Puoi metterla nella Home" | Installabilità |
| `serviceWorker` | "Pronta come un'app" · "Ha il motore delle app installabili" | Service worker |
| `listing` | "Scheda completa" · "Nome, icone e descrizioni a posto" | Contenuti della scheda |
| revisione umana | "Ogni app provata da una persona vera" | Revisione |
Vietato finché il motore non lo misura: "veloce", "accessibile", "sicura", "rispetta la privacy", "funziona offline", "senza pubblicità", "gratis" (la gratuità dipende dall'app). Se l'app lo dichiara, lo si attribuisce all'app ("secondo lo sviluppatore…").

### Vocabolario del voto
Il voto va **sempre con il numero**: "96 · Da applauso", mai solo la parola. Soglie già in `site/src/lib/score.ts` (nessuna modifica di codice necessaria).

| Voto | IT | EN | Dove |
|---|---|---|---|
| 90–100 | Da applauso | Top marks | pubblico e admin |
| 80–89 | Ottima | Great | pubblico e admin |
| 70–79 | Buona | Good | pubblico e admin |
| 0–69 | Da rivedere | Needs work | solo admin e report sviluppatore |
Etichetta accessibile: "Voto 96 su 100: da applauso" / "Score 96 out of 100: top marks".

### Glossario fisso
| IT | EN | Note |
|---|---|---|
| Provala / Provala ora | Try it / Try it now | apre l'app in nuova scheda (`?ref=appero`) |
| Installa · Tienila sul telefono | Install · Keep it on your phone | apre la guida all'installazione |
| Voto | Score | sempre con il numero, "/100" solo nella pagella |
| La pagella | Report card | sezione voto della pagina app |
| Le sorprese di oggi | Today's surprises | elenco app in home |
| Perché ci ha stupito | Why it wowed us | nota del curatore |
| Proponila / Proponi la tua app | Send it in / Submit your app | verso la pagina sviluppatori |
| Accedi / Esci | Sign in / Sign out | mai "Login" |
| In revisione | In review | stato |
| Bloccante · Da migliorare · Consiglio | Blocking · Improve · Tip | livelli dei controlli |
| Novità | What's new | note della release |

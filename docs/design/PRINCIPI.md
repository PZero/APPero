# Principi di design

Fonte per `site/`. Token: `site/src/styles/tokens.css`; base: `site/src/styles/base.css`. Pagine: `PAGINE.md`. Componenti: `COMPONENTI.md`.

## Identità
APPerò è una **bottega**, non un catalogo. Poche app, scelte una per una, esposte come oggetti in un negozio di design italiano: luce calda, spazio intorno, un cartellino che dice cosa sono e perché meritano.

| Rispetto a | Cosa prendiamo | Cosa ci distingue |
|---|---|---|
| App Store di Apple | Chiarezza, gerarchia icona → nome → azione, screenshot protagonisti | La qualità è **misurata e pubblica**: ogni app mostra il punteggio per area. Niente classifiche di vendita, niente pubblicità. |
| Directory di PWA | Apertura immediata nel browser | Selezione severa, revisione umana, schede curate, guida all'installazione per dispositivo. Mai un elenco infinito. |

**Segni distintivi** (usarli sempre, non inventarne altri):
1. **Carta e inchiostro**: sfondo carta calda `#FBF8F3`, testo inchiostro indaco `#17123F`; di notte il blu notte del banner.
2. **Il sigillo**: il punteggio di qualità in un anello (Score ring), unico elemento con il gradiente oro → corallo del marchio (su carta: ocra → terracotta, per il contrasto).
3. **La voce del curatore**: titoli editoriali in Fraunces (serif) solo nei momenti di racconto (hero, stati vuoti, "Perché è qui"); tutta l'interfaccia in Inter.
4. **Squircle e cornici uniformi**: icone e screenshot hanno sempre la stessa forma, qualunque app sia.

## Principi
1. **Poche cose, fatte bene.** Ogni schermata ha un solo obiettivo e una sola azione primaria. Se un elemento non aiuta a scegliere o aprire un'app, non c'è.
2. **Lo spazio è il lusso.** Margini generosi (`--section-gap`), massimo 3 app per riga sotto 768 px nelle griglie, mai pagine affollate. Una vetrina con una sola app deve sembrare una scelta, non una mancanza.
3. **La qualità si vede e si spiega.** Il punteggio è sempre accompagnato da etichetta testuale e dettaglio per area; mai un numero senza significato, mai un colore senza testo o icona.
4. **Prossimo passo sempre chiaro.** Ogni pagina, anche vuota o in errore, dice cosa fare dopo con un pulsante.
5. **Veloce come una pagina di carta.** HTML statico, JS solo dove serve (sheet, tab, admin, login). Immagini con `width`/`height`, skeleton invece di spinner, font self-hosted.
6. **Accessibile per costruzione.** WCAG 2.2 AA: contrasti misurati nei token, target ≥ 44 px, focus visibile, tastiera completa, `prefers-reduced-motion` rispettato.
7. **Due lingue, stessa cura.** IT ed EN progettate insieme; i testi EN sono traduzioni naturali, non letterali. Se un testo dell'app manca in una lingua lo diciamo ("Disponibile solo in inglese").

## Voce e tono
Come un buon negoziante: competente, caldo, breve. Dà del **tu** (IT) e usa *you* (EN). Mai gergo tecnico verso gli utenti finali; verso gli sviluppatori precisione tecnica sì, ma con gentilezza e una soluzione.

| Regola | Sì | No |
|---|---|---|
| Breve e attivo | "Apri l'app" / "Open app" | "Clicca qui per procedere all'apertura" |
| Umano, non tecnico (utenti) | "Funziona anche senza rete" / "Works offline" | "Service worker registrato" |
| Preciso (sviluppatori) | "L'icona 512 px manca nel manifest. Aggiungi `icons[]` con `sizes: 512x512`." | "Errore manifest" |
| Errori: cosa è successo + cosa fare | "Non riusciamo a caricare questa pagina. Riprova tra poco." / "We couldn't load this page. Try again in a moment." | "Errore 500" |
| Stupore misurato (il nome) | "Ah, però!" solo in hero e conferme importanti | Esclamativi ovunque, emoji |
| Niente colpe | "Questo link non risponde" | "Hai sbagliato link" |

Regole di scrittura: frasi ≤ 20 parole; pulsanti con verbo (max 3 parole); maiuscola solo a inizio frase (anche EN: "Sign in with GitHub", non "Sign In With GitHub"); numeri con `Intl.NumberFormat` della lingua; date relative fino a 7 giorni ("3 giorni fa"), poi data breve ("12 dic 2026" / "Dec 12, 2026").

Glossario fisso:
| IT | EN | Note |
|---|---|---|
| Installa | Install | apre la guida, poi l'app |
| Apri | Open | apre l'app in nuova scheda |
| Punteggio di qualità | Quality score | sempre "/100" |
| Novità | What's new | testo della release |
| Sviluppato da | By | seguito dal nome dell'organizzazione |
| Accedi / Esci | Sign in / Sign out | mai "Login/Logout" |
| In revisione | In review | stato |
| Bloccante · Da migliorare · Consiglio | Blocking · Improve · Tip | livelli dei controlli |
| Vetrina | Storefront | Fase 2 |

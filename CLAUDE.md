# APPerò

Nome: app + "ah però!", lo stupore davanti a una cosa fatta bene.

Store di Progressive Web App in stile "boutique": in vetrina solo app che superano controlli tecnici automatici molto severi e una revisione umana. Gli sviluppatori ricevono un report dettagliato su cosa migliorare.
Lingua: rispondere all'utente in **italiano**; codice e commenti in inglese; README bilingue IT/EN (banner in `docs/assets/banner.svg`, diagrammi Mermaid); lo store è bilingue IT/EN.

**Fase attuale: Fase 0, fondamenta** (dal 15/12/2026). Cancello: un'app di prova attraversa tutto il flusso (scoperta → verifica → revisione → pagina pubblicata).

## Sviluppo
- Monorepo npm workspaces, Node 22: `site/` store Astro statico (GitHub Pages, `base: /APPero`), `firebase/` regole, indici, configurazione ed emulatori, `tools/` script Node (scoperta, verifiche base, seed, ruoli), `kit/` file pubblici per gli sviluppatori (schema `appero.json`, categorie, starter).
- Contratto dati: `docs/MODELLO-DATI.md` (si modifica prima del codice). Categorie: `kit/categories.json`.
- Niente login Firebase dal container: pubblicazione e scritture reali solo da GitHub Actions con il segreto `FIREBASE_SERVICE_ACCOUNT`. In locale si usano gli emulatori. Passi manuali dell'utente: `docs/SETUP.md`.
- Coordinamento: la chat principale coordina; i sottoagenti in `.claude/agents/` lavorano ognuno nelle proprie cartelle, non fanno commit e riportano un riepilogo breve. Il commit lo fa il coordinatore.
- UX da boutique: ogni schermata passa dall'agente `ux-boutique`; principi e token in `docs/design/`.

## Documenti
- Documento di architettura completo (Claude Docs): https://claude.ai/artifact/7sA7dDZnZar7eeL55ag1xZ — fonte di riferimento per visione, flussi, motore di qualità, vetrine, piani, modello dati e roadmap.
- `docs/STATO.md` fotografia dello stato (**leggerlo a inizio sessione**).
- `docs/DECISIONI.md` registro delle decisioni (data, decisione, motivazione).
- `docs/DOMANDE-APERTE.md` decisioni in attesa dell'utente.
- `docs/sessioni/` un file per sessione.

## Regole di prodotto (decise dall'utente)
- Store pubblicato su **GitHub Pages**; servizi solo **Firebase** (Auth, Firestore, Functions, Storage, App Check, FCM); automazione con GitHub Actions.
- Ingresso delle app con **auto-discovery**: nel repo pubblico `appero.json` + workflow `.github/workflows/appero.yml` + topic `appero-pwa`, poi una GitHub Release. Lo store cerca i repo ogni notte. Guida unica per persone e AI: `docs/kit/APPERO.md` (bozza). Per i progetti candidati deve restare semplicissimo. L'App GitHub è rimandata a dopo il lancio.
- Esperienza come l'App Store di Apple; "Installa" apre l'app in una nuova scheda e l'utente la installa dal browser.
- Ogni app è validata (controlli automatici + approvazione di admin/revisori). Link non funzionante = rifiuto.
- Categorie fisse come Apple. Lingue IT ed EN. Recensioni approvate prima di comparire.
- Soglia gratuita di app configurabile uguale per tutti, più bonus individuali. In futuro piani a pagamento (licenza sviluppatore, vetrine brandizzate).
- Vetrine brandizzate per aziende e sviluppatori singoli: layout e blocchi ricchi ma disegnati dallo store, niente HTML/CSS libero. Niente dominio personalizzato.
- Le app appartengono all'organizzazione, non alla persona.
- SEO importante: pagine statiche per app e vetrina, per lingua.

## Attenzioni
- Il repo potrebbe essere pubblico: mai committare chiavi, token, `.env`, account di servizio, dati reali di utenti o sviluppatori. L'apiKey web di Firebase è pubblica per design.

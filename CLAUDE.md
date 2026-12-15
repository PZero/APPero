# APPerò

Nome: app + "ah però!", lo stupore davanti a una cosa fatta bene.

Store di Progressive Web App in stile "boutique": in vetrina solo app che superano controlli tecnici automatici molto severi e una revisione umana. Gli sviluppatori ricevono un report dettagliato su cosa migliorare.
Lingua: rispondere all'utente in **italiano**; codice e commenti in inglese; README bilingue IT/EN (banner in `docs/assets/banner.svg`, diagrammi Mermaid); lo store è bilingue IT/EN.

**Fase attuale: progettazione funzionale.** Non iniziare a sviluppare finché l'utente non lo chiede.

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

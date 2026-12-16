# Decisioni

| Data | Decisione | Motivazione |
|---|---|---|
| 14/12/2026 | Store su GitHub Pages, servizi solo Firebase, automazione su GitHub Actions | Richiesta dell'utente; costi vicini allo zero |
| 14/12/2026 | Ingresso guidato da GitHub: `pwastore.json` + App GitHub + Release | Nessun "pasticcio" per i progetti candidati; l'App prova la proprietà del repo |
| 14/12/2026 | Dati del manifest letti automaticamente; `pwastore.json` contiene solo il resto | Un solo file in più per lo sviluppatore |
| 14/12/2026 | "Installa" apre l'app in una nuova scheda con guida per dispositivo | Una PWA si installa solo dal proprio dominio |
| 14/12/2026 | Validazione: controlli automatici, poi approvazione umana obbligatoria | Store curato come quello di Apple |
| 14/12/2026 | Categorie fisse come Apple (principale + secondaria, Giochi con sottocategorie) | Richiesta dell'utente |
| 14/12/2026 | Store bilingue IT/EN con URL per lingua | Richiesta dell'utente; SEO |
| 14/12/2026 | Recensioni approvate prima di comparire | Richiesta dell'utente; qualità |
| 14/12/2026 | Soglia gratuita configurabile + bonus individuali con motivo e scadenza | Richiesta dell'utente; base per i piani futuri |
| 14/12/2026 | Unico sistema di piani: funzioni e limiti in Firestore, il codice controlla le funzioni | Offerte e promozioni senza sviluppo |
| 14/12/2026 | Posizionamento boutique: motore di qualità con report dettagliato | Richiesta dell'utente; differenza rispetto alle directory esistenti |
| 14/12/2026 | Pagine statiche per app e vetrina, rigenerate a ogni approvazione | Lo store deve essere trovato da Google |
| 14/12/2026 | Vetrine brandizzate con layout e blocchi dello store, per aziende e singoli | Richiesta dell'utente ("la più figa"); coerenza della boutique |
| 14/12/2026 | Nessun dominio personalizzato per le vetrine | Richiesta dell'utente; resta tutto su GitHub Pages |
| 14/12/2026 | Le app appartengono all'organizzazione | Le app restano all'azienda se una persona se ne va |
| 14/12/2026 | Nome del progetto: APPerò | Gioco di parole app + "ah però!": lo stupore davanti a una cosa fatta bene, coerente con la boutique |
| 14/12/2026 | README bilingue IT/EN con banner e diagrammi Mermaid | Richiesta dell'utente: vetrina del progetto su GitHub |
| 15/12/2026 | Piano Blaze di Firebase solo dopo il lancio | Richiesta dell'utente; si parte dal piano gratuito Spark |
| 15/12/2026 | Soglie di qualità severe da subito, tarate provandole sulle app dell'utente | Richiesta dell'utente; si capisce sul campo se sono giuste |
| 15/12/2026 | Punteggio di qualità visibile a tutti | Richiesta dell'utente; trasparenza della boutique |
| 15/12/2026 | Licenza a pagamento rimandata | Richiesta dell'utente; non serve prima di avere sviluppatori esterni |
| 15/12/2026 | Una sola approvazione; per ora l'unico admin e revisore è l'utente | Richiesta dell'utente; regola da rivedere quando arriveranno altri revisori |
| 15/12/2026 | Repository rinominato in `PZero/APPero` | GitHub non accetta la ò; il nome senza trattino finale è più pulito |
| 15/12/2026 | Motore di qualità open source (codice e regole pubblici) | Il punteggio è visibile a tutti, quindi le regole devono esserlo; gli sviluppatori possono verificare l'app prima di inviarla |
| 15/12/2026 | Store generalista: qualsiasi tipo di app, purché di qualità | Richiesta dell'utente; la personalità si deciderà dopo aver visto le prime app |
| 15/12/2026 | Indirizzo gratuito di GitHub Pages: `pzero.github.io/APPero` | Richiesta dell'utente; costo zero, un dominio proprio si può collegare in seguito senza rifare nulla |
| 15/12/2026 | Auto-discovery: lo store trova da solo i repo pubblici con topic `appero-pwa` + `appero.json` + Release (ricerca notturna con GitHub Actions). Sostituisce l'App GitHub obbligatoria del 14/12 | Lo sviluppatore si propone in autonomia, senza installare nulla; gratuito, non serve il piano Blaze. Topic e file li può aggiungere solo chi controlla il repo |
| 15/12/2026 | App GitHub rimandata a dopo il lancio, solo per aggiornamenti in tempo reale | Richiede Cloud Functions, quindi il piano Blaze |
| 15/12/2026 | Il file per lo store si chiama `appero.json` (non più `pwastore.json`) | Coerenza con il nome del progetto |
| 15/12/2026 | Kit APPerò: guida unica `APPERO.md` per persone e AI (progetto nuovo e progetto maturo) + repo modello `APPero-starter` | Una sola soluzione per tutti i casi; il caso "da zero" diventa un clic |
| 15/12/2026 | Il workflow `appero.yml` nel repo dello sviluppatore esegue il motore di qualità a ogni push | Report prima della candidatura, senza permessi dello store sul repo; possibile grazie al motore open source |
| 16/12/2026 | Piano Blaze attivato subito (anticipa la decisione del 15/12), con budget di 1 € e interruttore automatico che stacca la fatturazione | Serve un server MCP remoto; con le quote gratuite il costo atteso è zero |
| 16/12/2026 | Connettore MCP remoto di APPerò su Cloud Functions: lo sviluppatore dice alla sua AI "proponi questa app ad APPerò" e l'AI prepara, controlla e candida l'app | Impatto quasi zero per lo sviluppatore; funziona con Claude, ChatGPT, Cursor e altri. MCP locale scartato: richiede installazioni |
| 16/12/2026 | GitHub non è più obbligatorio: seconda porta d'ingresso per qualsiasi sito https, con prova di proprietà tramite file `/.well-known/appero.json` | Richiesta dell'utente; molte app nascono fuori da GitHub (Firebase Hosting, artefatti) |
| 16/12/2026 | Resta obbligatorio che l'app sia una PWA installabile sul proprio dominio; un artefatto di Claude va prima trasformato e pubblicato (guida dell'AI) | Richiesta dell'utente; l'installabilità è il cuore dello store |
| 16/12/2026 | Revisore AI: un agente esegue i controlli di giudizio della lista e propone l'esito di ogni controllo, con prove; all'utente resta solo la decisione finale (Approva / Chiedi modifiche) | Richiesta dell'utente: i controlli non li fa a mano; resta la promessa dell'approvazione umana |
| 16/12/2026 | Report allo sviluppatore dettagliato, con grafici per area, storico dei giri e prove | Richiesta dell'utente; il report è il valore che lo store offre in cambio della revisione |
| 16/12/2026 | Giri di revisione: i primi due per app sono gratuiti e partono da soli; dal terzo serve l'approvazione dell'admin. Il conteggio riparte da zero dopo ogni pubblicazione (per gli aggiornamenti). Regola dichiarata nella pagina sviluppatori e nel connettore | Richiesta dell'utente; tiene sotto controllo i costi del modello AI |
| 16/12/2026 | Servizio esterno ammesso: API di Anthropic per il revisore AI (chiave come segreto, mai in chat), eccezione alla regola "solo Firebase" | Necessario per il revisore AI |

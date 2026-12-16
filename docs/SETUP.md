# Setup di APPerò: cosa devi fare tu (una volta sola)

Tempo stimato: 30-40 minuti per le sezioni 1-8 (piano gratuito **Spark**, nessuna carta). La sezione 9 "Piano Blaze e connettore MCP" (dal 16/12/2026) richiede la carta di credito e altri 40 minuti circa.
Se un nome di menu nella console è leggermente diverso, cerca la voce più simile: Google li sposta ogni tanto.

Valori da usare (copiali così come sono):

| Cosa | Valore |
|---|---|
| ID progetto Firebase | `appero-store` (se è già occupato, usa `appero-store-<numero>` e dimmelo) |
| Posizione Firestore | `eur3 (europe-west)` |
| Callback GitHub OAuth | `https://appero-store.firebaseapp.com/__/auth/handler` |
| Dominio autorizzato | `pzero.github.io` |

## 1. Crea il progetto Firebase
1. Vai su https://console.firebase.google.com e accedi con il tuo account Google.
2. Clicca **Crea un progetto** (Add project).
3. Nome del progetto: `appero-store`. Controlla che l'ID mostrato sotto sia `appero-store`.
4. Google Analytics: **disattivalo** (non serve). Clicca **Crea progetto** e attendi.
5. Il piano è **Spark** (gratuito) di default. Resta su Spark finché non arrivi alla sezione 9 (Blaze serve solo per il connettore MCP).

## 2. Attiva Firestore
1. Menu a sinistra: **Build > Firestore Database** (o **Compila > Firestore Database**).
2. **Crea database**. Edizione **Standard**.
3. ID database: lascia `(default)`. Posizione: **eur3 (europe-west)**. Attenzione: non si può cambiare dopo.
4. Modalità: scegli **Produzione** (le regole vere le pubblica GitHub, al punto 7).
5. Clicca **Crea**.

## 3. Registra l'app web (per la configurazione pubblica)
1. Pagina iniziale del progetto: icona **</>** (Web) oppure **Impostazioni progetto (ingranaggio) > Generali > Le tue app > Aggiungi app > Web**.
2. Soprannome app: `APPerò store`. **Non** spuntare "Firebase Hosting" (lo store sta su GitHub Pages).
3. Clicca **Registra app**. Compare un blocco `firebaseConfig = { apiKey, authDomain, projectId, ... }`. Questa è la configurazione pubblica da mandarmi (vedi sezione "Cosa mi devi mandare in chat").

## 4. Attiva l'accesso (Authentication)
1. **Build > Authentication > Inizia** (Get started).
2. Scheda **Metodo di accesso** (Sign-in method), poi **Aggiungi nuovo fornitore**.

### 4a. Google
1. Scegli **Google**, attiva **Abilita**.
2. Email di assistenza del progetto: la tua email. **Salva**.

### 4b. GitHub
1. Scegli **GitHub** e lascia aperta la schermata: ti mostra la **URL di callback** da copiare. Deve essere `https://appero-store.firebaseapp.com/__/auth/handler`.
2. In un'altra scheda vai su https://github.com/settings/developers > **OAuth Apps > New OAuth App**.
   - Application name: `APPerò`
   - Homepage URL: `https://pzero.github.io/APPero/`
   - Authorization callback URL: `https://appero-store.firebaseapp.com/__/auth/handler`
3. Clicca **Register application**. Copia il **Client ID**. Poi **Generate a new client secret** e copia il **Client secret** (lo vedi una volta sola).
4. Torna su Firebase, incolla **Client ID** e **Client secret** nei campi GitHub, **Abilita** e **Salva**.
   Il Client secret serve solo lì: non incollarlo altrove.

### 4c. Dominio autorizzato
1. **Authentication > Impostazioni (Settings) > Domini autorizzati > Aggiungi dominio**.
2. Scrivi `pzero.github.io` e conferma. (`localhost` e quelli di Firebase ci sono già.)

## 5. Crea la chiave per GitHub Actions (account di servizio)
1. In alto a sinistra, accanto a **Panoramica del progetto**, clicca l'**ingranaggio** > **Impostazioni progetto**. In alto c'è una fila di schede (Generali, Cloud Messaging, Integrazioni, **Account di servizio**…): apri **Account di servizio**, sezione **SDK Firebase Admin**.
   *Se non la trovi*: apri `https://console.cloud.google.com/iam-admin/serviceaccounts?project=appero-store`, clicca l'account `firebase-adminsdk-…@appero-store.iam.gserviceaccount.com` > scheda **Chiavi** > **Aggiungi chiave > Crea nuova chiave > JSON > Crea**. È la stessa chiave.
2. Clicca **Genera nuova chiave privata** e conferma. Si scarica un file `.json`.
3. Apri il file con un editor di testo e copia **tutto** il contenuto.
4. Su GitHub apri il repo > **Settings > Secrets and variables > Actions > New repository secret**.
   - Name: `FIREBASE_SERVICE_ACCOUNT`
   - Secret: incolla tutto il contenuto del file `.json`.
5. **Add secret**. Poi cancella il file `.json` dal computer (e dal cestino). Non va mai nel repo né in chat.
6. Se l'ID progetto non è `appero-store`: **Settings > Secrets and variables > Actions > Variables > New repository variable**, nome `FIREBASE_PROJECT_ID`, valore l'ID reale.

### 5b. Permessi della chiave (una volta sola)
Per pubblicare regole e indici l'account di servizio ha bisogno di due ruoli in più.
1. Apri `https://console.cloud.google.com/iam-admin/iam?project=appero-store`.
2. Nella riga `firebase-adminsdk-…@appero-store.iam.gserviceaccount.com` clicca la **matita** (Modifica entità).
3. **Aggiungi un altro ruolo**: `Firebase Admin`. Poi ancora: `Service Usage Consumer` (Consumer di Service Usage). **Salva**.

## 6. Attiva GitHub Pages
1. Sul repo: **Settings > Pages**.
2. **Build and deployment > Source**: scegli **GitHub Actions**.
3. Non serve altro: il sito viene pubblicato dal workflow.

## 7. Pubblica regole e indici, poi i dati iniziali
1. Quando il codice è su `main`, il workflow **Firebase** parte da solo ad ogni modifica di `firebase/**`: esegue i test e pubblica le regole di Firestore. Controllalo in **Actions > Firebase**; deve essere verde.
2. Per il primo avvio puoi lanciarlo a mano: **Actions > Firebase > Run workflow** con action `seed`. Crea la configurazione dello store (`config/store`) e le categorie. Si può rilanciare senza danni.

## 8. Diventa admin
1. Apri lo store (o la pagina di login) e **accedi una volta** con il tuo account: serve a creare il tuo utente in Authentication.
2. **Actions > Firebase > Run workflow**: action `set-role`, `email` = la tua email, `role` = `admin`. Avvia.
3. Esci e rientra nello store: i ruoli si leggono al nuovo accesso.
4. Per un revisore: stessa cosa con `role` = `reviewer`. Per togliere i ruoli: `none`.

## 9. Piano Blaze e connettore MCP

Cosa si ottiene: un server MCP remoto su `https://appero-store.web.app/mcp`. Lo sviluppatore dice alla sua AI (Claude, ChatGPT, Cursor...) "proponi questa app ad APPerò" e l'AI legge le regole, controlla l'app, prepara la prova di proprietà e la candida. Con lo stesso passaggio a Blaze lo store ottiene un "orologio" affidabile (ogni 30 minuti ricostruisce le pagine se i dati pubblici sono cambiati; ogni notte lancia la scoperta e ricontrolla le app web), perché la pianificazione di GitHub Actions su questo repo non è mai partita.
Costo atteso: zero (restano le quote gratuite di Firebase/Google Cloud). Un interruttore automatico stacca la fatturazione se la spesa raggiunge 1 €.
Regione di tutte le funzioni: `europe-west1`. Sono tutte limitate a 2 istanze, 256 MiB, 60 secondi, con 0 istanze minime.

### 9.1 Attiva Blaze
1. Console Firebase > **Impostazioni (ingranaggio) > Utilizzo e fatturazione > Dettagli e impostazioni > Modifica piano > Blaze**.
2. Collega (o crea) un account di fatturazione e inserisci la carta. Conferma. Annota il **nome dell'account di fatturazione** (serve ai punti 9.2 e 9.3).
   *Se usi già Blaze per il progetto "rat lane", puoi collegare lo stesso account di fatturazione: il budget di 1 € del punto 9.2 vale solo per `appero-store`.*

### 9.2 Abilita le API e crea il budget da 1 €
1. Apri `https://console.cloud.google.com/apis/library?project=appero-store` e abilita queste API (cerca per nome, **Abilita**): Cloud Functions API, Cloud Build API, Artifact Registry API, Cloud Run Admin API, Eventarc API, Cloud Pub/Sub API, Cloud Scheduler API, Secret Manager API, Cloud Billing API.
2. **Pub/Sub > Argomenti > Crea argomento**: ID `budget-alerts`, lascia le altre opzioni, **Crea**.
3. Console Google Cloud > **Fatturazione > Budget e avvisi > Crea budget**.
   - Nome `appero-store 1 EUR`. Ambito: **Progetti** > solo `appero-store`. Servizi: tutti.
   - Importo: **Importo specificato**, `1 €`.
   - Soglie: `50%`, `90%` e `100%` della spesa effettiva.
   - Notifiche: spunta **Collega un argomento Pub/Sub a questo budget**, scegli il progetto `appero-store` e l'argomento `budget-alerts`. (Spunta anche l'invio email agli amministratori di fatturazione.) **Fine**.
4. L'interruttore (funzione `budgetGuard`) scatta quando il costo arriva al 100 % del budget: scollega la fatturazione dal progetto e tutto ciò che è a pagamento si ferma (funzioni incluse). I dati di spesa arrivano con ritardo di ore: il budget non è un limite istantaneo ma una rete di sicurezza. Per ripartire: Fatturazione > Gestisci account di fatturazione > ricollega `appero-store` e fai un nuovo deploy se serve.

### 9.3 Permesso per l'interruttore
La funzione `budgetGuard` gira con l'account di servizio predefinito di runtime delle funzioni: `<NUMERO_PROGETTO>-compute@developer.gserviceaccount.com` (il numero del progetto è in Impostazioni progetto; dopo il primo deploy lo vedi anche in Cloud Run > `budgetguard` > Sicurezza).
1. Console Google Cloud > **Fatturazione > Gestione account > Aggiungi entità** (sulla pagina dell'**account di fatturazione**, non del progetto).
2. Nuova entità: l'account di servizio qui sopra. Ruolo: **Amministratore dell'account di fatturazione** (`roles/billing.admin`) *sull'account di fatturazione*. È il ruolo usato nella guida ufficiale di Google "Disable billing usage with notifications": serve per cambiare l'associazione fra progetto e fatturazione.
3. Nessun altro ruolo serve per questa funzione.
Se più avanti nel log di `budgetGuard` compare `403 PERMISSION_DENIED`, il ruolo non è sul posto giusto (deve essere sull'account di fatturazione).

### 9.4 Permessi dell'account di servizio di deploy (GitHub Actions)
Se fai il **primo deploy dal tuo computer** con il tuo account Google di proprietario (`npx firebase login`, poi dalla cartella `firebase/`: `npx firebase deploy --only functions,hosting`) questo punto non serve: salta a 9.5 e torna qui quando vuoi i deploy automatici.
Per i deploy da GitHub apri `https://console.cloud.google.com/iam-admin/iam?project=appero-store`, matita sulla riga `firebase-adminsdk-...@appero-store.iam.gserviceaccount.com` (stesso passaggio di 5b) e aggiungi, oltre a `Firebase Admin` e `Service Usage Consumer` già dati:

| Ruolo | A cosa serve |
|---|---|
| Amministratore Cloud Functions (`roles/cloudfunctions.admin`) | creare e aggiornare le funzioni |
| Amministratore Cloud Run (`roles/run.admin`) | le funzioni v2 sono servizi Cloud Run |
| Utente account di servizio (`roles/iam.serviceAccountUser`) | far girare le funzioni con l'account di runtime |
| Amministratore Firebase Hosting (`roles/firebasehosting.admin`) | pubblicare `appero-store.web.app` (già incluso in Firebase Admin) |
| Amministratore Cloud Scheduler (`roles/cloudscheduler.admin`) | creare le pianificazioni `clock` e `nightly` |
| Amministratore Eventarc (`roles/eventarc.admin`) e Amministratore Pub/Sub (`roles/pubsub.admin`) | collegare `budgetGuard` all'argomento `budget-alerts` |
| Amministratore Artifact Registry (`roles/artifactregistry.admin`) | il primo deploy crea il repository `gcf-artifacts` |
| Editor Cloud Build (`roles/cloudbuild.builds.editor`) | costruire il pacchetto delle funzioni |
| Amministratore Secret Manager (`roles/secretmanager.admin`) | collegare il segreto `GITHUB_DISPATCH_TOKEN` alle funzioni |

Questa è la lista che Google chiede per i deploy da CI; il vero minimo non è verificabile da qui. Se un deploy fallisce con `permission denied`, il messaggio nomina il permesso mancante: aggiungi il ruolo che lo contiene e rilancia.

### 9.5 Token GitHub per l'orologio (mai in chat)
1. GitHub > **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
2. Nome `appero-clock`. Scadenza: 1 anno (metti un promemoria). **Resource owner**: `PZero`. **Repository access**: *Only select repositories* > solo `PZero/APPero`.
3. **Permissions > Repository permissions > Actions: Read and write** (Metadata resta in sola lettura, è automatico). Nessun altro permesso.
4. **Generate token** e copia il valore (si vede una volta sola).
5. Dal terminale del tuo computer, nella cartella `firebase/` del repo:
   `npx firebase functions:secrets:set GITHUB_DISPATCH_TOKEN --project appero-store`
   Incolla il token **nel terminale** quando lo chiede. In alternativa: console Google Cloud > **Secret Manager > Crea segreto**, nome `GITHUB_DISPATCH_TOKEN`, valore il token.
6. Chiudi la pagina di GitHub e il terminale: il token non va incollato in chat, in un file, né committato.

### 9.6 Abilita il deploy e lancialo
1. GitHub > repo > **Settings > Secrets and variables > Actions > Variables > New repository variable**: nome `FUNCTIONS_ENABLED`, valore `true`. Da ora ogni push su `main` che tocca `firebase/functions/**`, `firebase/firebase.json`, `tools/lib/**`, `kit/schema/**` o `kit/categories.json` pubblica anche funzioni e hosting (i test girano sempre; senza la variabile non succede nulla).
2. Primo deploy: **Actions > Firebase > Run workflow**, action `deploy-functions`. Deve essere verde. Altrimenti dal tuo computer: `npm ci && cd firebase && npx firebase deploy --only functions,hosting --project appero-store`.
3. Controlla in console Firebase > **Build > Functions**: devono comparire `mcp`, `clock`, `nightly`, `budgetGuard`, `reviewApproved` e `appPublished`, tutte in `europe-west1`.
4. Dopo il primo deploy e dopo aver messo il ruolo di 9.3, in **Cloud Scheduler** premi **Esegui ora** su `firebase-schedule-clock-europe-west1` e controlla in Actions che `Pages` parta.

### 9.7 Prova il connettore
1. Apri `https://appero-store.web.app/`: ti rimanda alla pagina sviluppatori dello store.
2. In **Claude**: **Impostazioni > Connettori > Aggiungi connettore personalizzato**, URL `https://appero-store.web.app/mcp`, nome `APPerò`. Non richiede login.
3. In una chat chiedi: "Elenca le categorie di APPerò" (usa `list_categories`), poi "Controlla https://pzero.github.io/APPero-starter/ con APPerò" (usa `check_app`).
4. Per ChatGPT o Cursor aggiungi lo stesso URL come server MCP remoto (Streamable HTTP, senza autenticazione).

## 10. Revisore AI (chiave Anthropic e Storage)
Il revisore AI propone l'esito dei controlli di giudizio; a te resta solo Approva / Chiedi modifiche. Costo stimato: meno di 1 € per giro; i primi 2 giri per app sono gratuiti e partono da soli, dal terzo serve la tua approvazione.

### 10.1 Attiva Storage
1. Console Firebase > **Build > Storage > Inizia**, posizione `eur3` o la stessa di Firestore, modalità **Produzione**. Serve il piano Blaze (già attivo).
2. Apri `https://console.cloud.google.com/iam-admin/iam?project=appero-store`, matita sulla riga `firebase-adminsdk-...` e aggiungi il ruolo **Amministratore oggetti di Storage** (`roles/storage.objectAdmin`). Serve a caricare gli screenshot.
3. Lancia **Actions > Firebase** (o fai un push su `main` che tocca `firebase/**`): le regole Storage vengono pubblicate (lettura pubblica solo di `reviews/...`).
4. Se il bucket non si chiama `appero-store.firebasestorage.app`, aggiungi la variabile GitHub `FIREBASE_STORAGE_BUCKET` con il nome reale.

### 10.2 Chiave Anthropic con tetto di spesa (mai in chat)
1. Vai su https://console.anthropic.com, accedi o crea l'account e aggiungi un metodo di pagamento.
2. **Settings > Limits** (Limiti): imposta un **tetto di spesa mensile** (consigliato 10-20 €). Quando è raggiunto l'API si ferma da sola e i giri risultano "falliti" senza costi extra.
3. **Settings > API keys > Create key**, nome `appero-review`, **workspace** dedicato se ti viene chiesto. Copia il valore (si vede una volta sola).
4. GitHub > repo > **Settings > Secrets and variables > Actions > New repository secret**: Name `ANTHROPIC_API_KEY`, Secret il valore copiato. **Add secret**.
5. Chiudi la pagina Anthropic. La chiave non va incollata in chat, in un file né committata. Se succede, in console Anthropic elimina la chiave e creane una nuova.
6. Prova: **Actions > AI review > Run workflow** con un `appId` esistente `in_review` e `roundId` `r0001` (il giro si crea con `submit_app` o con la scoperta notturna). Senza il segreto il giro finisce come "revisore AI non configurato", senza errori rossi.

### 10.3 Approvare un giro dal terzo in poi
Il pannello admin imposta `approval` sul giro `awaiting_approval`; la funzione `reviewApproved` lo avvia. Finché il pannello non lo mostra, puoi farlo dalla console Firestore: nel documento `apps/{appId}/reviews/{roundId}` aggiungi il campo `approval` (mappa con `by` = il tuo uid, `at` = timestamp).

### Cosa non va MAI incollato in chat né committato
- Il **token GitHub** `appero-clock` (9.5) e il valore del segreto `GITHUB_DISPATCH_TOKEN`.
- La **chiave Anthropic** (10.2) e il valore del segreto `ANTHROPIC_API_KEY`.
- Il JSON dell'account di servizio (`FIREBASE_SERVICE_ACCOUNT`), il Client secret OAuth, i dati della carta o dell'account di fatturazione.
- Se per errore succede: GitHub, elimina il token e creane uno nuovo (poi `functions:secrets:set` di nuovo); Google Cloud, elimina la chiave e creane una nuova.
Si può invece condividere senza rischi: l'URL del connettore, i nomi delle funzioni, i messaggi di errore dei log (senza valori di segreti).

## Cosa mi devi mandare in chat
Solo la configurazione **pubblica** dell'app web (punto 3), cioè questi valori:
`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`.
Sono pubblici per progettazione: finiscono comunque nel sito. Conferma anche l'ID progetto usato.

## Cosa non devi mai mandarmi
- Il file JSON dell'**account di servizio** (punto 5): va solo nel segreto GitHub `FIREBASE_SERVICE_ACCOUNT`.
- Il **Client secret** dell'app OAuth di GitHub (punto 4b): va solo nella console Firebase.
- Password, token personali GitHub, file `.env`, codici di recupero.
- Niente di tutto questo va committato nel repo, nemmeno per prova. Se per sbaglio lo incolli in chat o lo pubblichi, **rigenera la chiave** (account di servizio: elimina la chiave e creane una nuova; OAuth: "Generate a new client secret").

## Prova in locale (facoltativa, senza Firebase)
Servono Node 22 e Java 21. Dalla cartella del repo: `npm install`, poi `npm run emulators` e, in un altro terminale, `npm run seed:emulator -w firebase`. Interfaccia su http://localhost:4000. Utente demo (solo emulatore): `admin@example.test` / `admin1234`. I test delle regole: `npm test -w firebase`.

## Nota sullo Storage
Dal 16/12/2026 Storage serve solo agli screenshot del revisore AI (passo 10). Le regole negano tutto il resto.

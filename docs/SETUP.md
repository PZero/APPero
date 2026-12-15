# Setup di APPerò: cosa devi fare tu (una volta sola)

Tempo stimato: 30-40 minuti. Non serve la carta di credito: il progetto resta sul piano gratuito **Spark**.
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
5. Il piano è **Spark** (gratuito) di default. Non fare l'upgrade a Blaze.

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
Firebase Storage oggi può richiedere il piano Blaze per creare il bucket. In Fase 0 non lo usiamo (le regole negano tutto): non attivarlo adesso.

---
description: Chiusura completa della sessione - controlli, documenti, resoconto, commit e push
model: sonnet
allowed-tools: Bash(git:*), Bash(npm run build), Bash(npm test), Bash(npm run test:*), Bash(node --check:*), Bash(gh run list:*), Bash(date:*), Read, Write, Edit, Grep, Glob
---
Chiudi la sessione di lavoro seguendo questi passi, in ordine. Lingua: italiano. Note aggiuntive dell'utente: $ARGUMENTS
Senza rileggere file che non servono.

1. **Quadro delle modifiche**: `git status --short` e `git diff --stat`. Se non c'è nulla da salvare e nella sessione non sono state prese decisioni, dillo e fermati.
2. **Controlli** (solo se esiste codice): se in `package.json` ci sono gli script `build` e `test`/`test:*`, eseguili. Se falliscono, mostra l'errore e chiedi se salvare comunque (in quel caso il commit avrà il prefisso `wip:`). Se non c'è ancora codice, salta questo passo.
3. **Controllo riservatezza** sui file da salvare (considera il repository **pubblico**): nessuna chiave privata, token, password, `client_secret`, `.env`, account di servizio Firebase/Google, chiave privata dell'App GitHub, segreti di webhook o Stripe, dati reali di utenti o sviluppatori. L'apiKey web di Firebase è ammessa. Se trovi altro, fermati e riportamelo senza fare il commit.
4. **Documentazione**:
   - Riscrivi `docs/STATO.md` (meno di 60 righe, stesse sezioni: Fatto, In corso, Prossimi passi, In pausa, Registro). È una fotografia, non un diario. Nel **Registro** aggiungi in alto una riga `- AAAA-MM-GG: <sintesi>`; non cancellare le righe precedenti.
   - Aggiungi a `docs/DECISIONI.md` le decisioni prese oggi (una riga per decisione: data, decisione, motivazione). Non riscrivere quelle vecchie.
   - Aggiorna `docs/DOMANDE-APERTE.md`: togli le domande risolte, aggiungi le nuove.
   - Crea `docs/sessioni/AAAA-MM-GG.md` (se esiste già, aggiungi una sezione in fondo): cosa è stato fatto, decisioni con motivazione, problemi aperti, prossimi passi. Massimo 40 righe.
   - Se sono cambiate regole di prodotto, struttura, comandi o attenzioni, aggiorna `CLAUDE.md`.
   - **Documento di architettura** (link in `CLAUDE.md`): se oggi sono cambiate decisioni che vi sono descritte, aggiornalo con gli strumenti di Claude Docs se disponibili in questa sessione; altrimenti elenca nel riepilogo cosa va aggiornato.
   - Se sono cambiate funzioni visibili agli utenti, valuta se aggiornare `README.md` (in inglese).
5. **Commit**: `git add -A`, commit con messaggio in inglese che riassume la sessione, terminato dalla riga di attribuzione Co-Authored-By prevista per questa sessione.
6. **Push**: `git push` sul ramo corrente (se non ha upstream: `git push -u origin <ramo>`). In caso di errore di rete riprova fino a 3 volte. Da sessione cloud: ramo `cloud/<data>-<argomento>` e Pull Request verso `main`.
7. **Pubblicazione**: non pubblicare nulla su Firebase. Se nella sessione sono cambiati codice dello store, regole di Firestore o Cloud Functions e non risultano pubblicati, ricordalo all'utente. Se il push su `main` ripubblica GitHub Pages, verifica l'esito con `gh run list -L1`.
8. **Riepilogo all'utente** (massimo 6 righe): esito dei controlli, file di sessione, hash del commit, eventuali aggiornamenti da fare al documento di architettura o promemoria di pubblicazione, prossimo passo consigliato.

Ultima riga, sempre: «Ora puoi digitare `/clear` (poi `/stato` per ripartire).»

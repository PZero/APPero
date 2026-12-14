---
description: Chiusura rapida della sessione - riga nel registro, decisioni, commit e push, senza controlli né resoconto
model: haiku
allowed-tools: Bash(git:*), Bash(date:*), Read, Edit
---
Salvataggio rapido. Lingua: italiano. Note dell'utente: $ARGUMENTS
Niente sottoagenti, niente build né test, non leggere il codice.

1. `git status --short`. Se non c'è nulla da salvare e nella sessione non sono state prese decisioni, dillo e fermati.
2. Controllo veloce: tra i file modificati non devono esserci `.env`, file di credenziali, account di servizio o chiavi private (considera il repository pubblico). Se ci sono, fermati e dimmelo.
3. In `docs/STATO.md`, sezione "Registro", aggiungi in alto una riga: `- AAAA-MM-GG (light): <sintesi in massimo 12 parole>`, ricavata da `git diff --stat`, dalla conversazione e dalle note dell'utente. Non modificare altre sezioni.
4. Se oggi sono state prese decisioni, aggiungile in fondo a `docs/DECISIONI.md` (data, decisione, motivazione). Non toccare altri documenti né il documento di architettura.
5. `git add -A` e commit con messaggio `wip: <stessa sintesi in inglese>`, terminato dalla riga di attribuzione Co-Authored-By prevista per questa sessione.
6. `git push` (se il ramo non ha upstream: `git push -u origin <ramo>`).
7. Rispondi in una riga: hash del commit e sintesi.

Ultima riga, sempre: «Ora puoi digitare `/clear` (poi `/stato` per ripartire). Controlli, resoconto e documento di architettura restano per il prossimo `/fine-sessione`.»

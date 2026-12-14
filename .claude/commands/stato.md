---
description: Carica il contesto del progetto e riassume stato, rischi e suggerimenti (da usare dopo /clear)
model: haiku
allowed-tools: Read, Glob, Bash(git log:*), Bash(git status:*), Bash(ls:*)
---
Carica il contesto del progetto. Note dell'utente: $ARGUMENTS

1. Leggi `CLAUDE.md`, `docs/STATO.md`, `docs/DOMANDE-APERTE.md`, le ultime righe di `docs/DECISIONI.md` e il file più recente in `docs/sessioni/` (altri file solo se servono).
2. `git status --short` e `git log --oneline -5`.
3. Non leggere il codice: si legge solo quando serve per il lavoro.
4. Non modificare alcun file.

Rispondi in italiano, in meno di 20 righe:
1. **Dove siamo**: fase attuale e cosa è stato completato
2. **Prossimi passi**: i 3 più importanti, in ordine
3. **Decisioni in attesa dell'utente**
4. **Rischi e incongruenze** tra documenti, documento di architettura e codice
5. **Un suggerimento** concreto
6. **Modifiche non salvate**, se ci sono

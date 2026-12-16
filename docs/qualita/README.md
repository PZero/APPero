# Qualità · Quality

> **English summary.** This folder holds APPerò's quality rules: the publicly documented list of checks an app must pass to enter the store. [`CHECKLIST.md`](CHECKLIST.md) (in Italian) lists about 200 checks in 11 areas: works, installs, offline and updates, speed, accessibility (WCAG 2.2 AA), security, privacy (with a cookie-banner section following the Italian Garante 2021 guidelines), honest listing, ethics and content (dark patterns, minors, health/finance, AI Act art. 50), boutique care and long-term maintenance. Each check has a stable ID, an exact rule, a method (light automatic, real headless browser, or human reviewer) and an outcome: *Bloccante* (blocks publication), *Da migliorare* (lowers the 0–100 score) or *Consiglio* (tip, no effect). The document also covers the human reviewer's script, the developer report and MCP connector, feasibility on Firebase + GitHub Actions in three waves, and open questions for the owner.

Questa cartella contiene le regole di qualità della boutique.

- [`CHECKLIST.md`](CHECKLIST.md): la lista completa dei controlli, il calcolo del voto, il protocollo del revisore, il report allo sviluppatore, la fattibilità e le domande aperte.

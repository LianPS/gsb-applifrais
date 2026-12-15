# Rapport de tests — correctifs avant généralisation

**Comment rejouer :** `npm --prefix backend test`
Les tests utilisent une base MongoDB temporaire en mémoire (mongodb-memory-server) et un faux stockage S3 : ils ne touchent ni à Atlas ni à Backblaze.

**Jeu de données :** 3 comptables (Lacombe, Morel, Garnier) · Bunisset → Lacombe, Cottet → Morel, Tusseau → Garnier · une fiche clôturée (CL) pour Bunisset et pour Cottet, chacune avec un reçu.

**Colonne « Avant » :** résultat du même test sur le code d'avant la mission. Il prouve que le test détecte bien le problème. (Pour T1.11 et T1.12, le champ `comptable` n'existait pas avant : la création était donc acceptée sans contrôle.)

## Mission 1 — Chaque comptable son portefeuille

Exécuté le 15/12/2026 · **15 / 15 réussis** (avant correctif : 7 / 15).

| ID | Cas testé | Type | Résultat attendu | Résultat obtenu | Avant | Statut |
|---|---|---|---|---|---|---|
| T1.1 | Lacombe liste les fiches | nominal | seulement la fiche de Bunisset | seulement Bunisset | voyait toutes les fiches | ✅ |
| T1.2 | Lacombe ouvre la fiche de Bunisset | nominal | 200 + comptable référente affichée | 200, « Lacombe » | pas de référente | ✅ |
| T1.3 | Lacombe ouvre la fiche de Cottet | refus | 403 | 403 | 200 (accès) | ✅ |
| T1.4 | Lacombe ouvre le reçu de Cottet | refus | 403, aucun lien émis | 403, pas de lien | 200 + lien | ✅ |
| T1.5 | Morel ouvre le reçu de Cottet | nominal | 200 + lien signé | 200 + lien | 200 | ✅ |
| T1.6 | Lacombe valide la fiche de Cottet | refus | 403, la fiche reste CL | 403, reste CL | 200 (validée) | ✅ |
| T1.7 | Morel valide la fiche de Cottet | nominal | 200, état VA | 200, VA | 200 | ✅ |
| T1.8 | Stats de Lacombe | nominal | nuitées = 160 € (Bunisset seul) | 160 € | 320 € (tout le monde) | ✅ |
| T1.9 | Cottet consulte son profil | nominal | « Claire Morel » | « Claire Morel » | pas d'info | ✅ |
| T1.10 | Cottet liste ses fiches | non-régression | seulement ses fiches | seulement Cottet | idem | ✅ |
| T1.11 | Créer un visiteur sans comptable | refus | création refusée | refusée (« comptable référent ») | acceptée | ✅ |
| T1.12 | Donner un visiteur comme référent | refus | création refusée | refusée (« comptable existant ») | acceptée | ✅ |
| T1.13 | Cottet passe de Morel à Lacombe | nominal | Lacombe voit l'ancienne fiche, Morel 403 | Lacombe 200, Morel 403 | les deux voyaient | ✅ |
| T1.14 | Reprise sur visiteurs sans référent (dont un ancien compte) | nominal | dry-run n'écrit rien · 4 affectés, répartis 2/1/1 · 2ᵉ passage : 0 changement | conforme | — | ✅ |
| T1.15 | Reprise après suppression d'une comptable | nominal | seul Tusseau est réaffecté | seul Tusseau | — | ✅ |

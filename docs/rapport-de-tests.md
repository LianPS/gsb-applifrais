# Rapport de tests

Pour relancer les tests : `npm --prefix backend test`

Les tests tournent sur une base MongoDB temporaire en mémoire (mongodb-memory-server) avec un faux stockage S3. Ils ne touchent pas à Atlas ni à Backblaze.

Données de test : 3 comptables (Lacombe, Morel, Garnier). Bunisset est suivi par Lacombe, Cottet par Morel, Tusseau par Garnier. Bunisset et Cottet ont chacun une fiche clôturée (CL) avec un reçu.

La colonne « Avant » donne le résultat du même test sur l'ancien code. Elle montre que le test repère bien le problème. Pour T1.11 et T1.12, le champ `comptable` n'existait pas avant, donc la création passait sans contrôle.

## Mission 1 : chaque comptable son portefeuille

Lancé le 15/12/2026 : 15 tests réussis sur 15. Sur l'ancien code : 7 sur 15.

| ID | Cas testé | Type | Attendu | Obtenu | Avant | Résultat |
|---|---|---|---|---|---|---|
| T1.1 | Lacombe liste les fiches | normal | seulement la fiche de Bunisset | seulement Bunisset | voyait toutes les fiches | OK |
| T1.2 | Lacombe ouvre la fiche de Bunisset | normal | 200, comptable affichée | 200, « Lacombe » | pas de comptable affichée | OK |
| T1.3 | Lacombe ouvre la fiche de Cottet | refus | 403 | 403 | 200 | OK |
| T1.4 | Lacombe ouvre le reçu de Cottet | refus | 403, pas de lien | 403, pas de lien | 200 avec le lien | OK |
| T1.5 | Morel ouvre le reçu de Cottet | normal | 200 avec lien signé | 200 avec lien | 200 | OK |
| T1.6 | Lacombe valide la fiche de Cottet | refus | 403, la fiche reste CL | 403, reste CL | 200, fiche validée | OK |
| T1.7 | Morel valide la fiche de Cottet | normal | 200, fiche VA | 200, VA | 200 | OK |
| T1.8 | Statistiques de Lacombe | normal | nuitées = 160 € (Bunisset seul) | 160 € | 320 € (tous les visiteurs) | OK |
| T1.9 | Cottet consulte son profil | normal | « Claire Morel » | « Claire Morel » | pas l'information | OK |
| T1.10 | Cottet liste ses fiches | non-régression | seulement ses fiches | seulement Cottet | pareil | OK |
| T1.11 | Créer un visiteur sans comptable | refus | création refusée | refusée | acceptée | OK |
| T1.12 | Mettre un visiteur comme comptable d'un autre | refus | création refusée | refusée | acceptée | OK |
| T1.13 | Cottet passe de Morel à Lacombe | normal | Lacombe voit l'ancienne fiche, Morel reçoit 403 | Lacombe 200, Morel 403 | les deux la voyaient | OK |
| T1.14 | Script de reprise sur des visiteurs sans comptable | normal | la simulation n'écrit rien, 4 visiteurs rattachés (2/1/1), un 2e passage ne change rien | conforme | pas de script | OK |
| T1.15 | Script de reprise après suppression d'une comptable | normal | seul Tusseau est rattaché à nouveau | seul Tusseau | pas de script | OK |

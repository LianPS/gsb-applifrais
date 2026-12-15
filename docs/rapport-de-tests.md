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

## Mission 2 : savoir qui a ouvert un reçu

Lancé le 15/12/2026 : 10 tests réussis sur 10. Sur l'ancien code : 2 sur 10.

| ID | Cas testé | Type | Attendu | Obtenu | Avant | Résultat |
|---|---|---|---|---|---|---|
| T2.1 | Morel ouvre le reçu de Cottet | normal | une trace : qui, rôle, reçu, date | 1 trace complète | aucune trace | OK |
| T2.2 | Cottet consulte le journal de sa fiche | normal | 2 ouvertures (Morel et Cottet) avec la date | 2 lignes, noms et dates | route inexistante | OK |
| T2.3 | Morel consulte le journal de la fiche | normal | 200, la liste | 200, 1 ligne | route inexistante | OK |
| T2.4 | Lacombe tente d'ouvrir le reçu de Cottet | refus | 403, pas de lien, pas de trace | 403, rien | 403 (mission 1) | OK |
| T2.5 | Bunisset lit le journal de Cottet | refus | 403 | 403 | route inexistante (404) | OK |
| T2.6 | Lacombe lit le journal de Cottet | refus | 403 | 403 | route inexistante (404) | OK |
| T2.7 | Appeler DELETE ou PUT sur le journal | refus | 404, la trace est toujours là | 404, trace présente | aucune trace | OK |
| T2.8 | Supprimer ou modifier une trace par le code (deleteOne, deleteMany, updateOne, save…) | refus | erreur, trace inchangée | erreur « interdites », inchangée | aucune trace | OK |
| T2.9 | La trace ne peut pas être écrite (panne simulée) | refus | erreur 500, pas de lien | 500, pas de lien | lien donné quand même | OK |
| T2.10 | Ouvrir un reçu qui n'est pas sur la fiche | refus | 404, pas de trace | 404, rien | 404 | OK |

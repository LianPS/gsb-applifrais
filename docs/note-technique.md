# Note technique — correctifs avant généralisation (1er février)

Branche : `feature/correctifs-generalisation` · un commit par mission.

## Ordre de traitement retenu

| Ordre | Mission | Justification |
|---|---|---|
| 1 | Mission 1 — portefeuilles | Bloquante pour janvier : sans elle, les 3 comptables voient et valident toutes les fiches (non conforme RGPD, exigence du DPO). Elle change le modèle de données et demande une reprise : à faire en premier, les autres missions s'appuient dessus (« qui a le droit d'ouvrir un reçu »). |
| … | … | … |

## Mission 1 — Chaque comptable son portefeuille

### Évolution du modèle de données

`visiteurs` : nouveau champ `comptable` (ObjectId → `visiteurs`, index).

- **obligatoire** pour un compte `role: "visiteur"` (validation Mongoose) → aucun visiteur ne peut être créé sans référent ;
- **contrôlé** : il doit désigner un compte existant de rôle `comptable` ; un comptable n'a pas de référent.

Les fiches ne changent pas.

### Choix de conception

**Le lien est porté par le visiteur, pas par la fiche.** La comptable est déduite au moment de l'accès (`fiche.visiteur.comptable`). Conséquences :

- les fiches déjà saisies entrent automatiquement dans le bon portefeuille, sans les modifier ;
- une réaffectation (congé, départ) s'applique immédiatement à tout l'historique du visiteur ; l'ancienne comptable perd l'accès ;
- une seule source de vérité : pas de risque de fiche « orpheline » avec un ancien référent recopié.

Contrepartie : l'historique ne dit pas *qui était* référent à une date passée ; c'est l'état (`historiqueEtats.par`) qui garde la trace de qui a validé.

**Règles d'accès centralisées** dans `src/services/portefeuille.js` (`filtreFiches`, `ficheAccessible`) au lieu d'être recopiées dans chaque contrôleur : une seule règle à auditer.

### Règles d'accès retenues

| Ressource | Visiteur | Comptable |
|---|---|---|
| `GET /fiches` | ses fiches | fiches des visiteurs de son portefeuille |
| `GET /fiches/:id` | sa fiche | si référent du visiteur, sinon **403** |
| `GET /fiches/:id/justificatif` | sa fiche | si référent, sinon **403** (aucun lien signé émis) |
| `PUT /fiches/:id/valider` | — (403 rôle) | si référent, sinon **403** |
| `GET /stats/par-type` | — (403 rôle) | agrégat limité à son portefeuille |
| `GET /auth/me` | renvoie son comptable référent (affiché dans l'en-tête et sur la fiche) | son profil |

### Script de reprise (rejouable)

`npm --prefix backend run migrer:portefeuilles` (ajouter `-- --dry-run` pour simuler).

- traite uniquement les visiteurs **sans référent valide** (champ absent, comptable supprimé, compte qui n'est plus comptable) ;
- les affecte au comptable **le moins chargé** (répartition équilibrée) ; la direction financière ajuste ensuite si besoin ;
- ne touche jamais une affectation valide → rejouer le script ne change rien ;
- échoue proprement s'il n'existe aucun comptable.

Ordre de mise en production : créer les comptes des 2 nouvelles comptables → lancer en `--dry-run` → lancer → déployer l'API.

### Laissé de côté

- **Écran de gestion des affectations** pour la direction financière : pas demandé pour le 1er février ; la répartition initiale est faite par le script, les ajustements ponctuels se font en base. À prévoir ensuite (route réservée à un rôle « direction »).
- **Suppression / changement de rôle d'un comptable** : aucune route ne le permet dans l'application ; si cela arrive en base, rejouer le script réaffecte ses visiteurs.

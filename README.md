# GSB AppliFrais

Gestion des notes de frais des visiteurs médicaux du laboratoire GSB : le visiteur saisit sa fiche mensuelle (frais forfaitisés, frais hors forfait, reçus scannés), le comptable la valide.

React (Vite) · API Express · MongoDB Atlas · stockage compatible S3 · OCR tesseract.js

- Appli en ligne : https://gsb-applifrais-y8b6.netlify.app
- API en ligne : https://gsb-applifrais-api.onrender.com/api/health
- Comptes de test (mot de passe `gsb123`) : `lacombe@gsb.fr`, `morel@gsb.fr`, `garnier@gsb.fr` (comptables) · `bunisset@gsb.fr` → Lacombe, `cottet@gsb.fr` → Morel, `tusseau@gsb.fr` → Garnier (visiteurs)

## Architecture

```
Navigateur ── React (Vite, port 5173)
    │  HTTPS + JWT (Authorization: Bearer …)
    ▼
API Express /api/v1 (port 3000)
    ├── MongoDB Atlas : visiteurs, fiches (lignes embarquées), typesFrais
    └── Stockage S3 : reçus (bucket privé, liens signés 5 min)
            local : RustFS (docker-compose.yml) · en ligne : Backblaze B2 (EU Central)
```

Le navigateur ne parle qu'à l'API : c'est elle qui vérifie le jeton, le rôle et la propriété de chaque fiche.

## Lancer en local

Prérequis : Node.js 22, Docker Desktop (pour le stockage S3 local), un cluster MongoDB Atlas.

1. Stockage S3 local (à la racine) :
   ```
   docker compose up -d
   ```
   Console RustFS : http://localhost:9001 (rustfsadmin / rustfsadmin) → créer le bucket privé `gsb-applifrais-justificatifs`.
2. Variables d'environnement :
   ```
   cp backend/.env.example backend/.env
   ```
   Renseigner `MONGODB_URI`, `JWT_SECRET` et les variables `S3_*`. Le front lit `VITE_API_URL` dans `frontend/.env` (ex. `http://localhost:3000/api/v1`).
3. Dépendances :
   ```
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```
4. Jeu de test (⚠️ vide toutes les fiches existantes) :
   ```
   npm --prefix backend run seed
   ```
5. Démarrer l'API et le front ensemble (à la racine) :
   ```
   npm run dev
   ```
   → http://localhost:5173 (API sur le port 3000)

## API (préfixe /api/v1)

| Verbe | Route | Rôle | Effet |
| --- | --- | --- | --- |
| POST | /auth/login | public (5 échecs / 15 min) | renvoie un JWT (8 h) |
| GET | /auth/me | connecté | profil du jeton |
| GET | /fiches | connecté | visiteur : ses fiches · comptable : toutes |
| POST | /fiches | visiteur | crée la fiche d'un mois (AAAA-MM) |
| GET | /fiches/:id | propriétaire ou comptable | détail + historique des états |
| PUT | /fiches/:id/forfait | visiteur propriétaire, fiche CR | quantités forfaitisées (entiers, un par type, plafonnées au mois) |
| POST | /fiches/:id/lignes | visiteur propriétaire, fiche CR | ajoute un frais hors forfait |
| POST | /fiches/:id/analyse | visiteur propriétaire, fiche CR | stocke la photo du reçu + propose montant/date (OCR) |
| GET | /fiches/:id/justificatif?cle= | propriétaire ou comptable référente | lien signé (5 min) vers le reçu, ouverture tracée |
| GET | /fiches/:id/consultations | propriétaire ou comptable référente | qui a ouvert les reçus de la fiche, et quand |
| PUT | /fiches/:id/cloturer | visiteur propriétaire | CR → CL |
| PUT | /fiches/:id/valider | comptable | CL → VA |
| GET | /stats/par-type | comptable | total par type de frais (agrégation) |

## Sécurité

Mots de passe hachés (bcrypt) · JWT signé · contrôle des rôles et de la propriété (anti-IDOR) · validation des entrées (Zod) · limitation des tentatives de connexion · en-têtes helmet · CORS limité au front.

## Déploiement

API sur Render (dossier `backend`, `npm start`), front sur Netlify (`frontend/netlify.toml`), base sur MongoDB Atlas, reçus sur Backblaze B2. Les secrets sont définis dans les variables d'environnement de chaque hébergeur, jamais dans le dépôt.

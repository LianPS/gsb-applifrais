// Environnement de test : base MongoDB en mémoire (jetable), aucun accès à Atlas ni au S3 réel.
process.env.JWT_SECRET = "secret-de-test";
process.env.S3_BUCKET = "bucket-test";

const path = require("path");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { MongoMemoryServer } = require("mongodb-memory-server");

// faux stockage S3 : on garde les dépôts en mémoire pour pouvoir les vérifier
const depots = [];
require.cache[path.resolve(__dirname, "../src/services/stockage.js")] = {
  id: "stockage", loaded: true,
  exports: {
    televerser: async (buffer, contentType) => {
      const cle = `justificatifs/test-${depots.length + 1}.jpg`;
      depots.push({ cle, contentType, taille: buffer.length });
      return cle;
    },
    lienTemporaire: async (cle) => `https://s3.test/${cle}?signature=test`,
  },
};

const app = require("../src/app");
const Visiteur = require("../src/models/visiteur");
const Fiche = require("../src/models/fiche");
const TypeFrais = require("../src/models/typeFrais");

let serveur;
async function demarrer() {
  serveur = await MongoMemoryServer.create();
  await mongoose.connect(serveur.getUri());
  await Promise.all([Visiteur.init(), Fiche.init()]); // index uniques
}
async function arreter() {
  await mongoose.disconnect();
  await serveur.stop();
}

// jeu de données : 3 comptables, 3 visiteurs (un par portefeuille)
async function jeuDeDonnees() {
  await Promise.all([Visiteur.deleteMany({}), Fiche.deleteMany({}), TypeFrais.deleteMany({})]);
  depots.length = 0;
  await TypeFrais.insertMany([
    { code: "KM", libelle: "Frais kilométrique", montant: 0.62 },
    { code: "EF", libelle: "Forfait étape", montant: 110 },
    { code: "NUI", libelle: "Nuitée hôtel", montant: 80 },
    { code: "REP", libelle: "Repas restaurant", montant: 25 },
  ]);
  const h = "hash-inutile-en-test";
  const [lacombe, morel, garnier] = await Visiteur.insertMany([
    { nom: "Lacombe", prenom: "Sylvie", email: "lacombe@gsb.fr", motDePasseHash: h, role: "comptable" },
    { nom: "Morel", prenom: "Claire", email: "morel@gsb.fr", motDePasseHash: h, role: "comptable" },
    { nom: "Garnier", prenom: "Julien", email: "garnier@gsb.fr", motDePasseHash: h, role: "comptable" },
  ]);
  const [bunisset, cottet, tusseau] = await Visiteur.create([
    { nom: "Bunisset", prenom: "Denis", email: "bunisset@gsb.fr", motDePasseHash: h, comptable: lacombe._id },
    { nom: "Cottet", prenom: "Sylvain", email: "cottet@gsb.fr", motDePasseHash: h, comptable: morel._id },
    { nom: "Tusseau", prenom: "Louis", email: "tusseau@gsb.fr", motDePasseHash: h, comptable: garnier._id },
  ]);
  return { lacombe, morel, garnier, bunisset, cottet, tusseau };
}

// fiche prête à l'emploi (état au choix, avec un reçu)
function fiche(visiteur, mois, etat = "CR", extra = {}) {
  return Fiche.create({
    visiteur: visiteur._id, mois, etat,
    lignesForfait: [{ codeType: "NUI", quantite: 2 }, { codeType: "REP", quantite: 3 }],
    lignesHorsForfait: [{ date: new Date(`${mois}-05`), libelle: "Hôtel", montant: 95, justificatif: `justificatifs/${mois}.jpg` }],
    historiqueEtats: [{ etat: "CR", par: visiteur._id }],
    ...extra,
  });
}

const jeton = (u) => `Bearer ${jwt.sign({ sub: String(u._id), role: u.role }, process.env.JWT_SECRET)}`;

module.exports = { app, demarrer, arreter, jeuDeDonnees, fiche, jeton, depots, Visiteur, Fiche };

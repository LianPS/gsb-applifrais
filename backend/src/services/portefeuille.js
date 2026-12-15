// -------------------------------------------------- mission 1 nouveau fichier : règles d'accès (portefeuille)
const mongoose = require("mongoose");
const Visiteur = require("../models/visiteur");
const Fiche = require("../models/fiche");
const AppError = require("../utils/AppError");

// visiteur → ses fiches · comptable → les fiches de ses visiteurs

// identifiants des visiteurs suivis par un comptable (ObjectId, utilisables en agrégation)
async function visiteursSuivis(comptableId) {
  return Visiteur.find({ role: "visiteur", comptable: comptableId }).distinct("_id");
}

// filtre Mongo des fiches visibles par l'utilisateur connecté
async function filtreFiches(user) {
  if (user.role === "comptable") return { visiteur: { $in: await visiteursSuivis(user.id) } };
  return { visiteur: user.id };
}

// charge une fiche en vérifiant que l'utilisateur a le droit de la voir
async function ficheAccessible(id, user) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Identifiant invalide", 400);
  const fiche = await Fiche.findById(id).populate({
    path: "visiteur",
    select: "nom prenom comptable",
    populate: { path: "comptable", select: "nom prenom" },
  });
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  const proprietaire = String(fiche.visiteur._id) === user.id;
  const referent = user.role === "comptable" && String(fiche.visiteur.comptable?._id) === user.id;
  if (!proprietaire && !referent) throw new AppError("Accès refusé", 403);
  return fiche;
}

module.exports = { visiteursSuivis, filtreFiches, ficheAccessible };
// ---------------------------------------------------- mission 1

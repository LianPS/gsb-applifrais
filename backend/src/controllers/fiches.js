const mongoose = require("mongoose");
const { z } = require("zod");
const Fiche = require("../models/fiche");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
// -------------------------------------------------- mission 1 import des règles d'accès
const { filtreFiches, ficheAccessible } = require("../services/portefeuille");
// ---------------------------------------------------- mission 1
// -------------------------------------------------- mission 3 règles de cohérence des quantités
const { verifierForfait } = require("../validators/forfait");
// ---------------------------------------------------- mission 3

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Identifiant invalide", 400);
}

// GET /fiches — visiteur : SES fiches ; comptable : celles de SON portefeuille
exports.lister = asyncHandler(async (req, res) => {
  // -------------------------------------------------- mission 1 filtre selon le portefeuille
  const fiches = await Fiche.find(await filtreFiches(req.user)).populate("visiteur", "nom prenom").sort({ mois: -1 });
  // ---------------------------------------------------- mission 1
  res.json(fiches);
});

// GET /fiches/:id — anti-IDOR : propriétaire ou comptable référent
exports.lire = asyncHandler(async (req, res) => {
  // -------------------------------------------------- mission 1 propriétaire ou comptable référent
  res.json(await ficheAccessible(req.params.id, req.user));
  // ---------------------------------------------------- mission 1
});

// POST /fiches — le visiteur crée SA fiche du mois
exports.creer = asyncHandler(async (req, res) => {
  const { mois } = z.object({ mois: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).parse(req.body);
  const fiche = await Fiche.create({
    visiteur: req.user.id, mois, etat: "CR",
    historiqueEtats: [{ etat: "CR", par: req.user.id }],
  });
  res.status(201).json(fiche);
});

// PUT /fiches/:id/forfait — saisir les quantités forfaitisées
exports.majForfait = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const { lignesForfait } = z.object({
    lignesForfait: z.array(z.object({
      codeType: z.enum(["KM", "EF", "NUI", "REP"]),
      // -------------------------------------------------- mission 3 la forme seulement ici, la cohérence est vérifiée plus bas avec le mois de la fiche
      quantite: z.coerce.number({ error: "la quantité doit être un nombre" }),
      // ---------------------------------------------------- mission 3
    })),
  }).parse(req.body);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (String(fiche.visiteur) !== req.user.id) throw new AppError("Accès refusé", 403);
  if (fiche.etat !== "CR") throw new AppError("Fiche non modifiable", 409);
  // -------------------------------------------------- mission 3 on refuse tout l'envoi en listant chaque quantité refusée
  const erreurs = verifierForfait(lignesForfait, fiche.mois);
  if (erreurs.length) throw new AppError("Quantités refusées", 400, erreurs);
  // ---------------------------------------------------- mission 3
  fiche.lignesForfait = lignesForfait;
  await fiche.save();
  await fiche.populate("visiteur", "nom prenom");
  res.json(fiche);
});

// POST /fiches/:id/lignes — ajouter un frais hors forfait
exports.ajouterLigne = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const ligne = z.object({
    date: z.coerce.date(),
    libelle: z.string().min(1).max(100),
    montant: z.coerce.number().positive(),
    justificatif: z.string().optional(),
  }).parse(req.body);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (String(fiche.visiteur) !== req.user.id) throw new AppError("Accès refusé", 403);
  if (fiche.etat !== "CR") throw new AppError("Fiche non modifiable", 409);
  fiche.lignesHorsForfait.push(ligne);
  await fiche.save();
  await fiche.populate("visiteur", "nom prenom");
  res.status(201).json(fiche);
});

// PUT /fiches/:id/cloturer — CR → CL, par SON visiteur
exports.cloturer = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (String(fiche.visiteur) !== req.user.id) throw new AppError("Accès refusé", 403);
  if (fiche.etat !== "CR") throw new AppError("Seule une fiche créée peut être clôturée", 409);
  fiche.etat = "CL";
  fiche.historiqueEtats.push({ etat: "CL", par: req.user.id });
  await fiche.save();
  await fiche.populate("visiteur", "nom prenom");
  res.json(fiche);
});

// PUT /fiches/:id/valider — CL → VA, par le comptable référent du visiteur
exports.valider = asyncHandler(async (req, res) => {
  // -------------------------------------------------- mission 1 seule la comptable référente peut valider
  const fiche = await ficheAccessible(req.params.id, req.user);
  // ---------------------------------------------------- mission 1
  if (fiche.etat !== "CL") throw new AppError("Seule une fiche clôturée peut être validée", 409);
  fiche.etat = "VA";
  fiche.historiqueEtats.push({ etat: "VA", par: req.user.id });
  await fiche.save();
  res.json(fiche);
});
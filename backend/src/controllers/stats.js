const Fiche = require("../models/fiche");
const asyncHandler = require("../utils/asyncHandler");
// -------------------------------------------------- mission 1 import des règles d'accès
const { visiteursSuivis } = require("../services/portefeuille");
// ---------------------------------------------------- mission 1

// GET /stats/par-type — total remboursé par type de frais forfaitisé (portefeuille du comptable)
exports.parType = asyncHandler(async (req, res) => {
  // -------------------------------------------------- mission 1 stats limitées aux visiteurs de la comptable
  const suivis = await visiteursSuivis(req.user.id);
  const data = await Fiche.aggregate([
    { $match: { etat: { $in: ["VA", "MP", "RB"] }, visiteur: { $in: suivis } } },
    // ---------------------------------------------------- mission 1
    { $unwind: "$lignesForfait" },
    { $lookup: {
        from: "typesFrais",
        localField: "lignesForfait.codeType",
        foreignField: "code",
        as: "type",
    } },
    { $unwind: "$type" },
    { $group: {
        _id: "$type.libelle",
        total: { $sum: { $multiply: ["$lignesForfait.quantite", "$type.montant"] } },
    } },
    { $sort: { total: -1 } },
  ]);
  res.json(data);
});
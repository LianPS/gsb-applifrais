const { ZodError } = require("zod");

module.exports = (err, req, res, next) => {
  if (err instanceof ZodError)
    return res.status(400).json({
      error: "Données invalides",
      champs: err.issues.map((e) => ({ champ: e.path.join("."), message: e.message })),
    });
  if (err.name === "MulterError")
    return res.status(400).json({ error: "Fichier refusé (5 Mo max)" });
  if (err.code === 11000)
    return res.status(409).json({ error: "Doublon : une fiche existe déjà pour ce mois" });
  if (err.name === "VersionError" || err.name === "DocumentNotFoundError")
    return res.status(409).json({ error: "La fiche a été modifiée entre-temps : recharge la page" });
  res.status(err.statusCode || 500).json({ error: err.message || "Erreur serveur" });
};
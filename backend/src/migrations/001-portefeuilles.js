// -------------------------------------------------- mission 1 nouveau fichier : script de reprise
// donne une comptable aux visiteurs qui n'en ont pas · rejouable sans risque
//   npm run migrer:portefeuilles              → applique
//   npm run migrer:portefeuilles -- --dry-run → simule seulement
const Visiteur = require("../models/visiteur");

async function migrer({ dryRun = false, log = console.log } = {}) {
  const comptables = await Visiteur.find({ role: "comptable" }).select("nom prenom").lean();
  if (comptables.length === 0) throw new Error("Aucun comptable en base : créer au moins un compte comptable avant la reprise");

  // charge actuelle de chaque comptable
  const charge = new Map(comptables.map((c) => [String(c._id), 0]));
  const visiteurs = await Visiteur.find({ role: "visiteur" }).select("nom prenom comptable").lean();
  const orphelins = [];
  for (const v of visiteurs) {
    const cle = v.comptable && String(v.comptable);
    if (cle && charge.has(cle)) charge.set(cle, charge.get(cle) + 1);
    else orphelins.push(v);
  }

  const affectations = [];
  for (const v of orphelins) {
    const [cible] = [...charge.entries()].sort((a, b) => a[1] - b[1]); // le moins chargé
    charge.set(cible[0], cible[1] + 1);
    const c = comptables.find((x) => String(x._id) === cible[0]);
    affectations.push({ visiteur: `${v.prenom} ${v.nom}`, comptable: `${c.prenom} ${c.nom}` });
    if (!dryRun) await Visiteur.updateOne({ _id: v._id }, { $set: { comptable: c._id } });
  }

  log(`${visiteurs.length} visiteur(s), ${orphelins.length} sans référent valide${dryRun ? " (simulation)" : ""}`);
  affectations.forEach((a) => log(`  ${a.visiteur} → ${a.comptable}`));
  return { total: visiteurs.length, affectations };
}

module.exports = migrer;

if (require.main === module) {
  require("dotenv").config();
  const mongoose = require("mongoose");
  const connectDB = require("../config/db");
  connectDB()
    .then(() => migrer({ dryRun: process.argv.includes("--dry-run") }))
    .then(() => mongoose.disconnect())
    .catch((e) => { console.error(e.message); process.exit(1); });
}
// ---------------------------------------------------- mission 1

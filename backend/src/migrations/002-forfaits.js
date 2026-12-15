// -------------------------------------------------- mission 3 nouveau fichier : reprise des frais forfaitisés
// corrige seulement ce qui n'est pas ambigu (doublon avec la même quantité), liste le reste sans y toucher
//   npm run migrer:forfaits              → applique
//   npm run migrer:forfaits -- --dry-run → simule seulement
const Fiche = require("../models/fiche");
const { verifierForfait } = require("../validators/forfait");

async function migrer({ dryRun = false, log = console.log } = {}) {
  const fiches = await Fiche.find().populate("visiteur", "nom prenom").lean();
  const corrigees = [];
  const aVerifier = [];

  for (const f of fiches) {
    let lignes = f.lignesForfait || [];

    // doublon EXACT (même type, même quantité) : on garde une seule ligne, sans changer le sens
    const vues = new Map();
    const sansDoublonExact = lignes.filter((l) => {
      const cle = l.codeType;
      if (vues.has(cle) && vues.get(cle) === l.quantite) return false;
      if (!vues.has(cle)) vues.set(cle, l.quantite);
      return true;
    });
    if (sansDoublonExact.length !== lignes.length) {
      corrigees.push({ id: String(f._id), mois: f.mois, retirees: lignes.length - sansDoublonExact.length });
      lignes = sansDoublonExact;
      // accès direct à la collection : le script ne change que la liste, après vérification ci-dessus
      if (!dryRun) await Fiche.collection.updateOne({ _id: f._id }, { $set: { lignesForfait: lignes } });
    }

    // le reste est ambigu (2 ou 3 nuitées ?) : on liste pour la comptable, on ne devine pas
    const erreurs = verifierForfait(lignes, f.mois);
    if (erreurs.length) {
      aVerifier.push({
        id: String(f._id), mois: f.mois, etat: f.etat,
        visiteur: f.visiteur ? `${f.visiteur.prenom} ${f.visiteur.nom}` : "?",
        erreurs: erreurs.map((e) => e.message),
      });
    }
  }

  log(`${fiches.length} fiche(s) lue(s)${dryRun ? " (simulation)" : ""}`);
  log(`${corrigees.length} fiche(s) corrigée(s) (doublons identiques retirés)`);
  corrigees.forEach((c) => log(`  ${c.id} ${c.mois} : ${c.retirees} ligne(s) en double retirée(s)`));
  log(`${aVerifier.length} fiche(s) à vérifier à la main`);
  aVerifier.forEach((a) => log(`  ${a.id} ${a.mois} ${a.visiteur} [${a.etat}] : ${a.erreurs.join(" · ")}`));
  return { total: fiches.length, corrigees, aVerifier };
}

module.exports = migrer;

if (require.main === module) {
  require("dotenv").config({ quiet: true });
  const mongoose = require("mongoose");
  const connectDB = require("../config/db");
  require("../models/visiteur"); // pour le populate
  connectDB()
    .then(() => migrer({ dryRun: process.argv.includes("--dry-run") }))
    .then(() => mongoose.disconnect())
    .catch((e) => { console.error(e.message); process.exit(1); });
}
// ---------------------------------------------------- mission 3

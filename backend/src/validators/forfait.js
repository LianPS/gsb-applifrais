// -------------------------------------------------- mission 3 nouveau fichier : règles de cohérence des frais forfaitisés
// utilisé par la route ET par le modèle : les règles s'appliquent quel que soit le moyen d'envoi
const { PLAFOND_KM_MOIS } = require("../config/bareme");

const LIBELLES = { KM: "Kilomètres", EF: "Forfaits étape", NUI: "Nuitées", REP: "Repas" };

// "2026-02" → 28
function joursDuMois(mois) {
  const [annee, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(annee, m, 0)).getUTCDate();
}

// "2026-11" → "novembre 2026"
function nomDuMois(mois) {
  const [annee, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(annee, m - 1, 1)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
}

const nombre = (q) => String(q).replace(".", ","); // 2.5 → "2,5"

// renvoie la liste des quantités refusées : [{ champ: "NUI", message: "Nuitées : ..." }]
function verifierForfait(lignes, mois) {
  const erreurs = [];
  const vus = new Set();
  const jours = joursDuMois(mois);
  for (const { codeType, quantite } of lignes) {
    const nom = LIBELLES[codeType] || codeType;
    const refus = (message) => erreurs.push({ champ: codeType, message: `${nom} : ${message}` });

    if (vus.has(codeType)) { refus("saisi plusieurs fois, une seule quantité par type de frais"); continue; }
    vus.add(codeType);

    if (typeof quantite !== "number" || Number.isNaN(quantite)) refus("ce n'est pas un nombre");
    else if (quantite < 0) refus(`${nombre(quantite)} est négatif`);
    else if (!Number.isInteger(quantite)) refus(`${nombre(quantite)} n'est pas un nombre entier`);
    else if (codeType === "KM" && quantite > PLAFOND_KM_MOIS)
      refus(`${quantite} km dépasse le plafond de ${PLAFOND_KM_MOIS} km par mois`);
    else if (codeType !== "KM" && quantite > jours)
      refus(`${quantite} dépasse les ${jours} jours de ${nomDuMois(mois)}`);
  }
  return erreurs;
}

module.exports = { verifierForfait, joursDuMois };
// ---------------------------------------------------- mission 3

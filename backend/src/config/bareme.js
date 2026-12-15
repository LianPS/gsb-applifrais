const PRIX = {
  KM: 0.62,
  EF: 110,
  NUI: 80,
  REP: 25,
};

// -------------------------------------------------- mission 3 plafond de kilomètres par mois
const PLAFOND_KM_MOIS = 5000;
// ---------------------------------------------------- mission 3

function montant(code) {
  return PRIX[code];
}

module.exports = { montant, PLAFOND_KM_MOIS };
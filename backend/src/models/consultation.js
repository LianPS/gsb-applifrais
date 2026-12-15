// -------------------------------------------------- mission 2 nouveau fichier : journal des ouvertures de reçus
// une ligne = « qui a ouvert quel reçu, quand » · ajout seul : ni modification ni suppression
const mongoose = require("mongoose");

const consultationSchema = new mongoose.Schema({
  fiche: { type: mongoose.Schema.Types.ObjectId, ref: "Fiche", required: true },
  visiteur: { type: mongoose.Schema.Types.ObjectId, ref: "Visiteur", required: true }, // à qui appartient le reçu
  cle: { type: String, required: true },                                              // quel reçu
  par: { type: mongoose.Schema.Types.ObjectId, ref: "Visiteur", required: true },      // qui l'a ouvert
  role: { type: String, enum: ["visiteur", "comptable"], required: true },
  date: { type: Date, default: Date.now, immutable: true },
}, { versionKey: false });

consultationSchema.index({ fiche: 1, date: -1 });

// toute tentative de modifier ou d'effacer une trace depuis l'application est bloquée
function interdit() {
  throw new Error("Journal des consultations : modification et suppression interdites");
}
consultationSchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace",
    "deleteOne", "deleteMany", "findOneAndDelete"],
  interdit);
consultationSchema.pre("save", function () {
  if (!this.isNew) interdit(); // une trace déjà enregistrée ne se réécrit pas
});

module.exports = mongoose.model("Consultation", consultationSchema, "consultations");
// ---------------------------------------------------- mission 2

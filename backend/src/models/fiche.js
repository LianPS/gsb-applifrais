const mongoose = require("mongoose");
const bareme = require("../config/bareme");
// -------------------------------------------------- mission 3 règles de cohérence partagées avec la route
const { verifierForfait } = require("../validators/forfait");
// ---------------------------------------------------- mission 3

const ligneForfaitSchema = new mongoose.Schema({
    codeType: { type: String, enum: ["KM", "EF", "NUI", "REP"], required: true },
    quantite: { type: Number, required: true, min: 0 },

}, { _id: false });

const ligneHorsForfaitSchema = new mongoose.Schema({
    date: { type: Date, required: true },
    libelle: { type: String, required: true, maxlength: 100 },
    montant: { type: Number, required: true, min: 0 },
    justificatif: { type: String }, // clé du reçu dans le stockage S3
});

const evenementSchema = new mongoose.Schema({
    etat: { type: String, enum: ["CR", "CL", "VA", "MP", "RB"], required: true },
    par: { type: mongoose.Schema.Types.ObjectId, ref: "Visiteur" },
    date: { type: Date, default: Date.now },

}, { _id: false });

const ficheSchema = new mongoose.Schema({
    visiteur: { type: mongoose.Schema.Types.ObjectId, ref: "Visiteur", required: true },
    mois: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    etat: { type: String, enum: ["CR", "CL", "VA", "MP", "RB"], default: "CR" },
    lignesForfait: [ligneForfaitSchema],
    lignesHorsForfait: [ligneHorsForfaitSchema],
    historiqueEtats: [evenementSchema],
    schemaVersion: { type: Number, default: 1 },

}, { timestamps: true, toJSON: { virtuals: true } });

ficheSchema.index({ visiteur: 1, mois: 1 }, { unique: true });
ficheSchema.index({ etat: 1 });

// -------------------------------------------------- mission 3 cohérence des frais forfaitisés au niveau du modèle
// vérifié à chaque enregistrement (create / save), même si la donnée ne vient pas de la route
ficheSchema.pre("validate", function () {
    if (!this.mois) return; // le champ mois a déjà sa propre règle
    verifierForfait(this.lignesForfait || [], this.mois)
        .forEach((e, i) => this.invalidate(`lignesForfait.${i}`, e.message)); // une entrée par erreur
});

// une mise à jour directe (updateOne, findOneAndUpdate…) contournerait la vérification : on la refuse
ficheSchema.pre(["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace"], function () {
    const maj = JSON.stringify(this.getUpdate() || {});
    if (maj.includes("lignesForfait"))
        throw new Error("Les frais forfaitisés se modifient uniquement par enregistrement de la fiche (save), pour être vérifiés");
});
// ---------------------------------------------------- mission 3
ficheSchema.virtual("total").get(function () {

    const forfait = (this.lignesForfait || []).reduce(
        (s, l) => s + l.quantite * bareme.montant(l.codeType), 0);
    const hors = (this.lignesHorsForfait || []).reduce((s, l) => s + l.montant, 0);
    return Math.round((forfait + hors) * 100) / 100;

});

    module.exports = mongoose.model("Fiche", ficheSchema);
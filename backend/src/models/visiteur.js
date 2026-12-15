const mongoose = require("mongoose");

const visiteurSchema = new mongoose.Schema({
    nom: { type: String, required: true },
    prenom: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    motDePasseHash: { type: String, required: true },
    role: { type: String, enum: ["visiteur", "comptable"], default: "visiteur" },
    ville: { type: String },
    // -------------------------------------------------- mission 1 champ comptable sur chaques visiteurs
    
    comptable: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Visiteur",
        required: [function () { return this.role === "visiteur"; }, "Un visiteur doit avoir un comptable référent"],
        validate: {
            validator: async function (id) {
                if (this.role !== "visiteur") return false; // un comptable n'a pas de référent
                const c = await mongoose.model("Visiteur").findById(id).select("role");
                return c?.role === "comptable";
            },
            message: "Le référent doit être un comptable existant",
        },
    },

}, { timestamps: true });


visiteurSchema.index({ comptable: 1 }); // retrouver vite les visiteurs d'une comptable
// ---------------------------------------------------- mission 1

module.exports = mongoose.model("Visiteur", visiteurSchema);

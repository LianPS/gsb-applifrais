const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const Visiteur = require("../models/visiteur");
const AppError = require("../utils/AppError");

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

exports.login = async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const v = await Visiteur.findOne({ email });
  if (!v || !(await bcrypt.compare(password, v.motDePasseHash)))
    throw new AppError("Identifiants invalides", 401);
  const token = jwt.sign({ sub: v._id, role: v.role }, process.env.JWT_SECRET, { expiresIn: "8h" });
  res.json({ token, visiteur: { id: v._id, nom: v.nom, prenom: v.prenom, role: v.role } });
};

// -------------------------------------------------- mission 1 le visiteur voit qui suit son dossier
// GET /auth/me — profil à jour, avec la comptable référente
exports.moi = async (req, res) => {
  const v = await Visiteur.findById(req.user.id).select("nom prenom email role comptable")
    .populate("comptable", "nom prenom email");
  if (!v) throw new AppError("Compte introuvable", 401);
  res.json(v);
};
// ---------------------------------------------------- mission 1

const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { app, demarrer, arreter, jeuDeDonnees, fiche, jeton, Visiteur } = require("./helpers");
const migrer = require("../src/migrations/001-portefeuilles");

describe("Mission 1 — chaque comptable son portefeuille", () => {
  let u, ficheB, ficheC;
  before(demarrer);
  after(arreter);
  beforeEach(async () => {
    u = await jeuDeDonnees();
    ficheB = await fiche(u.bunisset, "2026-11", "CL"); // portefeuille de Lacombe
    ficheC = await fiche(u.cottet, "2026-11", "CL");   // portefeuille de Morel
  });

  it("T1.1 la comptable ne liste que les fiches de son portefeuille", async () => {
    const r = await request(app).get("/api/v1/fiches").set("Authorization", jeton(u.lacombe));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.map((f) => f.visiteur.nom), ["Bunisset"]);
  });

  it("T1.2 la comptable ouvre une fiche de son portefeuille", async () => {
    const r = await request(app).get(`/api/v1/fiches/${ficheB._id}`).set("Authorization", jeton(u.lacombe));
    assert.equal(r.status, 200);
    assert.equal(r.body.visiteur.comptable.nom, "Lacombe");
  });

  it("T1.3 refus : ouvrir la fiche d'un visiteur d'un autre portefeuille", async () => {
    const r = await request(app).get(`/api/v1/fiches/${ficheC._id}`).set("Authorization", jeton(u.lacombe));
    assert.equal(r.status, 403);
  });

  it("T1.4 refus : ouvrir le reçu d'une fiche hors portefeuille", async () => {
    const r = await request(app).get(`/api/v1/fiches/${ficheC._id}/justificatif`)
      .query({ cle: "justificatifs/2026-11.jpg" }).set("Authorization", jeton(u.lacombe));
    assert.equal(r.status, 403);
    assert.equal(r.body.url, undefined);
  });

  it("T1.5 la comptable référente ouvre le reçu (lien signé)", async () => {
    const r = await request(app).get(`/api/v1/fiches/${ficheC._id}/justificatif`)
      .query({ cle: "justificatifs/2026-11.jpg" }).set("Authorization", jeton(u.morel));
    assert.equal(r.status, 200);
    assert.match(r.body.url, /^https:\/\//);
  });

  it("T1.6 refus : valider une fiche hors portefeuille (la fiche reste CL)", async () => {
    const r = await request(app).put(`/api/v1/fiches/${ficheC._id}/valider`).set("Authorization", jeton(u.lacombe));
    assert.equal(r.status, 403);
    const apres = await request(app).get(`/api/v1/fiches/${ficheC._id}`).set("Authorization", jeton(u.morel));
    assert.equal(apres.body.etat, "CL");
  });

  it("T1.7 la comptable référente valide la fiche (CL → VA)", async () => {
    const r = await request(app).put(`/api/v1/fiches/${ficheC._id}/valider`).set("Authorization", jeton(u.morel));
    assert.equal(r.status, 200);
    assert.equal(r.body.etat, "VA");
  });

  it("T1.8 les statistiques ne portent que sur le portefeuille", async () => {
    await request(app).put(`/api/v1/fiches/${ficheB._id}/valider`).set("Authorization", jeton(u.lacombe));
    await request(app).put(`/api/v1/fiches/${ficheC._id}/valider`).set("Authorization", jeton(u.morel));
    const r = await request(app).get("/api/v1/stats/par-type").set("Authorization", jeton(u.lacombe));
    assert.equal(r.status, 200);
    const nuitees = r.body.find((s) => s._id === "Nuitée hôtel");
    assert.equal(nuitees.total, 160); // 2 nuitées × 80 € de Bunisset seulement (pas 320)
  });

  it("T1.9 le visiteur voit qui suit son dossier", async () => {
    const r = await request(app).get("/api/v1/auth/me").set("Authorization", jeton(u.cottet));
    assert.equal(r.status, 200);
    assert.equal(`${r.body.comptable.prenom} ${r.body.comptable.nom}`, "Claire Morel");
  });

  it("T1.10 non-régression : un visiteur ne liste que ses fiches", async () => {
    const r = await request(app).get("/api/v1/fiches").set("Authorization", jeton(u.cottet));
    assert.deepEqual(r.body.map((f) => f.visiteur.nom), ["Cottet"]);
  });

  it("T1.11 refus : créer un visiteur sans comptable référent", async () => {
    await assert.rejects(
      Visiteur.create({ nom: "Sans", prenom: "Ref", email: "sans@gsb.fr", motDePasseHash: "x" }),
      /comptable référent/);
  });

  it("T1.12 refus : donner comme référent un compte qui n'est pas comptable", async () => {
    await assert.rejects(
      Visiteur.create({ nom: "Faux", prenom: "Ref", email: "faux@gsb.fr", motDePasseHash: "x", comptable: u.bunisset._id }),
      /comptable existant/);
  });

  it("T1.13 réaffectation : la nouvelle comptable voit aussi les fiches déjà saisies, l'ancienne plus", async () => {
    await Visiteur.updateOne({ _id: u.cottet._id }, { comptable: u.lacombe._id });
    const l = await request(app).get(`/api/v1/fiches/${ficheC._id}`).set("Authorization", jeton(u.lacombe));
    const m = await request(app).get(`/api/v1/fiches/${ficheC._id}`).set("Authorization", jeton(u.morel));
    assert.equal(l.status, 200);
    assert.equal(m.status, 403);
  });

  it("T1.14 reprise : les visiteurs existants sans référent sont tous affectés, rejouer ne change rien", async () => {
    // données « d'avant » : visiteurs sans champ comptable (insérés sans validation)
    await Visiteur.collection.updateMany({ role: "visiteur" }, { $unset: { comptable: "" } });
    await Visiteur.collection.insertOne({ nom: "Ancien", prenom: "Jean", email: "ancien@gsb.fr", motDePasseHash: "x", role: "visiteur" });

    const simu = await migrer({ dryRun: true, log: () => {} });
    assert.equal(simu.affectations.length, 4);
    assert.equal(await Visiteur.countDocuments({ role: "visiteur", comptable: { $exists: true } }), 0); // dry-run n'écrit rien

    const r1 = await migrer({ log: () => {} });
    assert.equal(r1.affectations.length, 4);
    assert.equal(await Visiteur.countDocuments({ role: "visiteur", comptable: { $exists: false } }), 0);
    const parComptable = await Visiteur.aggregate([{ $match: { role: "visiteur" } }, { $group: { _id: "$comptable", n: { $sum: 1 } } }]);
    assert.deepEqual(parComptable.map((g) => g.n).sort(), [1, 1, 2]); // réparti équitablement

    const r2 = await migrer({ log: () => {} });
    assert.equal(r2.affectations.length, 0); // rejouable
  });

  it("T1.15 reprise : un visiteur rattaché à un comptable supprimé est réaffecté", async () => {
    await Visiteur.deleteOne({ _id: u.garnier._id });
    const r = await migrer({ log: () => {} });
    assert.deepEqual(r.affectations.map((a) => a.visiteur), ["Louis Tusseau"]);
  });
});

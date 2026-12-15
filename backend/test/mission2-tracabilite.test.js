const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { app, demarrer, arreter, jeuDeDonnees, fiche, jeton } = require("./helpers");
const Consultation = require("../src/models/consultation");

const CLE = "justificatifs/2026-11.jpg";

describe("Mission 2 — savoir qui a ouvert un reçu", () => {
  let u, ficheC;
  before(demarrer);
  after(arreter);
  beforeEach(async () => {
    u = await jeuDeDonnees();
    await Consultation.collection.deleteMany({}); // nettoyage entre tests (hors application)
    ficheC = await fiche(u.cottet, "2026-11", "CL"); // Cottet, suivi par Morel
  });

  const ouvrir = (qui) => request(app).get(`/api/v1/fiches/${ficheC._id}/justificatif`)
    .query({ cle: CLE }).set("Authorization", jeton(qui));
  const journal = (qui) => request(app).get(`/api/v1/fiches/${ficheC._id}/consultations`)
    .set("Authorization", jeton(qui));

  it("T2.1 l'ouverture d'un reçu par la comptable laisse une trace", async () => {
    const r = await ouvrir(u.morel);
    assert.equal(r.status, 200);
    const traces = await Consultation.find({ fiche: ficheC._id });
    assert.equal(traces.length, 1);
    assert.equal(String(traces[0].par), String(u.morel._id));
    assert.equal(traces[0].role, "comptable");
    assert.equal(traces[0].cle, CLE);
    assert.ok(traces[0].date instanceof Date);
  });

  it("T2.2 le visiteur voit dans sa fiche qui a ouvert ses reçus et quand", async () => {
    await ouvrir(u.morel);
    await ouvrir(u.cottet);
    const r = await journal(u.cottet);
    assert.equal(r.status, 200);
    assert.equal(r.body.length, 2);
    assert.deepEqual(r.body.map((t) => t.par.nom).sort(), ["Cottet", "Morel"]);
    assert.ok(r.body.every((t) => t.date));
  });

  it("T2.3 la comptable référente peut aussi lire le journal", async () => {
    await ouvrir(u.cottet);
    const r = await journal(u.morel);
    assert.equal(r.status, 200);
    assert.equal(r.body.length, 1);
  });

  it("T2.4 refus : une ouverture refusée ne donne pas de lien et pas de fausse trace", async () => {
    const r = await ouvrir(u.lacombe); // pas sa comptable
    assert.equal(r.status, 403);
    assert.equal(r.body.url, undefined);
    assert.equal(await Consultation.countDocuments(), 0);
  });

  it("T2.5 refus : un autre visiteur ne peut pas lire le journal", async () => {
    const r = await journal(u.bunisset);
    assert.equal(r.status, 403);
  });

  it("T2.6 refus : une comptable non référente ne peut pas lire le journal", async () => {
    const r = await journal(u.lacombe);
    assert.equal(r.status, 403);
  });

  it("T2.7 refus : aucune route ne permet de supprimer ou modifier le journal", async () => {
    await ouvrir(u.morel);
    const del = await request(app).delete(`/api/v1/fiches/${ficheC._id}/consultations`).set("Authorization", jeton(u.morel));
    const put = await request(app).put(`/api/v1/fiches/${ficheC._id}/consultations`).set("Authorization", jeton(u.morel));
    assert.equal(del.status, 404);
    assert.equal(put.status, 404);
    assert.equal(await Consultation.countDocuments(), 1);
  });

  it("T2.8 refus : le code de l'application ne peut ni modifier ni effacer une trace", async () => {
    await ouvrir(u.morel);
    const t = await Consultation.findOne();
    await assert.rejects(Consultation.deleteOne({ _id: t._id }), /interdites/);
    await assert.rejects(Consultation.deleteMany({}), /interdites/);
    await assert.rejects(Consultation.updateOne({ _id: t._id }, { par: u.lacombe._id }), /interdites/);
    await assert.rejects(Consultation.findOneAndDelete({ _id: t._id }), /interdites/);
    t.role = "visiteur";
    await assert.rejects(t.save(), /interdites/);
    const apres = await Consultation.findById(t._id);
    assert.equal(apres.role, "comptable"); // inchangée
  });

  it("T2.9 si la trace ne peut pas être écrite, le lien n'est pas donné", async () => {
    const original = Consultation.create;
    Consultation.create = async () => { throw new Error("base indisponible"); };
    try {
      const r = await ouvrir(u.morel);
      assert.equal(r.status, 500);
      assert.equal(r.body.url, undefined);
    } finally {
      Consultation.create = original;
    }
  });

  it("T2.10 refus : un reçu qui n'est pas sur la fiche n'est ni ouvert ni tracé", async () => {
    const r = await request(app).get(`/api/v1/fiches/${ficheC._id}/justificatif`)
      .query({ cle: "justificatifs/autre.jpg" }).set("Authorization", jeton(u.morel));
    assert.equal(r.status, 404);
    assert.equal(await Consultation.countDocuments(), 0);
  });
});

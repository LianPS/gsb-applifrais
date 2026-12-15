const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { app, demarrer, arreter, jeuDeDonnees, jeton, Fiche } = require("./helpers");
const migrer = require("../src/migrations/002-forfaits");

const Q = (KM, EF, NUI, REP) => [
  { codeType: "KM", quantite: KM }, { codeType: "EF", quantite: EF },
  { codeType: "NUI", quantite: NUI }, { codeType: "REP", quantite: REP },
];

describe("Mission 3 — des quantités forfaitaires crédibles", () => {
  let u, nov, fev;
  before(demarrer);
  after(arreter);
  beforeEach(async () => {
    u = await jeuDeDonnees();
    nov = await Fiche.create({ visiteur: u.cottet._id, mois: "2026-11", etat: "CR" });
    fev = await Fiche.create({ visiteur: u.cottet._id, mois: "2026-02", etat: "CR" });
  });

  const envoyer = (f, lignes) => request(app).put(`/api/v1/fiches/${f._id}/forfait`)
    .set("Authorization", jeton(u.cottet)).send({ lignesForfait: lignes });

  it("T3.1 des quantités correctes sont enregistrées, le total est juste", async () => {
    const r = await envoyer(nov, Q(120, 2, 2, 3));
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 120 * 0.62 + 2 * 110 + 2 * 80 + 3 * 25); // 529,40
  });

  it("T3.2 refus : 2,5 nuitées, avec le message précis", async () => {
    const r = await envoyer(nov, Q(0, 0, 2.5, 0));
    assert.equal(r.status, 400);
    assert.deepEqual(r.body.champs, [{ champ: "NUI", message: "Nuitées : 2,5 n'est pas un nombre entier" }]);
  });

  it("T3.3 refus : 31 repas en novembre (30 jours)", async () => {
    const r = await envoyer(nov, Q(0, 0, 0, 31));
    assert.equal(r.status, 400);
    assert.equal(r.body.champs[0].message, "Repas : 31 dépasse les 30 jours de novembre 2026");
  });

  it("T3.4 février 2026 : 28 nuitées acceptées, 29 refusées", async () => {
    assert.equal((await envoyer(fev, Q(0, 0, 28, 0))).status, 200);
    const r = await envoyer(fev, Q(0, 0, 29, 0));
    assert.equal(r.status, 400);
    assert.equal(r.body.champs[0].message, "Nuitées : 29 dépasse les 28 jours de février 2026");
  });

  it("T3.5 kilomètres : 5000 acceptés, 5001 refusés", async () => {
    assert.equal((await envoyer(nov, Q(5000, 0, 0, 0))).status, 200);
    const r = await envoyer(nov, Q(5001, 0, 0, 0));
    assert.equal(r.status, 400);
    assert.match(r.body.champs[0].message, /plafond de 5000 km/);
  });

  it("T3.6 refus : le même type de frais envoyé deux fois", async () => {
    const r = await envoyer(nov, [{ codeType: "NUI", quantite: 2 }, { codeType: "NUI", quantite: 5 }]);
    assert.equal(r.status, 400);
    assert.match(r.body.champs[0].message, /plusieurs fois/);
  });

  it("T3.7 refus : quantité négative ou qui n'est pas un nombre", async () => {
    assert.equal((await envoyer(nov, Q(0, -1, 0, 0))).status, 400);
    const r = await envoyer(nov, [{ codeType: "KM", quantite: "abc" }]);
    assert.equal(r.status, 400);
  });

  it("T3.8 plusieurs erreurs : chacune est listée avec sa case", async () => {
    const r = await envoyer(nov, Q(6000, 1.5, 2, 40));
    assert.equal(r.status, 400);
    assert.deepEqual(r.body.champs.map((c) => c.champ), ["KM", "EF", "REP"]);
  });

  it("T3.9 un envoi refusé ne modifie pas la fiche", async () => {
    await envoyer(nov, Q(100, 1, 1, 1));
    await envoyer(nov, Q(100, 1, 2.5, 1));
    const f = await Fiche.findById(nov._id);
    assert.equal(f.lignesForfait.find((l) => l.codeType === "NUI").quantite, 1);
  });

  it("T3.10 refus même sans passer par la route (création ou mise à jour directe)", async () => {
    await assert.rejects(
      Fiche.create({ visiteur: u.tusseau._id, mois: "2026-11", lignesForfait: [{ codeType: "NUI", quantite: 2.5 }] }),
      /pas un nombre entier/);
    await assert.rejects(
      Fiche.updateOne({ _id: nov._id }, { $set: { lignesForfait: [{ codeType: "NUI", quantite: 2.5 }] } }),
      /uniquement par enregistrement/);
  });

  it("T3.11 le total de la liste correspond aux quantités de la fiche", async () => {
    await envoyer(nov, Q(100, 1, 2, 3));
    const liste = await request(app).get("/api/v1/fiches").set("Authorization", jeton(u.cottet));
    const detail = await request(app).get(`/api/v1/fiches/${nov._id}`).set("Authorization", jeton(u.cottet));
    const ligne = liste.body.find((f) => f._id === String(nov._id));
    const recalcul = detail.body.lignesForfait.reduce(
      (s, l) => s + l.quantite * { KM: 0.62, EF: 110, NUI: 80, REP: 25 }[l.codeType], 0);
    assert.equal(ligne.total, Math.round(recalcul * 100) / 100);
  });

  it("T3.12 une ancienne fiche incohérente ne peut pas être clôturée tant qu'elle n'est pas corrigée", async () => {
    await Fiche.collection.updateOne({ _id: nov._id }, { $set: { lignesForfait: [{ codeType: "NUI", quantite: 2.5 }] } });
    const r = await request(app).put(`/api/v1/fiches/${nov._id}/cloturer`).set("Authorization", jeton(u.cottet));
    assert.equal(r.status, 400);
    assert.match(r.body.champs[0].message, /2,5 n'est pas un nombre entier/);
  });

  it("T3.13 reprise : doublon identique corrigé, le reste listé sans y toucher, rejouable", async () => {
    // données « d'avant » insérées sans contrôle
    await Fiche.collection.updateOne({ _id: nov._id }, { $set: { lignesForfait: [
      { codeType: "NUI", quantite: 2 }, { codeType: "NUI", quantite: 2 }, { codeType: "REP", quantite: 3 }] } });
    await Fiche.collection.updateOne({ _id: fev._id }, { $set: { lignesForfait: [
      { codeType: "NUI", quantite: 2.5 }, { codeType: "KM", quantite: 100 }] } });

    const simu = await migrer({ dryRun: true, log: () => {} });
    assert.equal(simu.corrigees.length, 1);
    assert.equal((await Fiche.collection.findOne({ _id: nov._id })).lignesForfait.length, 3); // rien écrit

    const r1 = await migrer({ log: () => {} });
    assert.equal(r1.corrigees.length, 1);
    assert.equal((await Fiche.collection.findOne({ _id: nov._id })).lignesForfait.length, 2);
    assert.equal(r1.aVerifier.length, 1);
    assert.match(r1.aVerifier[0].erreurs[0], /2,5/);
    assert.equal((await Fiche.collection.findOne({ _id: fev._id })).lignesForfait[0].quantite, 2.5); // pas deviné

    const r2 = await migrer({ log: () => {} });
    assert.equal(r2.corrigees.length, 0); // rejouable
    assert.equal(r2.aVerifier.length, 1);
  });
});

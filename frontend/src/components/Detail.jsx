import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { FichesAPI, getVisiteur } from "../services/api";
import ScanRecu from "./ScanRecu";

const CODES = { KM: "Frais kilométrique (km)", EF: "Forfait étape", NUI: "Nuitée", REP: "Repas" };
const LIGNE_VIDE = { date: "", libelle: "", montant: "", justificatif: "" };

export default function Detail() {
  const { id } = useParams();
  const [fiche, setFiche] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [info, setInfo] = useState(null);
  const [forfait, setForfait] = useState({ KM: 0, EF: 0, NUI: 0, REP: 0 });
  const [ligne, setLigne] = useState(LIGNE_VIDE);
  // -------------------------------------------------- mission 3 message d'erreur par type de frais, ex. { NUI: "Nuitées : 2,5 n'est pas un nombre entier" }
  const [refus, setRefus] = useState({});
  // ---------------------------------------------------- mission 3
  const role = getVisiteur()?.role;
  // -------------------------------------------------- mission 2 journal des ouvertures
  const [traces, setTraces] = useState([]);
  const chargerTraces = () => FichesAPI.consultations(id).then(setTraces).catch(() => {});
  // ---------------------------------------------------- mission 2

  function afficher(f) {
    setFiche(f);
    const q = { KM: 0, EF: 0, NUI: 0, REP: 0 };
    f.lignesForfait.forEach((l) => { q[l.codeType] = l.quantite; });
    setForfait(q);
  }

  useEffect(() => {
    FichesAPI.lire(id).then(afficher).catch((e) => setErreur(e.message));
    FichesAPI.consultations(id).then(setTraces).catch(() => {}); // mission 2
  }, [id]);

  async function action(promesse) {
    setErreur(null);
    try { afficher(await promesse()); return true; }
    catch (err) { setErreur(err.message); return false; }
  }

  // -------------------------------------------------- mission 3 on affiche chaque refus à côté de sa case
  async function enregistrerForfait(e) {
    e.preventDefault();
    setErreur(null);
    setRefus({});
    const lignes = Object.entries(forfait).map(([codeType, quantite]) => ({ codeType, quantite: Number(quantite) }));
    try {
      afficher(await FichesAPI.majForfait(id, lignes));
      setInfo("Frais forfaitisés enregistrés.");
    } catch (err) {
      const parCase = {};
      (err.champs || []).forEach((c) => {
        const code = String(c.champ).split(".").pop(); // "NUI" ou "lignesForfait.0.quantite"
        parCase[code in CODES ? code : "_"] = c.message;
      });
      setRefus(parCase);
      setErreur(err.message);
    }
  }
  // ---------------------------------------------------- mission 3

  async function ajouter(e) {
    e.preventDefault();
    const { justificatif, ...reste } = ligne;
    const ok = await action(() => FichesAPI.ajouterLigne(id, justificatif ? ligne : reste));
    if (ok) { setLigne(LIGNE_VIDE); setInfo(null); }
  }

  // l'OCR PROPOSE : on pré-remplit, le visiteur vérifie puis clique « Ajouter »
  function preRemplir({ proposition, confiance }) {
    setLigne({
      date: proposition.date || "",
      libelle: "",
      montant: proposition.montant ?? "",
      justificatif: proposition.justificatif,
    });
    setInfo(`Proposition lue sur le reçu (confiance ${confiance} %) : vérifie et complète avant d'ajouter.`);
  }

  async function voirRecu(cle) {
    try {
      const { url } = await FichesAPI.justificatif(id, cle);
      window.open(url, "_blank");
      chargerTraces(); // mission 2 : la nouvelle ouverture apparaît tout de suite
    } catch (err) { setErreur(err.message); }
  }

  if (erreur && !fiche) return <p className="erreur">{erreur}</p>;
  if (!fiche) return <p>Chargement…</p>;

  const modifiable = fiche.etat === "CR" && role === "visiteur";

  return (
    <div>
      <h1>Fiche {fiche.mois} — {fiche.visiteur?.prenom} {fiche.visiteur?.nom}</h1>
      <p>État : <b>{fiche.etat}</b> · Total : <b>{fiche.total?.toFixed(2)} €</b>
        {/* -------------------------------------------------- mission 1 comptable référente */}
        {fiche.visiteur?.comptable && <> · Suivie par : {fiche.visiteur.comptable.prenom} {fiche.visiteur.comptable.nom}</>}
        {/* ---------------------------------------------------- mission 1 */}
      </p>
      {erreur && <p className="erreur">{erreur}</p>}

      <h2>Frais forfaitisés</h2>
      {/* mission 3 : noValidate → c'est l'API qui contrôle et donne le message précis */}
      <form onSubmit={enregistrerForfait} noValidate>
        {Object.keys(CODES).map((code) => (
          <label key={code}>{CODES[code]}
            <input type="number" min="0" step="1" disabled={!modifiable} value={forfait[code]}
              onChange={(e) => setForfait({ ...forfait, [code]: e.target.value })} />
            {/* -------------------------------------------------- mission 3 raison du refus sous la case */}
            {refus[code] && <span className="erreur">{refus[code]}</span>}
            {/* ---------------------------------------------------- mission 3 */}
          </label>
        ))}
        {modifiable && <button>Enregistrer</button>}
      </form>

      <h2>Frais hors forfait</h2>
      <ul>
        {fiche.lignesHorsForfait.map((l) => (
          <li key={l._id}>
            {new Date(l.date).toLocaleDateString()} — {l.libelle} — {l.montant} €
            {l.justificatif && <button onClick={() => voirRecu(l.justificatif)}>Voir le reçu</button>}
          </li>
        ))}
      </ul>

      {modifiable && (
        <>
          <ScanRecu ficheId={id} onProposition={preRemplir} />
          {info && <p>{info}</p>}
          <form onSubmit={ajouter}>
            <input type="date" value={ligne.date} onChange={(e) => setLigne({ ...ligne, date: e.target.value })} />
            <input placeholder="libellé" value={ligne.libelle} onChange={(e) => setLigne({ ...ligne, libelle: e.target.value })} />
            <input type="number" step="0.01" placeholder="montant" value={ligne.montant} onChange={(e) => setLigne({ ...ligne, montant: e.target.value })} />
            <button>+ Ajouter</button>
          </form>
        </>
      )}

      {/* -------------------------------------------------- mission 2 qui a ouvert les reçus */}
      <h2>Qui a ouvert les reçus</h2>
      {traces.length === 0 ? <p>Aucun reçu ouvert pour l'instant.</p> : (
        <ul>
          {traces.map((t) => (
            <li key={t._id}>
              {new Date(t.date).toLocaleString()} — {t.par?.prenom} {t.par?.nom} ({t.role}) —{" "}
              {fiche.lignesHorsForfait.find((l) => l.justificatif === t.cle)?.libelle || "reçu"}
            </li>
          ))}
        </ul>
      )}
      {/* ---------------------------------------------------- mission 2 */}

      {modifiable && <button onClick={() => action(() => FichesAPI.cloturer(fiche._id))}>Clôturer la fiche</button>}
      {fiche.etat === "CL" && role === "comptable" &&
        <button onClick={() => action(() => FichesAPI.valider(fiche._id))}>Valider</button>}
    </div>
  );
}
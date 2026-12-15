import { Outlet, Link } from "react-router-dom";
// -------------------------------------------------- mission 1 imports pour lire la comptable référente
import { useEffect, useState } from "react";
import { AuthAPI, getVisiteur, logout } from "../services/api";
// ---------------------------------------------------- mission 1

export default function Layout() {
  const v = getVisiteur();
  // -------------------------------------------------- mission 1 le visiteur voit qui suit son dossier
  const [referent, setReferent] = useState(null);
  useEffect(() => {
    if (v?.role === "visiteur") AuthAPI.moi().then((m) => setReferent(m.comptable)).catch(() => {});
  }, [v?.role]);
  // ---------------------------------------------------- mission 1

  return (
    <>
      <header className="barre">
        <Link to="/">GSB AppliFrais</Link>
        <span>{v?.prenom} {v?.nom} — {v?.role}</span>
        {/* -------------------------------------------------- mission 1 */}
        {referent && <span>Dossier suivi par : {referent.prenom} {referent.nom}</span>}
        {/* ---------------------------------------------------- mission 1 */}
        <button onClick={logout}>Déconnexion</button>
      </header>
      <main><Outlet /></main>
    </>
  );
}

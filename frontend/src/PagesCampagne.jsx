import { useEffect, useState } from "react";
import axios from "axios";
import { API_URL } from "./config";
import CamembertAppels from "./CamembertAppels";
import {
  IconeHistorique,
  IconeSpinner,
  IconeTableauDeBord,
  IconeChronometre,
  IconeUtilisateurs,
} from "./Icones";

const config = token => ({ headers: { Authorization: `Bearer ${token}` } });

export function HistoriqueCampagne({ token, utilisateur }) {
  const [historique, setHistorique] = useState([]);
  const [campagnes, setCampagnes] = useState([]);
  const [campagneId, setCampagneId] = useState("");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    if (utilisateur?.role !== "admin" && utilisateur?.role !== "superviseur") return;
    axios
      .get(`${API_URL}/api/campagnes`, config(token))
      .then(r => setCampagnes(r.data.campagnes || []))
      .catch(e =>
        setErreur(e.response?.data?.message || "Impossible de charger les campagnes.")
      );
  }, [token, utilisateur?.role]);

  useEffect(() => {
    setChargement(true);
    setErreur("");
    const url = campagneId
      ? `${API_URL}/api/campagnes/${campagneId}/history`
      : `${API_URL}/api/campagnes/history`;
    axios
      .get(url, config(token))
      .then(r => setHistorique(r.data.historique || []))
      .catch(e => setErreur(e.response?.data?.message || "Impossible de charger l’historique."))
      .finally(() => setChargement(false));
  }, [token, campagneId]);

  const peutFiltrerCampagne = utilisateur?.role === "admin" || utilisateur?.role === "superviseur";
  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold text-stone-800 flex gap-2 items-center">
        <IconeHistorique className="w-6 h-6 text-purple-600" /> Historique des
        campagnes
      </h2>
      <p className="text-stone-500 mb-6 text-sm mt-1">
        Uniquement les appels traités dans les campagnes.
      </p>
      {peutFiltrerCampagne && (
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-2">
          <label htmlFor="historique-campagne" className="text-sm font-semibold text-stone-700">Vue des campagnes</label>
          <select
            id="historique-campagne"
            value={campagneId}
            onChange={event => setCampagneId(event.target.value)}
            className="text-sm bg-white border border-stone-200 rounded-lg px-3 py-2 text-stone-700"
          >
            <option value="">Toutes les campagnes</option>
            {campagnes.map(campagne => (
              <option key={campagne.id} value={campagne.id}>{campagne.libelle}</option>
            ))}
          </select>
        </div>
      )}
      {erreur && (
        <p className="p-3 mb-4 text-sm text-rose-700 bg-rose-50 rounded-xl">
          {erreur}
        </p>
      )}
      <div className="bg-white border border-stone-100 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-xs text-stone-500">
            <tr>
              <th className="text-left p-4">Campagne</th>
              <th className="text-left p-4">membre</th>
              <th className="text-left p-4">Téléphone</th>
              <th className="text-left p-4">Téléopérateur</th>
              <th className="text-left p-4">Résultat</th>
              <th className="text-left p-4">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {chargement ? (
              <tr>
                <td colSpan="6" className="text-center p-10">
                  <IconeSpinner className="w-5 h-5 inline text-purple-600" />
                </td>
              </tr>
            ) : (
              historique.map(h => (
                <tr key={h.id}>
                  <td className="p-4 font-medium text-stone-800">
                    {h.campagne_nom}
                  </td>
                  <td className="p-4">
                    {h.membre_nom}
                    <p className="text-xs text-stone-400">
                      {h.localite || "—"}
                    </p>
                  </td>
                  <td className="p-4 font-mono text-xs">{h.telephone}</td>
                  <td className="p-4">{h.agent_nom || "—"}</td>
                  <td className="p-4">
                    <span className="text-xs px-2 py-1 rounded-full bg-purple-50 text-purple-700">
                      {h.call_log_statut || h.statut}
                    </span>
                  </td>
                  <td className="p-4 text-xs text-stone-500">
                    {h.date_traitement
                      ? new Date(h.date_traitement).toLocaleString("fr-FR")
                      : "—"}
                  </td>
                </tr>
              ))
            )}
            {!chargement && historique.length === 0 && (
              <tr>
                <td colSpan="6" className="p-10 text-center text-stone-400">
                  Aucun appel de campagne traité.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ArchivesCampagne({ token }) {
  const [campagnes, setCampagnes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  const chargerArchives = () => axios
    .get(`${API_URL}/api/campagnes/archives`, config(token))
    .then(r => setCampagnes(r.data.campagnes || []))
    .catch(e => setErreur(e.response?.data?.message || "Impossible de charger les campagnes archivées."));

  useEffect(() => {
    chargerArchives().finally(() => setChargement(false));
    window.addEventListener("campagne_mise_a_jour", chargerArchives);
    return () => window.removeEventListener("campagne_mise_a_jour", chargerArchives);
  }, [token]);

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold text-stone-800 flex gap-2 items-center">
        <IconeHistorique className="w-6 h-6 text-purple-600" /> Archive campagne
      </h2>
      <p className="text-stone-500 mb-6 text-sm mt-1">Campagnes archivées manuellement ou automatiquement à partir de leur date de fin. Leur progression est conservée.</p>
      {erreur && <p className="p-3 mb-4 text-sm text-rose-700 bg-rose-50 rounded-xl">{erreur}</p>}
      <div className="bg-white border border-stone-100 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-xs text-stone-500">
            <tr>
              <th className="text-left p-4">Campagne</th>
              <th className="text-left p-4">Superviseur</th>
              <th className="text-left p-4">Fin prévue</th>
              <th className="text-left p-4">Membres traités</th>
              <th className="text-left p-4">Progression au moment de l’archive</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {chargement ? (
              <tr><td colSpan="5" className="text-center p-10"><IconeSpinner className="w-5 h-5 inline text-purple-600" /></td></tr>
            ) : campagnes.map(campagne => (
              <tr key={campagne.id}>
                <td className="p-4 font-semibold text-stone-800">{campagne.libelle}</td>
                <td className="p-4">{campagne.superviseur_nom || "—"}</td>
                <td className="p-4">{campagne.date_fin ? new Date(campagne.date_fin).toLocaleDateString("fr-FR") : "—"}</td>
                <td className="p-4">{campagne.total_traites} / {campagne.total_membres}</td>
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-32 h-2 bg-stone-100 rounded-full overflow-hidden"><div className="h-full bg-purple-500" style={{ width: `${campagne.taux_progression}%` }} /></div>
                    <span className="text-xs font-semibold text-stone-600">{campagne.taux_progression}%</span>
                  </div>
                </td>
              </tr>
            ))}
            {!chargement && campagnes.length === 0 && <tr><td colSpan="5" className="p-10 text-center text-stone-400">Aucune campagne archivée.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TableauDeBordCampagne({ token, utilisateur }) {
  const [campagnes, setCampagnes] = useState([]);
  const [campagneId, setCampagneId] = useState("");
  const [chargementCampagnes, setChargementCampagnes] = useState(true);
  const [kpis, setKpis] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    axios
      .get(`${API_URL}/api/campagnes`, config(token))
      .then(r => {
        const liste = r.data.campagnes || [];
        setCampagnes(liste);
        if (liste.length > 0) setCampagneId(String(liste[0].id));
      })
      .catch(e =>
        setErreur(
          e.response?.data?.message || "Impossible de charger les campagnes."
        )
      )
      .finally(() => setChargementCampagnes(false));
  }, [token]);

  useEffect(() => {
    if (!campagneId) return;
    setKpis(null);
    axios
      .get(`${API_URL}/api/campagnes/${campagneId}/kpis`, config(token))
      .then(r => setKpis(r.data.kpis))
      .catch(e =>
        setErreur(
          e.response?.data?.message || "Impossible de charger les indicateurs."
        )
      );
  }, [campagneId, token]);

  useEffect(() => {
    const actualiserKpis = event => {
      if (String(event.detail?.campagneId) !== String(campagneId)) return;
      axios
        .get(`${API_URL}/api/campagnes/${campagneId}/kpis`, config(token))
        .then(r => setKpis(r.data.kpis))
        .catch(e => setErreur(e.response?.data?.message || "Impossible d'actualiser les indicateurs."));
    };
    window.addEventListener("campagne_mise_a_jour", actualiserKpis);
    return () => window.removeEventListener("campagne_mise_a_jour", actualiserKpis);
  }, [campagneId, token]);

  const estSuperviseur =
    utilisateur?.role === "superviseur" || utilisateur?.role === "admin";
  const estAdmin = utilisateur?.role === "admin";
  const formaterDuree = secondes => {
    const total = parseInt(secondes, 10) || 0;
    return `${Math.floor(total / 60)} min ${String(total % 60).padStart(2, "0")} s`;
  };

  if (chargementCampagnes && !erreur)
    return (
      <div className="p-12 text-center">
        <IconeSpinner className="w-7 h-7 inline text-purple-600" />
      </div>
    );
  if (!campagneId && !erreur)
    return (
      <div className="max-w-6xl mx-auto bg-white border border-stone-100 rounded-xl p-8 text-center text-stone-500">
        Aucune campagne n'est disponible pour le moment.
      </div>
    );
  if (!kpis && !erreur)
    return (
      <div className="p-12 text-center">
        <IconeSpinner className="w-7 h-7 inline text-purple-600" />
      </div>
    );
  const cartes = [
    [estSuperviseur ? "Membres de la campagne" : "Mes contacts affectés", kpis?.total_leads],
    ["À appeler", kpis?.total_a_appeler],
    ["Traités", kpis?.total_traites],
    ["À rappeler", kpis?.total_occupes],
    ["Rendez-vous", kpis?.total_rendezvous],
  ];
  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold text-stone-800 flex gap-2 items-center">
        <IconeTableauDeBord className="w-6 h-6 text-purple-600" /> Tableau de
        bord Campagne
      </h2>
      <p className="text-stone-500 mb-6 text-sm mt-1">
        {estSuperviseur
          ? "Vue de supervision limitée à la campagne sélectionnée."
          : "Vue personnelle : seuls vos contacts et vos appels de campagne sont affichés."}
      </p>
      {erreur ? (
        <p className="p-3 text-sm text-rose-700 bg-rose-50 rounded-xl">
          {erreur}
        </p>
      ) : (
        <>
          <div className="bg-white border border-stone-100 rounded-xl p-4 shadow-sm mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
            <label htmlFor="campagne-dashboard" className="text-sm font-semibold text-stone-700">
              Campagne analysée
            </label>
            <select
              id="campagne-dashboard"
              value={campagneId}
              onChange={e => setCampagneId(e.target.value)}
              className="border border-stone-200 rounded-lg px-3 py-2 text-sm text-stone-700 bg-white"
            >
              {campagnes.map(campagne => (
                <option key={campagne.id} value={campagne.id}>
                  {campagne.libelle}
                </option>
              ))}
            </select>
            {estAdmin && (
              <span className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1">
                Vue administrateur : lecture globale de la campagne
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {cartes.map(([titre, valeur]) => (
              <div
                key={titre}
                className="bg-white border border-stone-100 rounded-xl p-5 shadow-sm"
              >
                <p className="text-xs text-stone-500">{titre}</p>
                <p className="mt-1 text-2xl font-bold text-stone-800">
                  {valeur || 0}
                </p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <CamembertAppels statsAppels={kpis.appels} />
            <div className="bg-white border border-stone-100 rounded-xl p-6 shadow-sm">
            <div className="flex justify-between text-sm font-semibold text-stone-700">
              <span>{estSuperviseur ? "Progression de la campagne" : "Progression de mes contacts"}</span>
              <span className="text-purple-700">{kpis.taux_progression}%</span>
            </div>
            <div className="w-full h-3 bg-stone-100 rounded-full mt-3 overflow-hidden">
              <div
                className="h-full bg-purple-600 rounded-full"
                style={{ width: `${kpis.taux_progression}%` }}
              />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-emerald-50 text-center">
                <p className="text-xs text-emerald-700">Appels collaborés</p>
                <p className="font-bold text-emerald-900 mt-1">{kpis.appels.appels_collabores || 0}</p>
              </div>
              <div className="p-3 rounded-lg bg-stone-50 text-center">
                <p className="text-xs text-stone-500">Durée moyenne</p>
                <p className="font-bold text-stone-800 mt-1">{formaterDuree(kpis.appels.duree_moyenne_secondes)}</p>
              </div>
            </div>
          </div>
          </div>

          {estSuperviseur && (
            <div className="bg-white border border-stone-100 rounded-xl p-6 shadow-sm mt-6">
              <div className="flex items-start gap-3 mb-5">
                <IconeUtilisateurs className="w-5 h-5 text-purple-600 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-stone-800">Supervision de l'équipe de campagne</h3>
                  <p className="text-xs text-stone-500 mt-1">
                    Classement : le plus grand nombre d'appels collaborés, puis la durée moyenne la plus courte sur ces appels.
                  </p>
                </div>
              </div>

              {kpis.meilleur_agent ? (
                <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-emerald-700 font-medium">Meilleur téléopérateur de la campagne</p>
                    <p className="font-bold text-emerald-950 mt-1">{kpis.meilleur_agent.agent_nom}</p>
                  </div>
                  <div className="text-right text-xs text-emerald-800">
                    <p className="font-bold">{kpis.meilleur_agent.appels_collabores} collaborés</p>
                    <p>{formaterDuree(kpis.meilleur_agent.duree_moyenne_collabore_secondes)}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-stone-400">Aucun appel collaboré n'a encore été enregistré.</p>
              )}

              <div className="divide-y divide-stone-100">
                {kpis.performance_agents.map((agent, index) => (
                  <div key={agent.agent_id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-sm text-stone-800">{index + 1}. {agent.agent_nom}</p>
                      <p className="text-xs text-stone-400">Ext. {agent.extension || "—"} · {agent.total_appels} appel(s)</p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-semibold text-emerald-700">{agent.appels_collabores} collaboré(s)</p>
                      <p className="text-stone-500 flex items-center justify-end gap-1"><IconeChronometre className="w-3 h-3" /> {formaterDuree(agent.duree_moyenne_collabore_secondes)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

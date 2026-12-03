import { useState, useEffect } from "react";
import axios from "axios";
import { API_URL } from "./config";
import SelecteurLocalite from "./SelecteurLocalite";
import {
  IconeRafraichir,
  IconeTelephone,
  IconeTelephoneEntrant,
  IconeTelephoneSortant,
  IconeValideCercle,
  IconeChronometre,
  IconeRecherche,
  IconeChevronGauche,
  IconeChevronDroit,
  IconeLocalisation,
  IconePause,
  IconeTelephoneTransfert,
  IconeErreurCercle,
  IconeAlerte,
  IconeSpinner,
  IconeEditer,
  IconeValider,
  IconeFermer,
} from "./Icones";

function HistoriqueAppels({ token, utilisateur }) {
  const [appels, setAppels] = useState([]);
  const [stats, setStats] = useState(null);
  const [chargement, setChargement] = useState(true);

  const estSuperviseur =
    utilisateur?.role === "superviseur" || utilisateur?.role === "admin";
  const [listeAgents, setListeAgents] = useState([]);
  const [agentFiltre, setAgentFiltre] = useState("");

  // Filtres
  const [recherche, setRecherche] = useState("");
  const [direction, setDirection] = useState("");
  const [statut, setStatut] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Modale d'assignation de localité
  const [modaleLocaliteOuverte, setModaleLocaliteOuverte] = useState(false);
  const [appelEnEdition, setAppelEnEdition] = useState(null);
  const [communeChoisie, setCommuneChoisie] = useState(null);
  const [nomSaisi, setNomSaisi] = useState("");
  const [prenomSaisi, setPrenomSaisi] = useState("");
  const [commentaireSaisi, setCommentaireSaisi] = useState("");
  const [anonymeSaisi, setAnonymeSaisi] = useState(false);
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);
  const [erreurModale, setErreurModale] = useState("");

  // Chargement des agents pour le superviseur
  useEffect(() => {
    if (!estSuperviseur) return;
    const chargerAgents = async () => {
      try {
        const reponse = await axios.get(`${API_URL}/api/auth/agents-statuts`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setListeAgents(
          (reponse.data.agents || []).filter(agent => agent.role === "agent")
        );
      } catch (err) {
        console.error("Erreur chargement agents :", err);
      }
    };
    chargerAgents();
  }, [estSuperviseur, token]);

  const chargerDonnees = async () => {
    setChargement(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const userIdParam =
        estSuperviseur && agentFiltre ? agentFiltre : undefined;

      const [resAppels, resStats] = await Promise.all([
        axios.get(`${API_URL}/api/calls/history`, {
          headers,
          params: {
            q: recherche,
            direction,
            statut,
            date_debut: dateDebut,
            date_fin: dateFin,
            user_id: userIdParam,
            page,
            limite: 15,
          },
        }),
        axios.get(`${API_URL}/api/calls/stats`, {
          headers,
          params: {
            user_id: userIdParam,
          },
        }),
      ]);

      setAppels(resAppels.data.appels || []);
      setPagination(resAppels.data.pagination || { total: 0, totalPages: 1 });
      setStats(resStats.data.statistiques || null);
    } catch (error) {
      console.error("Erreur chargement historique :", error);
    } finally {
      setChargement(false);
    }
  };

  useEffect(() => {
    chargerDonnees();
  }, [direction, statut, dateDebut, dateFin, agentFiltre, page]);

  const gererRechercheSoumission = e => {
    e.preventDefault();
    setPage(1);
    chargerDonnees();
  };

  const formaterDuree = secondes => {
    const s = parseInt(secondes, 10) || 0;
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min}m ${sec < 10 ? "0" : ""}${sec}s`;
  };

  const formaterDate = dateIso => {
    if (!dateIso) return "—";
    const d = new Date(dateIso);
    return d.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const ouvrirModaleLocalite = appel => {
    setAppelEnEdition(appel);
    setNomSaisi(appel.client_nom || "");
    setPrenomSaisi(appel.client_prenom || "");
    setCommentaireSaisi("");
    setAnonymeSaisi(!!appel.client_anonyme);
    setCommuneChoisie(
      appel.commune_id ? { id: appel.commune_id, nom: appel.commune_nom } : null
    );
    setErreurModale("");
    setModaleLocaliteOuverte(true);
  };

  const enregistrerLocalite = async e => {
    e.preventDefault();
    if (!communeChoisie || !communeChoisie.id) {
      setErreurModale("Veuillez sélectionner une commune ou localité.");
      return;
    }

    setEnregistrementEnCours(true);
    setErreurModale("");

    try {
      await axios.patch(
        `${API_URL}/api/calls/${appelEnEdition.id}/localite`,
        {
          commune_id: communeChoisie.id,
          nom: nomSaisi.trim() || undefined,
          prenom: prenomSaisi.trim() || undefined,
          commentaire: commentaireSaisi.trim() || undefined,
          anonyme: anonymeSaisi,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setModaleLocaliteOuverte(false);
      setAppelEnEdition(null);
      chargerDonnees();
    } catch (err) {
      console.error("Erreur assignation localité :", err);
      setErreurModale(
        err.response?.data?.message ||
          "Erreur lors de l'enregistrement de la localité"
      );
    } finally {
      setEnregistrementEnCours(false);
    }
  };

  const obtenirBadgeStatut = statutAppel => {
    switch (statutAppel) {
      case "collabore":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium bg-emerald-100 text-emerald-800">
            <IconeValideCercle className="w-3.5 h-3.5 text-emerald-700" />
            Collaboré
          </span>
        );
      case "":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium bg-rose-100 text-rose-800">
            <IconeErreurCercle className="w-3.5 h-3.5 text-rose-700" />
            Non collaboré
          </span>
        );
      case "occupe":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium bg-amber-100 text-amber-800">
            <IconePause className="w-3.5 h-3.5 text-amber-700" />
            Occupé
          </span>
        );
      case "decroche":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium bg-blue-100 text-blue-800">
            <IconeTelephone className="w-3.5 h-3.5 text-blue-700" />
            En cours
          </span>
        );
      case "en_attente":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium bg-amber-100 text-amber-800">
            <IconePause className="w-3.5 h-3.5 text-amber-700" />
            En attente
          </span>
        );
      case "transfere":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium bg-purple-100 text-purple-800">
            <IconeTelephoneTransfert className="w-3.5 h-3.5 text-purple-700" />
            Transféré
          </span>
        );
      case "manque":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium bg-rose-100 text-rose-800">
            <IconeErreurCercle className="w-3.5 h-3.5 text-rose-700" />
            Manqué
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium bg-stone-100 text-stone-700">
            <IconeAlerte className="w-3.5 h-3.5 text-stone-600" />
            Échec
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* EN-TÊTE DE LA PAGE */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-stone-800">
              Historique des appels
            </h2>
            {!estSuperviseur && (
              <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-0.5 rounded-full font-semibold">
                Mes appels
              </span>
            )}
          </div>
          <p className="text-stone-500 text-sm mt-1">
            {estSuperviseur
              ? "Journal global de l'ensemble des communications des téléopérateurs avec identification géographique"
              : "Journal complet de vos communications personnelles avec identification géographique"}
          </p>
        </div>
        <button
          type="button"
          onClick={chargerDonnees}
          className="text-sm bg-white border border-stone-200 px-3.5 py-2 rounded-xl text-stone-700 hover:bg-stone-50 shadow-sm transition flex items-center gap-2 font-medium cursor-pointer"
        >
          <IconeRafraichir className="w-4 h-4 text-stone-600" />
          <span>Actualiser</span>
        </button>
      </div>

      {/* CARTES STATISTIQUES RÉSUMÉES */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <p className="text-xs text-stone-500 font-medium">
                Total des appels
              </p>
              <IconeTelephone className="w-4 h-4 text-stone-400" />
            </div>
            <p className="text-2xl font-bold text-stone-800 mt-1">
              {stats.total_appels || 0}
            </p>
            <p className="text-xs text-emerald-700 mt-1">
              Aujourd'hui : {stats.appels_aujourdhui || 0}
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <p className="text-xs text-stone-500 font-medium">
                Entrants vs Sortants
              </p>
              <div className="flex items-center gap-1 text-stone-400">
                <IconeTelephoneEntrant className="w-3.5 h-3.5 text-blue-600" />
                <IconeTelephoneSortant className="w-3.5 h-3.5 text-emerald-600" />
              </div>
            </div>
            <p className="text-2xl font-bold text-stone-800 mt-1">
              <span className="text-blue-600">{stats.total_entrants || 0}</span>
              <span className="text-stone-300 font-light mx-2">/</span>
              <span className="text-emerald-600">
                {stats.total_sortants || 0}
              </span>
            </p>
            <p className="text-xs text-stone-400 mt-1">
              Bleu : entrant · Vert : sortant
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <p className="text-xs text-stone-500 font-medium">Décrochés</p>
              <IconeValideCercle className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 mt-1">
              {stats.total_decroches || 0}
            </p>
            <p className="text-xs text-stone-400 mt-1">
              Manqués : {stats.total_manques || 0}
            </p>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <p className="text-xs text-stone-500 font-medium">
                Durée moyenne (DMT)
              </p>
              <IconeChronometre className="w-4 h-4 text-stone-400" />
            </div>
            <p className="text-2xl font-bold text-stone-800 mt-1">
              {formaterDuree(stats.duree_moyenne_secondes)}
            </p>
            <p className="text-xs text-stone-400 mt-1">
              Temps de traitement moyen
            </p>
          </div>
        </div>
      )}

      {/* BARRE DE FILTRES */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100 space-y-3">
        <form
          onSubmit={gererRechercheSoumission}
          className={`grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 ${estSuperviseur ? "lg:grid-cols-6" : "lg:grid-cols-5"}`}
        >
          <div className="col-span-1 sm:col-span-2 relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
              <IconeRecherche className="w-4 h-4" />
            </div>
            <input
              type="text"
              placeholder="Rechercher par client, téléphone..."
              value={recherche}
              onChange={e => setRecherche(e.target.value)}
              className="w-full border border-stone-200 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
            />
          </div>

          {/* SÉLECTEUR D'AGENT (SUPERVISEUR UNIQUEMENT) */}
          {estSuperviseur && (
            <div>
              <select
                value={agentFiltre}
                onChange={e => {
                  setAgentFiltre(e.target.value);
                  setPage(1);
                }}
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="">Tous les téléopérateurs</option>
                {listeAgents.map(ag => (
                  <option key={ag.id} value={ag.id}>
                    {ag.nom} (Ext. {ag.extension || "—"})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <select
              value={direction}
              onChange={e => {
                setDirection(e.target.value);
                setPage(1);
              }}
              className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">Toutes directions</option>
              <option value="entrant">Entrant</option>
              <option value="sortant">Sortant</option>
            </select>
          </div>

          <div>
            <select
              value={statut}
              onChange={e => {
                setStatut(e.target.value);
                setPage(1);
              }}
              className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">Tous statuts</option>
              <option value="collabore">Collaboré</option>
              <option value="non_collabore">Non collaboré</option>
              <option value="occupe">Occupé</option>
              <option value="manque">Manqué</option>
              <option value="echec">Échec</option>
              <option value="decroche">En cours (décroché)</option>
              <option value="en_attente">En attente</option>
              <option value="transfere">Transféré</option>
              <option value="echec">Échec</option>
            </select>
          </div>

          <div>
            <button
              type="submit"
              className="w-full bg-slate-900 text-white text-sm font-medium py-2 rounded-lg hover:bg-slate-800 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <IconeRecherche className="w-4 h-4" />
              <span>Filtrer</span>
            </button>
          </div>
        </form>
      </div>

      {/* TABLEAU DES APPELS */}
      <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[650px]">
            <thead className="bg-stone-50 border-b border-stone-100 text-xs font-semibold text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Date & Heure</th>
                <th className="px-5 py-3.5">Direction</th>
                <th className="px-5 py-3.5">Contact / Client</th>
                <th className="px-5 py-3.5">Localité</th>
                <th className="px-5 py-3.5">Téléopérateur</th>
                <th className="px-5 py-3.5">Durée</th>
                <th className="px-5 py-3.5">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {chargement ? (
                <tr>
                  <td
                    colSpan="7"
                    className="px-5 py-10 text-center text-stone-400"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <IconeSpinner className="w-4 h-4 text-emerald-600" />
                      <span>Chargement de l'historique...</span>
                    </div>
                  </td>
                </tr>
              ) : appels.length === 0 ? (
                <tr>
                  <td
                    colSpan="7"
                    className="px-5 py-10 text-center text-stone-400"
                  >
                    Aucun appel correspondant aux critères.
                  </td>
                </tr>
              ) : (
                appels.map(a => (
                  <tr
                    key={a.id}
                    className="hover:bg-stone-50/75 transition-colors"
                  >
                    <td className="px-5 py-3.5 font-medium text-stone-800 whitespace-nowrap">
                      {formaterDate(a.date_appel)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${
                          a.direction === "entrant"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {a.direction === "entrant" ? (
                          <>
                            <IconeTelephoneEntrant className="w-3.5 h-3.5" />
                            <span>Entrant</span>
                          </>
                        ) : (
                          <>
                            <IconeTelephoneSortant className="w-3.5 h-3.5" />
                            <span>Sortant</span>
                          </>
                        )}
                      </span>
                    </td>

                    {/* CONTACT / CLIENT AVEC PRISE EN CHARGE DU MASQUAGE ANONYME */}
                    <td className="px-5 py-3.5">
                      {a.client_nom ? (
                        <div>
                          <p className="font-semibold text-stone-800">
                            {a.client_prenom} {a.client_nom}
                          </p>
                          <div className="text-xs text-stone-400 font-mono flex items-center gap-1.5 mt-0.5">
                            {a.client_anonyme ? (
                              <>
                                <span className="italic">Numéro masqué</span>
                                <span className="bg-stone-200 text-stone-700 text-[10px] px-1.5 py-0.2 rounded font-sans not-italic font-medium">
                                  Anonyme
                                </span>
                              </>
                            ) : (
                              <span>
                                {a.client_telephone || a.numero_appelant}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col">
                          <span className="font-mono text-xs font-semibold text-stone-800">
                            {a.numero_appelant || "Inconnu"}
                          </span>
                          <span className="text-[11px] text-amber-700 font-medium">
                            Contact non identifié
                          </span>
                        </div>
                      )}
                    </td>

                    {/* LOCALITÉ */}
                    <td className="px-5 py-3.5 text-xs text-stone-600">
                      {a.commune_nom ? (
                        <div className="flex items-center gap-2 group">
                          <span className="flex items-center gap-1.5">
                            <IconeLocalisation className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>
                              <strong className="text-stone-800">
                                {a.commune_nom}
                              </strong>
                              {a.departement_nom
                                ? `, ${a.departement_nom}`
                                : ""}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => ouvrirModaleLocalite(a)}
                            className="opacity-0 group-hover:opacity-100 p-1 text-stone-400 hover:text-emerald-700 rounded transition cursor-pointer"
                            title="Modifier la localité"
                          >
                            <IconeEditer className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => ouvrirModaleLocalite(a)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300/80 hover:bg-amber-100 hover:border-amber-400 transition shadow-2xs group cursor-pointer"
                          title="Renseigner la localité pour ce numéro inconnu"
                        >
                          <IconeLocalisation className="w-3.5 h-3.5 text-amber-600 group-hover:scale-110 transition-transform" />
                          <span>Renseigner localité</span>
                        </button>
                      )}
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-medium text-stone-800">
                        {a.agent_nom || "—"}
                      </p>
                      <p className="text-xs text-stone-400 font-mono">
                        Ext. {a.agent_extension || "—"}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-stone-700 whitespace-nowrap font-mono text-xs">
                      {formaterDuree(a.duree_secondes)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {obtenirBadgeStatut(a.statut)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 bg-stone-50 border-t border-stone-100 flex items-center justify-between text-xs text-stone-600">
            <p>
              Affichage de la page{" "}
              <strong className="text-stone-800">{pagination.page}</strong> sur{" "}
              <strong className="text-stone-800">
                {pagination.totalPages}
              </strong>{" "}
              ({pagination.total} appels)
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="px-3 py-1.5 bg-white border border-stone-200 rounded-md font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition flex items-center gap-1 cursor-pointer"
              >
                <IconeChevronGauche className="w-3.5 h-3.5" />
                <span>Précédent</span>
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 bg-white border border-stone-200 rounded-md font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition flex items-center gap-1 cursor-pointer"
              >
                <span>Suivant</span>
                <IconeChevronDroit className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODALE D'ASSIGNATION DE LOCALITÉ / IDENTIFICATION DU CONTACT */}
      {modaleLocaliteOuverte && appelEnEdition && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4 border border-stone-200 animate-fadeIn">
            {/* EN-TÊTE DE LA MODALE */}
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  <IconeLocalisation className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-800 text-base">
                    Renseigner la localité du contact
                  </h3>
                  <p className="text-xs text-stone-500 font-mono">
                    Numéro :{" "}
                    <strong className="text-stone-800">
                      {appelEnEdition.numero_appelant}
                    </strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModaleLocaliteOuverte(false)}
                className="text-stone-400 hover:text-stone-600 transition cursor-pointer"
              >
                <IconeFermer className="w-4 h-4" />
              </button>
            </div>

            {erreurModale && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <IconeAlerte className="w-4 h-4 shrink-0" />
                <span>{erreurModale}</span>
              </div>
            )}

            <form onSubmit={enregistrerLocalite} className="space-y-4 text-sm">
              {/* CASE CLIENT ANONYME */}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Prénom (optionnel)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Modou"
                    value={prenomSaisi}
                    onChange={e => setPrenomSaisi(e.target.value)}
                    className="w-full border border-stone-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Nom {anonymeSaisi ? "(optionnel si anonyme)" : "*"}
                  </label>
                  <input
                    type="text"
                    placeholder={anonymeSaisi ? "Anonyme" : "Ex: Ndiaye"}
                    value={nomSaisi}
                    onChange={e => setNomSaisi(e.target.value)}
                    required={!anonymeSaisi}
                    className="w-full border border-stone-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              {/* SÉLECTEUR HIÉRARCHIQUE DE LOCALITÉ */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Localité (Région &gt; Département &gt; Commune){" "}
                  <span className="text-red-600">*</span>
                </label>
                <SelecteurLocalite
                  valeurCommuneId={communeChoisie?.id}
                  nomCommuneInitiale={communeChoisie?.nom}
                  onChange={commune => setCommuneChoisie(commune)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Commentaire / Note d'enquête
                </label>
                <textarea
                  placeholder="Notes sur la localisation ou informations recueillies..."
                  value={commentaireSaisi}
                  onChange={e => setCommentaireSaisi(e.target.value)}
                  rows={2}
                  className="w-full border border-stone-300 rounded-lg px-3 py-1.5 text-xs bg-white"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-stone-100">
                <button
                  type="submit"
                  disabled={enregistrementEnCours}
                  className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-2.5 rounded-xl disabled:opacity-50 text-xs transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  {enregistrementEnCours ? (
                    <>
                      <IconeSpinner className="w-3.5 h-3.5" />
                      <span>Enregistrement...</span>
                    </>
                  ) : (
                    <>
                      <IconeValider className="w-3.5 h-3.5" />
                      <span>Enregistrer la localité</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setModaleLocaliteOuverte(false)}
                  className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-medium transition cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default HistoriqueAppels;

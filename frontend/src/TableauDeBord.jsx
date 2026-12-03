import { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from './config';
import CamembertAppels from './CamembertAppels';
import {
  IconePoint,
  IconeCafe,
  IconeTelephone,
  IconeIndisponible,
  IconeTelephoneEntrant,
  IconeTelephoneSortant,
  IconeValideCercle,
  IconeChronometre,
  IconeTableauDeBord,
  IconeUtilisateurs,
  IconeFlamme,
  IconeSpinner,
  IconeTicket,
} from './Icones';

function TableauDeBord({ token, utilisateur }) {
  const [kpis, setKpis] = useState(null);
  const [periode, setPeriode] = useState('tout');
  const [agentSelectionne, setAgentSelectionne] = useState('');
  const [listeAgents, setListeAgents] = useState([]);
  const [chargement, setChargement] = useState(true);

  const estSuperviseur = utilisateur?.role === 'superviseur' || utilisateur?.role === 'admin';
  const estAdmin = utilisateur?.role === 'admin';

  // Charger la liste des agents pour le filtre superviseur
  useEffect(() => {
    if (!estSuperviseur) return;
    const chargerAgents = async () => {
      try {
        const reponse = await axios.get(`${API_URL}/api/auth/agents-statuts`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setListeAgents((reponse.data.agents || []).filter((agent) => agent.role === 'agent'));
      } catch (err) {
        console.error('Erreur chargement agents pour dashboard :', err);
      }
    };
    chargerAgents();
  }, [estSuperviseur, token]);

  const chargerKpis = async () => {
    setChargement(true);
    try {
      const params = { periode };
      if (estSuperviseur && agentSelectionne) {
        params.user_id = agentSelectionne;
      }

      const reponse = await axios.get(`${API_URL}/api/dashboard/kpis`, {
        headers: { Authorization: `Bearer ${token}` },
        params,
      });
      setKpis(reponse.data.kpis);
    } catch (error) {
      console.error('Erreur chargement dashboard :', error);
    } finally {
      setChargement(false);
    }
  };

  useEffect(() => {
    chargerKpis();
    // Rafraîchissement périodique toutes les 15 secondes
    const intervalle = setInterval(chargerKpis, 15000);
    return () => clearInterval(intervalle);
  }, [periode, agentSelectionne]);

  const formaterDuree = (secondes) => {
    const s = parseInt(secondes, 10) || 0;
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min}m ${sec < 10 ? '0' : ''}${sec}s`;
  };

  const obtenirBadgeStatut = (statut) => {
    switch (statut) {
      case 'disponible':
        return (
          <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1">
            <IconePoint className="w-2 h-2 text-emerald-600" />
            <span>Disponible</span>
          </span>
        );
      case 'en_pause':
        return (
          <span className="bg-amber-100 text-amber-800 text-xs px-2.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1">
            <IconeCafe className="w-3 h-3 text-amber-600" />
            <span>En pause</span>
          </span>
        );
      case 'en_communication':
        return (
          <span className="bg-blue-100 text-blue-800 text-xs px-2.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1 animate-pulse">
            <IconeTelephone className="w-3 h-3 text-blue-600" />
            <span>En communication</span>
          </span>
        );
      default:
        return (
          <span className="bg-stone-100 text-stone-600 text-xs px-2.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1">
            <IconeIndisponible className="w-3 h-3 text-stone-400" />
            <span>Indisponible</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* EN-TÊTE ET FILTRES */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <IconeTableauDeBord className="w-5 h-5 text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-stone-800">
              {estAdmin ? 'Tableau de bord global' : estSuperviseur ? 'Tableau de bord Superviseur' : 'Mon tableau de bord'}
            </h2>
          </div>
          <p className="text-stone-500 text-sm mt-1">
            {estSuperviseur
              ? estAdmin ? 'Vue globale : activité de tous les téléopérateurs, hors données des campagnes.' : 'Indicateurs de performance globale et supervision d\'équipe en direct'
              : 'Vos indicateurs de performance personnels et suivi d\'activité'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* SÉLECTEUR D'AGENT (RÉSERVÉ AU SUPERVISEUR) */}
          {estSuperviseur && (
            <div className="bg-white border border-stone-200 rounded-xl p-1 shadow-sm">
              <select
                value={agentSelectionne}
                onChange={(e) => setAgentSelectionne(e.target.value)}
                className="text-xs px-3 py-1.5 rounded-lg font-medium text-stone-700 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="">Tous les téléopérateurs</option>
                {listeAgents.map((ag) => (
                  <option key={ag.id} value={ag.id}>
                    {ag.nom} (Ext. {ag.extension || '—'})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* SÉLECTEUR DE PÉRIODE */}
          <div className="flex items-center gap-1 bg-white border border-stone-200 p-1 rounded-xl shadow-sm text-xs">
            <button
              onClick={() => setPeriode('aujourdhui')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                periode === 'aujourdhui' ? 'bg-slate-900 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Aujourd'hui
            </button>
            <button
              onClick={() => setPeriode('semaine')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                periode === 'semaine' ? 'bg-slate-900 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              7 jours
            </button>
            <button
              onClick={() => setPeriode('mois')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                periode === 'mois' ? 'bg-slate-900 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              30 jours
            </button>
            <button
              onClick={() => setPeriode('tout')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                periode === 'tout' ? 'bg-slate-900 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Tout
            </button>
          </div>
        </div>
      </div>

      {chargement && !kpis ? (
        <div className="py-20 text-center text-stone-400 flex items-center justify-center gap-2">
          <IconeSpinner className="w-5 h-5 text-emerald-600" />
          <span>Chargement des indicateurs...</span>
        </div>
      ) : kpis ? (
        <>
          {/* LIGNE SUPÉRIEURE : CAMEMBERT SVG DES VOLUMES + CARTES KPIS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* COMPOSANT CAMEMBERT DES APPELS (OCCUPE 2 COLONNES) */}
            <div className="md:col-span-2">
              <CamembertAppels statsAppels={kpis.appels} />
            </div>

            {/* CARTE TAUX DE DÉCROCHÉ */}
            <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-stone-500 font-medium">Taux de décroché global</p>
                  <IconeValideCercle className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-3xl font-bold text-emerald-700 mt-2">
                  {kpis.appels.taux_decroche_pourcentage}%
                </p>
                <p className="text-xs text-stone-400 mt-1">
                  {kpis.appels.appels_decroches} décrochés sur {kpis.appels.total_appels}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                <span className="flex items-center gap-1 text-blue-600 font-medium">
                  <IconeTelephoneEntrant className="w-3.5 h-3.5" />
                  <span>{kpis.appels.appels_entrants} entrants</span>
                </span>
                <span className="flex items-center gap-1 text-emerald-600 font-medium">
                  <IconeTelephoneSortant className="w-3.5 h-3.5" />
                  <span>{kpis.appels.appels_sortants} sortants</span>
                </span>
              </div>
            </div>

            {/* CARTE DMT ET TICKETS */}
            <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-stone-500 font-medium">Durée moyenne (DMT)</p>
                  <IconeChronometre className="w-4 h-4 text-stone-400" />
                </div>
                <p className="text-3xl font-bold text-stone-800 mt-2">
                  {formaterDuree(kpis.appels.duree_moyenne_secondes)}
                </p>
                <p className="text-xs text-stone-400 mt-1">Temps moyen par appel</p>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-100">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-500 flex items-center gap-1">
                    <IconeTicket className="w-3.5 h-3.5 text-purple-600" />
                    <span>Demandes :</span>
                  </span>
                  <span className="font-bold text-stone-800">{kpis.demandes.total}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-amber-700 mt-0.5">
                  <span>En cours : {kpis.demandes.par_statut.en_cours || 0}</span>
                  <span>Ouvertes : {kpis.demandes.par_statut.ouverte || 0}</span>
                </div>
              </div>
            </div>
          </div>

          {/* GRILLE CENTRALE 2 COLONNES */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
            {/* COLONNE GAUCHE : ÉTAT DES DEMANDES & ÉVOLUTION TEMPORELLE */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-stone-800 flex items-center gap-2">
                  <IconeTicket className="w-4 h-4 text-purple-600" />
                  <span>État des demandes & tickets</span>
                </h3>
                <span className="text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full font-medium">
                  {kpis.demandes.total} au total
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-stone-50 rounded-lg p-3 border border-stone-100">
                  <p className="text-xs text-stone-500">Ouvertes</p>
                  <p className="text-xl font-bold text-stone-800 mt-1">{kpis.demandes.par_statut.ouverte}</p>
                </div>
                <div className="bg-blue-50 rounded-lg p-3 border border-blue-100">
                  <p className="text-xs text-blue-700">En cours</p>
                  <p className="text-xl font-bold text-blue-900 mt-1">{kpis.demandes.par_statut.en_cours}</p>
                </div>
                <div className="bg-emerald-50 rounded-lg p-3 border border-emerald-100">
                  <p className="text-xs text-emerald-700">Résolues / Clôturées</p>
                  <p className="text-xl font-bold text-emerald-900 mt-1">
                    {parseInt(kpis.demandes.par_statut.resolue || 0, 10) +
                      parseInt(kpis.demandes.par_statut.cloturee || 0, 10)}
                  </p>
                </div>
                <div className="bg-red-50 rounded-lg p-3 border border-red-100">
                  <div className="flex items-center gap-1 text-red-700 text-xs">
                    <IconeFlamme className="w-3.5 h-3.5" />
                    <span>Critique / Urgent</span>
                  </div>
                  <p className="text-xl font-bold text-red-900 mt-1">
                    {parseInt(kpis.demandes.par_priorite.critique || 0, 10) +
                      parseInt(kpis.demandes.par_priorite.urgent || 0, 10)}
                  </p>
                </div>
              </div>

              {/* ÉVOLUTION GRAPHIQUE JOURNALIÈRE */}
              <div className="pt-2">
                <p className="text-xs font-semibold text-stone-700 mb-2">Volume des 7 derniers jours :</p>
                <div className="flex items-end gap-2 h-28 pt-2">
                  {kpis.evolutionAppels && kpis.evolutionAppels.length > 0 ? (
                    kpis.evolutionAppels.map((j, idx) => {
                      const maxTotal = Math.max(...kpis.evolutionAppels.map((e) => e.total || 1));
                      const hauteur = Math.max(15, Math.round((j.total / maxTotal) * 100));
                      const dateCourt = new Date(j.date).toLocaleDateString('fr-FR', {
                        weekday: 'short',
                        day: 'numeric',
                      });

                      return (
                        <div key={idx} className="flex-1 flex flex-col items-center gap-1 group">
                          <span className="text-[10px] text-stone-400 opacity-0 group-hover:opacity-100 transition">
                            {j.total}
                          </span>
                          <div
                            style={{ height: `${hauteur}%` }}
                            className="w-full bg-emerald-600 hover:bg-emerald-700 rounded-t transition-all cursor-pointer"
                            title={`${j.total} appels le ${dateCourt}`}
                          ></div>
                          <span className="text-[10px] text-stone-500 truncate w-full text-center">
                            {dateCourt}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-stone-400 w-full text-center py-8">Aucune donnée récente</p>
                  )}
                </div>
              </div>
            </div>

            {/* COLONNE DROITE : SUPERVISION ÉQUIPE (SUPERVISEUR) OU MON ACTIVITÉ (AGENT) */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 flex flex-col justify-between">
              {estSuperviseur ? (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-stone-800 flex items-center gap-2">
                        <IconeUtilisateurs className="w-4 h-4 text-stone-500" />
                        <span>Supervision & Taux d'appels traités par téléopérateur</span>
                      </h3>
                    </div>

                    <div className="divide-y divide-stone-100 max-h-80 overflow-y-auto pr-1">
                      {kpis.activiteAgents && kpis.activiteAgents.filter((ag) => ag.role === 'agent').length > 0 ? (
                        kpis.activiteAgents.filter((ag) => ag.role === 'agent').map((ag) => {
                          const taux = ag.taux_traite_pourcentage || 0;
                          const couleurTaux =
                            taux >= 80 ? 'text-emerald-700 bg-emerald-50 border-emerald-200' :
                            taux >= 50 ? 'text-amber-700 bg-amber-50 border-amber-200' :
                            'text-rose-700 bg-rose-50 border-rose-200';

                          const couleurBarre =
                            taux >= 80 ? 'bg-emerald-500' :
                            taux >= 50 ? 'bg-amber-500' :
                            'bg-rose-500';

                          return (
                            /* COMPOSANT la liste des users qui un role agent */
                            <div key={ag.agent_id} className="py-3.5 space-y-2">
                              <div className="flex items-center justify-between">
                                <div>
                                  <p className="font-semibold text-stone-800 text-sm">{ag.agent_nom}</p>
                                  <p className="text-xs text-stone-400">
                                    Ext. {ag.extension || '—'} · Rôle : {ag.role === 'agent' ? 'Téléopérateur' : ag.role}
                                  </p>
                                </div>
                                <div className="text-right flex items-center gap-2">
                                  {obtenirBadgeStatut(ag.statut)}
                                  <span
                                    className={`text-xs font-bold px-2 py-0.5 rounded-md border font-mono ${couleurTaux}`}
                                    title="Taux de décroché du téléopérateur"
                                  >
                                    {taux}% traités
                                  </span>
                                </div>
                              </div>

                              {/* BARRE DE PROGRESSION DU TAUX D'APPELS TRAITÉS */}
                              <div className="space-y-1">
                                <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${couleurBarre}`}
                                    style={{ width: `${Math.min(100, Math.max(3, taux))}%` }}
                                  ></div>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-stone-400">
                                  <span>
                                    {ag.appels_decroches || 0} décrochés / {ag.total_appels || 0} appels
                                  </span>
                                  <span>DMT : {formaterDuree(ag.duree_moyenne_secondes)}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-stone-400 py-6 text-center">Aucun téléopérateur enregistré</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                    <span className="flex items-center gap-1">
                      <IconePoint className="w-2.5 h-2.5 text-emerald-500" />
                      <span>{kpis.activiteAgents.filter((a) => a.role === 'agent' && a.statut === 'disponible').length} disponible(s)</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <IconeTelephone className="w-3.5 h-3.5 text-blue-500" />
                      <span>{kpis.activiteAgents.filter((a) => a.role === 'agent' && a.statut === 'en_communication').length} en appel</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <IconeCafe className="w-3.5 h-3.5 text-amber-500" />
                      <span>{kpis.activiteAgents.filter((a) => a.role === 'agent' && a.statut === 'en_pause').length} en pause</span>
                    </span>
                  </div>
                </>
              ) : (
                /* VUE PERSONNELLE POUR UN SIMPLE AGENT */
                <div className="space-y-5">
                  <div>
                    <h3 className="font-semibold text-stone-800 mb-2 flex items-center gap-2">
                      <IconePoint className="w-4 h-4 text-emerald-600" />
                      <span>Mon activité et disponibilité</span>
                    </h3>
                    <p className="text-xs text-stone-500">
                      Vos métriques personnelles de prise en charge d'appels.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {/* TAUX DE DÉCROCHÉ PERSONNEL */}
                    <div className="bg-stone-50 p-4 rounded-xl border border-stone-200/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-stone-700">Mon taux de décroché</span>
                        <span className="text-base font-bold text-emerald-700 font-mono">
                          {kpis.appels.taux_decroche_pourcentage}%
                        </span>
                      </div>
                      <div className="w-full bg-stone-200 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(3, kpis.appels.taux_decroche_pourcentage))}%` }}
                        ></div>
                      </div>
                      <p className="text-[11px] text-stone-500">
                        {kpis.appels.appels_decroches || 0} appels traités sur {kpis.appels.total_appels || 0} reçus ou émis.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="bg-blue-50/70 border border-blue-100 p-3 rounded-xl">
                        <p className="text-blue-700 font-medium">Appels entrants</p>
                        <p className="text-xl font-bold text-blue-900 mt-1">{kpis.appels.appels_entrants || 0}</p>
                      </div>
                      <div className="bg-emerald-50/70 border border-emerald-100 p-3 rounded-xl">
                        <p className="text-emerald-700 font-medium">Appels sortants</p>
                        <p className="text-xl font-bold text-emerald-900 mt-1">{kpis.appels.appels_sortants || 0}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default TableauDeBord;

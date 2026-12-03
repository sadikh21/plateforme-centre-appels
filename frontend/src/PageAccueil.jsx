import { useState, useEffect } from "react";
import axios from "axios";
import { API_URL } from "./config";
import {
  IconeCasque,
  IconeCampagne,
  IconeTicket,
  IconeHistorique,
  IconeTableauDeBord,
  IconePoint,
  IconeMegaphone,
  IconeCible,
  IconeChevronDroit,
  IconeTelephone,
  IconeValideCercle,
} from "./Icones";

function PageAccueil({ utilisateur, token, onChoisirEspace }) {
  const [statsRapides, setStatsRapides] = useState(null);
  const [kpisCampagne, setKpisCampagne] = useState(null);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    const chargerDonneesAccueil = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [resClient, resCampagne] = await Promise.all([
          axios
            .get(`${API_URL}/api/calls/stats`, { headers })
            .catch(() => null),
          axios
            .get(`${API_URL}/api/campagnes/kpis`, { headers })
            .catch(() => null),
        ]);

        if (resClient) setStatsRapides(resClient.data.statistiques);
        if (resCampagne) setKpisCampagne(resCampagne.data.kpis);
      } catch (err) {
        console.error("Erreur chargement données accueil :", err);
      } finally {
        setChargement(false);
      }
    };
    chargerDonneesAccueil();
  }, [token]);

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fadeIn">
      {/* BANDEAU DE BIENVENUE */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-6 opacity-10 pointer-events-none">
          <IconeCasque className="w-96 h-96 text-white" />
        </div>
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full text-xs font-semibold border border-emerald-500/30 backdrop-blur-xs">
            <IconePoint className="w-3 h-3 text-emerald-400 animate-pulse" />
            <span>Plateforme Intelligente Click-to-Call</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Bonjour, {utilisateur?.nom || "Téléopérateur"} 👋
          </h2>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Bienvenue sur votre espace de travail. Choisissez ci-dessous le
            module dans lequel vous souhaitez intervenir aujourd'hui : la{" "}
            <strong>Page Client</strong> pour les appels d'assistance et fiches
            clients, ou la <strong>Page Campagne</strong> pour le suivi des
            appels de membreion et d'enquêtes.
          </p>

          {/* BADGES RAPIDES */}
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-300 font-mono">
            <span className="bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700">
              Extension :{" "}
              <strong className="text-emerald-400">
                {utilisateur?.extension || "Non attribuée"}
              </strong>
            </span>
            <span className="bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700 capitalize">
              Rôle :{" "}
              <strong className="text-emerald-400">
                {utilisateur?.role === "agent" ? "Téléopérateur" : utilisateur?.role || "Téléopérateur"}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* SÉLECTION DES DEUX PAGES / MODULES */}
      <div>
        <div className="mb-4">
          <h3 className="text-lg font-bold text-stone-800">
            Sélectionnez votre espace d'intervention
          </h3>
          <p className="text-xs text-stone-500">
            Vous pouvez basculer d'un espace à l'autre à tout moment depuis le
            menu supérieur.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* CARTE 1 : PAGE CLIENT */}
          <div
            onClick={() => onChoisirEspace("client")}
            className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl border-2 border-stone-100 hover:border-emerald-600 transition-all duration-300 flex flex-col justify-between cursor-pointer relative overflow-hidden"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <IconeCasque className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                  Appels Entrants & Fiches
                </span>
              </div>

              <div>
                <h4 className="text-xl font-bold text-stone-800 group-hover:text-emerald-700 transition-colors">
                  Page Client
                </h4>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  Accédez au poste de travail client, à la création de tickets,
                  à la recherche de fiches clients et à l'historique général des
                  appels entrants/sortants.
                </p>
              </div>

              {/* LISTE DES FONCTIONNALITÉS CLIENT */}
              <div className="space-y-2 pt-2 border-t border-stone-100 text-xs text-stone-600">
                <div className="flex items-center gap-2">
                  <IconeValideCercle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    <strong>Poste de travail Client :</strong> Décrochage Screen
                    Pop & composition libre
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <IconeTicket className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>
                    <strong>Tickets & Demandes :</strong> Gestion des demandes
                    d'assistance
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <IconeHistorique className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>
                    <strong>Historique Client :</strong> Journal d'appels &
                    localisation géographique
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <IconeTableauDeBord className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    <strong>Tableau de bord Client :</strong> KPI globaux & DMT
                  </span>
                </div>
              </div>
            </div>

            {/* MÉTRO/STATISTIQUE CLEF CLIENT */}
            <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between">
              <div className="text-xs text-stone-500">
                <span>Appels clients traités aujourd'hui : </span>
                <strong className="text-stone-800 font-mono text-sm">
                  {statsRapides?.appels_aujourdhui || 0}
                </strong>
              </div>
              <button
                type="button"
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 shadow-sm group-hover:translate-x-1"
              >
                <span>Accéder à la Page Client</span>
                <IconeChevronDroit className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CARTE 2 : PAGE CAMPAGNE */}
          <div
            onClick={() => onChoisirEspace("campagne")}
            className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl border-2 border-stone-100 hover:border-purple-600 transition-all duration-300 flex flex-col justify-between cursor-pointer relative overflow-hidden"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <IconeMegaphone className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold bg-purple-100 text-purple-800 px-3 py-1 rounded-full">
                  membreion & Enquêtes
                </span>
              </div>

              <div>
                <h4 className="text-xl font-bold text-stone-800 group-hover:text-purple-700 transition-colors">
                  Page Campagne
                </h4>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  Espace dédié à la conduite des campagnes d'appels sortants, au
                  traitement des files de membres et au suivi des qualifications
                  de campagne.
                </p>
              </div>

              {/* LISTE DES FONCTIONNALITÉS CAMPAGNE */}
              <div className="space-y-2 pt-2 border-t border-stone-100 text-xs text-stone-600">
                <div className="flex items-center gap-2">
                  <IconeCible className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>
                    <strong>Poste de travail Campagne :</strong> Traitement des
                    leads & scripts téléopérateur
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <IconeCampagne className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>
                    <strong>Qualifications dédiées :</strong> Intéressé, Pas
                    intéressé, Occupé, À rappeler
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <IconeHistorique className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>
                    <strong>Historique de Campagne :</strong> Récapitulatif
                    exclusif des appels de campagne
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <IconeTableauDeBord className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>
                    <strong>Tableau de bord Campagne :</strong> Progression &
                    taux d'intérêt par camembert
                  </span>
                </div>
              </div>
            </div>

            {/* MÉTRO/STATISTIQUE CLEF CAMPAGNE */}
            <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between">
              <div className="text-xs text-stone-500">
                <span>Leads traités : </span>
                <strong className="text-purple-800 font-mono text-sm">
                  {kpisCampagne?.total_traites || 0} /{" "}
                  {kpisCampagne?.total_leads || 0}
                </strong>
              </div>
              <button
                type="button"
                className="bg-purple-700 hover:bg-purple-800 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 shadow-sm group-hover:translate-x-1"
              >
                <span>Accéder à la Page Campagne</span>
                <IconeChevronDroit className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PageAccueil;

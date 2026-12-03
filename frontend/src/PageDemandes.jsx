import { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from './config';
import {
  IconeTicket,
  IconeRecherche,
  IconeRafraichir,
  IconeChevronGauche,
  IconeChevronDroit,
  IconeFlamme,
  IconeAlerte,
  IconePoint,
  IconeLocalisation,
  IconeSpinner,
  IconeEditer,
  IconeValider,
  IconeFermer,
} from './Icones';

function PageDemandes({ token, utilisateur }) {
  const [demandes, setDemandes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState('');
  const [statutFiltre, setStatutFiltre] = useState('');
  const [prioriteFiltre, setPrioriteFiltre] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Changement de statut en cours (pour afficher spinner sur la ligne)
  const [majStatutEnCours, setMajStatutEnCours] = useState(null);

  // Modale d'édition de commentaire
  const [demandeEnCommentaire, setDemandeEnCommentaire] = useState(null);
  const [nouveauCommentaire, setNouveauCommentaire] = useState('');
  const [sauvegardeCommentaire, setSauvegardeCommentaire] = useState(false);

  const chargerDemandes = async () => {
    setChargement(true);
    try {
      const reponse = await axios.get(`${API_URL}/api/demandes`, {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          q: recherche,
          statut: statutFiltre,
          priorite: prioriteFiltre,
          page,
          limite: 15,
        },
      });
      setDemandes(reponse.data.demandes || []);
      setPagination(reponse.data.pagination || { total: 0, totalPages: 1 });
    } catch (error) {
      console.error('Erreur chargement des demandes :', error);
    } finally {
      setChargement(false);
    }
  };

  useEffect(() => {
    chargerDemandes();
  }, [statutFiltre, prioriteFiltre, page]);

  const gererRechercheSoumission = (e) => {
    e.preventDefault();
    setPage(1);
    chargerDemandes();
  };

  const changerStatutDemande = async (demandeId, nouveauStatut) => {
    setMajStatutEnCours(demandeId);
    try {
      const reponse = await axios.patch(
        `${API_URL}/api/demandes/${demandeId}`,
        { statut: nouveauStatut },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Mise à jour immédiate de l'état local
      setDemandes((prev) =>
        prev.map((d) => (d.id === demandeId ? { ...d, statut: nouveauStatut } : d))
      );
      if (reponse.data.avertissementEmail) alert(reponse.data.avertissementEmail);
    } catch (error) {
      console.error('Erreur mise à jour statut demande :', error);
      alert(error.response?.data?.message || 'Erreur lors de la modification du statut');
    } finally {
      setMajStatutEnCours(null);
    }
  };

  const ouvrirModaleCommentaire = (demande) => {
    setDemandeEnCommentaire(demande);
    setNouveauCommentaire(demande.commentaire || '');
  };

  const enregistrerCommentaire = async (e) => {
    e.preventDefault();
    if (!demandeEnCommentaire) return;

    setSauvegardeCommentaire(true);
    try {
      await axios.patch(
        `${API_URL}/api/demandes/${demandeEnCommentaire.id}`,
        { commentaire: nouveauCommentaire.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setDemandes((prev) =>
        prev.map((d) =>
          d.id === demandeEnCommentaire.id ? { ...d, commentaire: nouveauCommentaire.trim() } : d
        )
      );
      setDemandeEnCommentaire(null);
    } catch (error) {
      console.error('Erreur sauvegarde commentaire :', error);
      alert('Erreur lors de la sauvegarde du commentaire');
    } finally {
      setSauvegardeCommentaire(false);
    }
  };

  const formaterDate = (dateIso) => {
    if (!dateIso) return '—';
    const d = new Date(dateIso);
    return d.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const rendreBadgePriorite = (priorite) => {
    switch (priorite) {
      case 'faible':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
            <IconePoint className="w-2 h-2 text-slate-400" />
            Faible
          </span>
        );
      case 'normal':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            <IconePoint className="w-2 h-2 text-blue-500" />
            Normal
          </span>
        );
      case 'urgent':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            <IconeAlerte className="w-3 h-3 text-amber-600" />
            Urgent
          </span>
        );
      case 'critique':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <IconeFlamme className="w-3 h-3 text-rose-600" />
            Critique
          </span>
        );
      default:
        return <span>{priorite}</span>;
    }
  };

  const afficherTelephoneClient = (demande) => {
    if (demande.client_anonyme) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-mono text-stone-500 italic">
          <span>Numéro masqué</span>
          <span className="bg-stone-200 text-stone-700 text-[10px] px-1.5 py-0.2 rounded font-sans font-medium not-italic">
            Anonyme
          </span>
        </span>
      );
    }
    return <span className="font-mono text-xs text-stone-500">{demande.client_telephone || '—'}</span>;
  };

  return (
    <div className="space-y-6">
      {/* EN-TÊTE DE LA PAGE */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center">
              <IconeTicket className="w-5 h-5" />
            </div>
            <h2 className="text-2xl font-bold text-stone-800">Tickets et demandes</h2>
          </div>
          <p className="text-stone-500 text-sm mt-1">
            {utilisateur?.role === 'superviseur'
              ? 'Supervision globale de l\'ensemble des tickets et demandes clients'
              : 'Gestion, suivi et modification du statut de vos demandes hors appel'}
          </p>
        </div>

        <button
          type="button"
          onClick={chargerDemandes}
          className="text-sm bg-white border border-stone-200 px-3.5 py-2 rounded-xl text-stone-700 hover:bg-stone-50 shadow-sm transition flex items-center gap-2 font-medium cursor-pointer"
        >
          <IconeRafraichir className="w-4 h-4 text-stone-600" />
          <span>Actualiser</span>
        </button>
      </div>

      {/* BARRE DE FILTRES ET RECHERCHE */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100 space-y-3">
        <form onSubmit={gererRechercheSoumission} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="col-span-1 sm:col-span-2 relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
              <IconeRecherche className="w-4 h-4" />
            </div>
            <input
              type="text"
              placeholder="Rechercher par mot-clé, client ou téléphone..."
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              className="w-full border border-stone-200 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-purple-600"
            />
          </div>

          <div>
            <select
              value={statutFiltre}
              onChange={(e) => {
                setStatutFiltre(e.target.value);
                setPage(1);
              }}
              className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">Tous les statuts</option>
              <option value="ouverte">Ouverte</option>
              <option value="en_cours">En cours</option>
              <option value="resolue">Terminé / Résolue</option>
              <option value="en_attente">En attente</option>
              <option value="cloturee">Clôturée</option>
            </select>
          </div>

          <div>
            <select
              value={prioriteFiltre}
              onChange={(e) => {
                setPrioriteFiltre(e.target.value);
                setPage(1);
              }}
              className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">Toutes priorités</option>
              <option value="critique">Critique</option>
              <option value="urgent">Urgent</option>
              <option value="normal">Normal</option>
              <option value="faible">Faible</option>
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

      {/* TABLEAU DES DEMANDES */}
      <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[650px]">
            <thead className="bg-stone-50 border-b border-stone-100 text-xs font-semibold text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Réf & Date</th>
                <th className="px-5 py-3.5">Client & Contact</th>
                <th className="px-5 py-3.5">Localité</th>
                <th className="px-5 py-3.5">Priorité</th>
                <th className="px-5 py-3.5">Description</th>
                <th className="px-5 py-3.5">Statut de la demande</th>
                <th className="px-5 py-3.5">Note d'enquête</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {chargement ? (
                <tr>
                  <td colSpan="7" className="px-5 py-12 text-center text-stone-400">
                    <div className="flex items-center justify-center gap-2">
                      <IconeSpinner className="w-5 h-5 text-purple-600" />
                      <span>Chargement des demandes...</span>
                    </div>
                  </td>
                </tr>
              ) : demandes.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-5 py-12 text-center text-stone-400">
                    Aucune demande trouvée avec ces critères.
                  </td>
                </tr>
              ) : (
                demandes.map((d) => (
                  <tr key={d.id} className="hover:bg-stone-50/75 transition-colors">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-bold text-stone-800 font-mono text-xs">{d.numero_ticket || `TCK-${new Date(d.date_creation).getFullYear()}-${String(d.id).padStart(6, '0')}`}</p>
                      <p className="text-[11px] text-stone-400">{formaterDate(d.date_creation)}</p>
                    </td>

                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-stone-800">
                        {d.client_prenom} {d.client_nom}
                      </p>
                      {afficherTelephoneClient(d)}
                    </td>

                    <td className="px-5 py-3.5 text-xs text-stone-600 whitespace-nowrap">
                      {d.commune_nom ? (
                        <span className="flex items-center gap-1">
                          <IconeLocalisation className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{d.commune_nom}</span>
                        </span>
                      ) : (
                        <span className="text-stone-400 italic">Non renseignée</span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {rendreBadgePriorite(d.priorite)}
                    </td>

                    <td className="px-5 py-3.5 max-w-xs">
                      <p className="text-xs text-stone-800 font-medium line-clamp-2" title={d.description}>
                        {d.description}
                      </p>
                    </td>

                    {/* SÉLECTEUR INTERACTIF DIRECT DE STATUT */}
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <select
                          value={d.statut}
                          disabled={majStatutEnCours === d.id}
                          onChange={(e) => changerStatutDemande(d.id, e.target.value)}
                          className="bg-stone-50 hover:bg-white text-xs font-semibold rounded-lg border border-stone-300 px-2.5 py-1.5 focus:outline-none focus:border-purple-600 cursor-pointer shadow-2xs transition disabled:opacity-50"
                        >
                          <option value="ouverte">Ouverte</option>
                          <option value="en_cours">En cours</option>
                          <option value="resolue">Terminé / Résolue</option>
                          <option value="en_attente">En attente</option>
                          <option value="cloturee">Clôturée</option>
                        </select>
                        {majStatutEnCours === d.id && (
                          <IconeSpinner className="w-3.5 h-3.5 text-purple-600 animate-spin" />
                        )}
                      </div>
                    </td>

                    {/* COMMENTAIRE D'ENQUÊTE & BOUTON D'ÉDITION */}
                    <td className="px-5 py-3.5 max-w-xs">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs text-stone-600 line-clamp-2" title={d.commentaire}>
                          {d.commentaire || <span className="text-stone-300 italic">Aucune note</span>}
                        </p>
                        <button
                          type="button"
                          onClick={() => ouvrirModaleCommentaire(d)}
                          className="p-1 text-stone-400 hover:text-purple-600 rounded transition shrink-0 cursor-pointer"
                          title="Modifier la note d'enquête"
                        >
                          <IconeEditer className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
              Page <strong className="text-stone-800">{pagination.page}</strong> sur{' '}
              <strong className="text-stone-800">{pagination.totalPages}</strong> ({pagination.total} demandes)
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 bg-white border border-stone-200 rounded-md font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition flex items-center gap-1 cursor-pointer"
              >
                <IconeChevronGauche className="w-3.5 h-3.5" />
                <span>Précédent</span>
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 bg-white border border-stone-200 rounded-md font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition flex items-center gap-1 cursor-pointer"
              >
                <span>Suivant</span>
                <IconeChevronDroit className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODALE DE MODIFICATION DU COMMENTAIRE */}
      {demandeEnCommentaire && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-fadeIn border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-bold text-stone-800 text-base">
                  Note d'enquête — Demande #D-{demandeEnCommentaire.id}
                </h3>
                <p className="text-xs text-stone-500">
                  Client : {demandeEnCommentaire.client_prenom} {demandeEnCommentaire.client_nom}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemandeEnCommentaire(null)}
                className="text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <IconeFermer className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={enregistrerCommentaire} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Commentaire ou suivi d'enquête
                </label>
                <textarea
                  rows={4}
                  value={nouveauCommentaire}
                  onChange={(e) => setNouveauCommentaire(e.target.value)}
                  placeholder="Notes détaillées sur le traitement de cette demande..."
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-purple-600"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-stone-100">
                <button
                  type="submit"
                  disabled={sauvegardeCommentaire}
                  className="flex-1 bg-purple-700 hover:bg-purple-800 text-white font-semibold py-2 rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {sauvegardeCommentaire ? (
                    <>
                      <IconeSpinner className="w-3.5 h-3.5" />
                      <span>Sauvegarde...</span>
                    </>
                  ) : (
                    <>
                      <IconeValider className="w-3.5 h-3.5" />
                      <span>Enregistrer la note</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDemandeEnCommentaire(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-medium transition cursor-pointer"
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

export default PageDemandes;


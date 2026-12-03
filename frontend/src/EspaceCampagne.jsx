import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { API_URL } from "./config";
import SelecteurLocalite from "./SelecteurLocalite";
import {
  IconeMegaphone,
  IconeCible,
  IconeHistorique,
  IconeTelephone,
  IconeSpinner,
  IconeLocalisation,
  IconePlus,
  IconeUtilisateur,
  IconeValideCercle,
  IconeTelephoneTransfert,
  IconePause,
  IconeLecture,
} from "./Icones";

function EspaceCampagne({
  token,
  utilisateur,
  statutAgent,
  onLancerAppel,
  appelCampagneActif,
  dureeAppelSecondes,
  appreciation,
  onDefinirAppreciation,
  dateRendezVous,
  onDefinirDateRendezVous,
  onModifierLocalite,
  onTerminerAppel,
  actionEnCours,
  appelEnAttente,
  onBasculerAttente,
  onOuvrirTransfert,
}) {
  const [campagnes, setCampagnes] = useState([]);
  const [campagneActive, setCampagneActive] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  // Contacts
  const [clients, setClients] = useState([]);
  const [historique, setHistorique] = useState([]);

  // Superviseur : Gestion
  const [agents, setAgents] = useState([]);
  const [superviseursDisponibles, setSuperviseursDisponibles] = useState([]);
  const [modaleCreation, setModaleCreation] = useState(false);
  const [campagneEnEdition, setCampagneEnEdition] = useState(null);
  const [modaleUpload, setModaleUpload] = useState(false);
  const [modeAjoutContact, setModeAjoutContact] = useState("import");
  const [formContacts, setFormContacts] = useState([{ nom: "", telephone: "", localite: null }]);
  const [enregistrementContacts, setEnregistrementContacts] = useState(false);
  const [modaleRepartition, setModaleRepartition] = useState(false);

  // Formulaires
  const [formCampagne, setFormCampagne] = useState({
    libelle: "",
    date_debut: "",
    date_fin: "",
    description: "",
    superviseur_id: "",
  });
  const [fichierExcel, setFichierExcel] = useState(null);
  const [agentsSelectionnes, setAgentsSelectionnes] = useState([]);
  const [clientsSelectionnes, setClientsSelectionnes] = useState([]);
  const [agentLotSelectionne, setAgentLotSelectionne] = useState("");
  const [modaleModificationMembres, setModaleModificationMembres] = useState(false);
  const [formModificationMembres, setFormModificationMembres] = useState({ nom: "", telephone: "", email: "", localite: null });
  const [modificationMembresEnCours, setModificationMembresEnCours] = useState(false);
  const [affectationLotEnCours, setAffectationLotEnCours] = useState(false);
  const [communeAppel, setCommuneAppel] = useState(null);
  const [enregistrementLocalite, setEnregistrementLocalite] = useState(false);
  const [commentaireAppel, setCommentaireAppel] = useState("");
  const [enregistrementCommentaire, setEnregistrementCommentaire] =
    useState(false);

  const estSuperviseur = utilisateur?.role !== "agent";
  const estAdmin = utilisateur?.role === "admin";
  const peutDirigerCampagne = utilisateur?.role === "superviseur" || estAdmin;
  const peutGererCampagnes = peutDirigerCampagne;
  const fileInputRef = useRef(null);

  useEffect(() => {
    chargerDonneesInitiales();
  }, []);

  useEffect(() => {
    if (campagneActive) {
      chargerDetailsCampagne(campagneActive.id);
    }
  }, [campagneActive]);

  // À la fin d'un appel, actualiser la file et l'historique de la campagne
  // sans faire quitter l'agent de son espace de travail.
  useEffect(() => {
    if (campagneActive && !appelCampagneActif) {
      chargerDetailsCampagne(campagneActive.id);
    }
  }, [appelCampagneActif]);

  useEffect(() => {
    setCommuneAppel(
      appelCampagneActif?.localite
        ? { id: null, nom: appelCampagneActif.localite }
        : null
    );
  }, [appelCampagneActif]);

  const enregistrerLocaliteAppel = async () => {
    if (!appelCampagneActif || !communeAppel?.id) return;
    setEnregistrementLocalite(true);
    try {
      await onModifierLocalite(appelCampagneActif.id, communeAppel);
      await chargerDetailsCampagne(campagneActive.id);
    } catch (err) {
      console.error(err);
      setErreur(
        err.response?.data?.message ||
          "Erreur lors de la mise à jour de la localité."
      );
    } finally {
      setEnregistrementLocalite(false);
    }
  };

  const config = { headers: { Authorization: `Bearer ${token}` } };

  const messageErreurCampagnes = err => {
    const details = `${err.response?.data?.erreur || ""} ${err.response?.data?.message || ""}`;
    if (/superviseur_id|campagne_clients.*email|Unknown column|unknown column/i.test(details)) {
      return "La base de données des campagnes n’est pas à jour. Appliquez la migration backend/migrations/migration_campagnes_superviseur_email_archive.sql puis redémarrez le backend.";
    }
    return err.response?.data?.message || "Erreur lors du chargement des données.";
  };

  const chargerDonneesInitiales = async () => {
    setChargement(true);
    try {
      const resCampagnes = await axios.get(`${API_URL}/api/campagnes`, config);
      const [resultatAgents, resultatSuperviseurs] = await Promise.allSettled([
        estSuperviseur
          ? axios.get(`${API_URL}/api/auth/agents-statuts`, config)
          : Promise.resolve({ data: { agents: [] } }),
        estAdmin
          ? axios.get(`${API_URL}/api/campagnes/superviseurs-disponibles`, config)
          : Promise.resolve({ data: { superviseurs: [] } }),
      ]);
      const resAgents = resultatAgents.status === "fulfilled" ? resultatAgents.value : { data: { agents: [] } };
      const resSuperviseurs = resultatSuperviseurs.status === "fulfilled" ? resultatSuperviseurs.value : { data: { superviseurs: [] } };
      if (resultatAgents.status === "rejected") console.error("Erreur de chargement des téléopérateurs :", resultatAgents.reason);
      if (resultatSuperviseurs.status === "rejected") console.error("Erreur de chargement des superviseurs disponibles :", resultatSuperviseurs.reason);
      const listeCampagnes = resCampagnes.data.campagnes || [];
      setCampagnes(listeCampagnes);
      if (campagneActive) {
        const campagneActualisee = listeCampagnes.find(
          campagne => String(campagne.id) === String(campagneActive.id)
        );
        if (campagneActualisee) setCampagneActive(campagneActualisee);
        else {
          setCampagneActive(null);
          localStorage.removeItem("campagneActiveId");
        }
      }
      const campagneMémorisée = localStorage.getItem("campagneActiveId");
      if (campagneMémorisée) {
        const campagneÀRestaurer = listeCampagnes.find(
          campagne => String(campagne.id) === campagneMémorisée
        );
        if (campagneÀRestaurer) setCampagneActive(campagneÀRestaurer);
        else localStorage.removeItem("campagneActiveId");
      }
      if (estSuperviseur) {
        setAgents(resAgents.data.agents.filter(a => a.role === "agent"));
      }
      setSuperviseursDisponibles(resSuperviseurs.data.superviseurs || []);
    } catch (err) {
      console.error(err);
      setErreur(messageErreurCampagnes(err));
    } finally {
      setChargement(false);
    }
  };

  const chargerDetailsCampagne = async idCampagne => {
    setChargement(true);
    try {
      const vue = estSuperviseur ? "superviseur" : "agent";
      const [resClients, resHisto, resAgents] = await Promise.all([
        axios.get(
          `${API_URL}/api/campagnes/${idCampagne}/clients?vue=${vue}`,
          config
        ),
        axios.get(`${API_URL}/api/campagnes/${idCampagne}/history`, config),
        estSuperviseur
          ? axios.get(
              `${API_URL}/api/auth/agents-statuts?campagne_id=${idCampagne}`,
              config
            )
          : Promise.resolve({ data: { agents: [] } }),
      ]);
      setClients(resClients.data.clients || []);
      setClientsSelectionnes([]);
      setHistorique(resHisto.data.historique || []);
      if (estSuperviseur)
        setAgents(
          (resAgents.data.agents || []).filter(a => a.role === "agent")
        );
    } catch (err) {
      console.error(err);
      setErreur("Erreur lors du chargement de la campagne.");
    } finally {
      setChargement(false);
    }
  };

  useEffect(() => {
    if (!campagneActive) return undefined;
    const actualiserApresSuppression = event => {
      if (String(event.detail?.campagneId) !== String(campagneActive.id)) return;
      chargerDetailsCampagne(campagneActive.id);
      chargerDonneesInitiales();
    };
    window.addEventListener("campagne_mise_a_jour", actualiserApresSuppression);
    return () => window.removeEventListener("campagne_mise_a_jour", actualiserApresSuppression);
  }, [campagneActive?.id]);

  // ACTIONS SUPERVISEUR
  const creerCampagne = async e => {
    e.preventDefault();
    try {
      if (campagneEnEdition) {
        await axios.put(
          `${API_URL}/api/campagnes/${campagneEnEdition.id}`,
          formCampagne,
          config
        );
      } else {
        await axios.post(`${API_URL}/api/campagnes`, {
          ...formCampagne,
          ...(estAdmin ? { superviseur_id: formCampagne.superviseur_id } : {}),
        }, config);
      }
      setModaleCreation(false);
      setCampagneEnEdition(null);
      setFormCampagne({
        libelle: "",
        date_debut: "",
        date_fin: "",
        description: "",
        superviseur_id: "",
      });
      chargerDonneesInitiales();
    } catch (err) {
      alert(err.response?.data?.message || "Erreur de création");
    }
  };

  const ouvrirEditionCampagne = campagne => {
    setCampagneEnEdition(campagne);
    setFormCampagne({
      libelle: campagne.libelle || "",
      date_debut: campagne.date_debut
        ? String(campagne.date_debut).slice(0, 10)
        : "",
      date_fin: campagne.date_fin ? String(campagne.date_fin).slice(0, 10) : "",
      description: campagne.description || "",
      superviseur_id: campagne.superviseur_id || "",
    });
    setModaleCreation(true);
  };

  const televerserExcel = async e => {
    e.preventDefault();
    if (!fichierExcel) return alert("Veuillez sélectionner un fichier.");
    const formData = new FormData();
    formData.append("fichier", fichierExcel);
    if (campagneActive) {
      formData.append("campagne_id", campagneActive.id);
    }

    try {
      await axios.post(`${API_URL}/api/campagnes/upload`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${token}`,
        },
      });
      setModaleUpload(false);
      setFichierExcel(null);
      if (campagneActive) chargerDetailsCampagne(campagneActive.id);
      chargerDonneesInitiales();
    } catch (err) {
      alert(err.response?.data?.message || "Erreur d'importation");
    }
  };

  const creerContactsManuellement = async e => {
    e.preventDefault();
    if (formContacts.some(contact => !contact.localite?.id)) {
      alert("Choisissez une commune pour chaque membre.");
      return;
    }
    setEnregistrementContacts(true);
    try {
      await axios.post(`${API_URL}/api/campagnes/contacts`, {
        contacts: formContacts.map(contact => ({ ...contact, localite_id: contact.localite?.id })),
        ...(campagneActive ? { campagne_id: campagneActive.id } : { libelle: formCampagne.libelle }),
      }, config);
      setFormContacts([{ nom: "", telephone: "", localite: null }]);
      setModaleUpload(false);
      if (campagneActive) await chargerDetailsCampagne(campagneActive.id);
      await chargerDonneesInitiales();
    } catch (err) {
      alert(err.response?.data?.message || "Erreur lors de la création des contacts");
    } finally {
      setEnregistrementContacts(false);
    }
  };

  const affecterAgent = async (clientId, agentId) => {
    try {
      await axios.patch(
        `${API_URL}/api/campagnes/clients/${clientId}/affecter`,
        { agent_id: agentId },
        config
      );
      chargerDetailsCampagne(campagneActive.id);
      chargerDonneesInitiales();
    } catch (err) {
      alert(err.response?.data?.message || "Erreur d'affectation");
    }
  };

  const basculerSelectionClient = clientId => {
    setClientsSelectionnes(selection =>
      selection.includes(clientId)
        ? selection.filter(id => id !== clientId)
        : [...selection, clientId]
    );
  };

  const basculerSelectionTous = clientsVisibles => {
    const ids = clientsVisibles.map(client => client.id);
    setClientsSelectionnes(selection =>
      ids.length > 0 && ids.every(id => selection.includes(id)) ? [] : ids
    );
  };

  const affecterLot = async () => {
    if (!agentLotSelectionne || clientsSelectionnes.length === 0) {
      alert("Sélectionnez au moins une personne et un téléopérateur.");
      return;
    }
    setAffectationLotEnCours(true);
    try {
      const reponse = await axios.post(
        `${API_URL}/api/campagnes/${campagneActive.id}/affecter-lot`,
        { client_ids: clientsSelectionnes, agent_id: agentLotSelectionne },
        config
      );
      setClientsSelectionnes([]);
      setAgentLotSelectionne("");
      alert(reponse.data.message);
      await chargerDetailsCampagne(campagneActive.id);
      await chargerDonneesInitiales();
    } catch (err) {
      alert(
        err.response?.data?.message || "Erreur lors de l'affectation du lot."
      );
    } finally {
      setAffectationLotEnCours(false);
    }
  };

  const modifierLot = async event => {
    event.preventDefault();
    setModificationMembresEnCours(true);
    try {
      const reponse = await axios.patch(
        `${API_URL}/api/campagnes/${campagneActive.id}/clients/lot`,
        {
          client_ids: clientsSelectionnes,
          nom: formModificationMembres.nom,
          telephone: formModificationMembres.telephone,
          email: formModificationMembres.email,
          localite_id: formModificationMembres.localite?.id || null,
        },
        config
      );
      alert(reponse.data.message);
      setClientsSelectionnes([]);
      setFormModificationMembres({ nom: "", telephone: "", email: "", localite: null });
      setModaleModificationMembres(false);
      await chargerDetailsCampagne(campagneActive.id);
    } catch (err) {
      alert(err.response?.data?.message || "Erreur lors de la modification des membres.");
    } finally {
      setModificationMembresEnCours(false);
    }
  };

  const supprimerLot = async () => {
    if (!clientsSelectionnes.length) return;
    if (!window.confirm(`Supprimer définitivement les ${clientsSelectionnes.length} membre(s) sélectionné(s) ?`)) return;
    try {
      const reponse = await axios.delete(
        `${API_URL}/api/campagnes/${campagneActive.id}/clients/lot`,
        { ...config, data: { client_ids: clientsSelectionnes } }
      );
      alert(reponse.data.message);
      setClientsSelectionnes([]);
      await chargerDetailsCampagne(campagneActive.id);
      await chargerDonneesInitiales();
    } catch (err) {
      alert(err.response?.data?.message || "Erreur lors de la suppression des membres.");
    }
  };

  const repartirAuto = async () => {
    if (agentsSelectionnes.length === 0)
      return alert("Sélectionnez au moins un téléopérateur.");
    try {
      const res = await axios.post(
        `${API_URL}/api/campagnes/${campagneActive.id}/repartir-auto`,
        { agentIds: agentsSelectionnes },
        config
      );
      alert(res.data.message);
      setModaleRepartition(false);
      chargerDetailsCampagne(campagneActive.id);
      chargerDonneesInitiales();
    } catch (err) {
      alert(err.response?.data?.message || "Erreur de répartition");
    }
  };

  const supprimerCampagne = async campagne => {
    if (
      !window.confirm(
        `Supprimer définitivement la campagne « ${campagne.libelle} » et tous ses membres ?`
      )
    )
      return;
    try {
      await axios.delete(`${API_URL}/api/campagnes/${campagne.id}`, config);
      setCampagneActive(null);
      localStorage.removeItem("campagneActiveId");
      await chargerDonneesInitiales();
    } catch (err) {
      setErreur(
        err.response?.data?.message || "Impossible de supprimer la campagne."
      );
    }
  };

  const archiverCampagne = async campagne => {
    if (!window.confirm(`Archiver la campagne « ${campagne.libelle} » ? Elle restera consultable dans les archives.`)) return;
    try {
      await axios.patch(`${API_URL}/api/campagnes/${campagne.id}/archiver`, {}, config);
      await chargerDonneesInitiales();
    } catch (err) {
      setErreur(err.response?.data?.message || "Impossible d’archiver la campagne.");
    }
  };

  const enregistrerCommentaireAppel = async () => {
    if (!appelCampagneActif) return;
    setEnregistrementCommentaire(true);
    try {
      await axios.patch(
        `${API_URL}/api/campagnes/clients/${appelCampagneActif.id}/commentaire`,
        { commentaire: commentaireAppel },
        config
      );
    } catch (err) {
      setErreur(
        err.response?.data?.message ||
          "Impossible d'enregistrer le commentaire."
      );
    } finally {
      setEnregistrementCommentaire(false);
    }
  };

  const toggleAgentSelection = agentId => {
    if (agentsSelectionnes.includes(agentId)) {
      setAgentsSelectionnes(agentsSelectionnes.filter(id => id !== agentId));
    } else {
      setAgentsSelectionnes([...agentsSelectionnes, agentId]);
    }
  };

  // RENDUS
  const renderStatutContact = client => {
    switch (client.statut) {
      case "a_appeler":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            À appeler
          </span>
        );
      case "occupe_reporte":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            Occupé (Reporté)
          </span>
        );
      case "rendez_vous":
        return (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200"
            title={client.date_rendezvous}
          >
            RDV{" "}
            {client.date_rendezvous
              ? new Date(client.date_rendezvous).toLocaleString("fr-FR", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : ""}
          </span>
        );
      case "traite":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            Traité
          </span>
        );
      default:
        return null;
    }
  };

  if (chargement && !campagneActive) {
    return (
      <div className="flex justify-center p-12">
        <IconeSpinner className="w-8 h-8 text-purple-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Même structure que le poste Client, limitée aux données de campagne. */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-stone-800 flex items-center gap-2">
            <IconeMegaphone className="w-6 h-6 text-purple-600" />
            Poste de travail Campagne
          </h2>
          <p className="text-stone-500 mb-1 text-sm mt-1">
            {campagneActive
              ? `${campagneActive.libelle} — traitement des membres de cette campagne.`
              : "Sélectionnez une campagne pour traiter uniquement ses membres."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {campagneActive && (
            <button
              onClick={() => {
                localStorage.removeItem("campagneActiveId");
                setCampagneActive(null);
              }}
              className="text-xs px-4 py-2 bg-stone-100 text-stone-600 font-semibold rounded-xl hover:bg-stone-200 transition"
            >
              ← Retour aux campagnes
            </button>
          )}
        {((peutDirigerCampagne || estAdmin) && !campagneActive) && (
            <>
              {peutDirigerCampagne && <button
                onClick={() => setModaleUpload(true)}
                className="text-xs px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold rounded-xl hover:bg-emerald-100 transition flex items-center gap-2"
              >
                <span> Import un fichier de campagne</span>
              </button>}
              <button
                onClick={() => setModaleCreation(true)}
                className="text-xs px-4 py-2 bg-purple-600 text-white font-semibold rounded-xl hover:bg-purple-700 transition flex items-center gap-2 shadow-sm"
              >
                <IconePlus className="w-4 h-4" />
                <span>Nouvelle Campagne</span>
              </button>
            </>
          )}
        </div>
      </div>

      {erreur && (
        <div className="p-4 bg-rose-50 text-rose-700 rounded-xl border border-rose-200 text-sm">
          {erreur}
        </div>
      )}

      {/* VUE PRINCIPALE : LISTE DES CAMPAGNES */}
      {!campagneActive && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campagnes.map(camp => (
            <div
              key={camp.id}
              onClick={() => {
                localStorage.setItem("campagneActiveId", String(camp.id));
                setCampagneActive(camp);
              }}
              className="bg-white rounded-2xl border-2 border-stone-100 hover:border-purple-300 shadow-sm hover:shadow-md transition cursor-pointer p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-stone-800 text-lg leading-tight">
                    {camp.libelle}
                  </h3>
                  <span
                    className={`text-[10px] px-2 py-1 rounded-full font-bold uppercase tracking-wider ${camp.statut === "active" ? "bg-emerald-100 text-emerald-700" : "bg-stone-100 text-stone-500"}`}
                  >
                    {camp.statut}
                  </span>
                </div>
                <p className="text-xs text-stone-500 line-clamp-2 min-h-[2.5rem] mb-4">
                  {camp.description || "Aucune description"}
                </p>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-stone-600">
                    <span>Progression</span>
                    <span className="font-bold">{camp.taux_progression}%</span>
                  </div>
                  <div className="w-full bg-stone-100 rounded-full h-2">
                    <div
                      className="bg-purple-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${camp.taux_progression}%` }}
                    ></div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-stone-50 flex items-center justify-between text-xs">
                <div className="flex gap-4">
                  <div className="flex flex-col">
                    <span className="text-stone-400 font-medium">
                      À appeler
                    </span>
                    <span className="font-bold text-stone-700">
                      {estSuperviseur
                        ? camp.total_a_appeler +
                          camp.total_occupes +
                          camp.total_rendezvous
                        : camp.mes_clients_a_appeler}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-stone-400 font-medium">Traités</span>
                    <span className="font-bold text-emerald-600">
                      {estSuperviseur
                        ? camp.total_traites
                        : camp.mes_clients_traites}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-purple-600 font-semibold bg-purple-50 px-3 py-1.5 rounded-lg">
                    Ouvrir →
                  </div>
                  {peutGererCampagnes && (
                    <>
                      <button
                        type="button"
                        onClick={event => {
                          event.stopPropagation();
                          ouvrirEditionCampagne(camp);
                        }}
                        className="text-stone-600 hover:text-stone-900 font-semibold px-2 py-1.5"
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={event => {
                          event.stopPropagation();
                          archiverCampagne(camp);
                        }}
                        className="text-amber-700 hover:text-amber-900 font-semibold px-2 py-1.5"
                      >
                        Archiver
                      </button>
                      <button
                        type="button"
                        onClick={event => {
                          event.stopPropagation();
                          supprimerCampagne(camp);
                        }}
                        className="text-rose-700 hover:text-rose-900 font-semibold px-2 py-1.5"
                      >
                        Supprimer
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
          {campagnes.length === 0 && (
            <div className="col-span-full py-12 text-center text-stone-400 bg-white rounded-2xl border border-stone-100 border-dashed">
              Aucune campagne disponible.
            </div>
          )}
        </div>
      )}

      {/* VUE DÉTAILLÉE : CAMPAGNE SÉLECTIONNÉE */}
      {campagneActive && (
        <div className="space-y-6 animate-fadeIn">
          {appelCampagneActif && (
            <section className="bg-purple-700 text-white rounded-2xl p-5 shadow-sm border border-purple-800">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-purple-200">
                    Screen pop · appel de campagne en cours
                  </p>
                  <h3 className="text-lg font-bold mt-1">
                    {appelCampagneActif.nom}
                  </h3>
                  <p className="text-sm text-purple-100">
                    {appelCampagneActif.telephone} ·{" "}
                    {Math.floor((dureeAppelSecondes || 0) / 60)
                      .toString()
                      .padStart(2, "0")}
                    :
                    {((dureeAppelSecondes || 0) % 60)
                      .toString()
                      .padStart(2, "0")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onBasculerAttente}
                    disabled={actionEnCours}
                    className="text-xs font-semibold px-3 py-2 rounded-lg bg-white text-purple-800 hover:bg-purple-100 disabled:opacity-50 flex items-center gap-1"
                  >
                    {appelEnAttente ? (
                      <IconeLecture className="w-3.5 h-3.5" />
                    ) : (
                      <IconePause className="w-3.5 h-3.5" />
                    )}
                    {appelEnAttente ? "Reprendre" : "Mettre en pause"}
                  </button>
                  <button
                    type="button"
                    onClick={onOuvrirTransfert}
                    disabled={actionEnCours}
                    className="text-xs font-semibold px-3 py-2 rounded-lg bg-white text-purple-800 hover:bg-purple-100 disabled:opacity-50 flex items-center gap-1"
                  >
                    <IconeTelephoneTransfert className="w-3.5 h-3.5" />
                    Transférer
                  </button>
                  <button
                    type="button"
                    onClick={() => onTerminerAppel("occupe")}
                    disabled={actionEnCours}
                    className="text-xs font-semibold px-3 py-2 rounded-lg bg-amber-400 text-amber-950 hover:bg-amber-300 disabled:opacity-50"
                  >
                    Occupé
                  </button>
                  <button
                    type="button"
                    onClick={() => appreciation && onTerminerAppel()}
                    disabled={
                      !appreciation ||
                      (appreciation === "rendez_vous" && !dateRendezVous) ||
                      actionEnCours
                    }
                    className="text-xs font-semibold px-3 py-2 rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50"
                  >
                    Raccrocher
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-col sm:flex-row sm:items-end gap-2 rounded-xl bg-purple-800/40 p-3">
                <label className="flex-1 text-xs font-semibold text-purple-100">
                  Localité du membre
                  <div className="mt-1.5 text-stone-800">
                    <SelecteurLocalite
                      valeurCommuneId={communeAppel?.id}
                      nomCommuneInitiale={communeAppel?.nom || ""}
                      onChange={setCommuneAppel}
                    />
                  </div>
                </label>
                <button
                  type="button"
                  onClick={enregistrerLocaliteAppel}
                  disabled={!communeAppel?.id || enregistrementLocalite}
                  className="text-xs font-semibold px-3 py-2 rounded-lg bg-white text-purple-800 hover:bg-purple-100 disabled:opacity-50"
                >
                  {enregistrementLocalite
                    ? "Enregistrement…"
                    : "Enregistrer la localité"}
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  ["collabore", "Collaboré"],
                  ["non_collabore", "Non collaboré"],
                  ["rendez_vous", "Rendez-vous"],
                ].map(([valeur, libelle]) => (
                  <button
                    key={valeur}
                    type="button"
                    onClick={() => onDefinirAppreciation(valeur)}
                    className={`text-xs font-semibold px-3 py-2 rounded-lg border transition ${
                      appreciation === valeur
                        ? "bg-white text-purple-800 border-white"
                        : "bg-purple-800/40 text-white border-purple-300 hover:bg-purple-800"
                    }`}
                  >
                    {libelle}
                  </button>
                ))}
              </div>
              <div className="mt-4 rounded-xl bg-purple-800/40 p-3">
                <label className="block text-xs font-semibold text-purple-100">
                  Commentaire d'appel
                  <textarea
                    value={commentaireAppel}
                    onChange={e => setCommentaireAppel(e.target.value)}
                    rows={2}
                    placeholder="Ajouter une note au dossier de campagne..."
                    className="mt-1.5 w-full rounded-lg border border-purple-300 bg-white px-3 py-2 text-xs text-stone-800"
                  />
                </label>
                <button
                  type="button"
                  onClick={enregistrerCommentaireAppel}
                  disabled={enregistrementCommentaire}
                  className="mt-2 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white text-purple-800 hover:bg-purple-100 disabled:opacity-50"
                >
                  {enregistrementCommentaire
                    ? "Enregistrement…"
                    : "Enregistrer le commentaire"}
                </button>
              </div>
              {appreciation === "rendez_vous" && (
                <label className="mt-3 block max-w-xs text-xs font-semibold text-purple-100">
                  Date et heure du rappel
                  <input
                    type="datetime-local"
                    value={dateRendezVous}
                    onChange={event =>
                      onDefinirDateRendezVous(event.target.value)
                    }
                    required
                    className="mt-1.5 block w-full rounded-lg border border-purple-300 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-purple-100"
                  />
                </label>
              )}
            </section>
          )}

          {/* STATS CAMPAGNE ACTUELLE */}
          {campagneActive.cree_par_nom && (
            <div className="flex justify-end -mb-2">
              <p className="text-xs text-stone-600 bg-white border border-stone-100 rounded-lg px-3 py-2">
                Superviseur de la campagne : <strong className="text-stone-800">{campagneActive.cree_par_nom}</strong>
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-stone-100 shadow-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <IconeCible className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-stone-500 font-medium">membres</p>
                <p className="text-xl font-bold text-stone-800">
                  {campagneActive.total_clients}
                </p>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-stone-100 shadow-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <IconeTelephone className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-stone-500 font-medium">
                  À Appeler (Nouveaux)
                </p>
                <p className="text-xl font-bold text-stone-800">
                  {campagneActive.total_a_appeler}
                </p>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-stone-100 shadow-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <IconeValideCercle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-stone-500 font-medium">Traités</p>
                <p className="text-xl font-bold text-stone-800">
                  {campagneActive.total_traites}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* COLONNE PRINCIPALE : FILE D'ATTENTE OU AFFECTATION */}
            <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-stone-100 flex flex-col">
              <div className="p-5 border-b border-stone-100 flex items-center justify-between">
                <h3 className="font-bold text-stone-800 flex items-center gap-2">
                  <IconeUtilisateur className="w-5 h-5 text-purple-500" />
                  {estSuperviseur
                    ? "Personnes de la campagne"
                    : "liste des membres"}
                </h3>
                {peutDirigerCampagne && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => setModaleUpload(true)}
                      className="text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-1.5 rounded-lg transition"
                    >
                      + Ajouter des membres
                    </button>
                    <button
                      onClick={() => setModaleRepartition(true)}
                      className="text-[11px] font-semibold bg-purple-100 hover:bg-purple-200 text-purple-700 px-3 py-1.5 rounded-lg transition"
                    >
                      Répartition Auto
                    </button>
                  </div>
                )}
              </div>

              {peutDirigerCampagne &&
                (() => {
                  const clientsVisibles = clients.filter(
                    client => client.statut !== "traite"
                  );
                  const tousSelectionnes =
                    clientsVisibles.length > 0 &&
                    clientsVisibles.every(client =>
                      clientsSelectionnes.includes(client.id)
                    );
                  return (
                    <div className="px-5 py-3 bg-purple-50 border-b border-purple-100 flex flex-col sm:flex-row sm:items-center gap-3">
                      <label className="flex items-center gap-2 text-xs font-semibold text-purple-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={tousSelectionnes}
                          onChange={() =>
                            basculerSelectionTous(clientsVisibles)
                          }
                          className="accent-purple-700"
                        />
                        Tout sélectionner ({clientsVisibles.length})
                      </label>
                      <span className="text-xs text-purple-700">
                        {clientsSelectionnes.length} personne(s) sélectionnée(s)
                      </span>
                      <div className="sm:ml-auto flex items-center gap-2">
                        <button
                          type="button"
                          onClick={supprimerLot}
                          disabled={clientsSelectionnes.length === 0}
                          className="text-xs font-semibold bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 disabled:opacity-50 px-3 py-2 rounded-lg"
                        >
                          Supprimer
                        </button>
                        <select
                          value={agentLotSelectionne}
                          onChange={event =>
                            setAgentLotSelectionne(event.target.value)
                          }
                          className="text-xs bg-white border border-purple-200 rounded-lg px-2.5 py-2 text-stone-700"
                        >
                          <option value="">Affecter à un téléopérateur…</option>
                          {agents.map(agent => (
                            <option key={agent.id} value={agent.id}>
                              {agent.nom}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={affecterLot}
                          disabled={
                            affectationLotEnCours ||
                            clientsSelectionnes.length === 0 ||
                            !agentLotSelectionne
                          }
                          className="text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 disabled:opacity-50 px-3 py-2 rounded-lg"
                        >
                          {affectationLotEnCours ? "Affectation…" : "affecter "}
                        </button>
                      </div>
                    </div>
                  );
                })()}

              <div className="p-0 overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-stone-50/50 text-stone-500 text-xs font-semibold">
                    <tr>
                      {peutDirigerCampagne && (
                        <th className="px-3 py-3">
                          <span className="sr-only">Sélection</span>
                        </th>
                      )}
                      <th className="px-5 py-3">id</th>
                      <th className="px-5 py-3">Prénom et Nom</th>
                      <th className="px-5 py-3">Localité</th>
                      <th className="px-5 py-3">Statut</th>
                      {peutDirigerCampagne && <th className="px-5 py-3">Téléopérateur</th>}
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {clients
                      // Un contact clôturé quitte la file d'appels et se retrouve dans l'historique.
                      .filter(c => c.statut !== "traite")
                      .map((c, i) => (
                        <tr key={c.id} className="hover:bg-stone-50 transition">
                          {peutDirigerCampagne && (
                            <td className="px-3 py-3">
                              <input
                                type="checkbox"
                                checked={clientsSelectionnes.includes(c.id)}
                                onChange={() => basculerSelectionClient(c.id)}
                                className="accent-purple-700 cursor-pointer"
                                aria-label={`Sélectionner ${c.nom}`}
                              />
                            </td>
                          )}
                          <td className="px-5 py-3 text-stone-400 font-mono text-xs">
                            #{i + 1}
                          </td>
                          <td className="px-5 py-3">
                            <div className="font-medium text-stone-800">
                              {c.nom}
                            </div>
                            <div className="text-xs text-stone-500">
                              {c.telephone}
                            </div>
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-1 text-xs text-stone-600">
                              <IconeLocalisation className="w-3 h-3 text-stone-400" />
                              {c.localite || "-"}
                            </div>
                          </td>
                          <td className="px-5 py-3">
                            {renderStatutContact(c)}
                          </td>
                          {peutDirigerCampagne && (
                            <td className="px-5 py-3">
                              <select
                                value={c.agent_id || ""}
                                onChange={e =>
                                  affecterAgent(c.id, e.target.value)
                                }
                                className="text-xs bg-stone-50 border border-stone-200 rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-purple-500"
                              >
                                <option value="">-- Non affecté --</option>
                                {agents.map(a => (
                                  <option key={a.id} value={a.id}>
                                    {a.nom}
                                  </option>
                                ))}
                              </select>
                            </td>
                          )}
                          <td className="px-5 py-3 text-right">
                            {peutDirigerCampagne && c.statut !== "traite" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setClientsSelectionnes([c.id]);
                                  setFormModificationMembres({ nom: "", telephone: "", email: "", localite: null });
                                  setModaleModificationMembres(true);
                                }}
                                className="text-xs font-semibold text-purple-700 hover:text-purple-900 px-2 py-2"
                              >
                                Modifier
                              </button>
                            )}
                            {c.statut !== "traite" && (
                              <button
                                onClick={() => onLancerAppel({ ...c, campagne_libelle: campagneActive.libelle })}
                                disabled={
                                  statutAgent === "en_communication" ||
                                  (!estSuperviseur &&
                                    c.agent_id !== utilisateur.id)
                                }
                                className="text-xs bg-emerald-100 text-emerald-700 hover:bg-emerald-200 hover:text-emerald-800 font-semibold px-4 py-2 rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center gap-2 ml-auto"
                              >
                                <IconeTelephone className="w-3.5 h-3.5" />
                                Appeler
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    {clients.filter(client => client.statut !== "traite")
                      .length === 0 && (
                      <tr>
                        <td
                          colSpan={peutDirigerCampagne ? 7 : 5}
                          className="px-5 py-12 text-center text-stone-500"
                        >
                          Aucun membre à appeler : les contacts clôturés sont
                          disponibles dans l'historique.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Colonne secondaire : informations et historique de la campagne active. */}
            <div className="space-y-4">
              <div className="bg-white rounded-2xl shadow-sm border border-stone-100 p-5">
                <h3 className="font-bold text-stone-800 flex items-center gap-2">
                  <IconeMegaphone className="w-5 h-5 text-purple-500" />{" "}
                  Informations campagne
                </h3>
                <p className="text-sm text-stone-600 mt-3 leading-relaxed">
                  {campagneActive.description ||
                    "Aucune description renseignée."}
                </p>
                <div className="mt-4 pt-3 border-t border-stone-100 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-stone-400">Début</p>
                    <p className="font-semibold text-stone-700 mt-1">
                      {campagneActive.date_debut
                        ? new Date(
                            campagneActive.date_debut
                          ).toLocaleDateString("fr-FR")
                        : "Non définie"}
                    </p>
                  </div>
                  <div>
                    <p className="text-stone-400">Fin</p>
                    <p className="font-semibold text-stone-700 mt-1">
                      {campagneActive.date_fin
                        ? new Date(campagneActive.date_fin).toLocaleDateString(
                            "fr-FR"
                          )
                        : "Non définie"}
                    </p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-stone-100 flex flex-col h-[360px]">
                <div className="p-5 border-b border-stone-100 flex items-center justify-between">
                  <h3 className="font-bold text-stone-800 flex items-center gap-2">
                    <IconeHistorique className="w-5 h-5 text-blue-500" />
                    Historique de la campagne
                  </h3>
                </div>
                <div className="p-4 overflow-y-auto flex-1 space-y-3">
                  {historique.map(h => (
                    <div
                      key={h.id}
                      className="p-3 bg-stone-50 border border-stone-100 rounded-xl"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-bold text-sm text-stone-800">
                          {h.membre_nom}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            h.call_log_statut === "collabore"
                              ? "bg-emerald-100 text-emerald-700"
                              : h.call_log_statut === "non_collabore"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-stone-200 text-stone-600"
                          }`}
                        >
                          {h.call_log_statut}
                        </span>
                      </div>
                      <div className="text-xs text-stone-500 flex items-center justify-between">
                        <span>{h.telephone}</span>
                        <span>Téléopérateur : {h.agent_nom || "-"}</span>
                      </div>
                    </div>
                  ))}
                  {historique.length === 0 && (
                    <p className="text-center text-stone-400 text-sm mt-8">
                      Aucun appel traité pour le moment.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALE : CRÉATION DE CAMPAGNE */}
      {modaleCreation && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-stone-800 mb-4">
              {campagneEnEdition ? "Modifier la campagne" : "Nouvelle Campagne"}
            </h3>
            <form onSubmit={creerCampagne} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Libellé *
                </label>
                <input
                  required
                  type="text"
                  value={formCampagne.libelle}
                  onChange={e =>
                    setFormCampagne({
                      ...formCampagne,
                      libelle: e.target.value,
                    })
                  }
                  className="w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                />
              </div>
              {estAdmin && !campagneEnEdition && (
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Superviseur responsable (facultatif)</label>
                  <select
                    value={formCampagne.superviseur_id}
                    onChange={e => setFormCampagne({ ...formCampagne, superviseur_id: e.target.value })}
                    className="w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500"
                  >
                    <option value="">L’administrateur dirigera cette campagne</option>
                    {superviseursDisponibles.map(superviseur => (
                      <option key={superviseur.id} value={superviseur.id}>{superviseur.nom} — {superviseur.email}</option>
                    ))}
                  </select>
                  {superviseursDisponibles.length === 0 && <p className="text-xs text-amber-700 mt-1">Aucun superviseur disponible : ils ont tous une campagne en cours.</p>}
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Date début
                  </label>
                  <input
                    type="date"
                    value={formCampagne.date_debut}
                    onChange={e =>
                      setFormCampagne({
                        ...formCampagne,
                        date_debut: e.target.value,
                      })
                    }
                    className="w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Date fin
                  </label>
                  <input
                    type="date"
                    value={formCampagne.date_fin}
                    onChange={e =>
                      setFormCampagne({
                        ...formCampagne,
                        date_fin: e.target.value,
                      })
                    }
                    className="w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Description
                </label>
                <textarea
                  rows="3"
                  value={formCampagne.description}
                  onChange={e =>
                    setFormCampagne({
                      ...formCampagne,
                      description: e.target.value,
                    })
                  }
                  className="w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                ></textarea>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    setModaleCreation(false);
                    setCampagneEnEdition(null);
                  }}
                  className="px-4 py-2 text-sm text-stone-600 font-semibold hover:bg-stone-100 rounded-xl transition"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-purple-600 text-white font-semibold rounded-xl hover:bg-purple-700 transition shadow-sm"
                >
                  {campagneEnEdition ? "Enregistrer" : "Créer la campagne"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE : UPLOAD EXCEL */}
      {modaleUpload && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className={`bg-white rounded-2xl shadow-xl ${modeAjoutContact === "manuel" ? "w-[96vw] max-w-[1600px] h-[92vh]" : "w-full max-w-md"} p-6`}>
            <h3 className="text-lg font-bold text-stone-800 mb-4">
              Contacts{" "}
              {campagneActive && `dans ${campagneActive.libelle}`}
            </h3>
            <div className="flex gap-2 mb-4">
              <button type="button" onClick={() => setModeAjoutContact("import")} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${modeAjoutContact === "import" ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-600"}`}>Importer un fichier</button>
              <button type="button" onClick={() => setModeAjoutContact("manuel")} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${modeAjoutContact === "manuel" ? "bg-purple-100 text-purple-800" : "bg-stone-100 text-stone-600"}`}>Créer des membres</button>
            </div>
            {modeAjoutContact === "manuel" ? (
              <form onSubmit={creerContactsManuellement} className="space-y-4">
                {!campagneActive && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Nom de la campagne</label>
                    <input required value={formCampagne.libelle} onChange={e => setFormCampagne({ ...formCampagne, libelle: e.target.value })} placeholder="Nom de la campagne" className="w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500" />
                  </div>
                )}
                <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-3 px-1 text-xs font-semibold text-stone-600">
                  <span>Nom *</span><span>Téléphone *</span><span>Localité *</span><span></span>
                </div>
                <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                  {formContacts.map((contact, index) => (
                    <div key={index} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-3 items-center">
                      {[["nom", "Nom"], ["telephone", "Téléphone"]].map(([champ, placeholder]) => (
                        <input key={champ} required aria-label={`${placeholder} du contact ${index + 1}`} placeholder={champ === "telephone" ? "9 chiffres" : placeholder} type={champ === "telephone" ? "tel" : "text"} inputMode={champ === "telephone" ? "numeric" : undefined} pattern={champ === "telephone" ? "[0-9]{9}" : undefined} maxLength={champ === "telephone" ? 9 : undefined} title={champ === "telephone" ? "Saisissez exactement 9 chiffres." : undefined} value={contact[champ]} onChange={e => setFormContacts(liste => liste.map((item, ligne) => ligne === index ? { ...item, [champ]: champ === "telephone" ? e.target.value.replace(/\D/g, "").slice(0, 9) : e.target.value } : item))} className="w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500" />
                      ))}
                      <SelecteurLocalite valeurCommuneId={contact.localite?.id} nomCommuneInitiale={contact.localite?.nom || ""} onChange={commune => setFormContacts(liste => liste.map((item, ligne) => ligne === index ? { ...item, localite: commune } : item))} />
                      <button type="button" aria-label={`Supprimer le contact ${index + 1}`} disabled={formContacts.length === 1} onClick={() => setFormContacts(liste => liste.filter((_, ligne) => ligne !== index))} className="px-3 py-2 text-stone-500 hover:text-rose-600 disabled:opacity-30">×</button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => setFormContacts(liste => [...liste, { nom: "", telephone: "", localite: null }])} className="text-sm font-semibold text-purple-700 hover:text-purple-900">+ Ajouter un membre</button>
                <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
                  <button type="button" onClick={() => setModaleUpload(false)} className="px-4 py-2 text-sm text-stone-600 font-semibold hover:bg-stone-100 rounded-xl">Annuler</button>
                  <button type="submit" disabled={enregistrementContacts} className="px-4 py-2 text-sm bg-purple-600 text-white font-semibold rounded-xl disabled:opacity-50">{enregistrementContacts ? "Enregistrement…" : `Créer ${formContacts.length} membre${formContacts.length > 1 ? "s" : ""}`}</button>
                </div>
              </form>
            ) : <>
            <p className="text-xs text-stone-500 mb-4">
              Le fichier Excel doit contenir au minimum les colonnes{" "}
              <strong>Nom</strong>, <strong>Téléphone</strong> et <strong>Localité</strong>.
            </p>
            <form onSubmit={televerserExcel} className="space-y-4">
              {!campagneActive && (
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Associer à une nouvelle campagne : Libellé
                  </label>
                  <input
                    type="text"
                    placeholder="(Laissez vide pour utiliser le nom du fichier)"
                    value={formCampagne.libelle}
                    onChange={e =>
                      setFormCampagne({
                        ...formCampagne,
                        libelle: e.target.value,
                      })
                    }
                    className="w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                  />
                </div>
              )}
              <div
                className="border-2 border-dashed border-stone-300 rounded-xl p-8 text-center hover:bg-stone-50 transition cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconePlus className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-stone-600">
                  {fichierExcel
                    ? fichierExcel.name
                    : "Cliquez pour sélectionner un fichier Excel (.xlsx) ou CSV (.csv)"}
                </p>
                <input
                  type="file"
                  accept=".xlsx, .csv"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={e => setFichierExcel(e.target.files[0])}
                />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    setModaleUpload(false);
                    setFichierExcel(null);
                  }}
                  className="px-4 py-2 text-sm text-stone-600 font-semibold hover:bg-stone-100 rounded-xl transition"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!fichierExcel}
                  className="px-4 py-2 text-sm bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <IconeMegaphone className="w-4 h-4" /> Démarrer l'import
                </button>
              </div>
            </form>
            </>}
          </div>
        </div>
      )}

      {modaleModificationMembres && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={modifierLot} className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 space-y-4">
            <div>
              <h3 className="text-lg font-bold text-stone-800">Modifier le membre sélectionné</h3>
              <p className="text-sm text-stone-500 mt-1">Renseignez uniquement les champs à remplacer.</p>
            </div>
            {[["nom", "Nom"], ["telephone", "Téléphone"], ["email", "E-mail"]].map(([champ, libelle]) => (
              <label key={champ} className="block text-xs font-semibold text-stone-600">
                {libelle}
                <input
                  type={champ === "telephone" ? "tel" : champ === "email" ? "email" : "text"}
                  pattern={champ === "telephone" ? "[0-9]{9}" : champ === "email" ? "[^\\s@]+@ansd\\.sn" : undefined}
                  inputMode={champ === "telephone" ? "numeric" : undefined}
                  maxLength={champ === "telephone" ? 9 : undefined}
                  title={champ === "telephone" ? "Saisissez exactement 9 chiffres." : undefined}
                  value={formModificationMembres[champ]}
                  onChange={event => setFormModificationMembres(form => ({ ...form, [champ]: champ === "telephone" ? event.target.value.replace(/\D/g, "").slice(0, 9) : event.target.value }))}
                  placeholder="Laisser vide pour ne pas modifier"
                  className="mt-1 w-full text-sm border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-purple-500"
                />
              </label>
            ))}
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Nouvelle localité (commune)</label>
              <p className="text-[11px] text-stone-500 mb-1">
                Localité actuelle : {clients.find(client => client.id === clientsSelectionnes[0])?.localite || "Non renseignée"}
              </p>
              <SelecteurLocalite
                valeurCommuneId={formModificationMembres.localite?.id || null}
                nomCommuneInitiale={formModificationMembres.localite?.nom || ""}
                onChange={commune => setFormModificationMembres(form => ({ ...form, localite: commune }))}
              />
              <p className="text-[11px] text-stone-500 mt-1">Laissez vide pour conserver la localité actuelle.</p>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
              <button type="button" onClick={() => setModaleModificationMembres(false)} className="px-4 py-2 text-sm text-stone-600 font-semibold hover:bg-stone-100 rounded-xl">Annuler</button>
              <button type="submit" disabled={modificationMembresEnCours || !(formModificationMembres.nom.trim() || formModificationMembres.telephone.trim() || formModificationMembres.email.trim() || formModificationMembres.localite?.id)} className="px-4 py-2 text-sm bg-purple-600 text-white font-semibold rounded-xl disabled:opacity-50">{modificationMembresEnCours ? "Modification…" : "Enregistrer"}</button>
            </div>
          </form>
        </div>
      )}

      {/* MODALE : RÉPARTITION AUTO */}
      {modaleRepartition && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-stone-800 mb-4">
              Répartition Automatique
            </h3>
            <p className="text-sm text-stone-600 mb-4">
              Sélectionnez les téléopérateurs parmi lesquels répartir équitablement les
              contacts non affectés de cette campagne.
            </p>
            <div className="space-y-2 max-h-64 overflow-y-auto mb-4 border border-stone-200 rounded-xl p-2">
              {agents.map(a => (
                <label
                  key={a.id}
                  className="flex items-center gap-3 p-2 hover:bg-stone-50 rounded-lg cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={agentsSelectionnes.includes(a.id)}
                    onChange={() => toggleAgentSelection(a.id)}
                    className="w-4 h-4 text-purple-600 rounded"
                  />
                  <span className="text-sm font-medium text-stone-700">
                    {a.nom}
                  </span>
                </label>
              ))}
              {agents.length === 0 && (
                <p className="text-xs text-stone-500 text-center py-4">
                  Aucun téléopérateur disponible.
                </p>
              )}
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setModaleRepartition(false)}
                className="px-4 py-2 text-sm text-stone-600 font-semibold hover:bg-stone-100 rounded-xl transition"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={repartirAuto}
                disabled={agentsSelectionnes.length === 0}
                className="px-4 py-2 text-sm bg-purple-600 text-white font-semibold rounded-xl hover:bg-purple-700 transition shadow-sm disabled:opacity-50"
              >
                Lancer la répartition
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default EspaceCampagne;

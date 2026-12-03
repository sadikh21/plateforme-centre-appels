import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import axios from "axios";
import { API_URL } from "./config";

import PageConnexion from "./PageConnexion";
import PageAccueil from "./PageAccueil";
import EspaceCampagne from "./EspaceCampagne";
import SelecteurLocalite from "./SelecteurLocalite";
import HistoriqueAppels from "./HistoriqueAppels";
import TableauDeBord from "./TableauDeBord";
import PageDemandes from "./PageDemandes";
import ClavierComposition from "./ClavierComposition";
import PageAdministration from "./PageAdministration";
import { ArchivesCampagne, HistoriqueCampagne, TableauDeBordCampagne } from "./PagesCampagne";
import {
  IconeTelephone,
  IconeTelephoneAppelant,
  IconeTelephoneEntrant,
  IconeTelephoneSortant,
  IconeTelephoneRaccrocher,
  IconeTelephoneTransfert,
  IconePause,
  IconeLecture,
  IconeChronometre,
  IconeCasque,
  IconeHistorique,
  IconeTableauDeBord,
  IconeDeconnexion,
  IconePlus,
  IconeEditer,
  IconeValider,
  IconeFermer,
  IconeLocalisation,
  IconePoint,
  IconeCafe,
  IconeIndisponible,
  IconeFlamme,
  IconeAlerte,
  IconeSpinner,
  IconeTicket,
  IconeClavier,
  IconeMenu,
  IconeAccueil,
  IconeCampagne,
  IconeErreurCercle,
  IconeBouclier,
} from "./Icones";

// Linkus Desktop doit être l'application associée au protocole téléphonique
// `tel:` sur le poste de l'agent.
const ouvrirLinkus = numero => {
  const numeroNormalise = String(numero || "").trim().replace(/[\s().-]/g, "");
  if (!/^\+?\d{6,15}$/.test(numeroNormalise)) {
    throw new Error("Le numéro de téléphone n'est pas valide.");
  }
  window.location.href = `tel:${numeroNormalise}`;
};

let socket = null;

/**
 * Poste de travail de l'agent.
 *
 * Ce composant coordonne l'authentification, les événements reçus en temps réel
 * et les actions de téléphonie. Les écrans secondaires restent isolés dans leurs
 * propres composants afin de garder cette vue centrée sur le déroulement d'un appel.
 */
function App() {
  // ─── 1. Session de l'agent et navigation ──────────────────────────────────
  const [utilisateur, setUtilisateur] = useState(null);
  const [token, setToken] = useState(false);
  const [sessionVerifiee, setSessionVerifiee] = useState(false);

  const [connecte, setConnecte] = useState(false);
  const [erreurTempsReel, setErreurTempsReel] = useState("");
  const [statutAgent, setStatutAgent] = useState("disponible");
  const [sidebarOuverte, setSidebarOuverte] = useState(true);
  const [espaceActif, setEspaceActif] = useState(() => {
    const sauvegarde = localStorage.getItem("espaceActif");
    return ["menu", "client", "campagne", "admin"].includes(sauvegarde) ? sauvegarde : "menu";
  });

  // ─── 2. État de l'appel en cours ───────────────────────────────────────────
  const [appelEntrant, setAppelEntrant] = useState(null);
  const [decroche, setDecroche] = useState(false);
  const [appelEnAttente, setAppelEnAttente] = useState(false);
  const [appelTelephoneTermine, setAppelTelephoneTermine] = useState(false);
  const [callLogIdActif, setCallLogIdActif] = useState(null);
  const [previsualisationAppelSortant, setPrevisualisationAppelSortant] = useState(null);
  const [previsualisationCampagne, setPrevisualisationCampagne] = useState(null);
  const [actionEnCours, setActionEnCours] = useState(false);
  const [dureeAppelSecondes, setDureeAppelSecondes] = useState(0);
  const [appreciation, setAppreciation] = useState(null); // 'collabore' | 'non_collabore' | null
  const [contactCampagneActif, setContactCampagneActif] = useState(null);
  const [dateRendezVous, setDateRendezVous] = useState("");

  // ─── 3. Alerte d'appel manqué ──────────────────────────────────────────────
  const [decompteSonnerieSecondes, setDecompteSonnerieSecondes] = useState(30);
  const [alerteAppelManque, setAlerteAppelManque] = useState(false);

  // ─── 4. Transfert d'appel ──────────────────────────────────────────────────
  const [modaleTransfert, setModaleTransfert] = useState(false);
  const [extensionCibleTransfert, setExtensionCibleTransfert] = useState("");
  const [typeTransfert, setTypeTransfert] = useState("froid");
  const [contexteTransfert, setContexteTransfert] = useState("");

  // ─── 5. Fiche client et demandes associées ─────────────────────────────────
  const [formulaire, setFormulaire] = useState({
    prenom: "",
    nom: "",
    email: "",
    commune_id: null,
    commune_nom: "",
    anonyme: false,
  });
  const [enregistrement, setEnregistrement] = useState(false);
  const [afficherFormDemande, setAfficherFormDemande] = useState(false);
  const [nouvelleDemande, setNouvelleDemande] = useState({
    description: "",
    priorite: "normal",
  });
  const [envoiDemande, setEnvoiDemande] = useState(false);

  const [listeClients, setListeClients] = useState([]);
  const [chargementListe, setChargementListe] = useState(true);
  const [appelIdEnCours, setAppelIdEnCours] = useState(null);
  const [typeAppel, setTypeAppel] = useState(null); // 'entrant' ou 'sortant'
  const [editionFiche, setEditionFiche] = useState(false);
  const [ficheEdition, setFicheEdition] = useState({
    commune_id: null,
    commune_nom: "",
    commentaire: "",
    email: "",
    anonyme: false,
  });
  const [enregistrementFiche, setEnregistrementFiche] = useState(false);

  // ─── 6. Appels sortants et commentaires ────────────────────────────────────
  // Onglet : « clients » (liste) ou « clavier » (numérotation libre).
  const [ongletAppelSortant, setOngletAppelSortant] = useState("clients");

  const [commentairesEdition, setCommentairesEdition] = useState({});
  const [enregistrementCommentaire, setEnregistrementCommentaire] =
    useState(null);

  const [pageActive, setPageActive] = useState(() => {
    const sauvegarde = localStorage.getItem("pageActive");
    return ["poste", "demandes", "historique", "dashboard", "admin", "campagne", "campagne-dashboard", "campagne-historique", "campagne-archives"].includes(sauvegarde)
      ? sauvegarde
      : "poste";
  });
  const [modaleMotDePasse, setModaleMotDePasse] = useState(false);
  const [motDePasseActuel, setMotDePasseActuel] = useState("");
  const [nouveauMotDePasse, setNouveauMotDePasse] = useState("");

  useEffect(() => {
    // Les anciens JWT stockés dans localStorage ne sont plus utilisés.
    localStorage.removeItem("token");
    localStorage.removeItem("utilisateur");
    axios.get(`${API_URL}/api/auth/me`)
      .then(reponse => {
        setUtilisateur(reponse.data.utilisateur);
        setToken(true);
      })
      .catch(() => {
        setUtilisateur(null);
        setToken(false);
      })
      .finally(() => setSessionVerifiee(true));
  }, []);

  useEffect(() => {
    if (!utilisateur) return;
    const espaceValide = espaceActif !== "admin" || utilisateur.role === "admin";
    const nouvelEspace = espaceValide ? espaceActif : "menu";
    if (nouvelEspace !== espaceActif) setEspaceActif(nouvelEspace);
    if (pageActive === "admin" && utilisateur.role !== "admin") setPageActive("poste");
    localStorage.setItem("espaceActif", nouvelEspace);
    localStorage.setItem("pageActive", pageActive);
  }, [utilisateur, espaceActif, pageActive]);

  // ─── 7. Chargement des données et écoute des événements en temps réel ──────
  const chargerListeClients = async () => {
    setChargementListe(true);
    try {
      const reponse = await axios.get(`${API_URL}/api/clients`);
      setListeClients(reponse.data.clients || []);
    } catch (error) {
      console.error("Erreur chargement liste clients :", error);
    } finally {
      setChargementListe(false);
    }
  };

  useEffect(() => {
    if (!utilisateur) return;

    chargerListeClients();

    socket = io(API_URL || window.location.origin, { withCredentials: true });

    socket.on("connect", () => {
      socket.emit("enregistrer_extension", utilisateur.extension);
      setConnecte(true);
      setErreurTempsReel("");
    });

    socket.on("statut_actuel", d => {
      if (d.statut) setStatutAgent(d.statut);
    });

    socket.on("appel_entrant", donnees => {
      setAppelTelephoneTermine(false);
      setAppelEntrant(donnees);
      setDecroche(false);
      setAppelEnAttente(false);
      setDureeAppelSecondes(0);
      setDecompteSonnerieSecondes(30);
      setEditionFiche(false);
      setTypeAppel("entrant");
      setCallLogIdActif(donnees.call_log_id || null);
      setStatutAgent("en_communication");
      setFormulaire({
        prenom: "",
        nom: "",
        email: "",
        commune_id: null,
        commune_nom: "",
        anonyme: false,
      });
    });

    socket.on("appel_repondu", donnees => {
      if (donnees.call_log_id) setCallLogIdActif(donnees.call_log_id);
      setAppelTelephoneTermine(false);
      setDecroche(true);
      setStatutAgent("en_communication");
    });

    socket.on("appel_termine", donnees => {
      setAppelEntrant(actuel => {
        if (!actuel || Number(actuel.call_log_id) !== Number(donnees.call_log_id)) return actuel;
        setDureeAppelSecondes(Number(donnees.duree_secondes) || 0);
        setAppelTelephoneTermine(true);
        setStatutAgent("disponible");
        return actuel;
      });
    });
    setAppreciation(null);

    // L'appel a été automatiquement déclaré manqué (30s sans réponse)
    socket.on("appel_manque", donnees => {
      setAppelEntrant(actuel => {
        if (actuel && actuel.call_log_id === donnees.callLogId) {
          setAlerteAppelManque(true);
          setTimeout(() => setAlerteAppelManque(false), 6000);
          setCallLogIdActif(null);
          setDecroche(false);
          setAppelTelephoneTermine(false);
          return null;
        }
        return actuel;
      });
      setStatutAgent("disponible");
    });

    socket.on("changement_statut_agent", data => {
      if (data.extension === utilisateur.extension) {
        setStatutAgent(data.statut);
      }
    });

    socket.on("campagne_mise_a_jour", donnees => {
      window.dispatchEvent(new CustomEvent("campagne_mise_a_jour", { detail: donnees }));
    });

    socket.on("disconnect", raison => {
      setConnecte(false);
      if (raison && raison !== "io client disconnect") {
        setErreurTempsReel(`Connexion interrompue (${raison})`);
      }
    });
    socket.on("connect_error", error => {
      setConnecte(false);
      setErreurTempsReel(error.message || "Erreur inconnue");
      console.error("[SOCKET] Connexion temps réel refusée :", error.message);
    });

    return () => {
      socket.disconnect();
    };
  }, [utilisateur]);

  // Décompte de sonnerie en direct de 30 secondes pour appel manqué
  useEffect(() => {
    let intervalle = null;
    if (appelEntrant && !decroche && typeAppel !== "sortant") {
      setDecompteSonnerieSecondes(30);
      intervalle = setInterval(() => {
        setDecompteSonnerieSecondes(sec => {
          if (sec <= 1) {
            clearInterval(intervalle);
            return 0;
          }
          return sec - 1;
        });
      }, 1000);
    }
    return () => {
      if (intervalle) clearInterval(intervalle);
    };
  }, [appelEntrant, decroche, typeAppel]);

  // Chronomètre en direct de la durée d'appel décroché
  useEffect(() => {
    let intervalle = null;
    if (appelEntrant && decroche && !appelTelephoneTermine) {
      intervalle = setInterval(() => {
        setDureeAppelSecondes(sec => sec + 1);
      }, 1000);
    } else if (!appelEntrant || !decroche) {
      setDureeAppelSecondes(0);
    }
    return () => {
      if (intervalle) clearInterval(intervalle);
    };
  }, [appelEntrant, decroche, appelTelephoneTermine]);

  // ─── 8. Actions réalisées par l'agent ──────────────────────────────────────
  const formaterChrono = totalSecondes => {
    const minutes = Math.floor(totalSecondes / 60);
    const secondes = totalSecondes % 60;
    return `${minutes.toString().padStart(2, "0")}:${secondes.toString().padStart(2, "0")}`;
  };

  const changerStatut = async nouveauStatut => {
    try {
      await axios.patch(
        `${API_URL}/api/auth/statut`,
        { statut: nouveauStatut },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStatutAgent(nouveauStatut);
    } catch (error) {
      console.error("Erreur changement de statut :", error);
      alert(error.response?.data?.message || "Erreur changement de statut");
    }
  };

  const deconnexion = () => {
    axios.post(`${API_URL}/api/auth/logout`).catch(() => {});
    localStorage.removeItem("espaceActif");
    localStorage.removeItem("pageActive");
    setToken(null);
    setUtilisateur(null);
    if (socket) socket.disconnect();
  };

  const changerMotDePasse = async e => {
    e.preventDefault();
    try {
      const reponse = await axios.patch(
        `${API_URL}/api/auth/me/password`,
        { mot_de_passe_actuel: motDePasseActuel, nouveau_mot_de_passe: nouveauMotDePasse },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert(reponse.data.message);
      setModaleMotDePasse(false);
      setMotDePasseActuel("");
      setNouveauMotDePasse("");
      setToken(false);
      setUtilisateur(null);
      if (socket) socket.disconnect();
    } catch (error) {
      alert(error.response?.data?.message || "Impossible de modifier le mot de passe.");
    }
  };

  const gererChangement = e => {
    setFormulaire({ ...formulaire, [e.target.name]: e.target.value });
  };

  // Affiche "Numéro masqué" pour un client marqué anonyme, sinon le vrai numéro.
  const afficherTelephone = (client, numeroSecours) => {
    if (client && client.anonyme) {
      return (
        <span className="inline-flex items-center gap-1">
          <span className="italic">Numéro masqué</span>
          <span className="bg-stone-200 text-stone-700 text-[10px] px-1.5 py-0.2 rounded font-sans not-italic font-medium">
            Anonyme
          </span>
        </span>
      );
    }
    return client ? client.telephone : numeroSecours;
  };

  // Création de la fiche client pour un appel inconnu (entrant ou sortant libre)
  const creerClient = async e => {
    e.preventDefault();

    if (formulaire.anonyme && !formulaire.commune_id) {
      alert("La localité est obligatoire pour un client anonyme.");
      return;
    }

    setEnregistrement(true);
    try {
      const reponse = await axios.post(`${API_URL}/api/clients`, {
        nom: formulaire.nom,
        prenom: formulaire.prenom,
        telephone: appelEntrant.numeroAppelant,
        email: formulaire.email,
        commune_id: formulaire.commune_id,
        anonyme: formulaire.anonyme,
      });

      // Rattacher la fiche à l'appel en cours en base
      if (callLogIdActif) {
        await axios.patch(
          `${API_URL}/api/calls/${callLogIdActif}/localite`,
          {
            commune_id: formulaire.commune_id,
            nom: formulaire.nom,
            prenom: formulaire.prenom,
            anonyme: formulaire.anonyme,
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }

      setAppelEntrant({
        ...appelEntrant,
        client: { ...reponse.data.client, demandes: reponse.data.demandes || [] },
        demandes: [],
      });
      setFicheEdition({
        commune_id: reponse.data.client.commune_id || null,
        commune_nom: reponse.data.client.commune_nom || "",
        commentaire: reponse.data.client.commentaire || "",
        email: reponse.data.client.email || "",
        anonyme: !!reponse.data.client.anonyme,
      });
      chargerListeClients();
    } catch (error) {
      console.error("Erreur création client :", error);
      alert(
        error.response?.data?.message || "Erreur lors de la création du client"
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const creerDemande = async e => {
    e.preventDefault();
    setEnvoiDemande(true);
    try {
      const reponse = await axios.post(
        `${API_URL}/api/demandes`,
        {
          client_id: appelEntrant.client.id,
          call_log_id: callLogIdActif,
          description: nouvelleDemande.description,
          priorite: nouvelleDemande.priorite,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setAppelEntrant({
        ...appelEntrant,
        demandes: [reponse.data.demande, ...(appelEntrant.demandes || [])],
      });
      setNouvelleDemande({ description: "", priorite: "normal" });
      setAfficherFormDemande(false);
    } catch (error) {
      console.error("Erreur création demande :", error);
      alert("Erreur lors de la création de la demande");
    } finally {
      setEnvoiDemande(false);
    }
  };

  // Modification directe du statut d'une demande pendant l'appel (UC4 / Point 6)
  const changerStatutDemandeEnAppel = async (demandeId, nouveauStatut) => {
    try {
      const reponse = await axios.patch(
        `${API_URL}/api/demandes/${demandeId}`,
        { statut: nouveauStatut },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setAppelEntrant(prev => ({
        ...prev,
        demandes: (prev.demandes || []).map(d =>
          d.id === demandeId ? { ...d, statut: nouveauStatut } : d
        ),
      }));
      if (reponse.data.avertissementEmail) alert(reponse.data.avertissementEmail);
    } catch (error) {
      console.error("Erreur mise à jour statut demande :", error);
      alert("Erreur lors de la mise à jour du statut");
    }
  };

  const enregistrerCommentaire = async demandeId => {
    setEnregistrementCommentaire(demandeId);
    try {
      const nouveauCommentaire = commentairesEdition[demandeId];
      await axios.patch(
        `${API_URL}/api/demandes/${demandeId}`,
        { commentaire: nouveauCommentaire },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setAppelEntrant({
        ...appelEntrant,
        demandes: appelEntrant.demandes.map(d =>
          d.id === demandeId ? { ...d, commentaire: nouveauCommentaire } : d
        ),
      });
    } catch (error) {
      console.error("Erreur enregistrement commentaire :", error);
      alert("Erreur lors de la sauvegarde du commentaire");
    } finally {
      setEnregistrementCommentaire(null);
    }
  };

  // Appel sortant depuis la liste des clients enregistrés
  const appelerClientDepuisListe = async client => {
    setAppelIdEnCours(client.id);
    try {
      const reponse = await axios.post(
        `${API_URL}/api/calls/dial`,
        { numero: client.telephone, clientId: client.id },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setCallLogIdActif(reponse.data.callLogId || null);
      setAppelTelephoneTermine(false);
      setAppelEntrant({
        call_log_id: reponse.data.callLogId,
        numeroAppelant: client.telephone,
        client: client,
        demandes: client.demandes || [],
      });
      setDecroche(false);
      setAppelEnAttente(false);
      setDureeAppelSecondes(0);
      setEditionFiche(false);
      setTypeAppel("sortant");
      setStatutAgent("disponible");
      setFicheEdition({
        commune_id: client.commune_id || null,
        commune_nom: client.commune_nom || "",
        commentaire: client.commentaire || "",
        email: client.email || "",
        anonyme: !!client.anonyme,
      });
      ouvrirLinkus(reponse.data.numero || client.telephone);
    } catch (error) {
      console.error("Erreur appel sortant :", error);
      alert(error.response?.data?.message || "Erreur lors de l'appel");
    } finally {
      setAppelIdEnCours(null);
    }
  };

  // Appel sortant libre composé au clavier (Point 8)
  const executerAppelLibre = async (numeroAComposer, clientTrouve) => {
    setActionEnCours(true);
    try {
      const reponse = await axios.post(
        `${API_URL}/api/calls/dial`,
        {
          numero: numeroAComposer,
          clientId: clientTrouve ? clientTrouve.id : null,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setCallLogIdActif(reponse.data.callLogId || null);
      setAppelTelephoneTermine(false);
      setAppelEntrant({
        call_log_id: reponse.data.callLogId,
        numeroAppelant: numeroAComposer,
        client: clientTrouve || null,
        demandes: clientTrouve?.demandes || [],
      });
      setDecroche(false);
      setAppelEnAttente(false);
      setDureeAppelSecondes(0);
      setEditionFiche(false);
      setTypeAppel("sortant");
      setStatutAgent("disponible");

      if (clientTrouve) {
        setFicheEdition({
          commune_id: clientTrouve.commune_id || null,
          commune_nom: clientTrouve.commune_nom || "",
          commentaire: clientTrouve.commentaire || "",
          email: clientTrouve.email || "",
          anonyme: !!clientTrouve.anonyme,
        });
      } else {
        setFormulaire({
          prenom: "",
          nom: "",
          email: "",
          commune_id: null,
          commune_nom: "",
          anonyme: false,
        });
      }
      ouvrirLinkus(reponse.data.numero || numeroAComposer);
    } catch (error) {
      console.error("Erreur appel libre sortant :", error);
      alert(
        error.response?.data?.message || "Erreur lors du lancement de l'appel"
      );
    } finally {
      setActionEnCours(false);
    }
  };

  const ouvrirPrevisualisationAppelSortant = async (client, numero = client.telephone, source = "liste") => {
    setAppelIdEnCours(client.id);
    try {
      const reponse = await axios.get(`${API_URL}/api/clients/${client.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setPrevisualisationAppelSortant({
        client: reponse.data.client,
        demandes: reponse.data.demandes || [],
        numero,
        source,
      });
    } catch (error) {
      alert(error.response?.data?.message || "Impossible de charger la fiche client.");
    } finally {
      setAppelIdEnCours(null);
    }
  };

  const lancerAppelLibre = async (numeroAComposer, clientTrouve) => {
    if (clientTrouve) {
      await ouvrirPrevisualisationAppelSortant(clientTrouve, numeroAComposer, "clavier");
      return;
    }
    await executerAppelLibre(numeroAComposer, null);
  };

  const confirmerAppelSortant = async () => {
    const previsualisation = previsualisationAppelSortant;
    if (!previsualisation) return;
    setPrevisualisationAppelSortant(null);
    if (previsualisation.source === "clavier") {
      await executerAppelLibre(previsualisation.numero, previsualisation.client);
    } else {
      await appelerClientDepuisListe(previsualisation.client);
    }
  };

  const confirmerAppelCampagne = async () => {
    const contact = previsualisationCampagne;
    if (!contact) return;
    setPrevisualisationCampagne(null);
    await executerAppelCampagne(contact);
  };

  const basculerAttenteAppel = async () => {
    setActionEnCours(true);
    try {
      const endpoint = appelEnAttente ? "/api/calls/unhold" : "/api/calls/hold";
      await axios.post(
        `${API_URL}${endpoint}`,
        { callLogId: callLogIdActif },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setAppelEnAttente(!appelEnAttente);
    } catch (err) {
      console.error("Erreur bascule attente :", err);
      alert("Erreur lors de la mise en attente / reprise");
    } finally {
      setActionEnCours(false);
    }
  };

  const executerTransfert = async e => {
    e.preventDefault();
    if (!extensionCibleTransfert.trim()) return;

    setActionEnCours(true);
    try {
      await axios.post(
        `${API_URL}/api/calls/transfer`,
        {
          callLogId: callLogIdActif,
          extensionCible: extensionCibleTransfert.trim(),
          typeTransfert,
          contexte: contexteTransfert,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      alert(
        `Appel transféré avec succès vers l'extension ${extensionCibleTransfert}`
      );
      setModaleTransfert(false);
      setAppelEntrant(null);
      setDecroche(false);
      setAppelEnAttente(false);
      setStatutAgent("disponible");
    } catch (err) {
      console.error("Erreur transfert :", err);
      alert(err.response?.data?.message || "Erreur lors du transfert");
    } finally {
      setActionEnCours(false);
    }
  };

  const enregistrerFiche = async () => {
    if (ficheEdition.anonyme && !ficheEdition.commune_id) {
      alert("La localité est obligatoire pour un client anonyme.");
      return;
    }

    setEnregistrementFiche(true);
    try {
      const reponse = await axios.patch(
        `${API_URL}/api/clients/${appelEntrant.client.id}`,
        {
          commune_id: ficheEdition.commune_id,
          commentaire: ficheEdition.commentaire,
          anonyme: ficheEdition.anonyme,
          email: ficheEdition.email,
        }
      );

      setAppelEntrant({ ...appelEntrant, client: reponse.data.client });
      setEditionFiche(false);
      chargerListeClients();
    } catch (error) {
      console.error("Erreur mise à jour fiche :", error);
      alert("Erreur lors de la sauvegarde");
    } finally {
      setEnregistrementFiche(false);
    }
  };

  const terminerAppel = async appreciationForcee => {
    const apprVal = appreciationForcee || appreciation;
    try {
      // 1. Terminer l'appel côté téléphonie
      await axios.post(
        `${API_URL}/api/calls/hangup`,
        {
          callLogId: callLogIdActif,
          dureeSecondes: dureeAppelSecondes,
          appreciation: apprVal,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // 2. Si c'est un contact de campagne, clôturer aussi dans le module campagnes
      if (contactCampagneActif) {
        await axios.post(
          `${API_URL}/api/campagnes/clients/${contactCampagneActif.id}/cloturer`,
          {
            appreciation: apprVal,
            dateRendezVous: apprVal === "rendez_vous" ? dateRendezVous : null,
            callLogId: callLogIdActif,
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
    } catch (err) {
      console.error("Erreur hangup ou cloture campagne :", err);
    }
    setAppelEntrant(null);
    setDecroche(false);
    setAppelEnAttente(false);
    setCallLogIdActif(null);
    setAppelTelephoneTermine(false);
    setDureeAppelSecondes(0);
    setAppreciation(null);
    setStatutAgent("disponible");

    // Si l'appel provenait de la page Campagne, on y ramène l'agent
    // après clôture pour qu'il enchaîne sur le client suivant.
    if (contactCampagneActif) {
      setPageActive("campagne");
      setEspaceActif("campagne");
    }
    setContactCampagneActif(null);
    setDateRendezVous("");
  };

  // ─── 9. Parcours d'une campagne d'appels ───────────────────────────────────
  // Lance un appel en conservant le contexte de la campagne active.
  const lancerAppelCampagne = contact => {
    setPrevisualisationCampagne(contact);
  };

  const executerAppelCampagne = async contact => {
    setAppelIdEnCours(contact.id);
    try {
      const reponse = await axios.post(
        `${API_URL}/api/calls/dial`,
        { numero: contact.telephone, clientId: null },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setCallLogIdActif(reponse.data.callLogId || null);
      setAppelTelephoneTermine(false);
      setContactCampagneActif(contact);
      setAppelEntrant({
        call_log_id: reponse.data.callLogId,
        numeroAppelant: contact.telephone,
        client: {
          id: "campagne_" + contact.id,
          nom: contact.nom,
          prenom: "", // géré dans nom pour les campagnes
          telephone: contact.telephone,
          commune_nom: contact.localite,
          commentaire: "Contact Campagne",
          anonyme: 0,
        },
        demandes: [],
      });
      setDecroche(false);
      setAppelEnAttente(false);
      setDureeAppelSecondes(0);
      setEditionFiche(false);
      setTypeAppel("sortant");
      setStatutAgent("disponible");
      ouvrirLinkus(reponse.data.numero || contact.telephone);
      // L'appel de campagne reste dans l'espace Campagne afin que l'agent
      // puisse enchaîner les membres de la même file sans changer d'espace.
    } catch (error) {
      console.error("Erreur appel campagne :", error);
      alert(error.response?.data?.message || "Erreur lors de l'appel");
    } finally {
      setAppelIdEnCours(null);
    }
  };

  const modifierLocaliteCampagne = async (contactId, commune) => {
    const reponse = await axios.patch(
      `${API_URL}/api/campagnes/clients/${contactId}/localite`,
      { commune_id: commune.id },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    setContactCampagneActif(contact =>
      contact?.id === contactId
        ? { ...contact, localite: reponse.data.client.localite }
        : contact
    );
    return reponse.data.client;
  };

  const rendreBadgePriorite = priorite => {
    switch (priorite) {
      case "faible":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
            <IconePoint className="w-2 h-2 text-slate-400" />
            Faible
          </span>
        );
      case "normal":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            <IconePoint className="w-2 h-2 text-blue-500" />
            Normal
          </span>
        );
      case "urgent":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            <IconeAlerte className="w-3 h-3 text-amber-600" />
            Urgent
          </span>
        );
      case "critique":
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

  // ─── 10. Rendu de l'interface ──────────────────────────────────────────────
  // L'accès au poste de travail est réservé aux agents authentifiés.
  if (!sessionVerifiee) {
    return <div className="min-h-screen bg-slate-950" aria-label="Vérification de la session" />;
  }
  if (!utilisateur) {
    return (
      <PageConnexion
        onConnexionReussie={user => {
          setUtilisateur(user);
          setToken(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      {/* En-tête : identité, disponibilité et connexion temps réel. */}
      <header className="bg-slate-900 text-white px-4 sm:px-6 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 shadow-md border-b border-slate-800">
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => setSidebarOuverte(!sidebarOuverte)}
            className="text-slate-300 hover:text-white p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 cursor-pointer flex items-center justify-center transition"
            title={sidebarOuverte ? "Masquer le menu" : "Afficher le menu"}
          >
            <IconeMenu className="w-5 h-5" />
          </button>
          <img
            src="/logo-ansd.png"
            alt="ANSD"
            className="w-10 h-10 object-contain rounded-lg bg-white p-0.5 shrink-0"
          />
          <div>
            <h1 className="font-bold text-sm sm:text-base tracking-tight">
              {utilisateur.nom}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded font-mono">
                Ext. {utilisateur.extension || "N/A"}
              </span>
              <span className="capitalize hidden sm:inline">
                {utilisateur.role}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 ml-auto">
          {/* SÉLECTEUR DE STATUT INTERACTIF (UC10) */}
          <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-800/80 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-700">
            <span className="text-xs text-slate-400 font-medium hidden sm:inline">
              Statut :
            </span>
            <div className="relative flex items-center">
              <select
                value={statutAgent}
                onChange={e => changerStatut(e.target.value)}
                disabled={statutAgent === "en_communication"}
                className="bg-slate-900 text-white text-xs rounded-lg border border-slate-600 pl-2 pr-5 py-1 focus:outline-none focus:border-emerald-500 font-semibold cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
              >
                <option value="disponible">Disponible</option>
                <option value="en_pause">En pause</option>
                
                {statutAgent === "en_communication" && (
                  <option value="en_communication">En communication</option>
                )}
              </select>
            </div>
            {statutAgent === "disponible" && (
              <IconePoint className="w-3 h-3 text-emerald-400" />
            )}
            {statutAgent === "en_pause" && (
              <IconeCafe className="w-3.5 h-3.5 text-amber-400" />
            )}
            
            {statutAgent === "en_communication" && (
              <IconeTelephone className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
            )}
          </div>

          <span className="flex items-center gap-2 text-xs text-slate-300 bg-slate-800/50 px-2 py-1.5 rounded-lg border border-slate-700/50">
            <span
              title={connecte ? "Canal temps réel connecté" : `Canal temps réel indisponible${erreurTempsReel ? ` : ${erreurTempsReel}` : ""}`}
              className={`w-2 h-2 rounded-full ${
                connecte
                  ? "bg-emerald-400 shadow-sm shadow-emerald-400/50"
                  : "bg-rose-500"
              }`}
            ></span>
            <span
              className="hidden max-w-44 truncate sm:inline"
              title={connecte ? "Canal temps réel connecté" : erreurTempsReel || "Le canal temps réel est déconnecté"}
            >
              {connecte ? "connecté" : erreurTempsReel || "déconnecté"}
            </span>
          </span>

          <button
            type="button"
            onClick={() => setModaleMotDePasse(true)}
            className="text-xs text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 p-2 rounded-xl border border-slate-700/50 transition cursor-pointer"
            title="Modifier mon mot de passe"
          >
            Mot de passe
          </button>
          <button
            onClick={deconnexion}
            className="text-xs text-slate-400 hover:text-rose-400 bg-slate-800/60 hover:bg-slate-800 p-2 rounded-xl border border-slate-700/50 flex items-center gap-1.5 transition cursor-pointer"
            title="Se déconnecter"
          >
            <IconeDeconnexion className="w-4 h-4" />
            <span className="hidden lg:inline">Déconnexion</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 relative">
        {/* Navigation latérale, affichée ou masquée selon le choix de l'agent. */}
        {sidebarOuverte && (
          <div className="hidden md:block w-64 bg-slate-900 text-slate-300 flex-shrink-0 border-t border-slate-800 transition-all duration-300">
            <nav className="py-4 space-y-1">
              {espaceActif === "menu" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEspaceActif("client");
                      setPageActive("poste");
                    }}
                    className="w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition hover:bg-slate-800/50 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <IconeCasque className="w-4 h-4 text-emerald-400" />
                    <span>Page Client</span>
                  </button>
                  {utilisateur.role === "admin" && (
                    <button
                      type="button"
                      onClick={() => {
                        setEspaceActif("admin");
                        setPageActive("admin");
                      }}
                      className="w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition hover:bg-slate-800/50 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <IconeBouclier className="w-4 h-4 text-amber-400" />
                      <span>Administration</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEspaceActif("campagne");
                      setPageActive("campagne");
                    }}
                    className="w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition hover:bg-slate-800/50 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <IconeCampagne className="w-4 h-4 text-purple-400" />
                    <span>Page Campagne</span>
                  </button>
                </>
              )}

              {espaceActif === "client" && (
                <>
                  <button
                    type="button"
                    onClick={() => setEspaceActif("menu")}
                    className="w-full text-left px-5 py-2.5 text-xs flex items-center gap-2 text-slate-500 hover:text-slate-200 cursor-pointer border-b border-slate-800 mb-1"
                  >
                    <IconeMenu className="w-3.5 h-3.5" />
                    <span>← Changer d'espace</span>
                  </button>
                  <div className="px-5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-green-500">
                    Page Client
                  </div>

                   <button
                    type="button"
                    onClick={() => setPageActive("dashboard")}
                    className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${
                      pageActive === "dashboard"
                        ? "bg-slate-800 text-white font-medium border-l-4 border-emerald-500"
                        : "hover:bg-slate-800/50 text-slate-400 hover:text-white"
                    }`}
                  >
                    <IconeTableauDeBord className="w-4 h-4 text-emerald-400" />
                    <span>Tableau de bord</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageActive("poste")}
                    className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${
                      pageActive === "poste"
                        ? "bg-slate-800 text-white font-medium border-l-4 border-emerald-500"
                        : "hover:bg-slate-800/50 text-slate-400 hover:text-white"
                    }`}
                  >
                    
                    <IconeCasque className="w-4 h-4 text-emerald-400" />
                    <span>Poste de travail</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPageActive("demandes")}
                    className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${
                      pageActive === "demandes"
                        ? "bg-slate-800 text-white font-medium border-l-4 border-emerald-500"
                        : "hover:bg-slate-800/50 text-slate-400 hover:text-white"
                    }`}
                  >
                    <IconeTicket className="w-4 h-4 text-purple-400" />
                    <span>Tickets & Demandes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPageActive("historique")}
                    className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${
                      pageActive === "historique"
                        ? "bg-slate-800 text-white font-medium border-l-4 border-emerald-500"
                        : "hover:bg-slate-800/50 text-slate-400 hover:text-white"
                    }`}
                  >
                    <IconeHistorique className="w-4 h-4 text-blue-400" />
                    <span>Historique des appels</span>
                  </button>

                 
                </>
              )}

              {espaceActif === "campagne" && (
                <>
                  <button
                    type="button"
                    onClick={() => setEspaceActif("menu")}
                    className="w-full text-left px-5 py-2.5 text-xs flex items-center gap-2 text-slate-500 hover:text-slate-200 cursor-pointer border-b border-slate-800 mb-1"
                  >
                    <IconeMenu className="w-3.5 h-3.5" />
                    <span>← Changer d'espace</span>
                  </button>
                  <div className="px-5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-purple-500">
                    Page Campagne
                  </div>

                 <button
                    type="button"
                    onClick={() => setPageActive("campagne-dashboard")}
                    className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${pageActive === "campagne-dashboard" ? "bg-slate-800 text-white font-medium border-l-4 border-purple-500" : "hover:bg-slate-800/50 text-slate-400 hover:text-white"}`}
                  >
                    <IconeTableauDeBord className="w-4 h-4 text-purple-400" />
                    <span>Tableau de bord</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEspaceActif("campagne");
                      setPageActive("campagne");
                    }}
                    className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${pageActive === "campagne" ? "bg-slate-800 text-white font-semibold border-l-4 border-purple-500" : "hover:bg-slate-800/50 text-slate-400 hover:text-white"}`}
                  >
                    <IconeCampagne className="w-4 h-4 text-purple-400" />
                    <span>Espace Campagne</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageActive("campagne-historique")}
                    className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${pageActive === "campagne-historique" ? "bg-slate-800 text-white font-medium border-l-4 border-purple-500" : "hover:bg-slate-800/50 text-slate-400 hover:text-white"}`}
                  >
                    <IconeHistorique className="w-4 h-4 text-purple-400" />
                    <span>Historique campagne</span>
                  </button>
                  {(utilisateur.role === "admin" || utilisateur.role === "superviseur") && (
                    <button
                      type="button"
                      onClick={() => setPageActive("campagne-archives")}
                      className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${pageActive === "campagne-archives" ? "bg-slate-800 text-white font-medium border-l-4 border-purple-500" : "hover:bg-slate-800/50 text-slate-400 hover:text-white"}`}
                    >
                      <IconeHistorique className="w-4 h-4 text-purple-400" />
                      <span>Archive campagne</span>
                    </button>
                  )}
                  
                </>
              )}

              {espaceActif === "admin" && utilisateur.role === "admin" && (
                <>
                  <button
                    type="button"
                    onClick={() => setEspaceActif("menu")}
                    className="w-full text-left px-5 py-2.5 text-xs flex items-center gap-2 text-slate-500 hover:text-slate-200 cursor-pointer border-b border-slate-800 mb-1"
                  >
                    <IconeMenu className="w-3.5 h-3.5" />
                    <span>Changer d'espace</span>
                  </button>
                  <div className="px-5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-400">
                    Administration
                  </div>
                  <button
                    type="button"
                    onClick={() => setPageActive("dashboard")}
                    className={`w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition cursor-pointer ${pageActive === "dashboard" ? "bg-slate-800 text-white font-semibold border-l-4 border-amber-500" : "hover:bg-slate-800/50 text-slate-400 hover:text-white"}`}
                  >
                    <IconeTableauDeBord className="w-4 h-4 text-amber-400" />
                    <span>Tableau de bord global</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageActive("admin")}
                    className="w-full text-left px-5 py-3 text-sm flex items-center gap-3 transition bg-slate-800 text-white font-semibold border-l-4 border-amber-500 cursor-pointer"
                  >
                    <IconeBouclier className="w-4 h-4 text-amber-400" />
                    <span>Gestion des comptes</span>
                  </button>
                </>
              )}
            </nav>
          </div>
        )}

        {/* TIROIR MENU MOBILE ESCAMOTABLE (MOBILE DRAWER) */}
        {sidebarOuverte && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs md:hidden flex flex-col animate-fadeIn">
            <div className="bg-slate-900 p-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <IconeCasque className="w-5 h-5 text-emerald-400" />
                <span className="font-bold text-white text-sm">Navigation</span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOuverte(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <IconeFermer className="w-5 h-5" />
              </button>
            </div>
            <nav className="p-4 space-y-2 flex-1 bg-slate-900 text-slate-300">
              <button
                onClick={() => {
                  setEspaceActif("menu");
                  setSidebarOuverte(false);
                }}
                className={`w-full text-left px-5 py-3 rounded-xl text-sm flex items-center gap-3 transition cursor-pointer ${
                  espaceActif === "menu"
                    ? "bg-slate-800 text-white font-semibold border-l-4 border-emerald-500"
                    : "text-slate-400"
                }`}
              >
                <IconeAccueil className="w-4 h-4 text-emerald-400" />
                <span>Menu</span>
              </button>
              <button
                onClick={() => {
                  setEspaceActif("client");
                  setPageActive("poste");
                  setSidebarOuverte(false);
                }}
                className={`w-full text-left px-5 py-3 rounded-xl text-sm flex items-center gap-3 transition cursor-pointer ${
                  espaceActif === "client"
                    ? "bg-slate-800 text-white font-semibold border-l-4 border-emerald-500"
                    : "text-slate-400"
                }`}
              >
                <IconeCasque className="w-4 h-4 text-emerald-400" />
                <span>Page Client</span>
              </button>
              <button
                onClick={() => {
                  setEspaceActif("campagne");
                  setPageActive("campagne");
                  setSidebarOuverte(false);
                }}
                className={`w-full text-left px-5 py-3 rounded-xl text-sm flex items-center gap-3 transition cursor-pointer ${
                  espaceActif === "campagne"
                    ? "bg-slate-800 text-white font-semibold border-l-4 border-purple-500"
                    : "text-slate-400"
                }`}
              >
                <IconeCampagne className="w-4 h-4 text-purple-400" />
                <span>Page Campagne</span>
              </button>
              {espaceActif === "campagne" && (
                <div className="ml-5 pl-3 border-l border-slate-700 space-y-1">
                  <button
                    onClick={() => {
                      setPageActive("campagne-historique");
                      setSidebarOuverte(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-purple-300 cursor-pointer"
                  >
                    Historique campagne
                  </button>
                  <button
                    onClick={() => {
                      setPageActive("campagne-dashboard");
                      setSidebarOuverte(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-purple-300 cursor-pointer"
                  >
                    Tableau de bord campagne
                  </button>
                  {(utilisateur.role === "admin" || utilisateur.role === "superviseur") && (
                    <button
                      onClick={() => {
                        setPageActive("campagne-archives");
                        setSidebarOuverte(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-purple-300 cursor-pointer"
                    >
                      Archive campagne
                    </button>
                  )}
                </div>
              )}
              {utilisateur.role === "admin" && (
                <button
                  onClick={() => {
                    setEspaceActif("admin");
                    setPageActive("admin");
                    setSidebarOuverte(false);
                  }}
                  className={`w-full text-left px-5 py-3 rounded-xl text-sm flex items-center gap-3 transition cursor-pointer ${espaceActif === "admin" ? "bg-slate-800 text-white font-semibold border-l-4 border-amber-500" : "text-slate-400"}`}
                >
                  <IconeBouclier className="w-4 h-4 text-amber-400" />
                  <span>Administration</span>
                </button>
              )}
            </nav>
          </div>
        )}

        {/* CONTENU PRINCIPAL */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0">
          {/* NOTIFICATION D'APPEL MANQUÉ AUTOMATIQUE (30S) */}
          {alerteAppelManque && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 text-xs flex items-center justify-between animate-fadeIn shadow-sm">
              <div className="flex items-center gap-2">
                <IconeErreurCercle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  <strong>Appel manqué :</strong> Aucun téléopérateur n'a décroché dans
                  les 30 secondes. L'appel a été automatiquement enregistré
                  comme manqué.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAlerteAppelManque(false)}
                className="text-rose-500 hover:text-rose-700 cursor-pointer"
              >
                <IconeFermer className="w-4 h-4" />
              </button>
            </div>
          )}

          {pageActive === "demandes" && (
            <PageDemandes token={token} utilisateur={utilisateur} />
          )}

          {pageActive === "historique" && (
            <HistoriqueAppels token={token} utilisateur={utilisateur} />
          )}

          {pageActive === "dashboard" && (
            <TableauDeBord token={token} utilisateur={utilisateur} />
          )}

          {pageActive === "admin" && utilisateur.role === "admin" && (
            <PageAdministration token={token} />
          )}

          {pageActive === "campagne" && (
            <EspaceCampagne
              token={token}
              utilisateur={utilisateur}
              statutAgent={statutAgent}
              onLancerAppel={lancerAppelCampagne}
              appelCampagneActif={contactCampagneActif}
              dureeAppelSecondes={dureeAppelSecondes}
              appreciation={appreciation}
              onDefinirAppreciation={setAppreciation}
              dateRendezVous={dateRendezVous}
              onDefinirDateRendezVous={setDateRendezVous}
              onModifierLocalite={modifierLocaliteCampagne}
              onTerminerAppel={terminerAppel}
              actionEnCours={actionEnCours}
              appelEnAttente={appelEnAttente}
              onBasculerAttente={basculerAttenteAppel}
              onOuvrirTransfert={() => setModaleTransfert(true)}
            />
          )}

          {pageActive === "campagne-historique" && (
            <HistoriqueCampagne token={token} utilisateur={utilisateur} />
          )}

          {pageActive === "campagne-archives" && (utilisateur.role === "admin" || utilisateur.role === "superviseur") && (
            <ArchivesCampagne token={token} />
          )}

          {pageActive === "campagne-dashboard" && (
            <TableauDeBordCampagne token={token} utilisateur={utilisateur} />// le token sert à récupérer les données du tableau de bord pour l'utilisateur connecté
          )}

          {pageActive === "poste" && (
            <>
              <h2 className="text-2xl font-bold text-stone-800">
                Poste de travail
              </h2>
              <p className="text-stone-500 mb-6 text-sm">
                Gestion des appels d'enquête sortants et réception
                automatique des appels entrants 
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
                {/* PANNEAU GAUCHE AVEC ONGLETS : CLIENTS ENREGISTRÉS OU CLAVIER DE NUMÉROTATION (Point 8) */}
                <div className="bg-white rounded-xl shadow-sm p-6 border border-stone-100 flex flex-col justify-between">
                  <div>
                    {/* EN-TÊTE AVEC ONGLETS */}
                    <div className="flex items-center justify-between mb-4 border-b border-stone-100 pb-3">
                      <div className="flex bg-stone-100 p-1 rounded-xl text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setOngletAppelSortant("clients")}
                          className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                            ongletAppelSortant === "clients"
                              ? "bg-white text-stone-800 shadow-2xs"
                              : "text-stone-500 hover:text-stone-800"
                          }`}
                        >
                          <IconeTelephoneSortant className="w-3.5 h-3.5" />
                          <span>Clients à contacter</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setOngletAppelSortant("clavier")}
                          className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                            ongletAppelSortant === "clavier"
                              ? "bg-white text-stone-800 shadow-2xs"
                              : "text-stone-500 hover:text-stone-800"
                          }`}
                        >
                          <IconeClavier className="w-3.5 h-3.5" />
                          <span>Clavier de numérotation</span>
                        </button>
                      </div>

                      <span className="text-[11px] text-stone-400 font-mono">
                        {ongletAppelSortant === "clients"
                          ? `${listeClients.length} contact(s)`
                          : "Numérotation libre"}
                      </span>
                    </div>

                    {/* VUE 1 : LISTE DES CLIENTS */}
                    {ongletAppelSortant === "clients" && (
                      <div>
                        {chargementListe ? (
                          <div className="flex items-center gap-2 text-stone-400 text-sm py-4">
                            <IconeSpinner className="w-4 h-4 text-emerald-600" />
                            <span>Chargement des clients...</span>
                          </div>
                        ) : listeClients.length === 0 ? (
                          <p className="text-stone-500 text-sm">
                            Aucun client enregistré
                          </p>
                        ) : (
                          <div className="divide-y divide-stone-100 max-h-[500px] overflow-y-auto pr-1">
                            {listeClients.map(c => (
                              <div
                                key={c.id}
                                className="flex items-center justify-between py-3 pr-2"
                              >
                                <div>
                                  <p className="font-medium text-stone-800">
                                    {c.prenom} {c.nom}
                                  </p>
                                  <p className="text-sm text-stone-500 flex items-center gap-1 mt-0.5">
                                    <span>{afficherTelephone(c)}</span>
                                    {c.commune_nom && (
                                      <>
                                        <span className="text-stone-300">
                                          ·
                                        </span>
                                        <IconeLocalisation className="w-3 h-3 text-emerald-600 shrink-0" />
                                        <span>{c.commune_nom}</span>
                                      </>
                                    )}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => ouvrirPrevisualisationAppelSortant(c)}
                                  disabled={
                                    appelIdEnCours === c.id ||
                                    statutAgent === "en_pause"
                                  }
                                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50 transition flex items-center gap-1.5 cursor-pointer"
                                  title={
                                    statutAgent === "en_pause"
                                      ? "Repassez en disponible pour appeler"
                                      : "Voir la fiche avant l'appel"
                                  }
                                >
                                  <IconeTelephoneAppelant className="w-3.5 h-3.5" />
                                  <span>
                                    {appelIdEnCours === c.id
                                      ? "Appel..."
                                      : "Appeler"}
                                  </span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* VUE 2 : CLAVIER DE NUMÉROTATION LIBRE (Point 8) */}
                    {ongletAppelSortant === "clavier" && (
                      <ClavierComposition
                        listeClients={listeClients}
                        onLancerAppel={lancerAppelLibre}
                        statutAgent={statutAgent}
                        appelEnCours={decroche || (appelEntrant && !decroche)}
                      />
                    )}
                  </div>
                </div>

                {/* PANNEAU DROITE : ÉCRAN D'APPEL EN COURS & CONTRÔLE D'APPEL (UC11 / UC14) */}
                <div className="bg-white rounded-xl shadow-sm p-6 border border-stone-100 flex flex-col justify-between">
                  <div>
                    <h3 className="font-semibold text-stone-800 mb-4 flex items-center gap-2">
                      <IconeTelephone className="w-4 h-4 text-stone-600" />
                      <span>Communication & Écran d'appel</span>
                    </h3>

                    {!appelEntrant && (
                      <div className="flex flex-col items-center justify-center text-stone-400 py-20">
                        <div className="w-16 h-16 rounded-full bg-stone-50 border border-stone-200 flex items-center justify-center text-stone-300 mb-3">
                          <IconeTelephoneAppelant className="w-8 h-8" />
                        </div>
                        <p className="text-sm font-medium text-stone-600">
                          Aucun appel en cours
                        </p>
                        <p className="text-xs text-stone-400 mt-1 capitalize">
                          Statut :{" "}
                          <strong className="text-stone-600">
                            {statutAgent}
                          </strong>
                        </p>
                      </div>
                    )}

                    {/* POPUP SONNERIE APPEL ENTRANT AVEC COMPTEUR 30S (Point 2) */}
                    {appelEntrant && !decroche && (
                      <div className="border border-emerald-200 bg-emerald-50/80 rounded-xl p-5 animate-pulse">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="font-semibold text-emerald-900 flex items-center gap-2">
                            <IconeTelephoneEntrant className="w-4 h-4 text-emerald-700" />
                            <span>{typeAppel === "sortant" ? "Appel transmis à Linkus" : "Appel entrant détecté..."}</span>
                          </h4>
                          {typeAppel !== "sortant" && <span className="text-xs font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <IconeChronometre className="w-3.5 h-3.5 text-amber-700" />
                            <span>Manqué dans {decompteSonnerieSecondes}s</span>
                          </span>}
                        </div>

                        {appelEntrant.client ? (
                          <p className="text-sm text-emerald-800 mt-2">
                            <strong>
                              {appelEntrant.client.prenom}{" "}
                              {appelEntrant.client.nom}
                            </strong>{" "}
                            —{" "}
                            {afficherTelephone(
                              appelEntrant.client,
                              appelEntrant.numeroAppelant
                            )}
                          </p>
                        ) : (
                          <p className="text-sm text-emerald-800 mt-2">
                            <strong>Nouveau contact (inconnu)</strong> —{" "}
                            {appelEntrant.numeroAppelant}
                          </p>
                        )}

                        {typeAppel === "sortant" ? (
                          <p className="mt-4 text-sm text-emerald-800">En attente de la réponse de l’appelant dans Linkus…</p>
                        ) : <div className="mt-4 flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              setDecroche(true);
                              setStatutAgent("en_communication");
                              if (callLogIdActif) {
                                try {
                                  await axios.post(
                                    `${API_URL}/api/calls/repondre`,
                                    { callLogId: callLogIdActif },
                                    {
                                      headers: {
                                        Authorization: `Bearer ${token}`,
                                      },
                                    }
                                  );
                                } catch (err) {
                                  console.error("Erreur repondreAppel :", err);
                                }
                              }
                            }}
                            className="bg-emerald-700 text-white text-sm px-5 py-2 rounded-lg hover:bg-emerald-800 font-medium transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <IconeTelephoneAppelant className="w-3.5 h-3.5" />
                            <span>Répondre</span>
                          </button>
                          <button
                            type="button"
                            onClick={terminerAppel}
                            className="bg-stone-200 text-stone-700 text-sm px-4 py-2 rounded-lg hover:bg-stone-300 transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <IconeTelephoneRaccrocher className="w-3.5 h-3.5" />
                            <span>Ignorer</span>
                          </button>
                        </div>}
                      </div>
                    )}

                    {appelEntrant && decroche && (
                      <div>
                        {/* BANDEAU D'ÉTAT D'APPEL AVEC COMPTEUR DE DURÉE EN DIRECT */}
                        <div
                          className={`mb-4 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between shadow-2xs border ${
                            appelEnAttente
                              ? "bg-amber-50 text-amber-900 border-amber-200 animate-pulse"
                              : "bg-emerald-50 text-emerald-950 border-emerald-200"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-2.5 w-2.5 relative">
                              <span
                                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                                  appelEnAttente
                                    ? "bg-amber-400"
                                    : "bg-emerald-400"
                                }`}
                              ></span>
                              <span
                                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                                  appelEnAttente
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                                }`}
                              ></span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              {appelEnAttente ? (
                                <>
                                  <IconePause className="w-3.5 h-3.5 text-amber-700" />
                                  <span>
                                    Appel en attente (musique activée)
                                  </span>
                                </>
                              ) : (
                                <>
                                  <IconeTelephone className="w-3.5 h-3.5 text-emerald-700" />
                                  <span>En communication active</span>
                                </>
                              )}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/80 border border-stone-200 font-mono text-stone-600">
                              {typeAppel === "sortant" ? "Sortant" : "Entrant"}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 bg-white px-3 py-1 rounded-lg border border-stone-200 text-stone-800 font-mono text-sm shadow-2xs">
                            <IconeChronometre className="w-3.5 h-3.5 text-emerald-700" />
                            <span className="font-bold tracking-wider">
                              {formaterChrono(dureeAppelSecondes)}
                            </span>
                          </div>
                        </div>

                        {appelEntrant.client ? (
                          typeAppel === "sortant" ? (
                            /* ÉCRAN APPEL SORTANT : ENQUÊTE LOCALITÉ */
                            <div className="space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm bg-stone-50 p-3 rounded-lg border border-stone-100">
                                <p>
                                  <span className="text-stone-500">
                                    Prénom :
                                  </span>{" "}
                                  {appelEntrant.client.prenom || "—"}
                                </p>
                                <p>
                                  <span className="text-stone-500">Nom :</span>{" "}
                                  {appelEntrant.client.nom}
                                </p>
                                <p className="col-span-2">
                                  <span className="text-stone-500">
                                    Téléphone :
                                  </span>{" "}
                                  {afficherTelephone(
                                    appelEntrant.client,
                                    appelEntrant.numeroAppelant
                                  )}
                                </p>
                              </div>

                              <div className="border-t border-stone-100 pt-3">
                                {!editionFiche ? (
                                  <div className="space-y-2">
                                    <p className="text-sm flex items-center gap-1">
                                      <span className="text-stone-500">
                                        Localité actuelle :
                                      </span>{" "}
                                      <IconeLocalisation className="w-3.5 h-3.5 text-emerald-600" />
                                      <strong>
                                        {appelEntrant.client.commune_nom
                                          ? `${appelEntrant.client.commune_nom}, ${
                                              appelEntrant.client
                                                .departement_nom || ""
                                            }`
                                          : "Non renseignée"}
                                      </strong>
                                    </p>
                                    <p className="text-sm">
                                      <span className="text-stone-500">
                                        Commentaire d'enquête :
                                      </span>{" "}
                                      {appelEntrant.client.commentaire || "—"}
                                    </p>
                                    <p className="text-sm">
                                      <span className="text-stone-500">E-mail :</span>{" "}
                                      {appelEntrant.client.email || "Non renseigné"}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setEditionFiche(true)}
                                      className="mt-2 text-xs bg-stone-700 text-white px-3 py-1.5 rounded-lg hover:bg-stone-800 transition flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <IconeEditer className="w-3 h-3" />
                                      <span>Modifier la fiche</span>
                                    </button>
                                  </div>
                                ) : (
                                  <div className="space-y-3 bg-stone-50/50 p-3 rounded-xl border border-stone-200">
                                    {/* CASE ANONYME DANS L'ÉDITION FICHE (Point 3) */}
                                    <label className="flex items-center gap-2 text-xs text-stone-600 bg-white border border-stone-200 rounded-lg p-2 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={ficheEdition.anonyme}
                                        onChange={e =>
                                          setFicheEdition({
                                            ...ficheEdition,
                                            anonyme: e.target.checked,
                                          })
                                        }
                                        className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                      />
                                      <span>
                                        Client anonyme (masquer son numéro —{" "}
                                        <strong>localité obligatoire</strong>)
                                      </span>
                                    </label>

                                    <label className="block text-xs font-semibold text-stone-700">
                                      Sélectionner la localité{" "}
                                      {ficheEdition.anonyme && (
                                        <span className="text-red-600">*</span>
                                      )}
                                    </label>
                                    <SelecteurLocalite
                                      valeurCommuneId={ficheEdition.commune_id}
                                      nomCommuneInitiale={
                                        ficheEdition.commune_nom
                                      }
                                      onChange={commune =>
                                        setFicheEdition({
                                          ...ficheEdition,
                                          commune_id: commune
                                            ? commune.id
                                            : null,
                                          commune_nom: commune
                                            ? commune.nom
                                            : "",
                                        })
                                      }
                                    />
                                    <label className="block text-xs font-semibold text-stone-700 mt-2">
                                      Adresse e-mail du client
                                      <input
                                        type="email"
                                        value={ficheEdition.email}
                                        onChange={e => setFicheEdition({ ...ficheEdition, email: e.target.value })}
                                        className="mt-1 w-full border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                                        placeholder="client@exemple.sn"
                                      />
                                    </label>
                                    <label className="block text-xs font-semibold text-stone-700 mt-2">
                                      Commentaire d'enquête
                                    </label>
                                    <textarea
                                      value={ficheEdition.commentaire}
                                      onChange={e =>
                                        setFicheEdition({
                                          ...ficheEdition,
                                          commentaire: e.target.value,
                                        })
                                      }
                                      className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                                      rows={2}
                                      placeholder="Informations relevées lors de l'appel..."
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        onClick={enregistrerFiche}
                                        disabled={enregistrementFiche}
                                        className="bg-emerald-700 text-white text-xs px-4 py-2 rounded-lg hover:bg-emerald-800 disabled:opacity-50 font-medium flex items-center gap-1 cursor-pointer"
                                      >
                                        <IconeValider className="w-3.5 h-3.5" />
                                        <span>
                                          {enregistrementFiche
                                            ? "Sauvegarde..."
                                            : "Enregistrer"}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditionFiche(false)}
                                        className="text-xs bg-stone-200 text-stone-700 px-3 py-2 rounded-lg hover:bg-stone-300 cursor-pointer"
                                      >
                                        Annuler
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            /* ÉCRAN APPEL ENTRANT : FICHE + DEMANDES AVEC STATUT MODIFIABLE DIRECT (Point 6) */
                            <div className="space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm bg-stone-50 p-3 rounded-lg border border-stone-100">
                                <p>
                                  <span className="text-stone-500">
                                    Prénom :
                                  </span>{" "}
                                  {appelEntrant.client.prenom || "—"}
                                </p>
                                <p>
                                  <span className="text-stone-500">Nom :</span>{" "}
                                  {appelEntrant.client.nom}
                                </p>
                                <p>
                                  <span className="text-stone-500">
                                    Téléphone :
                                  </span>{" "}
                                  {afficherTelephone(
                                    appelEntrant.client,
                                    appelEntrant.numeroAppelant
                                  )}
                                </p>
                                <p>
                                  <span className="text-stone-500">
                                    Localité :
                                  </span>{" "}
                                  {appelEntrant.client.commune_nom || "—"}
                                </p>
                              </div>

                              <div className="border-t border-stone-100 pt-3">
                                <h4 className="font-semibold text-stone-800 mb-2 text-sm flex items-center gap-2">
                                  <IconeTicket className="w-4 h-4 text-purple-600" />
                                  <span>Demandes / Tickets </span>
                                </h4>
                                <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                                  {appelEntrant.demandes &&
                                  appelEntrant.demandes.length > 0 ? (
                                    appelEntrant.demandes.map(d => (
                                      <div
                                        key={d.id}
                                        className="border border-stone-200 rounded-lg p-3 text-xs bg-white shadow-2xs space-y-2"
                                      >
                                        <p className="text-[10px] font-bold text-purple-700">{d.numero_ticket || `TCK-${new Date(d.date_creation).getFullYear()}-${String(d.id).padStart(6, "0")}`}</p>
                                        <p className="font-medium text-stone-800">
                                          {d.description}
                                        </p>

                                        {/* SÉLECTEUR DE STATUT INTERACTIF PENDANT L'APPEL (Point 6) */}
                                        <div className="flex items-center justify-between gap-2">
                                          <div>
                                            {rendreBadgePriorite(d.priorite)}
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-stone-400 text-[11px]">
                                              Statut :
                                            </span>
                                            <select
                                              value={d.statut}
                                              onChange={e =>
                                                changerStatutDemandeEnAppel(
                                                  d.id,
                                                  e.target.value
                                                )
                                              }
                                              className="bg-stone-50 border border-stone-300 text-stone-700 text-xs font-semibold rounded-md px-2 py-0.5 focus:outline-none focus:border-purple-600 cursor-pointer shadow-2xs"
                                            >
                                              <option value="ouverte">
                                                Ouverte
                                              </option>
                                              <option value="en_cours">
                                                En cours
                                              </option>
                                              <option value="resolue">
                                                Terminé / Résolue
                                              </option>
                                              <option value="en_attente">
                                                En attente
                                              </option>
                                              <option value="cloturee">
                                                Clôturée
                                              </option>
                                            </select>
                                          </div>
                                        </div>

                                        <div className="mt-1 pt-1 border-t border-stone-100">
                                          <textarea
                                            placeholder="Ajouter une note ou commentaire..."
                                            value={
                                              commentairesEdition[d.id] ??
                                              d.commentaire ??
                                              ""
                                            }
                                            onChange={e =>
                                              setCommentairesEdition({
                                                ...commentairesEdition,
                                                [d.id]: e.target.value,
                                              })
                                            }
                                            className="w-full border border-stone-200 rounded px-2 py-1 text-xs"
                                            rows={2}
                                          />
                                          <button
                                            type="button"
                                            onClick={() =>
                                              enregistrerCommentaire(d.id)
                                            }
                                            disabled={
                                              enregistrementCommentaire === d.id
                                            }
                                            className="mt-1 text-[11px] bg-stone-700 text-white px-2.5 py-1 rounded hover:bg-stone-800 transition disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                                          >
                                            <IconeValider className="w-3 h-3" />
                                            <span>
                                              {enregistrementCommentaire ===
                                              d.id
                                                ? "Sauvegarde..."
                                                : "Enregistrer la note"}
                                            </span>
                                          </button>
                                        </div>
                                      </div>
                                    ))
                                  ) : (
                                    <p className="text-stone-400 text-xs py-2">
                                      Aucune demande enregistrée
                                    </p>
                                  )}
                                </div>

                                {!afficherFormDemande ? (
                                  <button
                                    type="button"
                                    onClick={() => setAfficherFormDemande(true)}
                                    className="mt-3 text-xs bg-emerald-700 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-800 font-medium transition flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <IconePlus className="w-3.5 h-3.5" />
                                    <span>Créer une demande</span>
                                  </button>
                                ) : (
                                  <form
                                    onSubmit={creerDemande}
                                    className="mt-3 space-y-2 bg-stone-50 p-3 rounded-lg border border-stone-200"
                                  >
                                    <textarea
                                      placeholder="Description de la réclamation..."
                                      value={nouvelleDemande.description}
                                      onChange={e =>
                                        setNouvelleDemande({
                                          ...nouvelleDemande,
                                          description: e.target.value,
                                        })
                                      }
                                      required
                                      className="w-full border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                                    />
                                    <select
                                      value={nouvelleDemande.priorite}
                                      onChange={e =>
                                        setNouvelleDemande({
                                          ...nouvelleDemande,
                                          priorite: e.target.value,
                                        })
                                      }
                                      className="w-full border border-stone-300 rounded-lg px-2 py-1 text-xs bg-white"
                                    >
                                      <option value="faible">Faible</option>
                                      <option value="normal">Normal</option>
                                      <option value="urgent">Urgent</option>
                                      <option value="critique">Critique</option>
                                    </select>
                                    <div className="flex gap-2">
                                      <button
                                        type="submit"
                                        disabled={envoiDemande}
                                        className="bg-emerald-700 text-white text-xs px-3 py-1.5 rounded-lg hover:bg-emerald-800 font-medium flex items-center gap-1 cursor-pointer"
                                      >
                                        <IconeValider className="w-3 h-3" />
                                        <span>
                                          {envoiDemande
                                            ? "Envoi..."
                                            : "Valider"}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setAfficherFormDemande(false)
                                        }
                                        className="text-xs bg-stone-200 text-stone-700 px-3 py-1.5 rounded-lg hover:bg-stone-300 cursor-pointer"
                                      >
                                        Annuler
                                      </button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            </div>
                          )
                        ) : (
                          /* FORMULAIRE NOUVEAU CONTACT INCONNU (CRÉATION À LA VOLÉE — Points 3 et 8) */
                          <form onSubmit={creerClient} className="space-y-3">
                            <p className="text-xs text-stone-500 italic">
                              {typeAppel === "sortant"
                                ? "Numéro composé non répertorié — créer la fiche client :"
                                : "Nouveau numéro détecté — créer la fiche client :"}
                            </p>

                            <label className="flex items-center gap-2 text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={formulaire.anonyme}
                                onChange={e =>
                                  setFormulaire({
                                    ...formulaire,
                                    anonyme: e.target.checked,
                                  })
                                }
                                className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                              />
                              <span>
                                Client anonyme (masquer son numéro) —{" "}
                                <strong>la localité devient obligatoire</strong>
                              </span>
                            </label>

                            <input
                              name="prenom"
                              placeholder="Prénom (optionnel)"
                              value={formulaire.prenom}
                              onChange={gererChangement}
                              className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm"
                            />
                            <input
                              name="nom"
                              placeholder={
                                formulaire.anonyme
                                  ? 'Nom (optionnel — "Anonyme" par défaut)'
                                  : "Nom *"
                              }
                              value={formulaire.nom}
                              onChange={gererChangement}
                              required={!formulaire.anonyme}
                              className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm"
                            />
                            <input
                              name="email"
                              type="email"
                              placeholder="Adresse e-mail (pour les suivis de demande)"
                              value={formulaire.email}
                              onChange={gererChangement}
                              className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm"
                            />
                            <div>
                              <label className="block text-xs text-stone-500 mb-1">
                                Localité{" "}
                                {formulaire.anonyme && (
                                  <span className="text-red-600">*</span>
                                )}
                              </label>
                              <SelecteurLocalite
                                valeurCommuneId={formulaire.commune_id}
                                nomCommuneInitiale={formulaire.commune_nom}
                                onChange={commune =>
                                  setFormulaire({
                                    ...formulaire,
                                    commune_id: commune ? commune.id : null,
                                    commune_nom: commune ? commune.nom : "",
                                  })
                                }
                              />
                              {formulaire.anonyme && !formulaire.commune_id && (
                                <p className="text-xs text-red-600 mt-1">
                                  Obligatoire pour un client anonyme
                                </p>
                              )}
                            </div>
                            <button
                              type="submit"
                              disabled={enregistrement}
                              className="bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-emerald-800 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <IconePlus className="w-3.5 h-3.5" />
                              <span>
                                {enregistrement
                                  ? "Enregistrement..."
                                  : "Créer la fiche client"}
                              </span>
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>

                  {/* BARRE DE CONTRÔLE D'APPEL EN DIRECT (HOLD / TRANSFERT / OCCUPÉ / RACCROCHER — UC11/UC14) */}
                  {appelEntrant && decroche && (
                    <div className="mt-6 pt-4 border-t border-stone-100 space-y-3">
                      {/* SÉLECTEUR APPRÉCIATION */}
                      <div className="flex items-center gap-3 bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5">
                        <span className="text-xs font-semibold text-stone-600 shrink-0">
                          Appréciation :
                        </span>
                        <div className="flex gap-3 flex-1">
                          <label
                            className={`flex items-center gap-2 text-xs font-medium cursor-pointer px-3 py-1.5 rounded-lg border transition ${appreciation === "collabore" ? "bg-emerald-100 border-emerald-400 text-emerald-800" : "bg-white border-stone-200 text-stone-600 hover:border-emerald-300"}`}
                          >
                            <input
                              type="radio"
                              name="appreciation"
                              value="collabore"
                              checked={appreciation === "collabore"}
                              onChange={() => setAppreciation("collabore")}
                              className="accent-emerald-600 cursor-pointer"
                            />
                            Collaboré
                          </label>
                          <label
                            className={`flex items-center gap-2 text-xs font-medium cursor-pointer px-3 py-1.5 rounded-lg border transition ${appreciation === "non_collabore" ? "bg-rose-100 border-rose-400 text-rose-800" : "bg-white border-stone-200 text-stone-600 hover:border-rose-300"}`}
                          >
                            <input
                              type="radio"
                              name="appreciation"
                              value="non_collabore"
                              checked={appreciation === "non_collabore"}
                              onChange={() => setAppreciation("non_collabore")}
                              className="accent-rose-600 cursor-pointer"
                            />
                            Non collaboré
                          </label>
                        </div>
                        {!appreciation && (
                          <span className="text-[10px] text-amber-600 font-medium italic shrink-0">
                            Requis pour raccrocher
                          </span>
                        )}
                      </div>

                      {/* BOUTONS D'ACTION */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={basculerAttenteAppel}
                            disabled={actionEnCours}
                            className={`text-xs px-3.5 py-2 rounded-lg font-medium transition shadow-2xs flex items-center gap-1.5 cursor-pointer ${
                              appelEnAttente
                                ? "bg-amber-600 text-white hover:bg-amber-700"
                                : "bg-stone-200 text-stone-700 hover:bg-stone-300"
                            }`}
                          >
                            {appelEnAttente ? (
                              <>
                                <IconeLecture className="w-3.5 h-3.5" />
                                <span>Reprendre</span>
                              </>
                            ) : (
                              <>
                                <IconePause className="w-3.5 h-3.5" />
                                <span>Mettre en attente</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setModaleTransfert(true)}
                            disabled={actionEnCours}
                            className="text-xs bg-stone-200 text-stone-700 px-3.5 py-2 rounded-lg font-medium hover:bg-stone-300 transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <IconeTelephoneTransfert className="w-3.5 h-3.5" />
                            <span>Transférer</span>
                          </button>

                          {/* BOUTON OCCUPÉ : raccroche immédiatement sans appréciation requise */}
                          <button
                            type="button"
                            onClick={() => terminerAppel("occupe")}
                            disabled={actionEnCours}
                            className="text-xs bg-amber-500 text-white px-3.5 py-2 rounded-lg font-medium hover:bg-amber-600 transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
                            title="L'interlocuteur était occupé — raccroche immédiatement"
                          >
                            <IconePause className="w-3.5 h-3.5" />
                            <span>Occupé</span>
                          </button>
                        </div>

                        {/* RACCROCHER : conditionné à une appréciation */}
                        <button
                          type="button"
                          onClick={() => appreciation && terminerAppel()}
                          disabled={!appreciation || actionEnCours}
                          className={`text-xs px-4 py-2 rounded-lg font-semibold transition shadow-sm flex items-center gap-1.5 ${
                            appreciation
                              ? "bg-rose-700 text-white hover:bg-rose-800 cursor-pointer"
                              : "bg-stone-300 text-stone-500 cursor-not-allowed opacity-60"
                          }`}
                          title={
                            !appreciation
                              ? "Sélectionnez une appréciation avant de raccrocher"
                              : "Raccrocher"
                          }
                        >
                          <IconeTelephoneRaccrocher className="w-3.5 h-3.5" />
                          <span>Raccrocher</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {previsualisationAppelSortant && (
        <div className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl p-6 space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-purple-700">Screen pop — appel sortant</p>
              <h3 className="text-xl font-bold text-stone-900 mt-1">Vérifier le client avant l’appel</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 border border-stone-200 p-4 text-sm">
              <p><span className="text-stone-500">Client :</span> <strong>{previsualisationAppelSortant.client.prenom} {previsualisationAppelSortant.client.nom}</strong></p>
              <p><span className="text-stone-500">Téléphone :</span> <strong>{previsualisationAppelSortant.numero}</strong></p>
              <p><span className="text-stone-500">Localité :</span> {previsualisationAppelSortant.client.commune_nom || "Non renseignée"}</p>
              <p><span className="text-stone-500">E-mail :</span> {previsualisationAppelSortant.client.email || "Non renseigné"}</p>
            </div>
            <div>
              <h4 className="font-semibold text-stone-800 mb-2">Demandes ouvertes</h4>
              <div className="max-h-56 overflow-y-auto space-y-2">
                {previsualisationAppelSortant.demandes.filter(d => ["ouverte", "en_cours", "en_attente"].includes(d.statut)).length ? (
                  previsualisationAppelSortant.demandes.filter(d => ["ouverte", "en_cours", "en_attente"].includes(d.statut)).map(d => (
                    <div key={d.id} className="rounded-lg border border-stone-200 p-3 text-sm">
                      <p className="font-mono text-xs font-bold text-purple-700">{d.numero_ticket}</p>
                      <p className="font-medium text-stone-800">{d.description}</p>
                      <p className="mt-1 text-xs text-stone-500">Statut : {d.statut === "en_cours" ? "En cours" : d.statut === "en_attente" ? "En attente" : "Ouverte"} · Priorité : {d.priorite}</p>
                    </div>
                  ))
                ) : <p className="text-sm text-stone-500">Aucune demande ouverte.</p>}
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
              <button type="button" onClick={() => setPrevisualisationAppelSortant(null)} className="px-4 py-2 text-sm font-semibold text-stone-600 rounded-lg hover:bg-stone-100">Annuler</button>
              <button type="button" onClick={confirmerAppelSortant} className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"><IconeTelephoneAppelant className="inline w-4 h-4 mr-2" />Confirmer l’appel</button>
            </div>
          </div>
        </div>
      )}

      {previsualisationCampagne && (
        <div className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl p-6 space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-purple-700">Screen pop — campagne</p>
              <h3 className="text-xl font-bold text-stone-900 mt-1">Vérifier le contact avant l’appel</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 border border-stone-200 p-4 text-sm">
              <p><span className="text-stone-500">Contact :</span> <strong>{previsualisationCampagne.nom}</strong></p>
              <p><span className="text-stone-500">Téléphone :</span> <strong>{previsualisationCampagne.telephone}</strong></p>
              <p><span className="text-stone-500">Localité :</span> {previsualisationCampagne.localite || "Non renseignée"}</p>
              <p><span className="text-stone-500">Campagne :</span> {previsualisationCampagne.campagne_libelle || "Campagne sélectionnée"}</p>
            </div>
            <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
              <button type="button" onClick={() => setPrevisualisationCampagne(null)} className="px-4 py-2 text-sm font-semibold text-stone-600 rounded-lg hover:bg-stone-100">Annuler</button>
              <button type="button" onClick={confirmerAppelCampagne} className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"><IconeTelephoneAppelant className="inline w-4 h-4 mr-2" />Confirmer l’appel</button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE DE TRANSFERT D'APPEL (UC11) */}
      {modaleTransfert && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="font-bold text-stone-800 text-base flex items-center gap-2">
                <IconeTelephoneTransfert className="w-5 h-5 text-purple-600" />
                <span>Transférer l'appel en cours</span>
              </h3>
              <button
                type="button"
                onClick={() => setModaleTransfert(false)}
                className="text-stone-400 hover:text-stone-600 transition cursor-pointer"
              >
                <IconeFermer className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={executerTransfert} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Extension cible :
                </label>
                <input
                  type="text"
                  placeholder="Ex: 102, 103..."
                  value={extensionCibleTransfert}
                  onChange={e => setExtensionCibleTransfert(e.target.value)}
                  required
                  autoFocus
                  className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Type de transfert :
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setTypeTransfert("froid")}
                    className={`p-2.5 rounded-lg border text-left font-medium transition cursor-pointer ${
                      typeTransfert === "froid"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-stone-200 text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    <p className="font-bold">Transfert à froid</p>
                    <p className="text-[10px] text-stone-500 font-normal">
                      Vous raccrochez immédiatement.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTypeTransfert("chaud")}
                    className={`p-2.5 rounded-lg border text-left font-medium transition cursor-pointer ${
                      typeTransfert === "chaud"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-stone-200 text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    <p className="font-bold">Transfert à chaud</p>
                    <p className="text-[10px] text-stone-500 font-normal">
                      Vous présentez le contexte avant.
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Notes de transmission du dossier :
                </label>
                <textarea
                  placeholder="Contexte client à transmettre automatiquement au téléopérateur cible..."
                  value={contexteTransfert}
                  onChange={e => setContexteTransfert(e.target.value)}
                  rows={2}
                  className="w-full border border-stone-300 rounded-lg px-3 py-1.5 text-xs bg-white"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={actionEnCours}
                  className="flex-1 bg-emerald-700 text-white font-medium py-2 rounded-lg hover:bg-emerald-800 disabled:opacity-50 text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <IconeTelephoneTransfert className="w-3.5 h-3.5" />
                  <span>
                    {actionEnCours ? "Transfert..." : "Confirmer le transfert"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setModaleTransfert(false)}
                  className="bg-stone-200 text-stone-700 px-4 py-2 rounded-lg hover:bg-stone-300 text-xs transition cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modaleMotDePasse && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={changerMotDePasse} className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 space-y-4">
            <div className="flex justify-between items-center"><h3 className="font-bold text-stone-800">Modifier mon mot de passe</h3><button type="button" onClick={() => setModaleMotDePasse(false)} className="text-stone-500">×</button></div>
            <label className="block text-xs font-medium text-stone-600">Mot de passe actuel<input required type="password" value={motDePasseActuel} onChange={e => setMotDePasseActuel(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
            <label className="block text-xs font-medium text-stone-600">Nouveau mot de passe (12 caractères minimum)<input required minLength="12" type="password" value={nouveauMotDePasse} onChange={e => setNouveauMotDePasse(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
            <button className="w-full bg-emerald-700 text-white rounded-lg py-2 text-sm font-semibold">Enregistrer</button>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;

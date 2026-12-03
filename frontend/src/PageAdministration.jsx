import { useEffect, useState } from "react";
import axios from "axios";
import { API_URL } from "./config";
import {
  IconeBouclier,
  IconeEditer,
  IconePlus,
  IconeRafraichir,
  IconeSpinner,
  IconeValider,
} from "./Icones";

const nouveauCompte = {
  nom: "",
  email: "",
  role: "agent",
};
const libellesRoles = {
  agent: "Téléopérateur",
  superviseur: "Superviseur",
  admin: "Administrateur",
};
const comptesDemonstration = [
  {
    id: "demo-sadikh",
    nom: "Sadikh Diallo",
    email: "sadikh.diallo@entreprise.fr",
    role: "agent",
    extension: "214",
    actif: true,
    demonstration: true,
  },
  {
    id: "demo-marie",
    nom: "Marie Dupuis",
    email: "marie.dupuis@entreprise.fr",
    role: "agent",
    extension: "208",
    actif: true,
    demonstration: true,
  },
  {
    id: "demo-amina",
    nom: "Amina Fofana",
    email: "amina.fofana@entreprise.fr",
    role: "superviseur",
    extension: "",
    actif: true,
    demonstration: true,
  },
  {
    id: "demo-julien",
    nom: "Julien Roche",
    email: "julien.roche@entreprise.fr",
    role: "agent",
    extension: "219",
    actif: false,
    demonstration: true,
  },
];

export default function PageAdministration({ token }) {
  const [onglet, setOnglet] = useState("utilisateurs");
  const [utilisateurs, setUtilisateurs] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [formulaire, setFormulaire] = useState(nouveauCompte);
  const [edition, setEdition] = useState(null);
  const [enregistrement, setEnregistrement] = useState(false);

  // --- États onglet Configuration PBX ---
  const [configPbx, setConfigPbx] = useState({ host: "", api_user: "", api_password: "" });
  const [chargementPbx, setChargementPbx] = useState(false);
  const [enregistrementPbx, setEnregistrementPbx] = useState(false);
  const [testPbx, setTestPbx] = useState(null); // null | { succes, message }
  const [testEnCours, setTestEnCours] = useState(false);
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);

  const headers = { Authorization: `Bearer ${token}` };

  const chargerUtilisateurs = async () => {
    setChargement(true);
    setErreur("");
    try {
      const reponse = await axios.get(`${API_URL}/api/auth/admin/users`, {
        headers,
      });
      const comptes = reponse.data.utilisateurs || [];
      setUtilisateurs(comptes.length ? comptes : comptesDemonstration);
    } catch (e) {
      setUtilisateurs(comptesDemonstration);
      setErreur(
        e.response?.data?.message ||
          "Impossible de joindre la base : affichage des comptes de démonstration.",
      );
    } finally {
      setChargement(false);
    }
  };

  useEffect(() => {
    chargerUtilisateurs();
  }, []);

  // Chargement de la config PBX quand l'onglet PBX est ouvert
  useEffect(() => {
    if (onglet !== "pbx") return;
    setChargementPbx(true);
    axios
      .get(`${API_URL}/api/admin/pbx-config`, { headers })
      .then((r) =>
        setConfigPbx((c) => ({ ...c, host: r.data.host || "", api_user: r.data.api_user || "" }))
      )
      .catch(() => {}) // silencieux — le formulaire reste vide si la table n'existe pas encore
      .finally(() => setChargementPbx(false));
  }, [onglet]);

  const sauvegarderConfigPbx = async (e) => {
    e.preventDefault();
    setEnregistrementPbx(true);
    setErreur("");
    setMessage("");
    setTestPbx(null);
    try {
      const corps = {
        host: configPbx.host.trim(),
        api_user: configPbx.api_user.trim(),
      };
      if (configPbx.api_password.trim()) {
        corps.api_password = configPbx.api_password.trim();
      }
      const r = await axios.put(`${API_URL}/api/admin/pbx-config`, corps, { headers });
      setMessage(r.data.message || "Configuration enregistrée.");
      // Vider le champ mot de passe après sauvegarde (sécurité)
      setConfigPbx((c) => ({ ...c, api_password: "" }));
    } catch (e) {
      setErreur(e.response?.data?.message || "L'enregistrement a échoué.");
    } finally {
      setEnregistrementPbx(false);
    }
  };

  const testerConnexionPbx = async () => {
    setTestEnCours(true);
    setTestPbx(null);
    try {
      const r = await axios.post(`${API_URL}/api/admin/pbx-config/tester`, {}, { headers });
      setTestPbx({ succes: r.data.succes, message: r.data.message });
    } catch (e) {
      setTestPbx({ succes: false, message: e.response?.data?.message || "Erreur réseau." });
    } finally {
      setTestEnCours(false);
    }
  };

  const sauvegarder = async (e) => {
    e.preventDefault();
    setEnregistrement(true);
    setErreur("");
    setMessage("");
    try {
      if (edition) {
        if (edition.demonstration) {
          setUtilisateurs((comptes) =>
            comptes.map((compte) =>
              compte.id === edition.id ? edition : compte,
            ),
          );
          setEdition(null);
          setMessage("Compte de démonstration mis à jour.");
          return;
        }
        const reponse = await axios.patch(
          `${API_URL}/api/auth/admin/users/${edition.id}`,
          edition,
          { headers },
        );
        setEdition(null);
        setMessage(reponse.data.message || "Compte mis à jour.");
      } else {
        const reponse = await axios.post(
          `${API_URL}/api/auth/admin/users`,
          formulaire,
          { headers },
        );
        setFormulaire(nouveauCompte);
        setMessage(reponse.data.message || "Compte créé avec succès.");
      }
      await chargerUtilisateurs();
    } catch (e) {
      setErreur(e.response?.data?.message || "La sauvegarde a échoué.");
    } finally {
      setEnregistrement(false);
    }
  };

  const basculerActif = async (compte) => {
    setErreur("");
    setMessage("");
    try {
      if (compte.demonstration) {
        setUtilisateurs((comptes) =>
          comptes.map((u) =>
            u.id === compte.id ? { ...u, actif: !u.actif } : u,
          ),
        );
        setMessage(
          compte.actif
            ? "Compte de démonstration désactivé."
            : "Compte de démonstration réactivé.",
        );
        return;
      }
      await axios.patch(
        `${API_URL}/api/auth/admin/users/${compte.id}`,
        { ...compte, actif: !compte.actif },
        { headers },
      );
      setMessage(compte.actif ? "Compte désactivé." : "Compte réactivé.");
      await chargerUtilisateurs();
    } catch (e) {
      setErreur(e.response?.data?.message || "La mise à jour a échoué.");
    }
  };

  const supprimerCompte = async (compte) => {
    if (
      !window.confirm(`Supprimer définitivement le compte de ${compte.nom} ?`)
    )
      return;
    setErreur("");
    setMessage("");
    try {
      if (compte.demonstration) {
        setUtilisateurs((comptes) => comptes.filter((u) => u.id !== compte.id));
      } else {
        await axios.delete(`${API_URL}/api/auth/admin/users/${compte.id}`, {
          headers,
        });
        await chargerUtilisateurs();
      }
      setMessage("Compte supprimé.");
    } catch (e) {
      setErreur(e.response?.data?.message || "La suppression a échoué.");
    }
  };

  const renvoyerLienActivation = async (compte) => {
    setErreur("");
    setMessage("");
    try {
      await axios.post(`${API_URL}/api/auth/admin/users/${compte.id}/activation`, {}, { headers });
      setMessage(`Un lien d'activation valable 24 h a été envoyé à ${compte.email}.`);
    } catch (e) {
      setErreur(e.response?.data?.message || "L'envoi du lien d'activation a échoué.");
    }
  };

  const champs = edition || formulaire;
  const modifierChamp = (champ, valeur) => {
    const setter = edition ? setEdition : setFormulaire;
    setter((actuel) => ({ ...actuel, [champ]: valeur }));
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-stone-800 flex items-center gap-2">
            <IconeBouclier className="w-6 h-6 text-amber-700" /> Administration
          </h2>
          <p className="text-sm text-stone-500 mt-1">
            Gestion sécurisée des comptes et du raccordement téléphonique.
          </p>
        </div>
        <div className="flex rounded-xl bg-stone-200 p-1 self-start">
          <button
            onClick={() => setOnglet("utilisateurs")}
            className={`px-3 py-2 text-sm rounded-lg cursor-pointer ${onglet === "utilisateurs" ? "bg-white text-stone-800 shadow-sm font-semibold" : "text-stone-600"}`}
          >
            Utilisateurs
          </button>
          <button
            onClick={() => setOnglet("pbx")}
            className={`px-3 py-2 text-sm rounded-lg cursor-pointer ${onglet === "pbx" ? "bg-white text-stone-800 shadow-sm font-semibold" : "text-stone-600"}`}
          >
            Configuration PBX
          </button>
        </div>
      </div>

      {erreur && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {erreur}
        </div>
      )}
      {message && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {message}
        </div>
      )}

      {onglet === "utilisateurs" ? (
        <>
          <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden mb-6">
            <div className="p-5 flex items-center justify-between border-b border-stone-100">
              <div>
                <h3 className="font-semibold text-stone-800">
                  Comptes existants
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Les comptes identifient les téléopérateurs ; l'extension est seulement
                  le poste téléphonique associé. Tu peux associer à chaque rôle toute
                  extension Yeastar disponible.
                </p>
              </div>
              <button
                onClick={chargerUtilisateurs}
                className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
                title="Actualiser"
              >
                <IconeRafraichir
                  className={`w-4 h-4 ${chargement ? "animate-spin" : ""}`}
                />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-stone-50 text-xs text-stone-500">
                  <tr>
                    <th className="text-left font-semibold px-5 py-3">Nom</th>
                    <th className="text-left font-semibold px-3 py-3">Rôle</th>
                    <th className="text-left font-semibold px-3 py-3">
                      Poste fixe
                    </th>
                    <th className="text-left font-semibold px-3 py-3">
                      Statut
                    </th>
                    <th className="px-5 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {chargement ? (
                    <tr>
                      <td
                        colSpan="5"
                        className="text-center py-8 text-stone-400"
                      >
                        <IconeSpinner className="w-5 h-5 inline mr-2" />
                        Chargement...
                      </td>
                    </tr>
                  ) : (
                    utilisateurs.map((u) => (
                      <tr key={u.id} className="hover:bg-stone-50/70">
                        <td className="px-5 py-3">
                          <p className="font-medium text-stone-800">{u.nom}</p>
                          <p className="text-xs text-stone-500">{u.email}</p>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`text-xs font-semibold px-2 py-1 rounded-md ${u.role === "admin" ? "bg-amber-100 text-amber-800" : u.role === "superviseur" ? "bg-indigo-100 text-indigo-800" : "bg-emerald-100 text-emerald-800"}`}
                          >
                            {libellesRoles[u.role]}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-stone-600">
                          {u.extension || "Non attribué"}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs ${u.actif ? "text-emerald-700" : "text-stone-500"}`}
                          >
                            <i
                              className={`w-2 h-2 rounded-full ${u.actif ? "bg-emerald-500" : "bg-stone-400"}`}
                            />
                            {u.actif ? "Actif" : "Désactivé"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => {
                              setEdition({
                                ...u,
                                extension: u.extension || "",
                                actif: Boolean(u.actif),
                              });
                              setMessage("");
                            }}
                            className="text-amber-700 hover:text-amber-900 font-semibold text-xs mr-3 cursor-pointer"
                          >
                            Modifier
                          </button>
                          <button
                            onClick={() => basculerActif(u)}
                            className={`font-semibold text-xs cursor-pointer mr-3 ${u.actif ? "text-rose-600 hover:text-rose-800" : "text-emerald-700 hover:text-emerald-900"}`}
                          >
                            {u.actif ? "Désactiver" : "Réactiver"}
                          </button>
                          <button
                            onClick={() => renvoyerLienActivation(u)}
                            className="font-semibold text-xs text-indigo-700 hover:text-indigo-900 cursor-pointer mr-3"
                          >
                            Renvoyer le lien
                          </button>
                          <button
                            onClick={() => supprimerCompte(u)}
                            className="font-semibold text-xs text-rose-700 hover:text-rose-900 cursor-pointer"
                          >
                            Supprimer
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white rounded-xl border border-stone-200 shadow-sm p-5">
            <h3 className="font-semibold text-stone-800 flex items-center gap-2">
              {edition ? (
                <IconeEditer className="w-4 h-4 text-amber-700" />
              ) : (
                <IconePlus className="w-4 h-4 text-amber-700" />
              )}
              {edition
                ? `Modifier le compte de ${edition.nom}`
                : "Créer un compte"}
            </h3>
            <form
              onSubmit={sauvegarder}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5"
            >
              <Champ
                label="Nom complet"
                value={champs.nom}
                onChange={(v) => modifierChamp("nom", v)}
              />
              <Champ
                label="Email de connexion"
                type="email"
                value={champs.email}
                onChange={(v) => modifierChamp("email", v)}
              />
              <label className="text-sm font-medium text-stone-600">
                Rôle
                <select
                  value={champs.role}
                  onChange={(e) => modifierChamp("role", e.target.value)}
                  className="mt-1.5 w-full border border-stone-300 rounded-lg px-3 py-2.5 bg-white"
                >
                  <option value="agent">Téléopérateur</option>
                  <option value="superviseur">Superviseur</option>
                  <option value="admin">Administrateur</option>
                </select>
              </label>
              {edition && (
                <Champ
                  label="Poste fixe / extension"
                  value={champs.extension}
                  onChange={(v) => modifierChamp("extension", v)}
                  placeholder="Numéro d’extension Yeastar, ex. 1000"
                />
              )}
              {edition && (
                <label className="flex items-center gap-2 text-sm font-medium text-stone-600 mt-6">
                  <input
                    type="checkbox"
                    checked={champs.actif}
                    onChange={(e) => modifierChamp("actif", e.target.checked)}
                    className="accent-amber-700 w-4 h-4"
                  />
                  Compte actif
                </label>
              )}
              {!edition && (
                <p className="sm:col-span-2 text-xs text-stone-500 bg-indigo-50 border border-indigo-100 rounded-lg p-3">
                  L’extension Yeastar sera attribuée après la création, depuis la fiche du compte. Toute extension disponible peut être associée à un rôle. Aucun mot de passe n'est défini par l'administrateur. Après création, un lien personnel valable 24 h est envoyé par e-mail afin que l'utilisateur choisisse son mot de passe.
                </p>
              )}
              <div className="sm:col-span-2 flex items-center gap-3 pt-1">
                <button
                  disabled={enregistrement}
                  className="inline-flex items-center gap-2 bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg px-4 py-2.5 cursor-pointer"
                >
                  <IconeValider className="w-4 h-4" />
                  {enregistrement
                    ? "Enregistrement..."
                    : edition
                      ? "Enregistrer les modifications"
                      : "Créer le compte"}
                </button>
                {edition && (
                  <button
                    type="button"
                    onClick={() => setEdition(null)}
                    className="text-sm font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </form>
          </section>
        </>
      ) : (
        /* ─── Onglet Configuration PBX ─── */
        <section className="space-y-5">
          {/* Formulaire de configuration */}
          <div className="bg-white rounded-xl border border-stone-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-semibold text-stone-800">Connexion au PBX Yeastar</h3>
              {chargementPbx && <IconeSpinner className="w-4 h-4 text-stone-400 animate-spin" />}
            </div>
            <p className="text-sm text-stone-500 mb-5">
              Renseignez l'adresse du PBX et les identifiants de l'API. Le mot de passe n'est
              jamais affiché après enregistrement.
            </p>

            <form onSubmit={sauvegarderConfigPbx} className="space-y-4">
              {/* URL du PBX */}
              <label className="block text-sm font-medium text-stone-600">
                URL du PBX
                <input
                  required
                  type="url"
                  placeholder="http://192.168.1.10"
                  value={configPbx.host}
                  onChange={(e) => setConfigPbx((c) => ({ ...c, host: e.target.value }))}
                  className="mt-1.5 w-full border border-stone-300 rounded-lg px-3 py-2.5 text-stone-800 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-600"
                />
              </label>

              {/* Identifiant API */}
              <label className="block text-sm font-medium text-stone-600">
                Identifiant API
                <input
                  required
                  type="text"
                  placeholder="admin"
                  value={configPbx.api_user}
                  onChange={(e) => setConfigPbx((c) => ({ ...c, api_user: e.target.value }))}
                  className="mt-1.5 w-full border border-stone-300 rounded-lg px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-600"
                />
              </label>

              {/* Mot de passe API */}
              <label className="block text-sm font-medium text-stone-600">
                Mot de passe API
                <span className="ml-1 text-xs font-normal text-stone-400">(laisser vide = conserver l'actuel)</span>
                <div className="relative mt-1.5">
                  <input
                    type={motDePasseVisible ? "text" : "password"}
                    placeholder="••••••••"
                    value={configPbx.api_password}
                    onChange={(e) => setConfigPbx((c) => ({ ...c, api_password: e.target.value }))}
                    className="w-full border border-stone-300 rounded-lg px-3 py-2.5 pr-10 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-600"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setMotDePasseVisible((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    title={motDePasseVisible ? "Masquer" : "Afficher"}
                  >
                    {motDePasseVisible ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-5.523 0-10-4.477-10-10 0-.552.045-1.093.13-1.618M9.88 9.88A3 3 0 0114.12 14.12M6.111 6.111A9.965 9.965 0 002 12c0 5.523 4.477 10 10 10a9.965 9.965 0 005.889-1.889M15 12a3 3 0 01-3 3" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </label>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={enregistrementPbx}
                  className="inline-flex items-center gap-2 bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg px-4 py-2.5 cursor-pointer"
                >
                  <IconeValider className="w-4 h-4" />
                  {enregistrementPbx ? "Enregistrement…" : "Enregistrer"}
                </button>

                <button
                  type="button"
                  onClick={testerConnexionPbx}
                  disabled={testEnCours}
                  className="inline-flex items-center gap-2 border border-stone-300 hover:bg-stone-50 disabled:opacity-60 text-stone-700 font-semibold text-sm rounded-lg px-4 py-2.5 cursor-pointer"
                >
                  {testEnCours ? (
                    <IconeSpinner className="w-4 h-4 animate-spin" />
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  )}
                  {testEnCours ? "Test en cours…" : "Tester la connexion"}
                </button>
              </div>

              {/* Résultat du test */}
              {testPbx && (
                <div
                  className={`flex items-start gap-2 p-3 rounded-lg text-sm border ${
                    testPbx.succes
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  <span className="mt-0.5 text-base leading-none">
                    {testPbx.succes ? "✅" : "❌"}
                  </span>
                  <span>{testPbx.message}</span>
                </div>
              )}
            </form>
          </div>

          {/* Tableau des associations téléopérateurs ↔ extensions */}
          <div className="bg-white rounded-xl border border-stone-200 shadow-sm p-5">
            <h3 className="font-semibold text-stone-800">
              Associations téléopérateurs ↔ extensions
            </h3>
            <p className="text-sm text-stone-500 mt-1 mb-4">
              Ces associations sont gérées depuis l'onglet Utilisateurs.
            </p>
            <div className="space-y-2">
              {utilisateurs
                .filter((u) => u.extension)
                .map((u) => (
                  <div
                    key={u.id}
                    className="flex justify-between p-3 bg-stone-50 rounded-lg text-sm"
                  >
                    <span className="font-medium text-stone-700">{u.nom}</span>
                    <span className="font-mono text-stone-600">
                      Ext. {u.extension}
                    </span>
                  </div>
                ))}
              {!chargement && !utilisateurs.some((u) => u.extension) && (
                <p className="text-sm text-stone-400">
                  Aucune extension attribuée.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function Champ({ label, value, onChange, type = "text", placeholder = "", required = true }) {
  return (
    <label className="text-sm font-medium text-stone-600">
      {label}
      <input
        required={required}
        value={value}
        type={type}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full border border-stone-300 rounded-lg px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-600"
      />
    </label>
  );
}

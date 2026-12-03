import { useState } from 'react';
import axios from 'axios';
import { API_URL } from './config';
import {
  IconeCasque,
  IconeUtilisateur,
  IconeEmail,
  IconeCadenas,
  IconeOeil,
  IconeOeilBarre,
  IconeConnexion,
  IconePlus,
  IconeAlerte,
  IconeValideCercle,
  IconeSpinner,
  IconeBouclier,
} from './Icones';

function PageActivation({ tokenActivation }) {
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const [succes, setSucces] = useState('');

  const activerCompte = async event => {
    event.preventDefault();
    setErreur('');
    if (motDePasse !== confirmation) {
      setErreur('Les mots de passe ne correspondent pas.');
      return;
    }
    setChargement(true);
    try {
      const reponse = await axios.post(`${API_URL}/api/auth/activation/definir-mot-de-passe`, {
        token: tokenActivation,
        nouveau_mot_de_passe: motDePasse,
      });
      setSucces(reponse.data.message);
      window.history.replaceState({}, '', window.location.pathname);
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible d’activer ce compte.');
    } finally {
      setChargement(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <form onSubmit={activerCompte} className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-7 space-y-5 shadow-2xl">
        <div><h1 className="text-xl font-bold text-white">Activez votre compte</h1><p className="mt-1 text-sm text-slate-400">Choisissez votre mot de passe personnel. Ce lien est valable une seule fois.</p></div>
        {erreur && <p className="p-3 rounded-lg bg-rose-500/10 text-rose-300 text-sm">{erreur}</p>}
        {succes && <p className="p-3 rounded-lg bg-emerald-500/10 text-emerald-300 text-sm">{succes}</p>}
        {!succes && <>
          <label className="block text-sm text-slate-300">Mot de passe (12 caractères minimum)<input required minLength="12" type="password" value={motDePasse} onChange={e => setMotDePasse(e.target.value)} className="mt-1.5 w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white" /></label>
          <label className="block text-sm text-slate-300">Confirmer le mot de passe<input required minLength="12" type="password" value={confirmation} onChange={e => setConfirmation(e.target.value)} className="mt-1.5 w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-white" /></label>
          <button disabled={chargement} className="w-full bg-emerald-600 text-white font-semibold py-2.5 rounded-xl disabled:opacity-50">{chargement ? 'Activation…' : 'Définir mon mot de passe'}</button>
        </>}
        {succes && <a href="/" className="block text-center text-sm font-semibold text-emerald-400">Se connecter</a>}
      </form>
    </div>
  );
}

function PageConnexion({ onConnexionReussie }) {
  const tokenActivation = new URLSearchParams(window.location.search).get('activation');
  if (tokenActivation) return <PageActivation tokenActivation={tokenActivation} />;
  return <FormulaireConnexion onConnexionReussie={onConnexionReussie} />;
}

function FormulaireConnexion({ onConnexionReussie }) {
  const [mode, setMode] = useState('connexion'); // 'connexion' | 'inscription'

  // Champs de connexion
  const [identifiant, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [afficherMotDePasse, setAfficherMotDePasse] = useState(false);
  const [seSouvenir, setSeSouvenir] = useState(true);

  // Champs d'inscription
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [extension, setExtension] = useState('');
  const [role, setRole] = useState('agent');
  const [motDePasseInscription, setMotDePasseInscription] = useState('');
  const [confirmationMotDePasse, setConfirmationMotDePasse] = useState('');

  // États de traitement
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const [succes, setSucces] = useState('');

  const gererConnexion = async (e) => {
    e.preventDefault();
    setErreur('');
    setSucces('');
    setChargement(true);

    try {
      const reponse = await axios.post(`${API_URL}/api/auth/login`, {
        identifiant: identifiant.trim(),
        mot_de_passe: motDePasse,
        se_souvenir: seSouvenir,
      });

      const { utilisateur } = reponse.data;
      onConnexionReussie(utilisateur);
    } catch (err) {
      setErreur(
        err.response?.data?.message ||
          'Identifiants incorrects ou serveur indisponible.'
      );
    } finally {
      setChargement(false);
    }
  };

  const gererInscription = async (e) => {
    e.preventDefault();
    setErreur('');
    setSucces('');

    if (motDePasseInscription !== confirmationMotDePasse) {
      setErreur('Les mots de passe ne correspondent pas.');
      return;
    }

    setChargement(true);

    try {
      const reponse = await axios.post(`${API_URL}/api/auth/register`, {
        nom: nom.trim(),
        email: email.trim(),
        mot_de_passe: motDePasseInscription,
        extension: extension.trim() || undefined,
        role,
      });

      const { utilisateur } = reponse.data;

      setSucces('Compte créé avec succès ! Connexion en cours...');
      setTimeout(() => {
        onConnexionReussie(utilisateur);
      }, 700);
    } catch (err) {
      setErreur(
        err.response?.data?.message ||
          "Erreur lors de la création du compte. Vérifiez les informations saisies."
      );
    } finally {
      setChargement(false);
    }
  };

  const selectionnerProfilDemo = (identifiantDemo, mdpDemo) => {
    setIdentifiant(identifiantDemo);
    setMotDePasse(mdpDemo);
    setErreur('');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* EFFETS DE FOND DÉCORATIFS */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-600/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        {/* LOGO ET TITRE DE L'APPLICATION */}
        <div className="text-center mb-8">
          <img
            src="/logo-ansd.png"
            alt="Agence Nationale de la Statistique et de la Démographie du Sénégal"
            className="w-16 h-16 object-contain mx-auto mb-3 rounded-lg bg-white p-1"
          />
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Callcenter ANSD
          </h1>
        
        </div>

        {/* CARTE DE FORMULAIRE */}
        <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/50">
          {/* ONGLETS CONNEXION / INSCRIPTION */}
          

          {/* MESSAGES D'ALERTE */}
          {erreur && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-start gap-2.5 animate-fadeIn">
              <IconeAlerte className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{erreur}</span>
            </div>
          )}

          {succes && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-start gap-2.5">
              <IconeValideCercle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{succes}</span>
            </div>
          )}

          {mode === 'connexion' ? (
            /* --- FORMULAIRE DE CONNEXION --- */
            <form onSubmit={gererConnexion} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <IconeUtilisateur className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={identifiant}
                    onChange={(e) => setIdentifiant(e.target.value)}
                    placeholder="Ex: teleoperateur@ansd.sn"
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Mot de passe
                  </label>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <IconeCadenas className="w-4 h-4" />
                  </div>
                  <input
                    type={afficherMotDePasse ? 'text' : 'password'}
                    required
                    value={motDePasse}
                    onChange={(e) => setMotDePasse(e.target.value)}
                    placeholder="Votre mot de passe"
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setAfficherMotDePasse(!afficherMotDePasse)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 transition"
                  >
                    {afficherMotDePasse ? (
                      <IconeOeilBarre className="w-4 h-4" />
                    ) : (
                      <IconeOeil className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-400 hover:text-slate-300">
                  <input
                    type="checkbox"
                    checked={seSouvenir}
                    onChange={(e) => setSeSouvenir(e.target.checked)}
                    className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-emerald-600 focus:ring-0 cursor-pointer"
                  />
                  <span>Se souvenir de moi</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={chargement}
                className="w-full mt-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 text-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {chargement ? (
                  <>
                    <IconeSpinner className="w-4 h-4" />
                    <span>Connexion en cours...</span>
                  </>
                ) : (
                  <>
                    <IconeConnexion className="w-4 h-4" />
                    <span>Accéder à mon poste</span>
                  </>
                )}
              </button>

              {/* COMPTES DE DÉMONSTRATION RAPIDE */}
             
            </form>
          ) : (
            <p className="text-slate-500 text-sm">
              Aucun compte de démonstration disponible.
            </p>
          )}
        </div>

        {/* PIED DE PAGE AUTHENTIFICATION */}
        
      </div>
    </div>
  );
}

export default PageConnexion;

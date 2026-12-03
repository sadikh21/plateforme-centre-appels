import { useState, useMemo } from 'react';
import {
  IconeTelephoneAppelant,
  IconeClavier,
  IconeEffacer,
  IconeLocalisation,
  IconeValideCercle,
  IconeUtilisateur,
} from './Icones';

/**
 * Clavier de composition téléphonique (Dialpad)
 * Permet de composer librement un numéro de téléphone avec le clavier physique
 * ou les touches virtuelles, avec détection automatique en direct du client correspondant.
 */
function ClavierComposition({ listeClients = [], onLancerAppel, statutAgent, appelEnCours }) {
  const [numero, setNumero] = useState('');

  const touches = [
    { chiffre: '1', lettres: '' },
    { chiffre: '2', lettres: 'ABC' },
    { chiffre: '3', lettres: 'DEF' },
    { chiffre: '4', lettres: 'GHI' },
    { chiffre: '5', lettres: 'JKL' },
    { chiffre: '6', lettres: 'MNO' },
    { chiffre: '7', lettres: 'PQRS' },
    { chiffre: '8', lettres: 'TUV' },
    { chiffre: '9', lettres: 'WXYZ' },
    { chiffre: '*', lettres: '' },
    { chiffre: '0', lettres: '+' },
    { chiffre: '#', lettres: '' },
  ];

  // Recherche en direct si le numéro composé correspond à un client enregistré
  const clientTrouve = useMemo(() => {
    const numEpure = numero.replace(/\s+/g, '').trim();
    if (!numEpure || numEpure.length < 3) return null;
    return listeClients.find(
      (c) => c.telephone && c.telephone.replace(/\s+/g, '').trim() === numEpure
    );
  }, [numero, listeClients]);

  const ajouterCaractere = (caractere) => {
    setNumero((prev) => prev + caractere);
  };

  const effacerDernier = () => {
    setNumero((prev) => prev.slice(0, -1));
  };

  const viderNumero = () => {
    setNumero('');
  };

  const gererSoumission = (e) => {
    e.preventDefault();
    if (!numero.trim() || statutAgent === 'en_pause' || appelEnCours) return;
    onLancerAppel(numero.trim(), clientTrouve);
  };

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* ZONE D'AFFICHAGE DU NUMÉRO COMPOSÉ */}
      <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 shadow-2xs">
        <div className="flex items-center justify-between text-xs text-stone-400 mb-1">
          <span className="flex items-center gap-1 font-medium">
            <IconeClavier className="w-3.5 h-3.5" />
            <span>Composer un numéro libre</span>
          </span>
          {numero && (
            <button
              type="button"
              onClick={viderNumero}
              className="text-stone-400 hover:text-rose-600 transition text-[11px] cursor-pointer"
            >
              Effacer tout
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <input
            type="tel"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            placeholder="Ex: 77 123 45 67"
            className="w-full bg-transparent font-mono text-xl font-bold text-stone-800 tracking-wider focus:outline-none placeholder:text-stone-300 placeholder:font-normal placeholder:text-sm"
          />
          {numero && (
            <button
              type="button"
              onClick={effacerDernier}
              className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-lg transition cursor-pointer shrink-0"
              title="Effacer le dernier caractère"
            >
              <IconeEffacer className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* DÉTECTION EN DIRECT DU CONTACT */}
      {numero.trim().length >= 3 && (
        <div
          className={`px-3 py-2 rounded-xl text-xs flex items-center gap-2 border transition-all ${
            clientTrouve
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-amber-50 text-amber-900 border-amber-200'
          }`}
        >
          {clientTrouve ? (
            <>
              <IconeValideCercle className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="truncate">
                <p className="font-bold truncate">
                  Client identifié : {clientTrouve.prenom} {clientTrouve.nom}
                </p>
                <p className="text-[11px] text-emerald-700 flex items-center gap-1 mt-0.5">
                  {clientTrouve.commune_nom && (
                    <>
                      <IconeLocalisation className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span>{clientTrouve.commune_nom}</span>
                    </>
                  )}
                  {clientTrouve.anonyme ? <span className="bg-emerald-200 text-emerald-800 text-[10px] px-1.5 py-0.2 rounded font-medium ml-1">Anonyme</span> : null}
                </p>
              </div>
            </>
          ) : (
            <>
              <IconeUtilisateur className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <p className="font-semibold">Numéro non répertorié</p>
                <p className="text-[11px] text-amber-700">
                  Création de fiche à la volée dès le lancement de l'appel.
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {/* GRILLE DU CLAVIER TÉLÉPHONIQUE (12 TOUCHES) */}
      <div className="grid grid-cols-3 gap-2 flex-1 max-w-[280px] mx-auto w-full">
        {touches.map((touche) => (
          <button
            key={touche.chiffre}
            type="button"
            onClick={() => ajouterCaractere(touche.chiffre)}
            className="aspect-square flex flex-col items-center justify-center bg-stone-50 hover:bg-stone-100 active:bg-stone-200 text-stone-800 border border-stone-200/80 rounded-xl transition-all shadow-2xs group cursor-pointer hover:border-stone-300"
          >
            <span className="text-xl font-bold font-mono group-hover:scale-110 transition-transform">
              {touche.chiffre}
            </span>
            {touche.lettres && (
              <span className="text-[9px] font-semibold text-stone-400 tracking-widest mt-0.5">
                {touche.lettres}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* BOUTON D'APPEL */}
      <button
        type="button"
        onClick={gererSoumission}
        disabled={!numero.trim() || statutAgent === 'en_pause' || appelEnCours}
        className="w-full bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
        title={
          statutAgent === 'en_pause'
            ? 'Repassez en statut disponible pour appeler'
            : !numero.trim()
            ? 'Composez un numéro pour appeler'
            : 'Lancer l\'appel'
        }
      >
        <IconeTelephoneAppelant className="w-5 h-5" />
        <span>{appelEnCours ? 'Appel en cours...' : 'Lancer l\'appel'}</span>
      </button>
    </div>
  );
}

export default ClavierComposition;

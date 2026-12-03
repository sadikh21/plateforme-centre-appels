import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { API_URL } from './config';
import {
  IconeLocalisation,
  IconeRecherche,
  IconeFermer,
  IconeFlecheGauche,
  IconeChevronDroit,
  IconeValider,
  IconeSpinner,
} from './Icones';

/**
 * Sélecteur hiérarchique de localité (Région > Département > Arrondissement > Commune)
 * avec drill-down interactif, fil d'Ariane (breadcrumb) cliquable, recherche rapide intégrée
 * et mise en cache des requêtes pour une navigation instantanée.
 *
 * Props :
 * - valeurCommuneId : id de la commune sélectionnée (ou null)
 * - nomCommuneInitiale : nom de la commune sélectionnée si disponible
 * - onChange : ({ id, nom }) => void | (null) => void
 */
function SelecteurLocalite({ valeurCommuneId, nomCommuneInitiale = '', onChange }) {
  const [estOuvert, setEstOuvert] = useState(false);
  const conteneurRef = useRef(null);
  const menuRef = useRef(null);
  const cacheRef = useRef({});
  const [positionMenu, setPositionMenu] = useState(null);

  // État de sélection actuelle
  const [communeSelectionnee, setCommuneSelectionnee] = useState(
    valeurCommuneId || nomCommuneInitiale
      ? { id: valeurCommuneId || null, nom: nomCommuneInitiale || `Commune #${valeurCommuneId}` }
      : null
  );

  // Synchronisation avec les props externes
  useEffect(() => {
    if (valeurCommuneId || nomCommuneInitiale) {
      setCommuneSelectionnee({
        id: valeurCommuneId || null,
        nom: nomCommuneInitiale || communeSelectionnee?.nom || `Commune #${valeurCommuneId}`,
      });
    } else {
      setCommuneSelectionnee(null);
    }
  }, [valeurCommuneId, nomCommuneInitiale]);

  // Niveau actif : 'regions' | 'departements' | 'arrondissements' | 'communes'
  const [niveauActuel, setNiveauActuel] = useState('regions');

  // Chemin hiérarchique sélectionné
  const [regionChoisie, setRegionChoisie] = useState(null); // { id, nom }
  const [departementChoisi, setDepartementChoisi] = useState(null); // { id, nom }
  const [arrondissementChoisi, setArrondissementChoisi] = useState(null); // { id, nom }

  // Données du niveau actuel
  const [listeElements, setListeElements] = useState([]);
  const [chargement, setChargement] = useState(false);

  // Recherche textuelle rapide
  const [rechercheTexte, setRechercheTexte] = useState('');
  const [resultatsRecherche, setResultatsRecherche] = useState([]);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);

  // Fermeture au clic à l'extérieur
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        conteneurRef.current &&
        !conteneurRef.current.contains(event.target) &&
        !menuRef.current?.contains(event.target)
      ) {
        setEstOuvert(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Préchargement des régions au montage du composant
  useEffect(() => {
    chargerRegions();
  }, []);

  // Chargement des régions à l'initialisation ou quand on revient au niveau 1
  const chargerRegions = async () => {
    if (cacheRef.current['regions']) {
      setListeElements(cacheRef.current['regions']);
      setNiveauActuel('regions');
      return;
    }
    setChargement(true);
    try {
      const res = await axios.get(`${API_URL}/api/geo/regions`);
      const data = res.data.regions || [];
      cacheRef.current['regions'] = data;
      setListeElements(data);
      setNiveauActuel('regions');
    } catch (err) {
      console.error('Erreur chargement régions :', err);
    } finally {
      setChargement(false);
    }
  };

  // Charger les départements d'une région
  const chargerDepartements = async (region) => {
    setRegionChoisie(region);
    setDepartementChoisi(null);
    setArrondissementChoisi(null);

    const cacheKey = `departements_${region.id}`;
    if (cacheRef.current[cacheKey]) {
      setListeElements(cacheRef.current[cacheKey]);
      setNiveauActuel('departements');
      return;
    }

    setChargement(true);
    try {
      const res = await axios.get(`${API_URL}/api/geo/departements`, { params: { region_id: region.id } });
      const data = res.data.departements || [];
      cacheRef.current[cacheKey] = data;
      setListeElements(data);
      setNiveauActuel('departements');
    } catch (err) {
      console.error('Erreur chargement départements :', err);
    } finally {
      setChargement(false);
    }
  };

  // Charger les arrondissements ou communes directes d'un département
  const chargerArrondissementsOuCommunes = async (departement) => {
    setDepartementChoisi(departement);
    setArrondissementChoisi(null);

    const cacheKeyArr = `arrondissements_${departement.id}`;
    setChargement(true);
    try {
      let arrondissements = cacheRef.current[cacheKeyArr];
      if (!arrondissements) {
        const res = await axios.get(`${API_URL}/api/geo/arrondissements`, {
          params: { departement_id: departement.id },
        });
        arrondissements = res.data.arrondissements || [];
        cacheRef.current[cacheKeyArr] = arrondissements;
      }

      if (arrondissements.length > 0) {
        setListeElements(arrondissements);
        setNiveauActuel('arrondissements');
      } else {
        // Cas : aucun arrondissement pour ce département -> charger directement ses communes
        const cacheKeyComm = `communes_dep_${departement.id}`;
        let communes = cacheRef.current[cacheKeyComm];
        if (!communes) {
          const resComm = await axios.get(`${API_URL}/api/geo/communes`, {
            params: { departement_id: departement.id },
          });
          communes = resComm.data.communes || [];
          cacheRef.current[cacheKeyComm] = communes;
        }
        setListeElements(communes);
        setNiveauActuel('communes');
      }
    } catch (err) {
      console.error('Erreur chargement arrondissements/communes :', err);
    } finally {
      setChargement(false);
    }
  };

  // Charger les communes d'un arrondissement
  const chargerCommunesArrondissement = async (arrondissement) => {
    setArrondissementChoisi(arrondissement);

    const cacheKey = `communes_arr_${arrondissement.id}`;
    if (cacheRef.current[cacheKey]) {
      setListeElements(cacheRef.current[cacheKey]);
      setNiveauActuel('communes');
      return;
    }

    setChargement(true);
    try {
      const res = await axios.get(`${API_URL}/api/geo/communes`, {
        params: { arrondissement_id: arrondissement.id },
      });
      const data = res.data.communes || [];
      cacheRef.current[cacheKey] = data;
      setListeElements(data);
      setNiveauActuel('communes');
    } catch (err) {
      console.error('Erreur chargement communes :', err);
    } finally {
      setChargement(false);
    }
  };

  // Ouvrir le panneau et charger les régions si vide
  const basculerOuverture = () => {
    const nouvelEtat = !estOuvert;
    if (nouvelEtat && conteneurRef.current) {
      const rect = conteneurRef.current.getBoundingClientRect();
      setPositionMenu({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    }
    setEstOuvert(nouvelEtat);
    if (nouvelEtat && listeElements.length === 0 && !regionChoisie) {
      chargerRegions();
    }
  };

  // Sélection finale d'une commune
  const finaliserChoixCommune = (commune) => {
    const choix = { id: commune.id, nom: commune.nom || commune.commune };
    setCommuneSelectionnee(choix);
    setEstOuvert(false);
    setRechercheTexte('');
    setResultatsRecherche([]);
    if (onChange) {
      onChange(choix);
    }
  };

  // Effacer la sélection
  const effacerSelection = (e) => {
    e.stopPropagation();
    setCommuneSelectionnee(null);
    setRegionChoisie(null);
    setDepartementChoisi(null);
    setArrondissementChoisi(null);
    setNiveauActuel('regions');
    chargerRegions();
    if (onChange) {
      onChange(null);
    }
  };

  // Recherche rapide
  const gererRecherche = async (texte) => {
    setRechercheTexte(texte);
    if (texte.trim().length < 2) {
      setResultatsRecherche([]);
      return;
    }
    setRechercheEnCours(true);
    try {
      const res = await axios.get(`${API_URL}/api/geo/communes/recherche`, { params: { q: texte } });
      setResultatsRecherche(res.data.communes || []);
    } catch (err) {
      console.error('Erreur recherche commune :', err);
    } finally {
      setRechercheEnCours(false);
    }
  };

  // Navigation retour d'un cran (←)
  const remonterUnCran = () => {
    if (niveauActuel === 'communes') {
      if (arrondissementChoisi) {
        // Revenir aux arrondissements
        setArrondissementChoisi(null);
        chargerArrondissementsOuCommunes(departementChoisi);
      } else {
        // Revenir aux départements (département sans arrondissement)
        setDepartementChoisi(null);
        chargerDepartements(regionChoisie);
      }
    } else if (niveauActuel === 'arrondissements') {
      setArrondissementChoisi(null);
      setDepartementChoisi(null);
      chargerDepartements(regionChoisie);
    } else if (niveauActuel === 'departements') {
      setRegionChoisie(null);
      setDepartementChoisi(null);
      setArrondissementChoisi(null);
      chargerRegions();
    }
  };

  return (
    <div className="relative w-full" ref={conteneurRef}>
      {/* BOUTON DÉCLENCHEUR / CHAMP D'AFFICHAGE */}
      <div
        onClick={basculerOuverture}
        className={`w-full flex items-center justify-between px-3 py-2 border rounded-lg text-sm bg-white cursor-pointer transition-all ${
          estOuvert ? 'border-emerald-600 ring-2 ring-emerald-100 shadow-sm' : 'border-stone-300 hover:border-stone-400'
        }`}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <IconeLocalisation className="w-4 h-4 text-emerald-600 shrink-0" />
          {communeSelectionnee ? (
            <span className="font-medium text-stone-800 truncate">{communeSelectionnee.nom}</span>
          ) : (
            <span className="text-stone-400">Sélectionner une localité...</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 ml-2 flex-shrink-0">
          {communeSelectionnee && (
            <button
              type="button"
              onClick={effacerSelection}
              title="Effacer la sélection"
              className="text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full w-5 h-5 flex items-center justify-center transition"
            >
              <IconeFermer className="w-3.5 h-3.5" />
            </button>
          )}
          <span className={`text-stone-400 transition-transform duration-200 ${estOuvert ? 'rotate-90' : ''}`}>
            <IconeChevronDroit className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>

      {/* PANNEAU DÉROULANT HIÉRARCHIQUE & RECHERCHE */}
      {estOuvert && (
        createPortal(
        <div ref={menuRef} style={{ position: 'fixed', top: positionMenu?.top || 0, left: positionMenu?.left || 0, width: positionMenu?.width || 'auto', zIndex: 10000 }} className="bg-white border border-stone-200 rounded-xl shadow-xl overflow-hidden flex flex-col text-sm">
          {/* BARRE DE RECHERCHE RAPIDE */}
          <div className="p-2.5 border-b border-stone-100 bg-stone-50/50">
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400">
                <IconeRecherche className="w-3.5 h-3.5" />
              </span>
              <input
                type="text"
                placeholder="Recherche rapide (ex: Ouakam, Pikine...)"
                value={rechercheTexte}
                onChange={(e) => gererRecherche(e.target.value)}
                autoFocus
                className="w-full pl-8 pr-7 py-1.5 border border-stone-200 rounded-lg text-xs bg-white focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
              />
              {rechercheTexte && (
                <button
                  type="button"
                  onClick={() => {
                    setRechercheTexte('');
                    setResultatsRecherche([]);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                >
                  <IconeFermer className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* CONTENU : SOIT RÉSULTATS DE RECHERCHE, SOIT DRILL-DOWN HIÉRARCHIQUE */}
          {rechercheTexte.trim().length >= 2 ? (
            /* AFFICHAGE DES RÉSULTATS DE RECHERCHE */
            <div className="max-h-64 overflow-y-auto divide-y divide-stone-50 p-1">
              {rechercheEnCours ? (
                <p className="p-4 text-center text-xs text-stone-400">Recherche en cours...</p>
              ) : resultatsRecherche.length > 0 ? (
                resultatsRecherche.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => finaliserChoixCommune({ id: c.id, nom: c.commune })}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-emerald-50 rounded-lg transition-colors flex flex-col"
                  >
                    <span className="font-semibold text-stone-800 flex items-center gap-1.5">
                      <IconeLocalisation className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {c.commune}
                    </span>
                    <span className="text-[11px] text-stone-500 pl-5">
                      {c.arrondissement ? `${c.arrondissement}, ` : ''}
                      {c.departement}, {c.region}
                    </span>
                  </button>
                ))
              ) : (
                <p className="p-4 text-center text-xs text-stone-400">Aucune commune trouvée pour "{rechercheTexte}"</p>
              )}
            </div>
          ) : (
            /* NAVIGATION HIÉRARCHIQUE (DRILL-DOWN) */
            <div>
              {/* FIL D'ARIANE (BREADCRUMB) */}
              <div className="px-3 py-2 bg-stone-100/75 border-b border-stone-100 flex items-center gap-1.5 text-xs text-stone-600 flex-wrap">
                {niveauActuel !== 'regions' && (
                  <button
                    type="button"
                    onClick={remonterUnCran}
                    title="Revenir au niveau précédent"
                    className="p-1 -ml-1 text-stone-600 hover:text-emerald-700 hover:bg-stone-200/60 rounded flex items-center justify-center transition"
                  >
                    <IconeFlecheGauche className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setRegionChoisie(null);
                    setDepartementChoisi(null);
                    setArrondissementChoisi(null);
                    chargerRegions();
                  }}
                  className={`hover:underline cursor-pointer ${
                    niveauActuel === 'regions' ? 'font-bold text-emerald-800' : 'text-stone-600'
                  }`}
                >
                  Toutes les régions
                </button>

                {regionChoisie && (
                  <>
                    <IconeChevronDroit className="w-3 h-3 text-stone-400" />
                    <button
                      type="button"
                      onClick={() => chargerDepartements(regionChoisie)}
                      className={`hover:underline cursor-pointer ${
                        niveauActuel === 'departements' ? 'font-bold text-emerald-800' : 'text-stone-600'
                      }`}
                    >
                      {regionChoisie.nom}
                    </button>
                  </>
                )}

                {departementChoisi && (
                  <>
                    <IconeChevronDroit className="w-3 h-3 text-stone-400" />
                    <button
                      type="button"
                      onClick={() => chargerArrondissementsOuCommunes(departementChoisi)}
                      className={`hover:underline cursor-pointer ${
                        niveauActuel === 'arrondissements' || (niveauActuel === 'communes' && !arrondissementChoisi)
                          ? 'font-bold text-emerald-800'
                          : 'text-stone-600'
                      }`}
                    >
                      {departementChoisi.nom}
                    </button>
                  </>
                )}

                {arrondissementChoisi && (
                  <>
                    <IconeChevronDroit className="w-3 h-3 text-stone-400" />
                    <span className="font-bold text-emerald-800">{arrondissementChoisi.nom}</span>
                  </>
                )}
              </div>

              {/* LISTE DES CHOIX DU NIVEAU COURANT */}
              <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                {chargement ? (
                  <div className="py-6 text-center text-xs text-stone-400 flex items-center justify-center gap-2">
                    <IconeSpinner className="w-3.5 h-3.5 text-emerald-600" />
                    Chargement...
                  </div>
                ) : listeElements.length === 0 ? (
                  <p className="py-6 text-center text-xs text-stone-400">Aucun élément disponible</p>
                ) : (
                  listeElements.map((item) => {
                    if (niveauActuel === 'regions') {
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => chargerDepartements(item)}
                          className="w-full text-left px-3 py-2 text-xs font-medium text-stone-700 hover:bg-emerald-50 hover:text-emerald-900 rounded-lg transition-colors flex items-center justify-between group"
                        >
                          <span>{item.nom}</span>
                          <IconeChevronDroit className="w-3.5 h-3.5 text-stone-300 group-hover:text-emerald-700 transition" />
                        </button>
                      );
                    }

                    if (niveauActuel === 'departements') {
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => chargerArrondissementsOuCommunes(item)}
                          className="w-full text-left px-3 py-2 text-xs font-medium text-stone-700 hover:bg-emerald-50 hover:text-emerald-900 rounded-lg transition-colors flex items-center justify-between group"
                        >
                          <span>{item.nom}</span>
                          <IconeChevronDroit className="w-3.5 h-3.5 text-stone-300 group-hover:text-emerald-700 transition" />
                        </button>
                      );
                    }

                    if (niveauActuel === 'arrondissements') {
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => chargerCommunesArrondissement(item)}
                          className="w-full text-left px-3 py-2 text-xs font-medium text-stone-700 hover:bg-emerald-50 hover:text-emerald-900 rounded-lg transition-colors flex items-center justify-between group"
                        >
                          <span>{item.nom}</span>
                          <IconeChevronDroit className="w-3.5 h-3.5 text-stone-300 group-hover:text-emerald-700 transition" />
                        </button>
                      );
                    }

                    // Niveau Communes
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => finaliserChoixCommune(item)}
                        className={`w-full text-left px-3 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                          communeSelectionnee?.id === item.id
                            ? 'bg-emerald-100 text-emerald-900 font-semibold'
                            : 'text-stone-700 hover:bg-emerald-50 hover:text-emerald-900'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <IconeLocalisation className="w-3.5 h-3.5 text-emerald-600" />
                          {item.nom}
                        </span>
                        {communeSelectionnee?.id === item.id && (
                          <IconeValider className="w-3.5 h-3.5 text-emerald-700" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>,
        document.body
        )
      )}
    </div>
  );
}

export default SelecteurLocalite;

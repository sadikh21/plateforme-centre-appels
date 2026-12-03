import { useState } from 'react';
import { IconeCamembert } from './Icones';

/**
 * Composant CamembertAppels (Diagramme circulaire / Donut chart)
 * Permet de visualiser le volume d'appels soit par direction (Entrant/Sortant),
 * soit par statut (Décroché/Manqué/Échec).
 */
function CamembertAppels({ statsAppels }) {
  const [vue, setVue] = useState('direction'); // 'direction' | 'statut'
  const [survolSlice, setSurvolSlice] = useState(null);

  const total = statsAppels?.total_appels || 0;

  // Définition des données selon la vue choisie
  const donnees = vue === 'direction'
    ? [
        {
          id: 'entrant',
          label: 'Entrants',
          valeur: parseInt(statsAppels?.appels_entrants || 0, 10),
          couleur: '#3B82F6', // Bleu
          couleurTexte: 'text-blue-600',
          bgBadge: 'bg-blue-500',
        },
        {
          id: 'sortant',
          label: 'Sortants',
          valeur: parseInt(statsAppels?.appels_sortants || 0, 10),
          couleur: '#10B981', // Vert émeraude
          couleurTexte: 'text-emerald-600',
          bgBadge: 'bg-emerald-500',
        },
      ]
    : [
        {
          id: 'collabore',
          label: 'Collaboré',
          valeur: parseInt(statsAppels?.appels_collabores || 0, 10),
          couleur: '#059669', // Vert foncé
          couleurTexte: 'text-emerald-700',
          bgBadge: 'bg-emerald-600',
        },
        {
          id: 'non_collabore',
          label: 'Non collaboré',
          valeur: parseInt(statsAppels?.appels_non_collabores || 0, 10),
          couleur: '#E11D48', // Rose vif
          couleurTexte: 'text-rose-600',
          bgBadge: 'bg-rose-500',
        },
        {
          id: 'occupe',
          label: 'Occupé',
          valeur: parseInt(statsAppels?.appels_occupes || 0, 10),
          couleur: '#F59E0B', // Amber
          couleurTexte: 'text-amber-600',
          bgBadge: 'bg-amber-500',
        },
        {
          id: 'manque',
          label: 'Manqué',
          valeur: parseInt(statsAppels?.appels_manques || 0, 10),
          couleur: '#DC2626', // Rouge
          couleurTexte: 'text-red-600',
          bgBadge: 'bg-red-500',
        },
        {
          id: 'echec',
          label: 'Échec',
          valeur: parseInt(statsAppels?.appels_echecs || 0, 10),
          couleur: '#64748B', // Ardoise
          couleurTexte: 'text-slate-600',
          bgBadge: 'bg-slate-500',
        },
      ];

  // Calcul des tranches géométriques en SVG
  const rayonExt = 72;
  const rayonInt = 44;
  const cx = 100;
  const cy = 100;

  let angleCourant = -Math.PI / 2; // Démarrer en haut (12h)
  const tranches = donnees.map((item) => {
    const fraction = total > 0 ? item.valeur / total : 0;
    const angleDelta = fraction * 2 * Math.PI;
    const startAngle = angleCourant;
    const endAngle = angleCourant + angleDelta;
    angleCourant = endAngle;

    const pct = total > 0 ? Math.round(fraction * 100) : 0;

    // Calcul des coordonnées d'arc SVG
    const x1 = cx + rayonExt * Math.cos(startAngle);
    const y1 = cy + rayonExt * Math.sin(startAngle);
    const x2 = cx + rayonExt * Math.cos(endAngle);
    const y2 = cy + rayonExt * Math.sin(endAngle);

    const x3 = cx + rayonInt * Math.cos(endAngle);
    const y3 = cy + rayonInt * Math.sin(endAngle);
    const x4 = cx + rayonInt * Math.cos(startAngle);
    const y4 = cy + rayonInt * Math.sin(startAngle);

    const largeArcFlag = angleDelta > Math.PI ? 1 : 0;

    const path = fraction > 0.999
      ? `M ${cx} ${cy - rayonExt} A ${rayonExt} ${rayonExt} 0 1 1 ${cx - 0.001} ${cy - rayonExt} L ${cx - 0.001} ${cy - rayonInt} A ${rayonInt} ${rayonInt} 0 1 0 ${cx} ${cy - rayonInt} Z`
      : `M ${x1} ${y1} A ${rayonExt} ${rayonExt} 0 ${largeArcFlag} 1 ${x2} ${y2} L ${x3} ${y3} A ${rayonInt} ${rayonInt} 0 ${largeArcFlag} 0 ${x4} ${y4} Z`;

    return {
      ...item,
      path,
      fraction,
      pct,
    };
  });

  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100 flex flex-col justify-between">
      {/* EN-TÊTE DU CAMEMBERT */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <IconeCamembert className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs text-stone-500 font-medium">Répartition des appels</p>
            <p className="text-sm font-bold text-stone-800">Volume traité</p>
          </div>
        </div>

        {/* BOUTON COMMUTATEUR DE VUE */}
        <div className="flex bg-stone-100 p-0.5 rounded-lg text-[11px] font-medium border border-stone-200">
          <button
            type="button"
            onClick={() => {
              setVue('direction');
              setSurvolSlice(null);
            }}
            className={`px-2 py-1 rounded-md transition cursor-pointer ${
              vue === 'direction'
                ? 'bg-white text-stone-800 shadow-2xs font-semibold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Sens
          </button>
          <button
            type="button"
            onClick={() => {
              setVue('statut');
              setSurvolSlice(null);
            }}
            className={`px-2 py-1 rounded-md transition cursor-pointer ${
              vue === 'statut'
                ? 'bg-white text-stone-800 shadow-2xs font-semibold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Statut
          </button>
        </div>
      </div>

      {/* ZONE GRAPHIQUE CENTRALE */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 my-2">
        <div className="relative w-36 h-36 flex items-center justify-center">
          <svg viewBox="0 0 200 200" className="w-full h-full transform transition-all">
            {total === 0 ? (
              // Anneau neutre si aucun appel
              <circle
                cx={cx}
                cy={cy}
                r={(rayonExt + rayonInt) / 2}
                fill="none"
                stroke="#E7E5E4"
                strokeWidth={rayonExt - rayonInt}
              />
            ) : (
              tranches.map((t) => {
                if (t.valeur === 0) return null;
                const estSurvole = survolSlice === t.id;
                return (
                  <path
                    key={t.id}
                    d={t.path}
                    fill={t.couleur}
                    opacity={survolSlice ? (estSurvole ? 1 : 0.45) : 0.92}
                    className="cursor-pointer transition-all duration-200 hover:opacity-100 hover:brightness-105"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    onMouseEnter={() => setSurvolSlice(t.id)}
                    onMouseLeave={() => setSurvolSlice(null)}
                  />
                );
              })
            )}
          </svg>

          {/* TEXTE CENTRAL DANS LE DONUT */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
            {survolSlice ? (
              (() => {
                const item = tranches.find((t) => t.id === survolSlice);
                return (
                  <>
                    <span className="text-xl font-bold text-stone-800 leading-tight">
                      {item ? item.valeur : 0}
                    </span>
                    <span className="text-[10px] text-stone-500 font-medium">
                      {item ? `${item.pct}%` : ''}
                    </span>
                  </>
                );
              })()
            ) : (
              <>
                <span className="text-2xl font-bold text-stone-800 leading-tight">
                  {total}
                </span>
                <span className="text-[10px] text-stone-400 font-medium tracking-wide uppercase">
                  {total > 1 ? 'Appels' : 'Appel'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* LÉGENDE INTERACTIVE */}
        <div className="flex flex-col gap-2 min-w-[120px] text-xs">
          {tranches.map((t) => {
            const actif = survolSlice === t.id;
            return (
              <div
                key={t.id}
                onMouseEnter={() => setSurvolSlice(t.id)}
                onMouseLeave={() => setSurvolSlice(null)}
                className={`flex items-center justify-between p-1.5 rounded-lg cursor-pointer transition ${
                  actif ? 'bg-stone-100 font-semibold' : 'hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: t.couleur }}
                  ></span>
                  <span className="text-stone-700">{t.label}</span>
                </div>
                <div className="flex items-center gap-1 font-mono">
                  <span className="text-stone-800 font-bold">{t.valeur}</span>
                  <span className="text-stone-400 text-[10px]">({t.pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* PIED DE CARTE */}
      <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-400">
        <span>Vue : {vue === 'direction' ? 'Entrant / Sortant' : 'Collaboré / Non collaboré / Occupé / Manqué / Échec'}</span>
        <span className="font-mono">Total : {total}</span>
      </div>
    </div>
  );
}

export default CamembertAppels;



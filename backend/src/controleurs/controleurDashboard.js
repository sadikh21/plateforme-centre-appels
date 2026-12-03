// Contrôleur pour les tableaux de bord et indicateurs superviseur (UC6)
const db = require('../config/baseDeDonnees');
const { obtenirStatutAgent, estAgentConnecte } = require('../tempsReel/serveurSocket');

/**
 * Récupère l'ensemble des KPIs pour le tableau de bord superviseur.
 * Query params : periode ('aujourdhui' | 'semaine' | 'mois' | 'tout'), date_debut, date_fin, user_id
 */
async function obtenirKpisSuperviseur(req, res) {
  const { periode = 'tout', date_debut, date_fin, user_id } = req.query;

  // Séparation des rôles : un agent ne voit que ses propres KPIs, quel que soit
  // le user_id demandé. Seul un superviseur/admin peut consulter les KPIs
  // d'un autre agent ou la vue globale (user_id omis).
  const estSuperviseur = req.user.role === 'superviseur' || req.user.role === 'admin';
  const userIdFiltre = estSuperviseur ? user_id : req.user.id;

  try {
    // Le tableau de bord Client exclut les appels appartenant à une campagne.
    const conditionsAppels = [
      'NOT EXISTS (SELECT 1 FROM campagne_clients cc WHERE cc.call_log_id = cl.id)',
    ];
    const paramsAppels = [];

    // Filtrage temporel
    if (date_debut && date_fin) {
      conditionsAppels.push('DATE(cl.date_appel) BETWEEN ? AND ?');
      paramsAppels.push(date_debut, date_fin);
    } else if (periode === 'aujourdhui') {
      conditionsAppels.push('DATE(cl.date_appel) = CURRENT_DATE()');
    } else if (periode === 'semaine') {
      conditionsAppels.push('cl.date_appel >= DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY)');
    } else if (periode === 'mois') {
      conditionsAppels.push('cl.date_appel >= DATE_SUB(CURRENT_DATE(), INTERVAL 30 DAY)');
    }

    if (userIdFiltre) {
      conditionsAppels.push('cl.user_id = ?');
      paramsAppels.push(userIdFiltre);
    }

    const whereAppels = conditionsAppels.length > 0 ? `WHERE ${conditionsAppels.join(' AND ')}` : '';

    // 1. Indicateurs globaux d'appels
    const [statsAppels] = await db.query(
      `SELECT 
         COUNT(*) AS total_appels,
         SUM(CASE WHEN cl.direction = 'entrant' THEN 1 ELSE 0 END) AS appels_entrants,
         SUM(CASE WHEN cl.direction = 'sortant' THEN 1 ELSE 0 END) AS appels_sortants,
         SUM(CASE WHEN cl.statut IN ('decroche', 'collabore', 'non_collabore', 'occupe', 'transfere') THEN 1 ELSE 0 END) AS appels_decroches,
         SUM(CASE WHEN cl.statut = 'collabore' THEN 1 ELSE 0 END) AS appels_collabores,
         SUM(CASE WHEN cl.statut = 'non_collabore' THEN 1 ELSE 0 END) AS appels_non_collabores,
         SUM(CASE WHEN cl.statut = 'occupe' THEN 1 ELSE 0 END) AS appels_occupes,
         SUM(CASE WHEN cl.statut = 'manque' THEN 1 ELSE 0 END) AS appels_manques,
         SUM(CASE WHEN cl.statut = 'echec' THEN 1 ELSE 0 END) AS appels_echecs,
         COALESCE(ROUND(AVG(cl.duree_secondes), 0), 0) AS duree_moyenne_secondes,
         COALESCE(SUM(cl.duree_secondes), 0) AS duree_totale_secondes
       FROM call_logs cl
       ${whereAppels}`,
      paramsAppels
    );

    const resumeAppels = statsAppels[0] || {};
    const total = resumeAppels.total_appels || 0;
    const decroches = resumeAppels.appels_decroches || 0;
    // Un appel est considéré décroché dès qu'il a été pris en charge, même si
    // son statut final est ensuite « collaboré », « occupé » ou « transféré ».
    // Cela garantit que le numérateur affiché et le taux utilisent la même valeur.
    const traites = decroches;
    const tauxDecroche = total > 0 ? Math.round((decroches / total) * 100) : 0;

    // 2. Répartition des demandes
    const whereDemandes = userIdFiltre ? 'WHERE user_id = ?' : '';
    const paramsDemandes = userIdFiltre ? [userIdFiltre] : [];

    const [statsDemandes] = await db.query(`
      SELECT 
        COUNT(*) AS total_demandes,
        SUM(CASE WHEN statut = 'ouverte' THEN 1 ELSE 0 END) AS ouvertes,
        SUM(CASE WHEN statut = 'en_cours' THEN 1 ELSE 0 END) AS en_cours,
        SUM(CASE WHEN statut = 'resolue' THEN 1 ELSE 0 END) AS resolues,
        SUM(CASE WHEN statut = 'cloturee' THEN 1 ELSE 0 END) AS cloturees,
        SUM(CASE WHEN statut = 'en_attente' THEN 1 ELSE 0 END) AS en_attente,
        SUM(CASE WHEN priorite = 'critique' THEN 1 ELSE 0 END) AS priorite_critique,
        SUM(CASE WHEN priorite = 'urgent' THEN 1 ELSE 0 END) AS priorite_urgente,
        SUM(CASE WHEN priorite = 'normal' THEN 1 ELSE 0 END) AS priorite_normale,
        SUM(CASE WHEN priorite = 'faible' THEN 1 ELSE 0 END) AS priorite_faible
      FROM demandes
      ${whereDemandes}
    `, paramsDemandes);

    const resumeDemandes = statsDemandes[0] || {};

    // 3. Activité par agent. Cette supervision ne doit jamais inclure les
    // comptes superviseur ou administrateur, même dans la vue globale.
    const conditionsAgents = ["u.role = 'agent'"];
    const paramsAgent = [];
    if (!estSuperviseur) {
      conditionsAgents.push('u.id = ?');
      paramsAgent.push(req.user.id);
    }
    const conditionAgent = `WHERE ${conditionsAgents.join(' AND ')}`;

    const [agents] = await db.query(
      `SELECT 
        u.id AS agent_id,
        u.nom AS agent_nom,
        u.role,
        u.actif,
        e.numero_extension AS extension,
        COUNT(cl.id) AS total_appels,
        SUM(CASE WHEN cl.direction = 'entrant' THEN 1 ELSE 0 END) AS appels_entrants,
        SUM(CASE WHEN cl.direction = 'sortant' THEN 1 ELSE 0 END) AS appels_sortants,
        SUM(CASE WHEN cl.statut IN ('decroche', 'collabore', 'non_collabore', 'occupe', 'transfere') THEN 1 ELSE 0 END) AS appels_decroches,
        COALESCE(ROUND(AVG(cl.duree_secondes), 0), 0) AS duree_moyenne_secondes
      FROM users u
      LEFT JOIN extensions e ON u.id = e.user_id
      LEFT JOIN call_logs cl ON u.id = cl.user_id
        AND NOT EXISTS (SELECT 1 FROM campagne_clients cc WHERE cc.call_log_id = cl.id)
      ${conditionAgent}
      GROUP BY u.id, u.nom, u.role, u.actif, e.numero_extension
      ORDER BY total_appels DESC`,
      paramsAgent
    );

    const activiteAgents = agents.map((a) => ({
      ...a,
      taux_traite_pourcentage:
        a.total_appels > 0 ? Math.round((a.appels_decroches / a.total_appels) * 100) : 0,
      statut: a.extension ? obtenirStatutAgent(a.extension) : 'indisponible',
      estConnecte: a.extension ? estAgentConnecte(a.extension) : false,
    }));

    // 4. Évolution des appels par jour (derniers 7 jours)
    const conditionEvolution = userIdFiltre ? 'AND user_id = ?' : '';
    const paramsEvolution = userIdFiltre ? [userIdFiltre] : [];

    const [evolution] = await db.query(`
      SELECT 
        DATE(date_appel) AS date,
        COUNT(*) AS total,
        SUM(CASE WHEN direction = 'entrant' THEN 1 ELSE 0 END) AS entrants,
        SUM(CASE WHEN direction = 'sortant' THEN 1 ELSE 0 END) AS sortants
      FROM call_logs
      WHERE date_appel >= DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY)
        AND NOT EXISTS (SELECT 1 FROM campagne_clients cc WHERE cc.call_log_id = call_logs.id)
        ${conditionEvolution}
      GROUP BY DATE(date_appel)
      ORDER BY date ASC
    `, paramsEvolution);

    return res.status(200).json({
      kpis: {
        periode,
        appels: {
          ...resumeAppels,
          taux_decroche_pourcentage: tauxDecroche,
          appels_traites: traites,
        },
        demandes: {
          total: resumeDemandes.total_demandes || 0,
          par_statut: {
            ouverte: resumeDemandes.ouvertes || 0,
            en_cours: resumeDemandes.en_cours || 0,
            resolue: resumeDemandes.resolues || 0,
            cloturee: resumeDemandes.cloturees || 0,
            en_attente: resumeDemandes.en_attente || 0,
          },
          par_priorite: {
            critique: resumeDemandes.priorite_critique || 0,
            urgent: resumeDemandes.priorite_urgente || 0,
            normal: resumeDemandes.priorite_normale || 0,
            faible: resumeDemandes.priorite_faible || 0,
          },
        },
        activiteAgents,
        evolutionAppels: evolution,
      },
    });
  } catch (error) {
    console.error('Erreur obtenirKpisSuperviseur :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

module.exports = { obtenirKpisSuperviseur };

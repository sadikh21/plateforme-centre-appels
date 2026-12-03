// Contrôleur pour les actions liées aux appels (UC1, UC3, UC10)
const db = require('../config/baseDeDonnees');
const serviceApiYeastar = require('../services/serviceApiYeastar');
const { diffuserChangementStatut, obtenirStatutAgent } = require('../tempsReel/serveurSocket');
const { annulerMinuteurAppelManque } = require('../tempsReel/minuteriesAppels');

async function appelAccessible(user, callLogId) {
  const estGestionnaire = user.role === 'admin' || user.role === 'superviseur';
  const [logs] = await db.query(
    `SELECT id FROM call_logs WHERE id = ? ${estGestionnaire ? '' : 'AND user_id = ?'}`,
    estGestionnaire ? [callLogId] : [callLogId, user.id]
  );
  return logs.length > 0;
}

/**
 * Déclenche un appel de l'agent connecté vers un client (UC1).
 * Attendu dans le corps de la requête : { clientId }
 * L'extension de l'agent est déduite directement du token JWT (req.user.extension).
 */
async function appelerClient(req, res) {
  const { clientId, numero } = req.body;
  const userId = req.user.id;
  const extensionAgent = req.user.extension;
  const nomAgent = req.user.nom || '';

  if (!clientId && !numero) {
    return res.status(400).json({ message: 'clientId ou numero est requis' });
  }

  if (!extensionAgent) {
    return res.status(400).json({ message: 'Aucune extension associée à ce téléopérateur' });
  }

  // Vérification de la précondition UC1 : Agent en statut 'Disponible'
  const statutActuel = obtenirStatutAgent(extensionAgent);
  if (statutActuel === 'en_pause') {
    return res.status(400).json({ message: "Impossible d'initier un appel en étant en pause. Veuillez vous rendre disponible." });
  }

  try {
    let client = null;
    let numeroCible = numero;

    if (clientId) {
      // 1a. Récupérer le numéro du client en base
      const [clients] = await db.query(
        `SELECT * FROM clients c WHERE c.id = ? AND (
          c.created_by = ? OR EXISTS (SELECT 1 FROM call_logs cl WHERE cl.client_id = c.id AND cl.user_id = ?)
          OR EXISTS (SELECT 1 FROM call_logs cl WHERE cl.user_id = ? AND (cl.numero_appelant = c.telephone OR cl.numero_appele = c.telephone))
          OR ? IN ('admin', 'superviseur')
        )`,
        [clientId, userId, userId, userId, req.user.role]
      );
      if (clients.length === 0) {
        return res.status(404).json({ message: 'Client introuvable' });
      }
      client = clients[0];
      numeroCible = client.telephone;
    } else if (numero) {
      // 1b. Numéro libre composé au clavier : chercher si un client existe déjà avec ce numéro
      const [clients] = await db.query('SELECT * FROM clients WHERE telephone = ?', [numero.trim()]);
      if (clients.length > 0) {
        client = clients[0];
      }
      numeroCible = numero.trim();
    }

    // Vérifier l'extension Linkus avant de journaliser l'appel. Linkus lancera
    // l'appel côté poste via tel: ; ne pas déclencher un second appel par API PBX.
    await serviceApiYeastar.verifierExtensionLinkus(extensionAgent);

    // Journaliser l'appel comme sonnerie jusqu'à confirmation de réponse par
    // l'événement Yeastar reçu sur le WebSocket.
    const [logResult] = await db.query(
      `INSERT INTO call_logs (client_id, user_id, numero_appelant, numero_appele, direction, statut)
       VALUES (?, ?, ?, ?, 'sortant', 'sonnerie')`,
      [client ? client.id : null, userId, extensionAgent, numeroCible]
    );

    // Linkus reçoit le numéro côté poste ; le PBX notifiera l'état réel de l'appel.

    return res.status(200).json({
      message: 'Extension Linkus vérifiée, appel en attente de réponse',
      callLogId: logResult.insertId,
      numero: numeroCible,
      client,
    });
  } catch (error) {
    console.error('Erreur appelerClient :', error.message);
    if (error.code === 'LINKUS_EXTENSION_MISMATCH') {
      return res.status(409).json({ message: error.message });
    }
    if (error.code === 'LINKUS_CHECK_UNAVAILABLE') {
      return res.status(503).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Marque un appel entrant comme décroché quand l'agent clique sur "Répondre",
 * et annule le minuteur de détection d'appel manqué (UC-appel-manque).
 */
async function repondreAppel(req, res) {
  const { callLogId } = req.body;

  if (!callLogId) {
    return res.status(400).json({ message: 'callLogId est requis' });
  }

  try {
    if (!await appelAccessible(req.user, callLogId)) return res.status(404).json({ message: 'Appel introuvable' });
    await db.query(`UPDATE call_logs SET statut = 'decroche' WHERE id = ? AND statut = 'sonnerie'`, [callLogId]);
    annulerMinuteurAppelManque(callLogId);

    return res.status(200).json({ message: 'Appel marqué comme décroché' });
  } catch (error) {
    console.error('Erreur repondreAppel :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Termine un appel en cours et rétablit le statut de l'agent à 'disponible' (UC10).
 * Si l'appel n'avait jamais été décroché (bouton "Ignorer" sur une sonnerie),
 * il est immédiatement marqué "manque" plutôt que "decroche".
 */
async function terminerAppel(req, res) {
  const { callLogId, dureeSecondes, appreciation } = req.body;
  const userId = req.user.id;
  const extensionAgent = req.user.extension;
  const nomAgent = req.user.nom || '';

  // Valeurs d'appréciation métier valides pour un appel terminé normalement
  const appreciationsValides = ['collabore', 'non_collabore', 'occupe'];

  try {
    if (callLogId) {
      if (!await appelAccessible(req.user, callLogId)) return res.status(404).json({ message: 'Appel introuvable' });
      annulerMinuteurAppelManque(callLogId);

      const [logs] = await db.query('SELECT statut FROM call_logs WHERE id = ?', [callLogId]);
      if (logs.length > 0 && logs[0].statut === 'sonnerie') {
        // Jamais décroché (bouton "Ignorer") : appel manqué immédiatement
        await db.query(`UPDATE call_logs SET statut = 'manque' WHERE id = ?`, [callLogId]);
      } else if (appreciation && appreciationsValides.includes(appreciation)) {
        // Appel raccroché avec appréciation (collabore / non_collabore / occupe)
        await db.query(
          `UPDATE call_logs SET statut = ?, duree_secondes = COALESCE(?, duree_secondes) WHERE id = ?`,
          [appreciation, dureeSecondes || 0, callLogId]
        );
      } else {
        // Pas d'appréciation fournie : conserver duree_secondes uniquement
        await db.query(
          `UPDATE call_logs SET duree_secondes = COALESCE(?, duree_secondes) WHERE id = ?`,
          [dureeSecondes || 0, callLogId]
        );
      }
    }

    // Rétablir le statut à 'disponible'
    diffuserChangementStatut(userId, extensionAgent, 'disponible', nomAgent);

    return res.status(200).json({ message: 'Appel terminé et statut réinitialisé à disponible' });
  } catch (error) {
    console.error('Erreur terminerAppel :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Met un appel en cours en attente (UC14).
 */
async function mettreEnAttente(req, res) {
  const { callLogId, callId } = req.body;
  const extensionAgent = req.user.extension;

  try {
    if (callLogId && !await appelAccessible(req.user, callLogId)) return res.status(404).json({ message: 'Appel introuvable' });
    const resultat = await serviceApiYeastar.mettreEnAttente(extensionAgent, callId);

    if (callLogId) {
      await db.query(`UPDATE call_logs SET statut = 'en_attente' WHERE id = ?`, [callLogId]);
    }

    return res.status(200).json({ message: 'Appel mis en attente', resultat });
  } catch (error) {
    console.error('Erreur mettreEnAttente :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Reprend un appel mis en attente (UC14).
 */
async function reprendreAppel(req, res) {
  const { callLogId, callId } = req.body;
  const extensionAgent = req.user.extension;

  try {
    if (callLogId && !await appelAccessible(req.user, callLogId)) return res.status(404).json({ message: 'Appel introuvable' });
    const resultat = await serviceApiYeastar.reprendreAppel(extensionAgent, callId);

    if (callLogId) {
      await db.query(`UPDATE call_logs SET statut = 'decroche' WHERE id = ?`, [callLogId]);
    }

    return res.status(200).json({ message: 'Appel repris', resultat });
  } catch (error) {
    console.error('Erreur reprendreAppel :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Transfère un appel en cours vers un autre agent ou file (UC11).
 * Transmet automatiquement le contexte client à l'agent cible via Socket.io.
 */
async function transfererAppel(req, res) {
  const { callLogId, extensionCible, typeTransfert = 'froid', contexte, callId } = req.body;
  const extensionSource = req.user.extension;
  const userId = req.user.id;
  const nomAgent = req.user.nom || '';

  if (!extensionCible) {
    return res.status(400).json({ message: 'extensionCible est requise' });
  }

  try {
    if (callLogId && !await appelAccessible(req.user, callLogId)) return res.status(404).json({ message: 'Appel introuvable' });
    // 1. Déclencher le transfert auprès du PBX
    const resultat = await serviceApiYeastar.transfererAppel(
      extensionSource,
      extensionCible,
      typeTransfert,
      callId
    );

    // 2. Mettre à jour l'historique d'appel
    if (callLogId) {
      await db.query(`UPDATE call_logs SET statut = 'transfere' WHERE id = ?`, [callLogId]);
    }

    // 3. Si transfert à froid, l'agent source est libéré immédiatement
    if (typeTransfert === 'froid') {
      diffuserChangementStatut(userId, extensionSource, 'disponible', nomAgent);
    }

    return res.status(200).json({
      message: `Appel transféré avec succès (${typeTransfert})`,
      resultat,
    });
  } catch (error) {
    console.error('Erreur transfererAppel :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Récupère l'historique complet des appels avec filtres et pagination (UC3).
 * Filtres query params : direction, statut, date_debut, date_fin, user_id, client_id, q, page, limite
 */
async function obtenirHistoriqueAppels(req, res) {
  const {
    direction,
    statut,
    date_debut,
    date_fin,
    user_id,
    client_id,
    q,
    page = 1,
    limite = 20,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limiteNum = Math.max(1, Math.min(100, parseInt(limite, 10) || 20));
  const offset = (pageNum - 1) * limiteNum;

  // Séparation des rôles : un agent ne peut voir que son propre historique,
  // quel que soit le user_id demandé en paramètre. Seul un superviseur/admin
  // peut consulter l'historique d'un autre agent (ou de tous, si user_id est omis).
  const estSuperviseur = req.user.role === 'superviseur' || req.user.role === 'admin';
  const userIdFiltre = estSuperviseur ? user_id : req.user.id;

  try {
    // Un appel rattaché à campagne_clients appartient au module Campagne :
    // il ne doit jamais apparaître dans l'historique Client (UC3).
    const conditions = [
      'NOT EXISTS (SELECT 1 FROM campagne_clients cc WHERE cc.call_log_id = cl.id)',
      "u.role = 'agent'",
    ];
    const params = [];

    if (direction) {
      conditions.push('cl.direction = ?');
      params.push(direction);
    }

    if (statut) {
      conditions.push('cl.statut = ?');
      params.push(statut);
    }

    if (date_debut) {
      conditions.push('DATE(cl.date_appel) >= ?');
      params.push(date_debut);
    }

    if (date_fin) {
      conditions.push('DATE(cl.date_appel) <= ?');
      params.push(date_fin);
    }

    if (userIdFiltre) {
      conditions.push('cl.user_id = ?');
      params.push(userIdFiltre);
    }

    if (client_id) {
      conditions.push('cl.client_id = ?');
      params.push(client_id);
    }

    if (q && q.trim()) {
      conditions.push('(c.nom LIKE ? OR c.prenom LIKE ? OR c.telephone LIKE ? OR cl.numero_appelant LIKE ?)');
      const terme = `%${q.trim()}%`;
      params.push(terme, terme, terme, terme);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 1. Compter le nombre total d'appels filtrés
    const [countResult] = await db.query(
      `SELECT COUNT(*) AS total
       FROM call_logs cl
       LEFT JOIN clients c ON (cl.client_id = c.id OR (cl.client_id IS NULL AND cl.numero_appelant = c.telephone))
       LEFT JOIN users u ON cl.user_id = u.id
       ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // 2. Récupérer la page d'appels avec les jointures complètes (y compris appels inconnus)
    const [appels] = await db.query(
      `SELECT 
         cl.id,
         cl.date_appel,
         cl.direction,
         cl.statut,
         cl.duree_secondes,
         cl.numero_appelant,
         COALESCE(cl.client_id, c.id) AS client_id,
         c.prenom AS client_prenom,
         c.nom AS client_nom,
         c.telephone AS client_telephone,
         c.anonyme AS client_anonyme,
         co.id AS commune_id,
         co.nom AS commune_nom,
         d.nom AS departement_nom,
         r.nom AS region_nom,
         cl.user_id AS agent_id,
         u.nom AS agent_nom,
         e.numero_extension AS agent_extension
       FROM call_logs cl
       LEFT JOIN clients c ON (cl.client_id = c.id OR (cl.client_id IS NULL AND cl.numero_appelant = c.telephone))
       LEFT JOIN communes co ON c.commune_id = co.id
       LEFT JOIN arrondissements a ON co.arrondissement_id = a.id
       LEFT JOIN departements d ON COALESCE(a.departement_id, co.departement_id) = d.id
       LEFT JOIN regions r ON d.region_id = r.id
       LEFT JOIN users u ON cl.user_id = u.id
       LEFT JOIN extensions e ON u.id = e.user_id
       ${whereClause}
       ORDER BY cl.date_appel DESC
       LIMIT ? OFFSET ?`,
      [...params, limiteNum, offset]
    );

    return res.status(200).json({
      appels,
      pagination: {
        total,
        page: pageNum,
        limite: limiteNum,
        totalPages: Math.ceil(total / limiteNum),
      },
    });
  } catch (error) {
    console.error('Erreur obtenirHistoriqueAppels :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Récupère des statistiques rapides sur les appels (KPIs globaux ou par agent selon le rôle).
 */
async function obtenirStatistiquesRapides(req, res) {
  const estSuperviseur = req.user.role === 'superviseur' || req.user.role === 'admin';
  const userIdFiltre = estSuperviseur ? req.query.user_id : req.user.id;

  try {
    // Les statistiques suivent la même règle que l'historique : uniquement
    // les appels enregistrés par des comptes dont le rôle est « agent ».
    const filtresAppels = "NOT EXISTS (SELECT 1 FROM campagne_clients cc WHERE cc.call_log_id = cl.id) AND u.role = 'agent'";
    const whereGlobal = userIdFiltre ? `WHERE ${filtresAppels} AND cl.user_id = ?` : `WHERE ${filtresAppels}`;
    const whereJour = userIdFiltre ? `AND ${filtresAppels} AND cl.user_id = ?` : `AND ${filtresAppels}`;
    const paramsGlobal = userIdFiltre ? [userIdFiltre] : [];
    const paramsJour = userIdFiltre ? [userIdFiltre] : [];

    const [statsGlobales] = await db.query(`
      SELECT 
        COUNT(*) AS total_appels,
        SUM(CASE WHEN direction = 'entrant' THEN 1 ELSE 0 END) AS total_entrants,
        SUM(CASE WHEN direction = 'sortant' THEN 1 ELSE 0 END) AS total_sortants,
        SUM(CASE WHEN statut = 'decroche' THEN 1 ELSE 0 END) AS total_decroches,
        SUM(CASE WHEN statut = 'collabore' THEN 1 ELSE 0 END) AS total_collabores,
        SUM(CASE WHEN statut = 'non_collabore' THEN 1 ELSE 0 END) AS total_non_collabores,
        SUM(CASE WHEN statut = 'occupe' THEN 1 ELSE 0 END) AS total_occupes,
        SUM(CASE WHEN statut = 'manque' THEN 1 ELSE 0 END) AS total_manques,
        ROUND(AVG(duree_secondes), 0) AS duree_moyenne_secondes
      FROM call_logs cl
      INNER JOIN users u ON cl.user_id = u.id
      ${whereGlobal}
    `, paramsGlobal);

    const [statsAujourdhui] = await db.query(`
      SELECT 
        COUNT(*) AS appels_aujourdhui,
        SUM(CASE WHEN statut = 'decroche' THEN 1 ELSE 0 END) AS decroches_aujourdhui
      FROM call_logs cl
      INNER JOIN users u ON cl.user_id = u.id
      WHERE DATE(cl.date_appel) = CURRENT_DATE() ${whereJour}
    `, paramsJour);

    return res.status(200).json({
      statistiques: {
        ...statsGlobales[0],
        ...statsAujourdhui[0],
      },
    });
  } catch (error) {
    console.error('Erreur obtenirStatistiquesRapides :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Assigne ou met à jour la localité (et les coordonnées client) d'un appel (UC3 / UC1).
 * Corps attendu : { commune_id, nom?, prenom?, commentaire?, anonyme? }
 */
async function assignerLocaliteAppel(req, res) {
  const { id } = req.params;
  const { commune_id, nom, prenom, commentaire, anonyme } = req.body;
  const estAnonyme = !!anonyme;

  if (!commune_id) {
    return res.status(400).json({ message: 'commune_id est obligatoire' });
  }

  try {
    const [logs] = await db.query('SELECT * FROM call_logs WHERE id = ?', [id]);
    if (logs.length === 0) {
      return res.status(404).json({ message: 'Appel introuvable' });
    }
    if (!await appelAccessible(req.user, id)) return res.status(404).json({ message: 'Appel introuvable' });
    const log = logs[0];
    const telephone = log.numero_appelant;

    let clientId = log.client_id;
    const nomFinal = estAnonyme ? (nom || 'Anonyme') : (nom || `Contact ${telephone}`);

    if (clientId) {
      // Client déjà rattaché : mettre à jour sa commune et statut anonyme
      await db.query(
        `UPDATE clients 
         SET commune_id = ?, 
             nom = COALESCE(?, nom), 
             prenom = COALESCE(?, prenom),
             commentaire = COALESCE(?, commentaire),
             anonyme = COALESCE(?, anonyme)
         WHERE id = ?`,
        [commune_id, nomFinal, prenom || null, commentaire || null, anonyme !== undefined ? (estAnonyme ? 1 : 0) : null, clientId]
      );
    } else {
      // Chercher si un client avec ce téléphone existe déjà
      const [existants] = await db.query('SELECT id FROM clients WHERE telephone = ?', [telephone]);
      if (existants.length > 0) {
        clientId = existants[0].id;
        await db.query(
          `UPDATE clients 
           SET commune_id = ?, 
               nom = COALESCE(?, nom), 
               prenom = COALESCE(?, prenom),
               commentaire = COALESCE(?, commentaire),
               anonyme = COALESCE(?, anonyme)
           WHERE id = ?`,
          [commune_id, nomFinal, prenom || null, commentaire || null, anonyme !== undefined ? (estAnonyme ? 1 : 0) : null, clientId]
        );
      } else {
        // Créer le client pour ce numéro
        const [cree] = await db.query(
          `INSERT INTO clients (prenom, nom, telephone, commune_id, commentaire, anonyme) VALUES (?, ?, ?, ?, ?, ?)`,
          [prenom || null, nomFinal, telephone, commune_id, commentaire || null, estAnonyme ? 1 : 0]
        );
        clientId = cree.insertId;
      }

      // Rattacher l'appel (et tous les appels passés de ce numéro) au client
      await db.query(
        'UPDATE call_logs SET client_id = ? WHERE (id = ? OR numero_appelant = ?) AND client_id IS NULL',
        [clientId, id, telephone]
      );
    }

    // Récupérer les détails actualisés
    const [infos] = await db.query(
      `SELECT cl.*, 
              c.prenom AS client_prenom, c.nom AS client_nom, c.telephone AS client_telephone, c.anonyme AS client_anonyme,
              co.id AS commune_id, co.nom AS commune_nom, d.nom AS departement_nom, r.nom AS region_nom
       FROM call_logs cl
       LEFT JOIN clients c ON cl.client_id = c.id
       LEFT JOIN communes co ON c.commune_id = co.id
       LEFT JOIN arrondissements a ON co.arrondissement_id = a.id
       LEFT JOIN departements d ON COALESCE(a.departement_id, co.departement_id) = d.id
       LEFT JOIN regions r ON d.region_id = r.id
       WHERE cl.id = ?`,
      [id]
    );

    return res.status(200).json({
      message: 'Localité assignée avec succès',
      appel: infos[0],
    });
  } catch (error) {
    console.error('Erreur assignerLocaliteAppel :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

module.exports = {
  appelerClient,
  repondreAppel,
  terminerAppel,
  mettreEnAttente,
  reprendreAppel,
  transfererAppel,
  obtenirHistoriqueAppels,
  obtenirStatistiquesRapides,
  assignerLocaliteAppel,
};

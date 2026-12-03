// Contrôleur pour la gestion des demandes / tickets / réclamations (UC4)
const db = require('../config/baseDeDonnees');

const peutToutGerer = user => user.role === 'admin' || user.role === 'superviseur';

async function verifierAccesDemande(req, res, demandeId) {
  const [demandes] = await db.query('SELECT id, user_id FROM demandes WHERE id = ?', [demandeId]);
  if (!demandes.length) {
    res.status(404).json({ message: 'Demande introuvable' });
    return false;
  }
  if (!peutToutGerer(req.user) && Number(demandes[0].user_id) !== Number(req.user.id)) {
    res.status(403).json({ message: 'Cette demande ne vous est pas attribuée.' });
    return false;
  }
  return true;
}
const { envoyerMiseAJourDemande } = require('../services/serviceEmail');

const STATUTS_VALIDES = ['ouverte', 'en_cours', 'resolue', 'cloturee', 'en_attente'];
const PRIORITES_VALIDES = ['faible', 'normal', 'urgent', 'critique'];

/**
 * Crée une nouvelle demande liée à un client.
 */
async function creerDemande(req, res) {
  const { client_id, call_log_id, description, priorite, statut } = req.body;

  if (!client_id || !description) {
    return res.status(400).json({ message: 'Les champs client_id et description sont obligatoires' });
  }

  const prioriteChoisie = PRIORITES_VALIDES.includes(priorite) ? priorite : 'normal';
  const statutChoisi = STATUTS_VALIDES.includes(statut) ? statut : 'ouverte';
  const userId = req.user ? req.user.id : null;

  try {
    const [clients] = await db.query(
      `SELECT c.id FROM clients c WHERE c.id = ? AND (
        c.created_by = ? OR EXISTS (SELECT 1 FROM call_logs cl WHERE cl.client_id = c.id AND cl.user_id = ?)
        OR EXISTS (SELECT 1 FROM call_logs cl WHERE cl.user_id = ? AND (cl.numero_appelant = c.telephone OR cl.numero_appele = c.telephone))
        OR ? IN ('admin', 'superviseur')
      )`,
      [client_id, req.user.id, req.user.id, req.user.id, req.user.role]
    );
    if (!clients.length) return res.status(404).json({ message: 'Client introuvable' });
    let callLogId = null;
    if (call_log_id) {
      const [appels] = await db.query(
        `SELECT id, client_id FROM call_logs WHERE id = ? ${peutToutGerer(req.user) ? '' : 'AND user_id = ?'}`,
        peutToutGerer(req.user) ? [call_log_id] : [call_log_id, req.user.id]
      );
      if (!appels.length || Number(appels[0].client_id) !== Number(client_id)) {
        return res.status(400).json({ message: "L'appel ne correspond pas au client de la demande" });
      }
      callLogId = appels[0].id;
    }
    const [resultat] = await db.query(
      `INSERT INTO demandes (client_id, call_log_id, user_id, description, priorite, statut, numero_ticket)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      [client_id, callLogId, userId, String(description).trim(), prioriteChoisie, statutChoisi]
    );
    const numeroTicket = `TCK-${new Date().getFullYear()}-${String(resultat.insertId).padStart(6, '0')}`;
    await db.query('UPDATE demandes SET numero_ticket = ? WHERE id = ?', [numeroTicket, resultat.insertId]);

    const [demandes] = await db.query(
      `SELECT d.*, c.prenom AS client_prenom, c.nom AS client_nom, c.telephone AS client_telephone, c.anonyme AS client_anonyme
       FROM demandes d
       LEFT JOIN clients c ON d.client_id = c.id
       WHERE d.id = ?`,
      [resultat.insertId]
    );

    return res.status(201).json({ message: 'Demande créée', demande: demandes[0] });
  } catch (error) {
    console.error('Erreur creerDemande :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Liste l'ensemble des demandes avec filtres et pagination (UC4).
 * Query params : statut, priorite, client_id, user_id, q, page, limite
 */
async function listerDemandes(req, res) {
  const {
    statut,
    priorite,
    client_id,
    user_id,
    q,
    page = 1,
    limite = 20,
  } = req.query;

  const estSuperviseur = req.user && (req.user.role === 'superviseur' || req.user.role === 'admin');
    const userIdFiltre = estSuperviseur ? user_id : req.user.id;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limiteNum = Math.max(1, Math.min(100, parseInt(limite, 10) || 20));
  const offset = (pageNum - 1) * limiteNum;

  try {
    const conditions = [];
    const params = [];

    if (statut) {
      conditions.push('d.statut = ?');
      params.push(statut);
    }

    if (priorite) {
      conditions.push('d.priorite = ?');
      params.push(priorite);
    }

    if (client_id) {
      conditions.push('d.client_id = ?');
      params.push(client_id);
    }

    if (userIdFiltre) {
      conditions.push('d.user_id = ?');
      params.push(userIdFiltre);
    }

    if (q && q.trim()) {
      conditions.push('(d.numero_ticket LIKE ? OR d.description LIKE ? OR d.commentaire LIKE ? OR c.nom LIKE ? OR c.prenom LIKE ? OR c.telephone LIKE ?)');
      const terme = `%${q.trim()}%`;
      params.push(terme, terme, terme, terme, terme, terme);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 1. Compter le total
    const [countResult] = await db.query(
      `SELECT COUNT(*) AS total
       FROM demandes d
       LEFT JOIN clients c ON d.client_id = c.id
       ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // 2. Récupérer les demandes paginées avec les données clients et localités
    const [demandes] = await db.query(
      `SELECT 
         d.id,
         d.numero_ticket,
         d.client_id,
         d.user_id,
         d.description,
         d.priorite,
         d.statut,
         d.commentaire,
         d.date_creation,
         c.prenom AS client_prenom,
         c.nom AS client_nom,
         c.telephone AS client_telephone,
         c.anonyme AS client_anonyme,
         co.nom AS commune_nom,
         dep.nom AS departement_nom,
         r.nom AS region_nom,
         u.nom AS agent_nom
       FROM demandes d
       LEFT JOIN clients c ON d.client_id = c.id
       LEFT JOIN communes co ON c.commune_id = co.id
       LEFT JOIN arrondissements a ON co.arrondissement_id = a.id
       LEFT JOIN departements dep ON COALESCE(a.departement_id, co.departement_id) = dep.id
       LEFT JOIN regions r ON dep.region_id = r.id
       LEFT JOIN users u ON d.user_id = u.id
       ${whereClause}
       ORDER BY FIELD(d.priorite, 'critique', 'urgent', 'normal', 'faible'), d.date_creation DESC
       LIMIT ? OFFSET ?`,
      [...params, limiteNum, offset]
    );

    return res.status(200).json({
      demandes,
      pagination: {
        total,
        page: pageNum,
        limite: limiteNum,
        totalPages: Math.ceil(total / limiteNum),
      },
    });
  } catch (error) {
    console.error('Erreur listerDemandes :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Récupère le détail complet d'une demande par son ID.
 */
async function obtenirDemandeParId(req, res) {
  const { id } = req.params;

  try {
    if (!await verifierAccesDemande(req, res, id)) return;
    const [demandes] = await db.query(
      `SELECT 
         d.*,
         c.prenom AS client_prenom,
         c.nom AS client_nom,
         c.telephone AS client_telephone,
         co.nom AS commune_nom,
         dep.nom AS departement_nom,
         r.nom AS region_nom
       FROM demandes d
       LEFT JOIN clients c ON d.client_id = c.id
       LEFT JOIN communes co ON c.commune_id = co.id
       LEFT JOIN arrondissements a ON co.arrondissement_id = a.id
       LEFT JOIN departements dep ON COALESCE(a.departement_id, co.departement_id) = dep.id
       LEFT JOIN regions r ON dep.region_id = r.id
       WHERE d.id = ?`,
      [id]
    );

    if (demandes.length === 0) {
      return res.status(404).json({ message: 'Demande introuvable' });
    }

    return res.status(200).json({ demande: demandes[0] });
  } catch (error) {
    console.error('Erreur obtenirDemandeParId :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Met à jour le cycle de vie d'une demande (statut, priorité, commentaire, description) (UC4).
 */
async function mettreAJourDemande(req, res) {
  const { id } = req.params;
  const { statut, priorite, commentaire, description } = req.body;

  try {
    if (!await verifierAccesDemande(req, res, id)) return;
    const [demandeAvant] = await db.query(
      `SELECT d.id, d.numero_ticket, d.client_id, d.description, d.statut, c.email,
              CONCAT_WS(' ', c.prenom, c.nom) AS client_nom
       FROM demandes d JOIN clients c ON c.id = d.client_id WHERE d.id = ?`,
      [id]
    );
    if (!demandeAvant.length) {
      return res.status(404).json({ message: 'Demande introuvable' });
    }
    if (
      statut && ['en_cours', 'cloturee'].includes(statut) &&
      demandeAvant[0].statut !== statut && !demandeAvant[0].email
    ) {
      return res.status(400).json({
        message: "Ajoutez d'abord une adresse e-mail à la fiche du client pour lui notifier ce statut.",
      });
    }

    const updates = [];
    const params = [];

    if (statut && STATUTS_VALIDES.includes(statut)) {
      updates.push('statut = ?');
      params.push(statut);
    }

    if (priorite && PRIORITES_VALIDES.includes(priorite)) {
      updates.push('priorite = ?');
      params.push(priorite);
    }

    if (commentaire !== undefined) {
      updates.push('commentaire = ?');
      params.push(commentaire);
    }

    if (typeof description === 'string' && description.trim()) {
      updates.push('description = ?');
      params.push(description.trim());
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'Aucun champ valide à mettre à jour' });
    }

    params.push(id);
    await db.query(`UPDATE demandes SET ${updates.join(', ')} WHERE id = ?`, params);

    const [demandes] = await db.query('SELECT * FROM demandes WHERE id = ?', [id]);
    if (demandes.length === 0) {
      return res.status(404).json({ message: 'Demande introuvable' });
    }

    let avertissementEmail = null;
    if (
      statut &&
      ['en_cours', 'cloturee'].includes(statut) &&
      demandeAvant[0].statut !== statut
    ) {
      if (demandeAvant[0].email) {
        try {
          await envoyerMiseAJourDemande({
            nom: demandeAvant[0].client_nom,
            email: demandeAvant[0].email,
            numeroTicket: demandeAvant[0].numero_ticket,
            statut,
            description: typeof description === 'string' ? (description.trim() || demandeAvant[0].description) : demandeAvant[0].description,
          });
        } catch (error) {
          console.error('Erreur envoi notification de demande :', error.message);
          avertissementEmail = "Le statut a été modifié, mais l'e-mail au client n'a pas pu être envoyé.";
        }
      }
    }

    return res.status(200).json({
      message: 'Demande mise à jour',
      demande: demandes[0],
      avertissementEmail,
    });
  } catch (error) {
    console.error('Erreur mettreAJourDemande :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Met à jour le commentaire d'enquête (rétro-compatibilité).
 */
async function modifierCommentaire(req, res) {
  const { id } = req.params;
  const { commentaire } = req.body;

  try {
    if (!await verifierAccesDemande(req, res, id)) return;
    await db.query('UPDATE demandes SET commentaire = ? WHERE id = ?', [commentaire, id]);
    const [demandes] = await db.query('SELECT * FROM demandes WHERE id = ?', [id]);

    if (demandes.length === 0) {
      return res.status(404).json({ message: 'Demande introuvable' });
    }

    return res.status(200).json({ message: 'Commentaire mis à jour', demande: demandes[0] });
  } catch (error) {
    console.error('Erreur modifierCommentaire :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

module.exports = {
  creerDemande,
  listerDemandes,
  obtenirDemandeParId,
  mettreAJourDemande,
  modifierCommentaire,
};

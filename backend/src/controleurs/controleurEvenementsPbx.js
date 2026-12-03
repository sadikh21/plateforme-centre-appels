const db = require('../config/baseDeDonnees');
const { notifierAppelEntrant, notifierAppelRepondu, notifierAppelManque, notifierAppelTermine, diffuserChangementStatut } = require('../tempsReel/serveurSocket');
const { demarrerMinuteurAppelManque, annulerMinuteurAppelManque } = require('../tempsReel/minuteriesAppels');

function normaliserNumero(numero) {
  return String(numero || '').replace(/\D/g, '');
}

function numerosCorrespondent(a, b) {
  const gauche = normaliserNumero(a);
  const droite = normaliserNumero(b);
  if (!gauche || !droite) return false;
  if (gauche === droite) return true;
  // Les numéros sénégalais peuvent arriver localement ou avec l’indicatif +221.
  return gauche.length >= 9 && droite.length >= 9
    && gauche.slice(-9) === droite.slice(-9);
}

async function recevoirEvenementPbx(req, res) {
  const { event, caller, extension, pbx_call_id } = req.body;

  if (event === 'outgoing_call_state' && pbx_call_id && extension) {
    try {
      const [extensions] = await db.query(
        'SELECT user_id FROM extensions WHERE numero_extension = ? LIMIT 1',
        [extension]
      );
      if (!extensions.length) return res.status(200).json({ message: 'Extension non attribuée' });
      const userId = extensions[0].user_id;

      let [appels] = await db.query(
        `SELECT id, statut FROM call_logs
         WHERE pbx_call_id = ? AND user_id = ? AND direction = 'sortant'
         ORDER BY id DESC LIMIT 1`,
        [pbx_call_id, userId]
      );

      if (!appels.length && req.body.callee) {
        const [candidats] = await db.query(
          `SELECT id, statut, numero_appele FROM call_logs
           WHERE user_id = ? AND direction = 'sortant' AND statut = 'sonnerie'
             AND pbx_call_id IS NULL AND date_appel >= DATE_SUB(NOW(), INTERVAL 2 MINUTE)
           ORDER BY id DESC LIMIT 10`,
          [userId]
        );
        const candidat = candidats.find(appel => numerosCorrespondent(appel.numero_appele, req.body.callee));
        if (candidat) {
          await db.query('UPDATE call_logs SET pbx_call_id = ? WHERE id = ? AND pbx_call_id IS NULL', [pbx_call_id, candidat.id]);
          appels = [candidat];
        }
      }

      if (!appels.length) return res.status(200).json({ message: 'Aucun appel sortant en attente correspondant' });
      const appel = appels[0];
      const etat = String(req.body.status || '').toUpperCase();

      if (etat === 'ANSWER') {
        const [maj] = await db.query(
          `UPDATE call_logs SET statut = 'decroche',
             duree_attente_secondes = GREATEST(0, TIMESTAMPDIFF(SECOND, date_appel, NOW()))
           WHERE id = ? AND statut = 'sonnerie'`,
          [appel.id]
        );
        if (maj.affectedRows) notifierAppelRepondu(extension, { call_log_id: appel.id });
        diffuserChangementStatut(userId, extension, 'en_communication');
      } else if (etat === 'BYE') {
        if (appel.statut === 'sonnerie') {
          await db.query("UPDATE call_logs SET statut = 'manque' WHERE id = ? AND statut = 'sonnerie'", [appel.id]);
          notifierAppelManque(extension, { callLogId: appel.id });
        } else if (['decroche', 'en_attente'].includes(appel.statut)) {
          await db.query(
            `UPDATE call_logs SET duree_secondes = GREATEST(0,
               TIMESTAMPDIFF(SECOND, date_appel, NOW()) - COALESCE(duree_attente_secondes, 0))
             WHERE id = ? AND statut IN ('decroche', 'en_attente')`,
            [appel.id]
          );
          const [maj] = await db.query('SELECT duree_secondes FROM call_logs WHERE id = ?', [appel.id]);
          notifierAppelTermine(extension, { call_log_id: appel.id, duree_secondes: maj[0]?.duree_secondes || 0 });
        }
        diffuserChangementStatut(userId, extension, 'disponible');
      } else if (['ALERT', 'RING', 'EARLYMEDIA'].includes(etat)) {
        diffuserChangementStatut(userId, extension, 'en_communication');
      }
      return res.status(200).json({ message: 'État de l’appel sortant traité' });
    } catch (error) {
      console.error('Erreur état appel sortant Yeastar :', error.message);
      return res.status(500).json({ message: 'Une erreur interne est survenue.' });
    }
  }

  if (event === 'call_answered' && pbx_call_id && extension) {
    try {
      const [rows] = await db.query(
        `SELECT id, user_id FROM call_logs
         WHERE pbx_call_id = ? AND user_id = (
           SELECT user_id FROM extensions WHERE numero_extension = ? LIMIT 1
         )
         ORDER BY id DESC LIMIT 1`,
        [pbx_call_id, extension]
      );
      if (rows.length) {
        const [maj] = await db.query(
          `UPDATE call_logs SET statut = 'decroche',
             duree_attente_secondes = GREATEST(0, TIMESTAMPDIFF(SECOND, date_appel, NOW()))
           WHERE id = ? AND statut = 'sonnerie'`,
          [rows[0].id]
        );
        annulerMinuteurAppelManque(rows[0].id);
        if (maj.affectedRows) {
          notifierAppelRepondu(extension, { call_log_id: rows[0].id });
          diffuserChangementStatut(rows[0].user_id, extension, 'en_communication');
        }
      }
      return res.status(200).json({ message: 'Événement de réponse traité' });
    } catch (error) {
      console.error('Erreur événement de réponse Yeastar :', error.message);
      return res.status(500).json({ message: 'Une erreur interne est survenue.' });
    }
  }

  if (event === 'hangup' || event === 'call_end') {
    // Arrêter le minuteur et marquer manqué si l'appel entrant a sonné sans réponse.
    if (extension) {
      const [extensionsTrouvees] = await db.query(
        'SELECT * FROM extensions WHERE numero_extension = ?',
        [extension]
      );
      const userId = extensionsTrouvees.length > 0 ? extensionsTrouvees[0].user_id : null;
      if (pbx_call_id) {
        const [appels] = await db.query(
          `SELECT id, statut FROM call_logs
           WHERE pbx_call_id = ? AND user_id = ?
           ORDER BY id DESC LIMIT 1`,
          [pbx_call_id, userId]
        );
        if (appels.length) {
          annulerMinuteurAppelManque(appels[0].id);
          if (appels[0].statut === 'sonnerie') {
            await db.query("UPDATE call_logs SET statut = 'manque' WHERE id = ?", [appels[0].id]);
            notifierAppelManque(extension, { callLogId: appels[0].id });
          } else if (['decroche', 'en_attente'].includes(appels[0].statut)) {
            await db.query(
              `UPDATE call_logs
               SET duree_secondes = GREATEST(0, TIMESTAMPDIFF(SECOND, date_appel, NOW()) - COALESCE(duree_attente_secondes, 0))
               WHERE id = ?`,
              [appels[0].id]
            );
            const [maj] = await db.query('SELECT duree_secondes FROM call_logs WHERE id = ?', [appels[0].id]);
            notifierAppelTermine(extension, { call_log_id: appels[0].id, duree_secondes: maj[0]?.duree_secondes || 0 });
          }
        }
      }
      diffuserChangementStatut(userId, extension, 'disponible');
    }
    return res.status(200).json({ message: 'Événement de fin d\'appel traité' });
  }

  if (event !== 'incoming_call') {
    return res.status(200).json({ message: 'Événement reçu mais non traité (type non géré)' });
  }

  if (!caller || !extension) {
    return res.status(400).json({ message: 'Paramètres caller/extension manquants' });
  }

  try {
    // 1. Rechercher le client par son numéro de téléphone
    const [clients] = await db.query(
      `SELECT * FROM clients
       WHERE RIGHT(REGEXP_REPLACE(telephone, '[^0-9]', ''), 9) = RIGHT(?, 9)
       ORDER BY id ASC LIMIT 1`,
      [caller]
    );
    const clientTrouve = clients.length > 0 ? clients[0] : null;

    // 2. Trouver l'agent associé à cette extension (pour journaliser l'appel)
    const [extensionsTrouvees] = await db.query(
      'SELECT * FROM extensions WHERE numero_extension = ?',
      [extension]
    );
    const userId = extensionsTrouvees.length > 0 ? extensionsTrouvees[0].user_id : null;

    if (pbx_call_id && userId) {
      const [appelsExistants] = await db.query(
        `SELECT id FROM call_logs
         WHERE pbx_call_id = ? AND user_id = ? AND direction = 'entrant' LIMIT 1`,
        [pbx_call_id, userId]
      );
      if (appelsExistants.length) {
        return res.status(200).json({ message: 'Appel déjà reçu; événement ignoré' });
      }
    }

    // 3. Journaliser l'appel entrant avec le statut "sonnerie" — il ne devient
    // "decroche" que si l'agent répond explicitement (POST /api/calls/repondre),
    // et "manque" automatiquement après 30s sans réponse (voir minuteriesAppels.js).
    const [insertResult] = await db.query(
      `INSERT INTO call_logs (pbx_call_id, client_id, user_id, numero_appelant, numero_appele, direction, statut)
       VALUES (?, ?, ?, ?, ?, 'entrant', 'sonnerie')`,
      [pbx_call_id || null, clientTrouve ? clientTrouve.id : null, userId, caller, extension]
    );

    demarrerMinuteurAppelManque(insertResult.insertId, extension, userId);

    // 4. Si le client existe, récupérer toutes ses demandes (historique complet)
    let demandes = [];
    if (clientTrouve) {
      const [resultatDemandes] = await db.query(
        'SELECT * FROM demandes WHERE client_id = ? ORDER BY date_creation DESC',
        [clientTrouve.id]
      );
      demandes = resultatDemandes;
    }

    // 5. Pousser l'information vers le navigateur de l'agent via WebSocket
    notifierAppelEntrant(extension, {
      call_log_id: insertResult.insertId,
      numeroAppelant: caller,
      client: clientTrouve,
      demandes,
    });

    // 6. Mettre à jour le statut de l'agent à 'en_communication' (UC10)
    diffuserChangementStatut(userId, extension, 'en_communication');

    return res.status(200).json({ message: 'Événement traité, téléopérateur notifié' });
  } catch (error) {
    console.error('Erreur recevoirEvenementPbx :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

// Permet au client WebSocket Yeastar de réutiliser le traitement du webhook
// sans effectuer une requête HTTP vers le backend lui-même.
async function traiterEvenementPbx(payload) {
  let statusCode = 200;
  let body = null;
  const res = {
    status(code) { statusCode = code; return this; },
    json(value) { body = value; return this; },
  };
  await recevoirEvenementPbx({ body: payload }, res);
  if (statusCode >= 400) throw new Error(body?.message || 'Échec du traitement de l’événement PBX');
  return body;
}

module.exports = { recevoirEvenementPbx, traiterEvenementPbx };

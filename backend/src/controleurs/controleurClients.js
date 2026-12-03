const db = require("../config/baseDeDonnees");

const REQUETE_COMMUNE_JOIN = `
  LEFT JOIN communes co ON c.commune_id = co.id
  LEFT JOIN arrondissements a ON co.arrondissement_id = a.id
  LEFT JOIN departements d ON COALESCE(a.departement_id, co.departement_id) = d.id
  LEFT JOIN regions r ON d.region_id = r.id
`;

const CHAMPS_COMMUNE = `
  co.nom AS commune_nom, a.nom AS arrondissement_nom,
  d.nom AS departement_nom, r.nom AS region_nom
`;

const peutToutGerer = user => user.role === 'admin' || user.role === 'superviseur';

async function verifierAccesClient(user, clientId) {
  if (peutToutGerer(user)) return true;
  const [acces] = await db.query(
    `SELECT 1 FROM clients c
     WHERE c.id = ? AND (
       c.created_by = ? OR EXISTS (
         SELECT 1 FROM call_logs cl WHERE cl.client_id = c.id AND cl.user_id = ?
       ) OR EXISTS (
         SELECT 1 FROM call_logs cl WHERE cl.user_id = ? AND
           (cl.numero_appelant = c.telephone OR cl.numero_appele = c.telephone)
       )
     ) LIMIT 1`,
    [clientId, user.id, user.id, user.id]
  );
  return acces.length > 0;
}

/**
 * Crée un nouveau client.
 * Si `anonyme` est vrai, la localité (commune_id) devient obligatoire,
 * et le nom est optionnel (par défaut "Anonyme").
 */
async function creerClient(req, res) {
  const { prenom, nom, telephone, email, commune_id, anonyme } = req.body;
  const estAnonyme = !!anonyme;
  const emailNormalise = String(email || "").trim().toLowerCase() || null;

  if (!telephone) {
    return res
      .status(400)
      .json({ message: "Le champ telephone est obligatoire" });
  }

  if (estAnonyme) {
    if (!commune_id) {
      return res
        .status(400)
        .json({
          message: "La localité est obligatoire pour un client anonyme",
        });
    }
  } else if (!nom) {
    return res.status(400).json({ message: "Le champ nom est obligatoire" });
  }
  if (emailNormalise && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalise)) {
    return res.status(400).json({ message: "L'adresse e-mail est invalide" });
  }

  const nomFinal = estAnonyme ? nom || "Anonyme" : nom;

  try {
    const [existants] = await db.query(
      "SELECT * FROM clients WHERE telephone = ?",
      [telephone]
    );
    let clientId;

    if (existants.length > 0) {
      clientId = existants[0].id;
      if (!await verifierAccesClient(req.user, clientId)) {
        return res.status(403).json({ message: 'Ce numéro correspond à un dossier auquel votre compte n’a pas accès.' });
      }
      await db.query(
        "UPDATE clients SET nom = COALESCE(?, nom), prenom = COALESCE(?, prenom), email = COALESCE(?, email), commune_id = COALESCE(?, commune_id), anonyme = ? WHERE id = ?",
        [
          nomFinal,
          prenom || null,
          emailNormalise,
          commune_id || null,
          estAnonyme ? 1 : 0,
          clientId,
        ]
      );
    } else {
      const [resultat] = await db.query(
        `INSERT INTO clients (prenom, nom, telephone, email, commune_id, anonyme, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          prenom || null,
          nomFinal,
          telephone,
          emailNormalise,
          commune_id || null,
          estAnonyme ? 1 : 0,
          req.user.id,
        ]
      );
      clientId = resultat.insertId;
    }

    // Rattacher automatiquement tous les appels de ce numéro (inconnus précédents) dans call_logs
    await db.query(
      `UPDATE call_logs SET client_id = ? WHERE numero_appelant = ? AND client_id IS NULL ${peutToutGerer(req.user) ? '' : 'AND user_id = ?'}`,
      peutToutGerer(req.user) ? [clientId, telephone] : [clientId, telephone, req.user.id]
    );

    const [clients] = await db.query(
      `SELECT c.*, ${CHAMPS_COMMUNE} FROM clients c ${REQUETE_COMMUNE_JOIN} WHERE c.id = ?`,
      [clientId]
    );

    return res
      .status(201)
      .json({ message: "Client enregistré", client: clients[0] });
  } catch (error) {
    console.error("Erreur creerClient :", error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Liste tous les clients avec le nom de leur commune.
 */
async function listerClients(req, res) {
  try {
    const filtreAgent = req.user.role === 'agent';
    const [clients] = await db.query(
      `SELECT c.id, c.prenom, c.nom, c.telephone, c.email, c.anonyme, ${CHAMPS_COMMUNE}
       FROM clients c ${REQUETE_COMMUNE_JOIN}
       ${filtreAgent ? `WHERE c.created_by = ? OR EXISTS (
         SELECT 1 FROM call_logs cl WHERE cl.client_id = c.id AND cl.user_id = ?
       ) OR EXISTS (
         SELECT 1 FROM call_logs cl WHERE cl.user_id = ? AND
           (cl.numero_appelant = c.telephone OR cl.numero_appele = c.telephone)
       )` : ''}
       ORDER BY c.nom, c.prenom`
      , filtreAgent ? [req.user.id, req.user.id, req.user.id] : []
    );
    return res.status(200).json({ clients });
  } catch (error) {
    console.error("Erreur listerClients :", error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Récupère un client avec toutes ses demandes, triées par priorité.
 */
async function obtenirClientAvecDemandes(req, res) {
  const { id } = req.params;

  try {
    if (!await verifierAccesClient(req.user, id)) {
      return res.status(404).json({ message: 'Client introuvable' });
    }
    const [clients] = await db.query(
      `SELECT c.*, ${CHAMPS_COMMUNE} FROM clients c ${REQUETE_COMMUNE_JOIN} WHERE c.id = ?`,
      [id]
    );
    if (clients.length === 0) {
      return res.status(404).json({ message: "Client introuvable" });
    }

    const [demandes] = await db.query(
      `SELECT * FROM demandes WHERE client_id = ? ${peutToutGerer(req.user) ? '' : 'AND user_id = ?'}
       ORDER BY FIELD(priorite, 'critique', 'urgent', 'normal', 'faible'), date_creation DESC`,
      peutToutGerer(req.user) ? [id] : [id, req.user.id]
    );

    return res.status(200).json({ client: clients[0], demandes });
  } catch (error) {
    console.error("Erreur obtenirClientAvecDemandes :", error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Met à jour la commune, le commentaire et/ou le statut anonyme d'un client.
 * Si le client est (ou devient) anonyme, la localité reste obligatoire.
 */
async function modifierClient(req, res) {
  const { id } = req.params;
  const { commune_id, commentaire, anonyme, email } = req.body;

  try {
    if (!await verifierAccesClient(req.user, id)) {
      return res.status(404).json({ message: 'Client introuvable' });
    }
    const emailNormalise = email === undefined ? undefined : (String(email || "").trim().toLowerCase() || null);
    if (emailNormalise && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalise)) {
      return res.status(400).json({ message: "L'adresse e-mail est invalide" });
    }
    if (anonyme !== undefined) {
      const estAnonyme = !!anonyme;
      if (estAnonyme && !commune_id) {
        return res
          .status(400)
          .json({
            message: "La localité est obligatoire pour un client anonyme",
          });
      }
      await db.query(
        "UPDATE clients SET commune_id = ?, commentaire = ?, anonyme = ?, email = COALESCE(?, email) WHERE id = ?",
        [commune_id || null, commentaire, estAnonyme ? 1 : 0, emailNormalise ?? null, id]
      );
    } else {
      await db.query(
        "UPDATE clients SET commune_id = ?, commentaire = ?, email = COALESCE(?, email) WHERE id = ?",
        [commune_id || null, commentaire, emailNormalise ?? null, id]
      );
    }
    if (emailNormalise === null) {
      await db.query("UPDATE clients SET email = NULL WHERE id = ?", [id]);
    }
    const [clients] = await db.query(
      `SELECT c.*, ${CHAMPS_COMMUNE} FROM clients c ${REQUETE_COMMUNE_JOIN} WHERE c.id = ?`,
      [id]
    );

    if (clients.length === 0) {
      return res.status(404).json({ message: "Client introuvable" });
    }

    return res
      .status(200)
      .json({ message: "Client mis à jour", client: clients[0] });
  } catch (error) {
    console.error("Erreur modifierClient :", error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

module.exports = {
  creerClient,
  listerClients,
  obtenirClientAvecDemandes,
  modifierClient,
};

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/baseDeDonnees');
const { diffuserChangementStatut, obtenirStatutAgent, estAgentConnecte } = require('../tempsReel/serveurSocket');
const crypto = require('crypto');
const { envoyerLienActivation } = require('../services/serviceEmail');

const hacherTokenActivation = token => crypto.createHash('sha256').update(token).digest('hex');
async function creerActivationCompte(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expireLe = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db.query('DELETE FROM activations_comptes WHERE user_id = ?', [userId]);
  await db.query(
    'INSERT INTO activations_comptes (user_id, token_hash, expire_le) VALUES (?, ?, ?)',
    [userId, hacherTokenActivation(token), expireLe]
  );
  return token;
}

/**
 * Connecte un utilisateur avec son compte (email + mot de passe).
 * L'extension est un poste téléphonique associé au compte, jamais son identité.
 */
async function login(req, res) {
    const { identifiant, extension, email, mot_de_passe, motDePasse } = req.body || {};
  const rawPassword = mot_de_passe || motDePasse;
  const loginId = (identifiant || extension || email || '').trim();

  if (!loginId || !rawPassword) {
    return res.status(400).json({ message: 'Email et mot de passe requis' });
  }

  try {
    let utilisateur = null;
    let numeroExtension = null;

    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [loginId]);
    if (users.length > 0) {
      utilisateur = users[0];
      const [extUser] = await db.query(
        'SELECT numero_extension FROM extensions WHERE user_id = ?',
        [utilisateur.id]
      );
      numeroExtension = extUser.length > 0 ? extUser[0].numero_extension : null;
    }

    if (!utilisateur) {
      return res.status(401).json({ message: 'Identifiants incorrects' });
    }

    if (!utilisateur.actif) {
      return res.status(403).json({ message: 'Compte désactivé. Veuillez contacter votre administrateur.' });
    }

    const motDePasseValide = await bcrypt.compare(rawPassword, utilisateur.mot_de_passe);
    if (!motDePasseValide) {
      return res.status(401).json({ message: 'Identifiants incorrects' });
    }

    if (utilisateur.role === 'agent' && !numeroExtension) {
      return res.status(403).json({ message: 'Aucune extension téléphonique n’est attribuée à ce compte. Contactez l’administrateur.' });
    }
    const token = jwt.sign(
      { id: utilisateur.id, extension: numeroExtension, role: utilisateur.role, ver: utilisateur.token_version },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );
    res.cookie('cc_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      ...(req.body?.se_souvenir ? { maxAge: 8 * 60 * 60 * 1000 } : {}),
    });

    // Initialiser le statut en mémoire à 'disponible' si l'utilisateur dispose d'une extension
    if (numeroExtension) {
      diffuserChangementStatut(utilisateur.id, numeroExtension, 'disponible', utilisateur.nom);
    }

    return res.status(200).json({
      utilisateur: {
        id: utilisateur.id,
        nom: utilisateur.nom,
        email: utilisateur.email,
        role: utilisateur.role,
        extension: numeroExtension,
        statut: 'disponible',
      },
    });
  } catch (error) {
    console.error('Erreur login :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Inscription d'un nouvel utilisateur / agent (UC8).
 * Corps attendu : { nom, email, mot_de_passe, extension?, role? }
 */
async function inscription(req, res) {
  return res.status(403).json({ message: "La création de compte est réservée à l'administrateur." });
}

/**
 * Modifie le statut de disponibilité d'un agent (UC10).
 * Corps attendu : { statut, agent_id? }
 * Statuts valides : 'disponible' | 'en_pause' | 'indisponible' | 'en_communication'
 */
async function changerStatut(req, res) {
  const { statut, agent_id } = req.body;
  const userConnecte = req.user;

  const statutsAutorises = ['disponible', 'en_pause', 'indisponible', 'en_communication'];
  if (!statut || !statutsAutorises.includes(statut)) {
    return res.status(400).json({
      message: `Statut invalide. Valeurs acceptées : ${statutsAutorises.join(', ')}`,
    });
  }

  try {
    let cibleId = userConnecte.id;
    let cibleExtension = userConnecte.extension;
    let cibleNom = userConnecte.nom || '';

    // Si un superviseur/admin force le statut d'un autre agent (UC10 Scénario 1b)
    if (agent_id && Number(agent_id) !== Number(userConnecte.id)) {
      if (userConnecte.role !== 'superviseur' && userConnecte.role !== 'admin') {
        return res.status(403).json({ message: "Action réservée aux superviseurs et administrateurs" });
      }

      const [cibleUsers] = await db.query(
        `SELECT u.id, u.nom, e.numero_extension
         FROM users u
         LEFT JOIN extensions e ON u.id = e.user_id
         WHERE u.id = ?`,
        [agent_id]
      );

      if (cibleUsers.length === 0) {
        return res.status(404).json({ message: 'Téléopérateur cible introuvable' });
      }

      cibleId = cibleUsers[0].id;
      cibleExtension = cibleUsers[0].numero_extension;
      cibleNom = cibleUsers[0].nom;
    }

    // Diffuser via Socket.io
    diffuserChangementStatut(cibleId, cibleExtension, statut, cibleNom);

    return res.status(200).json({
      message: 'Statut mis à jour avec succès',
      agent: {
        id: cibleId,
        extension: cibleExtension,
        statut,
      },
    });
  } catch (error) {
    console.error('Erreur changerStatut :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Liste l'ensemble des agents et leurs statuts temps réel (pour superviseurs/tableaux de bord).
 */
async function listerStatutsAgents(req, res) {
  try {
    const campagneId = Number(req.query.campagne_id);
    let filtre = '';
    const params = [];
    if (campagneId) {
      if (req.user.role === 'superviseur') {
        const [campagnes] = await db.query('SELECT id FROM campagnes WHERE id = ? AND COALESCE(superviseur_id, cree_par) = ?', [campagneId, req.user.id]);
        if (!campagnes.length) return res.status(403).json({ message: "Cette campagne appartient à un autre superviseur" });
      } else if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Action réservée aux superviseurs et administrateurs' });
      }
      // Un agent déjà rattaché à une autre campagne active n'est pas sélectionnable.
      filtre = ` WHERE NOT EXISTS (
        SELECT 1 FROM campagne_agents ca
        JOIN campagnes c ON c.id = ca.campagne_id
        WHERE ca.agent_id = u.id AND ca.campagne_id <> ? AND c.statut = 'active'
      ) `;
      params.push(campagneId);
    }
    const [agents] = await db.query(
      `SELECT u.id, u.nom, u.email, u.role, u.actif, e.numero_extension AS extension
       FROM users u
       LEFT JOIN extensions e ON u.id = e.user_id
       ${filtre}
       ORDER BY u.nom`
      , params
    );

    const agentsAvecStatut = agents.map((agent) => ({
      ...agent,
      statut: agent.extension ? obtenirStatutAgent(agent.extension) : 'indisponible',
      estConnecte: agent.extension ? estAgentConnecte(agent.extension) : false,
    }));

    return res.status(200).json({ agents: agentsAvecStatut });
  } catch (error) {
    console.error('Erreur listerStatutsAgents :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

function estAdministrateur(req, res) {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ message: 'Cette action est réservée aux administrateurs.' });
    return false;
  }
  return true;
}

async function listerUtilisateurs(req, res) {
  if (!estAdministrateur(req, res)) return;
  try {
    const [utilisateurs] = await db.query(
      `SELECT u.id, u.nom, u.email, u.role, u.actif, u.date_creation,
              e.numero_extension AS extension
       FROM users u
       LEFT JOIN extensions e ON e.user_id = u.id
       ORDER BY u.actif DESC, u.nom ASC`
    );
    return res.json({ utilisateurs });
  } catch (error) {
    console.error('Erreur liste utilisateurs :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

async function creerUtilisateur(req, res) {
  if (!estAdministrateur(req, res)) return;
  const { nom, email, extension, role = 'agent' } = req.body || {};
  const roleValide = ['agent', 'superviseur', 'admin'].includes(role) ? role : null;
  if (!nom?.trim() || !email?.trim() || !roleValide) {
    return res.status(400).json({ message: 'Nom, email et rôle sont obligatoires.' });
  }
  const extensionNormalisee = extension?.trim();
  try {
    const [existants] = await db.query('SELECT id FROM users WHERE email = ?', [email.trim()]);
    if (existants.length) return res.status(409).json({ message: 'Cette adresse email est déjà utilisée.' });
    if (extensionNormalisee) {
      const [extensions] = await db.query('SELECT id FROM extensions WHERE numero_extension = ?', [extensionNormalisee]);
      if (extensions.length) return res.status(409).json({ message: 'Cette extension est déjà attribuée.' });
    }
    // Hash aléatoire : aucun mot de passe utilisable n'est connu de l'administrateur.
    const hash = await bcrypt.hash(crypto.randomBytes(48).toString('hex'), 12);
    const [resultat] = await db.query(
      'INSERT INTO users (nom, email, mot_de_passe, role, actif) VALUES (?, ?, ?, ?, 1)',
      [nom.trim(), email.trim(), hash, roleValide]
    );
    if (extensionNormalisee) {
      await db.query('INSERT INTO extensions (user_id, numero_extension) VALUES (?, ?)', [resultat.insertId, extensionNormalisee]);
    }
    const tokenActivation = await creerActivationCompte(resultat.insertId);
    let avertissementEmail = null;
    try {
      await envoyerLienActivation({ nom: nom.trim(), email: email.trim(), role: roleValide, token: tokenActivation });
    } catch (error) {
      console.error('Compte créé mais lien d’activation non envoyé :', error.message);
      avertissementEmail = error.message;
    }
    return res.status(201).json({
      message: avertissementEmail ? 'Compte créé, mais e-mail d’activation non envoyé.' : 'Compte créé et lien d’activation envoyé.',
      emailEnvoye: !avertissementEmail,
      avertissementEmail,
    });
  } catch (error) {
    console.error('Erreur création utilisateur :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

async function modifierUtilisateur(req, res) {
  if (!estAdministrateur(req, res)) return;
  const id = Number(req.params.id);
  const { nom, email, role, extension, actif } = req.body || {};
  const roleValide = ['agent', 'superviseur', 'admin'].includes(role) ? role : null;
  const actifNormalise = actif === true || actif === 1 || actif === '1';
  if (!id || !nom?.trim() || !email?.trim() || !roleValide || ![true, false, 0, 1, '0', '1'].includes(actif)) {
    return res.status(400).json({ message: 'Informations de compte invalides.' });
  }
  if (id === req.user.id && !actifNormalise) {
    return res.status(400).json({ message: 'Vous ne pouvez pas désactiver votre propre compte.' });
  }
  try {
    const [emailPris] = await db.query('SELECT id FROM users WHERE email = ? AND id <> ?', [email.trim(), id]);
    if (emailPris.length) return res.status(409).json({ message: 'Cette adresse email est déjà utilisée.' });
    const extensionNormalisee = extension?.trim();
    if (extension?.trim()) {
      const [extensionPrise] = await db.query('SELECT id FROM extensions WHERE numero_extension = ? AND user_id <> ?', [extension.trim(), id]);
      if (extensionPrise.length) return res.status(409).json({ message: 'Cette extension est déjà attribuée.' });
    }
    const [resultat] = await db.query(
      'UPDATE users SET nom = ?, email = ?, role = ?, actif = ? WHERE id = ?',
      [nom.trim(), email.trim(), roleValide, actifNormalise ? 1 : 0, id]
    );
    if (!resultat.affectedRows) return res.status(404).json({ message: 'Compte introuvable.' });
    await db.query('DELETE FROM extensions WHERE user_id = ?', [id]);
    if (extension?.trim()) {
      await db.query('INSERT INTO extensions (user_id, numero_extension) VALUES (?, ?)', [id, extension.trim()]);
    }
    return res.json({ message: 'Compte mis à jour.' });
  } catch (error) {
    console.error('Erreur modification utilisateur :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

async function renvoyerLienActivation(req, res) {
  if (!estAdministrateur(req, res)) return;
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ message: 'Compte invalide.' });
  try {
    const [users] = await db.query('SELECT id, nom, email, role, actif FROM users WHERE id = ?', [id]);
    if (!users.length) return res.status(404).json({ message: 'Compte introuvable.' });
    const user = users[0];
    if (!user.actif) return res.status(400).json({ message: 'Réactivez le compte avant d’envoyer un lien.' });
    const token = await creerActivationCompte(user.id);
    await envoyerLienActivation({ nom: user.nom, email: user.email, role: user.role, token });
    return res.json({ message: 'Nouveau lien d’activation envoyé.' });
  } catch (error) {
    console.error('Erreur envoi lien activation :', error.message);
    return res.status(500).json({ message: "Le lien d’activation n'a pas pu être envoyé. Vérifiez la configuration SMTP." });
  }
}

async function definirMotDePasseActivation(req, res) {
  const { token, nouveau_mot_de_passe } = req.body || {};
  if (!token || !nouveau_mot_de_passe || nouveau_mot_de_passe.length < 12) {
    return res.status(400).json({ message: 'Le lien d’activation et un mot de passe de 12 caractères minimum sont requis.' });
  }
  try {
    const tokenHash = hacherTokenActivation(token);
    const [activations] = await db.query(
      `SELECT id, user_id FROM activations_comptes
       WHERE token_hash = ? AND utilise_le IS NULL AND expire_le > NOW()`,
      [tokenHash]
    );
    if (!activations.length) {
      return res.status(400).json({ message: 'Ce lien est invalide, expiré ou a déjà été utilisé.' });
    }
    const activation = activations[0];
    const hash = await bcrypt.hash(nouveau_mot_de_passe, 12);
    await db.query('UPDATE users SET mot_de_passe = ?, token_version = token_version + 1 WHERE id = ?', [hash, activation.user_id]);
    await db.query('UPDATE activations_comptes SET utilise_le = NOW() WHERE id = ? AND utilise_le IS NULL', [activation.id]);
    return res.json({ message: 'Mot de passe défini. Vous pouvez maintenant vous connecter.' });
  } catch (error) {
    console.error('Erreur activation compte :', error.message);
    return res.status(500).json({ message: "Impossible d'activer le compte." });
  }
}

async function changerMonMotDePasse(req, res) {
  const { mot_de_passe_actuel, nouveau_mot_de_passe } = req.body || {};
  if (!mot_de_passe_actuel || !nouveau_mot_de_passe || nouveau_mot_de_passe.length < 12) {
    return res.status(400).json({ message: 'Le mot de passe actuel et un nouveau mot de passe de 12 caractères minimum sont requis.' });
  }
  try {
    const [users] = await db.query('SELECT mot_de_passe FROM users WHERE id = ?', [req.user.id]);
    if (!users.length || !(await bcrypt.compare(mot_de_passe_actuel, users[0].mot_de_passe))) {
      return res.status(400).json({ message: 'Le mot de passe actuel est incorrect.' });
    }
    const hash = await bcrypt.hash(nouveau_mot_de_passe, 12);
    await db.query('UPDATE users SET mot_de_passe = ?, token_version = token_version + 1 WHERE id = ?', [hash, req.user.id]);
    res.clearCookie('cc_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
    return res.json({ message: 'Mot de passe modifié avec succès.' });
  } catch (error) {
    console.error('Erreur changement mot de passe :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

async function supprimerUtilisateur(req, res) {
  if (!estAdministrateur(req, res)) return;
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ message: 'Compte invalide.' });
  if (id === req.user.id) return res.status(400).json({ message: 'Vous ne pouvez pas supprimer votre propre compte.' });
  try {
    // L'historique et les campagnes sont conservés, mais ne restent plus
    // affectés à un compte supprimé.
    await db.query('UPDATE campagne_clients SET agent_id = NULL WHERE agent_id = ?', [id]);
    await db.query('UPDATE campagnes SET cree_par = NULL WHERE cree_par = ?', [id]);
    const [resultat] = await db.query('DELETE FROM users WHERE id = ?', [id]);
    if (!resultat.affectedRows) return res.status(404).json({ message: 'Compte introuvable.' });
    return res.json({ message: 'Compte supprimé.' });
  } catch (error) {
    console.error('Erreur suppression utilisateur :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

module.exports = {
  login,
  inscription,
  changerStatut,
  listerStatutsAgents,
  listerUtilisateurs,
  creerUtilisateur,
  modifierUtilisateur,
  renvoyerLienActivation,
  definirMotDePasseActivation,
  changerMonMotDePasse,
  supprimerUtilisateur,
};


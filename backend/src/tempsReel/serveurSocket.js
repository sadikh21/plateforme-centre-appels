// Serveur Socket.io — gestion du temps réel (Screen Pop UC2, Statuts UC10)
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const db = require('../config/baseDeDonnees');
const { lireCookie } = require('../intergiciels/intergicielAuth');
const obtenirOriginesFrontend = require('../config/originesFrontend');

let io = null;

// Associe une extension d'agent (ex: "100") à son socket de connexion.
const socketsParExtension = new Map();

// Mémorise le statut en mémoire de chaque extension (ex: 'disponible', 'en_pause', 'en_communication', 'indisponible')
const statutsParExtension = new Map();

/**
 * Initialise Socket.io sur le serveur HTTP existant.
 */
function initialiserSocket(serveurHttp) {
  const originesFrontend = obtenirOriginesFrontend();

  io = new Server(serveurHttp, {
    cors: {
      origin: originesFrontend,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const origineRecue = socket.handshake.headers.origin;
      const hoteRecu = socket.handshake.headers.host;
      // Le navigateur omet parfois Origin sur le polling HTTP same-origin.
      // En développement seulement, on reconnaît alors l'hôte frontend autorisé.
      const origineAbsenteAutorisee = !origineRecue
        && process.env.NODE_ENV !== 'production'
        && originesFrontend.some(origine => {
          try {
            return new URL(origine).host === hoteRecu;
          } catch {
            return false;
          }
        });
      if (!originesFrontend.includes(origineRecue) && !origineAbsenteAutorisee) {
        console.warn('[SOCKET] Origine refusée :', JSON.stringify({ origineRecue: origineRecue || null, hoteRecu: hoteRecu || null, originesAutorisees: originesFrontend }));
        return next(new Error('Origine non autorisée'));
      }
      const token = lireCookie({ headers: socket.handshake.headers }, 'cc_session');
      if (!token) return next(new Error('Authentification requise'));
      const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      const [users] = await db.query(
        `SELECT u.id, u.nom, u.email, u.role, u.actif, u.token_version, e.numero_extension AS extension
         FROM users u LEFT JOIN extensions e ON e.user_id = u.id WHERE u.id = ? LIMIT 1`,
        [payload.id]
      );
      if (!users.length || !users[0].actif || Number(payload.ver) !== Number(users[0].token_version)) return next(new Error('Session invalide'));
      const { token_version: _versionSession, ...utilisateur } = users[0];
      socket.data.user = utilisateur;
      next();
    } catch {
      next(new Error('Session invalide ou expirée'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[SOCKET] Nouvelle connexion : ${socket.id}`);
    socket.join(`utilisateur:${socket.data.user.id}`);
    if (['admin', 'superviseur'].includes(socket.data.user.role)) socket.join('supervision');

    // Enregistrement de l'extension de l'agent
    socket.on('enregistrer_extension', (extension) => {
      const extensionAuthentifiee = socket.data.user.extension;
      if (!extensionAuthentifiee || String(extension) !== String(extensionAuthentifiee)) return;
      extension = String(extensionAuthentifiee);
      socketsParExtension.set(extension, socket.id);
      if (!statutsParExtension.has(extension)) {
        statutsParExtension.set(extension, 'disponible');
      }
      console.log(`[SOCKET] Extension ${extension} connectée (statut: ${statutsParExtension.get(extension)})`);

      // Émettre le statut initial à l'agent
      socket.emit('statut_actuel', {
        extension,
        statut: statutsParExtension.get(extension),
      });

      // Diffuser à toute l'équipe (superviseurs)
      diffuserChangementStatut(null, extension, statutsParExtension.get(extension));
    });

    // Changement manuel de statut par l'agent via socket
    socket.on('changer_statut', ({ statut } = {}) => {
      const extension = socket.data.user.extension;
      if (!extension) return;
      if (['disponible', 'en_pause', 'indisponible', 'en_communication'].includes(statut)) {
        statutsParExtension.set(extension, statut);
        diffuserChangementStatut(null, extension, statut);
      }
    });

    socket.on('disconnect', () => {
      for (const [extension, socketId] of socketsParExtension.entries()) {
        if (socketId === socket.id) {
          socketsParExtension.delete(extension);
          statutsParExtension.set(extension, 'indisponible');
          diffuserChangementStatut(null, extension, 'indisponible');
          console.log(`[SOCKET] Déconnexion extension : ${extension}`);
        }
      }
    });
  });

  return io;
}

/**
 * Envoie un événement "appel entrant" à l'agent connecté sur une extension donnée (UC2).
 */
function notifierAppelEntrant(extension, donnees) {
  if (!io) {
    console.error('[SOCKET] Socket.io non initialisé');
    return;
  }

  const socketId = socketsParExtension.get(extension);
  if (!socketId) {
    console.warn(`[SOCKET] Aucun agent connecté sur l'extension ${extension}, notification ignorée`);
    return;
  }

  io.to(socketId).emit('appel_entrant', donnees);
  console.log(`[SOCKET] Notification "appel_entrant" envoyée à l'extension ${extension}`);
}

/** Informe le poste du téléopérateur qu'il a répondu à l'appel dans Linkus. */
function notifierAppelRepondu(extension, donnees) {
  if (!io) return;
  const socketId = socketsParExtension.get(extension);
  if (socketId) io.to(socketId).emit('appel_repondu', donnees);
}

/** Informe l’agent que le PBX a terminé un appel qui avait été décroché. */
function notifierAppelTermine(extension, donnees) {
  if (!io) return;
  const socketId = socketsParExtension.get(extension);
  if (socketId) io.to(socketId).emit('appel_termine', donnees);
}

/**
 * Notifie l'agent qu'un appel entrant vient d'être automatiquement déclaré
 * manqué (30s sans réponse), pour que son interface retire la sonnerie affichée.
 */
function notifierAppelManque(extension, donnees) {
  if (!io) return;

  const socketId = socketsParExtension.get(extension);
  if (!socketId) return;

  io.to(socketId).emit('appel_manque', donnees);
  console.log(`[SOCKET] Notification "appel_manque" envoyée à l'extension ${extension}`);
}

/**
 * Diffuse le changement de statut d'un agent à l'ensemble des clients connectés (UC10).
 */
function diffuserChangementStatut(agentId, extension, statut, nom = '') {
  if (!io) return;

  if (extension) {
    statutsParExtension.set(extension, statut);
  }

  io.to('supervision').emit('changement_statut_agent', {
    agentId,
    extension,
    statut,
    nom,
    date: new Date().toISOString(),
  });
  console.log(`[SOCKET] Statut diffusé : Ext ${extension} -> ${statut}`);
}

async function diffuserMiseAJourCampagne(campagneId, type) {
  if (!io) return;
  try {
    const [utilisateurs] = await db.query(
      `SELECT DISTINCT u.id
       FROM campagnes c
       JOIN users u ON u.actif = 1 AND (
         u.role = 'admin'
         OR (u.role = 'superviseur' AND COALESCE(c.superviseur_id, c.cree_par) = u.id)
         OR (u.role = 'agent' AND (
           EXISTS (SELECT 1 FROM campagne_agents ca WHERE ca.campagne_id = c.id AND ca.agent_id = u.id)
           OR EXISTS (SELECT 1 FROM campagne_clients cc WHERE cc.campagne_id = c.id AND cc.agent_id = u.id)
         ))
       )
       WHERE c.id = ?`,
      [campagneId]
    );
    const rooms = utilisateurs.map(({ id }) => `utilisateur:${id}`);
    if (rooms.length) io.to(rooms).emit('campagne_mise_a_jour', { campagneId: Number(campagneId), type });
  } catch (error) {
    console.error('[SOCKET] Impossible de diffuser la mise à jour de campagne :', error.message);
  }
}

/**
 * Obtient le statut actuel d'une extension.
 */
function obtenirStatutAgent(extension) {
  return statutsParExtension.get(extension) || 'indisponible';
}

/**
 * Vérifie si une extension est actuellement connectée via socket.
 */
function estAgentConnecte(extension) {
  return socketsParExtension.has(extension);
}

module.exports = {
  initialiserSocket,
  notifierAppelEntrant,
  notifierAppelRepondu,
  notifierAppelTermine,
  notifierAppelManque,
  diffuserChangementStatut,
  diffuserMiseAJourCampagne,
  obtenirStatutAgent,
  estAgentConnecte,
};

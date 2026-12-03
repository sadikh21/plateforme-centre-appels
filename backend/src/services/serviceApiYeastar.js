// Service centralisant toute la communication avec l'API Yeastar.
// Couvre : authentification API, vérification Linkus,
// mise en attente, reprise, transfert et raccrochage.
//
// La configuration (host, identifiants) est lue depuis la table config_pbx en base
// de données, ce qui permet de la modifier depuis l'interface admin sans redémarrer
// le serveur. Le token d'accès est mis en cache et invalidé automatiquement lors
// d'une mise à jour de configuration.

const axios = require('axios').create({ maxRedirects: 0, timeout: 8000 });
const db = require('../config/baseDeDonnees');
const { dechiffrerSecret } = require('./serviceSecrets');
const validerHotePbx = require('./validerHotePbx');

// Cache du token d'accès Yeastar
let cachedToken = null;
let tokenExpiration = null;

/**
 * Invalide le cache du token. Appelé après chaque mise à jour de la config PBX
 * pour forcer une ré-authentification avec les nouveaux paramètres.
 */
function invaliderCache() {
  cachedToken = null;
  tokenExpiration = null;
}

/**
 * Lit la configuration PBX depuis la base de données.
 * @returns {{ host: string, api_user: string, api_password: string }}
 */
async function lireConfigPbx() {
  const [rows] = await db.query(
    'SELECT host, api_user, api_password FROM config_pbx WHERE id = 1'
  );
  if (!rows.length || !rows[0].host?.trim()) {
    throw new Error(
      'Configuration PBX non renseignée. Allez dans Administration → Configuration PBX.'
    );
  }
  return {
    ...rows[0],
    host: await validerHotePbx(rows[0].host),
    api_password: dechiffrerSecret(rows[0].api_password),
  };
}

/**
 * Authentifie l'application auprès de l'API Yeastar et récupère un token.
 * Le token est mis en cache (durée : expires_in - 60 s) pour éviter de se
 * ré-authentifier à chaque appel.
 */
async function getAccessToken() {
  const now = Date.now();

  if (cachedToken && tokenExpiration && now < tokenExpiration) {
    return cachedToken;
  }

  const config = await lireConfigPbx();

  try {
    const response = await axios.post(
      `${config.host}/openapi/v1.0/get_token`,
      { username: config.api_user, password: config.api_password },
      { headers: { 'User-Agent': 'Callcenter-ANSD/1.0' }, timeout: 8000 }
    );

    cachedToken = response.data.access_token;
    // Yeastar Cloud renvoie access_token_expire_time; expires_in est gardé
    // en repli pour les versions qui utilisent encore ce nom.
    const dureeToken = Number(
      response.data.access_token_expire_time || response.data.expires_in || 1800
    );
    tokenExpiration = now + Math.max(dureeToken - 60, 60) * 1000;

    return cachedToken;
  } catch (error) {
    console.error('Erreur authentification API Yeastar :', error.message);
    throw new Error("Impossible de s'authentifier auprès du PBX Yeastar");
  }
}

/**
 * Vérifie que l'extension attribuée dans Callcenter est bien connectée à
 * Linkus Desktop sur le PBX. Le contrôle se fait côté serveur avant l'appel.
 */
async function verifierExtensionLinkus(extensionAgent) {
  const extensionAttendue = String(extensionAgent || '').trim();
  if (!extensionAttendue) {
    const error = new Error('Aucune extension n’est associée à votre compte Callcenter.');
    error.code = 'LINKUS_EXTENSION_MISMATCH';
    throw error;
  }

  const config = await lireConfigPbx();
  const token = await getAccessToken();

  let response;
  try {
    response = await axios.get(`${config.host}/openapi/v1.0/extension/search`, {
      params: {
        access_token: token,
        search_value: extensionAttendue,
        page: 1,
        page_size: 50,
      },
      headers: { 'User-Agent': 'Callcenter-ANSD/1.0' },
    });
  } catch (cause) {
    console.error('[YEASTAR] Vérification Linkus impossible :', cause.message);
    const error = new Error('Impossible de vérifier l’extension Linkus auprès du PBX. Appel annulé.');
    error.code = 'LINKUS_CHECK_UNAVAILABLE';
    throw error;
  }

  const donnees = response.data;
  if (donnees?.errcode !== undefined && Number(donnees.errcode) !== 0) {
    const error = new Error('Impossible de vérifier l’extension Linkus auprès du PBX. Appel annulé.');
    error.code = 'LINKUS_CHECK_UNAVAILABLE';
    throw error;
  }

  const extensionPbx = (Array.isArray(donnees?.data) ? donnees.data : []).find(
    extension => String(extension.number ?? '').trim() === extensionAttendue
  );
  const linkusDesktopEnLigne = Number(
    extensionPbx?.online_status?.linkus_desktop?.status
  ) === 1;

  if (!extensionPbx || !linkusDesktopEnLigne) {
    const error = new Error(
      `Appel bloqué : l’extension Callcenter ${extensionAttendue} n’est pas connectée à Linkus Desktop. Connectez Linkus avec cette même extension.`
    );
    error.code = 'LINKUS_EXTENSION_MISMATCH';
    throw error;
  }

  return extensionAttendue;
}

/**
 * Met un appel en attente côté PBX (UC14).
 * @param {string} extension - Extension de l'agent
 * @param {string} [callId]  - Identifiant unique de l'appel côté PBX
 */
async function mettreEnAttente(extension, callId) {
  const config = await lireConfigPbx();
  const token = await getAccessToken();

  try {
    const response = await axios.post(
      `${config.host}/openapi/v1.0/call/hold`,
      { extension, call_id: callId },
      { headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'Callcenter-ANSD/1.0' }, timeout: 8000 }
    );
    return response.data;
  } catch (error) {
    console.error('Erreur lors de la mise en attente :', error.message);
    throw new Error('Le PBX n’a pas pu mettre l’appel en attente');
  }
}

/**
 * Reprend un appel mis en attente (UC14).
 * @param {string} extension - Extension de l'agent
 * @param {string} [callId]  - Identifiant unique de l'appel côté PBX
 */
async function reprendreAppel(extension, callId) {
  const config = await lireConfigPbx();
  const token = await getAccessToken();

  try {
    const response = await axios.post(
      `${config.host}/openapi/v1.0/call/unhold`,
      { extension, call_id: callId },
      { headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'Callcenter-ANSD/1.0' }, timeout: 8000 }
    );
    return response.data;
  } catch (error) {
    console.error("Erreur lors de la reprise de l'appel :", error.message);
    throw new Error('Le PBX n’a pas pu reprendre l’appel');
  }
}

/**
 * Transfère un appel en cours vers une autre extension (UC11).
 * @param {string} extensionSource  - Extension de l'agent effectuant le transfert
 * @param {string} extensionCible   - Extension destinataire
 * @param {string} [typeTransfert]  - 'blind' (froid) ou 'attended' (chaud)
 * @param {string} [callId]         - Identifiant de l'appel
 */
async function transfererAppel(extensionSource, extensionCible, typeTransfert = 'blind', callId) {
  const config = await lireConfigPbx();
  const token = await getAccessToken();

  try {
    const response = await axios.post(
      `${config.host}/openapi/v1.0/call/transfer`,
      {
        from: extensionSource,
        to: extensionCible,
        type: typeTransfert === 'chaud' ? 'attended' : 'blind',
        call_id: callId,
      },
      { headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'Callcenter-ANSD/1.0' }, timeout: 8000 }
    );
    return response.data;
  } catch (error) {
    console.error("Erreur lors du transfert de l'appel :", error.message);
    throw new Error('Le PBX n’a pas pu transférer l’appel');
  }
}

/**
 * Raccroche un appel côté PBX.
 * @param {string} extension - Extension concernée
 * @param {string} [callId]  - Identifiant de l'appel
 */
async function raccrocherAppel(extension, callId) {
  const config = await lireConfigPbx();
  const token = await getAccessToken();

  try {
    const response = await axios.post(
      `${config.host}/openapi/v1.0/call/hangup`,
      { extension, call_id: callId },
      { headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'Callcenter-ANSD/1.0' }, timeout: 8000 }
    );
    return response.data;
  } catch (error) {
    console.error('Erreur lors du raccrochage PBX :', error.message);
    throw new Error('Le PBX n’a pas pu raccrocher l’appel');
  }
}

module.exports = {
  invaliderCache,
  getAccessToken,
  verifierExtensionLinkus,
  mettreEnAttente,
  reprendreAppel,
  transfererAppel,
  raccrocherAppel,
};

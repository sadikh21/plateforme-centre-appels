// Contrôleur pour la configuration du PBX Yeastar.
// Permet à l'administrateur de lire, sauvegarder et tester les paramètres
// de connexion au PBX depuis l'interface web, sans redémarrer le serveur.

const db = require('../config/baseDeDonnees');
const { invaliderCache } = require('../services/serviceApiYeastar');
const axios = require('axios').create({ maxRedirects: 0, timeout: 8000 });
const { chiffrerSecret, dechiffrerSecret } = require('../services/serviceSecrets');
const validerHotePbx = require('../services/validerHotePbx');

/**
 * Vérifie que l'utilisateur connecté est un administrateur.
 * Renvoie false et répond 403 si ce n'est pas le cas.
 */
function estAdmin(req, res) {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ message: 'Cette action est réservée aux administrateurs.' });
    return false;
  }
  return true;
}

/**
 * GET /api/admin/pbx-config
 * Renvoie l'hôte et l'identifiant API. Le mot de passe n'est JAMAIS renvoyé.
 */
async function lireConfig(req, res) {
  if (!estAdmin(req, res)) return;

  try {
    const [rows] = await db.query(
      'SELECT host, api_user, dernier_test_ok, mis_a_jour_le FROM config_pbx WHERE id = 1'
    );

    if (!rows.length) {
      return res.json({ host: '', api_user: '', dernier_test_ok: null });
    }

    return res.json({
      host: rows[0].host,
      api_user: rows[0].api_user,
      dernier_test_ok: rows[0].dernier_test_ok,
      mis_a_jour_le: rows[0].mis_a_jour_le,
    });
  } catch (error) {
    console.error('Erreur lecture config PBX :', error.message);
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * PUT /api/admin/pbx-config
 * Sauvegarde les paramètres de connexion au PBX.
 * Si `api_password` est absent ou vide, le mot de passe existant est conservé.
 */
async function sauvegarderConfig(req, res) {
  if (!estAdmin(req, res)) return;

  const { host, api_user, api_password } = req.body || {};

  if (!host?.trim() || !api_user?.trim()) {
    return res.status(400).json({ message: 'L\'URL du PBX et l\'identifiant API sont obligatoires.' });
  }
  try {
    const hoteValide = await validerHotePbx(host);
    if (api_password?.trim()) {
      // Mise à jour complète (mot de passe fourni)
      await db.query(
        `UPDATE config_pbx
         SET host = ?, api_user = ?, api_password = ?, mis_a_jour_par = ?
         WHERE id = 1`,
        [hoteValide, api_user.trim(), chiffrerSecret(api_password.trim()), req.user.id]
      );
    } else {
      // Mise à jour sans changer le mot de passe
      await db.query(
        `UPDATE config_pbx
         SET host = ?, api_user = ?, mis_a_jour_par = ?
         WHERE id = 1`,
        [hoteValide, api_user.trim(), req.user.id]
      );
    }

    // Invalider le token Yeastar mis en cache pour forcer une ré-authentification
    // avec les nouveaux paramètres au prochain appel.
    invaliderCache();

    return res.json({ message: 'Configuration PBX enregistrée.' });
  } catch (error) {
    console.error('Erreur sauvegarde config PBX :', error.message);
    return res.status(error.statusCode || 500).json({ message: error.statusCode ? error.message : 'Impossible d’enregistrer la configuration PBX.' });
  }
}

/**
 * POST /api/admin/pbx-config/tester
 * Lit la configuration depuis la base et tente de récupérer un token Yeastar
 * (POST /openapi/v1.0/get_token). Renvoie { succes, message }.
 */
async function testerConnexion(req, res) {
  if (!estAdmin(req, res)) return;

  try {
    const [rows] = await db.query(
      'SELECT host, api_user, api_password FROM config_pbx WHERE id = 1'
    );

    if (!rows.length || !rows[0].host?.trim()) {
      return res.json({
        succes: false,
        message: 'Aucune configuration enregistrée. Renseignez l\'URL du PBX et les identifiants, puis enregistrez avant de tester.',
      });
    }

      const { api_user } = rows[0];
      const host = await validerHotePbx(rows[0].host);
      const api_password = dechiffrerSecret(rows[0].api_password);

    try {
      const reponse = await axios.post(
        `${host}/openapi/v1.0/get_token`,
        { username: api_user, password: api_password },
        { headers: { 'User-Agent': 'Callcenter-ANSD/1.0' }, timeout: 8000 }
      );

      if (reponse.data?.access_token) {
        // Mémoriser la date du dernier test réussi
        await db.query(
          'UPDATE config_pbx SET dernier_test_ok = NOW() WHERE id = 1'
        );
        return res.json({ succes: true, message: 'Connexion au PBX réussie. Token obtenu.' });
      }

      return res.json({
        succes: false,
        message: `Le PBX a répondu mais sans access_token. Réponse : ${JSON.stringify(reponse.data)}`,
      });
    } catch (erreurPbx) {
      return res.json({
        succes: false,
        message: 'Impossible de joindre le PBX ou de vérifier les identifiants. Consultez les journaux serveur pour le diagnostic.',
      });
    }
  } catch (error) {
    console.error('Erreur test connexion PBX :', error.message);
    return res.status(error.statusCode || 500).json({ message: error.statusCode ? error.message : 'Impossible de tester la connexion PBX.' });
  }
}

module.exports = { lireConfig, sauvegarderConfig, testerConnexion };

// Middleware qui vérifie que l'utilisateur est authentifié (token JWT)
// et attache ses informations à req.user pour les contrôleurs suivants.
const jwt = require('jsonwebtoken');
const db = require('../config/baseDeDonnees');

function lireCookie(req, nom) {
  const cookies = req.headers.cookie || '';
  const entree = cookies.split(';').map(partie => partie.trim()).find(partie => partie.startsWith(`${nom}=`));
  return entree ? decodeURIComponent(entree.slice(nom.length + 1)) : null;
}

async function verifierAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = lireCookie(req, 'cc_session') || (
    process.env.NODE_ENV !== 'production' && authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : null
  );
  if (!token) return res.status(401).json({ message: 'Authentification requise' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const [users] = await db.query(
      `SELECT u.id, u.nom, u.email, u.role, u.actif, u.token_version, e.numero_extension AS extension
       FROM users u LEFT JOIN extensions e ON e.user_id = u.id WHERE u.id = ? LIMIT 1`,
      [payload.id]
    );
    if (!users.length || !users[0].actif || Number(payload.ver) !== Number(users[0].token_version)) {
      return res.status(401).json({ message: 'Session invalide ou compte désactivé' });
    }
    const { token_version: _versionSession, ...utilisateur } = users[0];
    req.user = utilisateur;
    next();
  } catch (error) {
    if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') {
      console.error('Erreur vérification session :', error.message);
      return res.status(500).json({ message: 'Erreur de vérification de session' });
    }
    return res.status(401).json({ message: 'Token invalide ou expiré' });
  }
}

verifierAuth.lireCookie = lireCookie;
module.exports = verifierAuth;

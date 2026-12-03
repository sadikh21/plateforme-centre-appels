require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const routesAppels = require('./routes/routesAppels');
const routesEvenementsPbx = require('./routes/routesEvenementsPbx');
const routesClients = require('./routes/routesClients');
const routesDemandes = require('./routes/routesDemandes');
const routesAuth = require('./routes/routesAuth');
const routesGeo = require('./routes/routesGeo');
const routesDashboard = require('./routes/routesDashboard');
const routesCampagnes = require('./routes/routesCampagnes');
const routesConfigPbx = require('./routes/routesConfigPbx');
const { initialiserSocket } = require('./tempsReel/serveurSocket');
const { archiverCampagnesExpirees } = require('./services/serviceArchivageCampagnes');
const { demarrerSurveillanceEvenements } = require('./services/serviceEvenementsYeastar');
const obtenirOriginesFrontend = require('./config/originesFrontend');

const app = express();
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.includes('change_moi')) {
  throw new Error('JWT_SECRET doit être remplacé par un secret aléatoire d’au moins 32 caractères.');
}
if (process.env.NODE_ENV === 'production' && !/^[a-f0-9]{64}$/i.test(process.env.PBX_ENCRYPTION_KEY || '')) {
  throw new Error('En production, PBX_ENCRYPTION_KEY doit contenir 64 caractères hexadécimaux.');
}
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
const originesFrontend = obtenirOriginesFrontend();
if (process.env.NODE_ENV === 'production' && !originesFrontend[0]?.startsWith('https://')) {
  throw new Error('FRONTEND_URL doit utiliser HTTPS en production.');
}
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", 'ws:', 'wss:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
}));

// Ces deux middlewares doivent être déclarés AVANT toutes les routes,
// sinon req.body reste undefined pour les routes déclarées avant eux et CORS bloque le frontend.
app.use(cors({ origin: originesFrontend, credentials: true }));
app.use(express.json({ limit: '1mb' }));

// Les appels navigateur qui modifient l’état doivent provenir de l’origine publiée.
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origine = req.get('Origin');
  if (!originesFrontend.includes(origine)) return res.status(403).json({ message: 'Origine non autorisée.' });
  next();
});

app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use('/api/auth/activation', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }));

// Routes de l'API
app.use('/api/geo', routesGeo);
app.use('/api/calls', routesAppels);
// Le webhook historique est désactivé par défaut. L'intégration Yeastar actuelle
// utilise une connexion WebSocket sortante ouverte par le backend.
if (process.env.NODE_ENV !== 'production' && process.env.PBX_WEBHOOK_ENABLED === '1') {
  app.use('/api/pbx-events', routesEvenementsPbx);
}
app.use('/api/clients', routesClients);
app.use('/api/demandes', routesDemandes);
app.use('/api/auth', routesAuth);
app.use('/api/dashboard', routesDashboard);
app.use('/api/campagnes', routesCampagnes);
app.use('/api/admin', routesConfigPbx);

app.use((error, _req, res, _next) => {
  console.error('[HTTP] Requête rejetée :', error.message);
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'Fichier limité à 10 Mo.' });
  if (error instanceof SyntaxError && error.status === 400) return res.status(400).json({ message: 'Corps JSON invalide.' });
  return res.status(error.status && error.status < 500 ? error.status : 500).json({ message: 'La requête n’a pas pu être traitée.' });
});

// Le serveur HTTP est créé séparément pour pouvoir y attacher Socket.io (UC2 — Screen Pop)
const server = http.createServer(app);
server.requestTimeout = 30_000;
server.headersTimeout = 35_000;

// Initialisation du canal temps réel (Socket.io) pour pousser le Screen Pop vers les agents
initialiserSocket(server);
demarrerSurveillanceEvenements();

const intervalleArchivageCampagnes = setInterval(() => {
  archiverCampagnesExpirees().catch(error => {
    console.error('[CAMPAGNES] Erreur archivage automatique :', error.message);
  });
}, 60 * 60 * 1000);
intervalleArchivageCampagnes.unref();
archiverCampagnesExpirees().catch(error => {
  console.error('[CAMPAGNES] Erreur archivage au démarrage :', error.message);
});

const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '127.0.0.1' : '0.0.0.0');
server.listen(PORT, HOST, () => {
  console.log(`Serveur backend démarré sur http://${HOST}:${PORT}`);
});
module.exports = server;

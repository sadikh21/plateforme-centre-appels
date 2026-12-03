// Routes de gestion de la configuration du PBX Yeastar.
// Toutes les routes sont protégées : authentification JWT + rôle administrateur.

const express = require('express');
const router = express.Router();
const intergicielAuth = require('../intergiciels/intergicielAuth');
const exigerRole = require('../intergiciels/exigerRole');
const { lireConfig, sauvegarderConfig, testerConnexion } = require('../controleurs/controleurConfigPbx');

// GET  /api/admin/pbx-config        — lire host + api_user (jamais le mot de passe)
router.use(intergicielAuth, exigerRole('admin'));
router.get('/pbx-config', lireConfig);

// PUT  /api/admin/pbx-config        — enregistrer host + api_user + api_password (optionnel)
router.put('/pbx-config', sauvegarderConfig);

// POST /api/admin/pbx-config/tester — tenter get_token sur le PBX et renvoyer succès/échec
router.post('/pbx-config/tester', testerConnexion);

module.exports = router;

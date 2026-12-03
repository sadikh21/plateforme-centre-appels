const express = require('express');
const router = express.Router();
const controleurEvenementsPbx = require('../controleurs/controleurEvenementsPbx');

// POST /api/pbx-events — webhook HTTP historique, activé explicitement seulement
// pour les essais. La connexion Yeastar actuelle utilise le WebSocket sortant.
router.post('/', controleurEvenementsPbx.recevoirEvenementPbx);

module.exports = router;

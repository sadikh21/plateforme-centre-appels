const express = require('express');
const router = express.Router();
const controleurAppels = require('../controleurs/controleurAppels');
const intergicielAuth = require('../intergiciels/intergicielAuth');
const exigerRole = require('../intergiciels/exigerRole');
const exigerOperateur = exigerRole('agent', 'superviseur');

router.use(intergicielAuth);

// POST /api/calls/dial — déclenche un appel de l'agent connecté vers un client (UC1)
router.post('/dial', exigerOperateur, controleurAppels.appelerClient);

// POST /api/calls/repondre — marque l'appel comme décroché et annule le minuteur d'appel manqué
router.post('/repondre', exigerOperateur, controleurAppels.repondreAppel);

// POST /api/calls/hangup — termine l'appel et repasse l'agent en disponible (UC10)
router.post('/hangup', exigerOperateur, controleurAppels.terminerAppel);

// POST /api/calls/hold — met l'appel en attente (UC14)
router.post('/hold', exigerOperateur, controleurAppels.mettreEnAttente);

// POST /api/calls/unhold — reprend l'appel en attente (UC14)
router.post('/unhold', exigerOperateur, controleurAppels.reprendreAppel);

// POST /api/calls/transfer — transfère l'appel vers un autre agent/file (UC11)
router.post('/transfer', exigerOperateur, controleurAppels.transfererAppel);

// GET /api/calls/history — consulte l'historique complet des appels avec filtres (UC3)
router.get('/history', controleurAppels.obtenirHistoriqueAppels);

// GET /api/calls/stats — statistiques rapides d'appels
router.get('/stats', controleurAppels.obtenirStatistiquesRapides);

// PATCH /api/calls/:id/localite — assigne ou met à jour la localité d'un appel (UC3 / UC1)
router.patch('/:id/localite', controleurAppels.assignerLocaliteAppel);

module.exports = router;

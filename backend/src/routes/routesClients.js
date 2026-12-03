const express = require('express');
const router = express.Router();
const controleurClients = require('../controleurs/controleurClients');
const intergicielAuth = require('../intergiciels/intergicielAuth');

router.use(intergicielAuth);

// GET /api/clients — liste tous les clients
router.get('/', controleurClients.listerClients);

// GET /api/clients/:id — un client avec toutes ses demandes triées par priorité
router.get('/:id', controleurClients.obtenirClientAvecDemandes);

// POST /api/clients — créer un nouveau client
router.post('/', controleurClients.creerClient);

// PATCH /api/clients/:id — modifier localité et/ou commentaire d'un client
router.patch('/:id', controleurClients.modifierClient);

module.exports = router;

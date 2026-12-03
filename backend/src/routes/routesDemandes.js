const express = require('express');
const router = express.Router();
const controleurDemandes = require('../controleurs/controleurDemandes');

const intergicielAuth = require('../intergiciels/intergicielAuth');

// Routes des demandes / tickets / réclamations (UC4)
router.get('/', intergicielAuth, controleurDemandes.listerDemandes);
router.get('/:id', intergicielAuth, controleurDemandes.obtenirDemandeParId);
router.post('/', intergicielAuth, controleurDemandes.creerDemande);
router.patch('/:id', intergicielAuth, controleurDemandes.mettreAJourDemande);
router.patch('/:id/commentaire', intergicielAuth, controleurDemandes.modifierCommentaire);

module.exports = router;
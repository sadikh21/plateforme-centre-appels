const express = require('express');
const router = express.Router();
const controleurGeo = require('../controleurs/controleurGeo');
const intergicielAuth = require('../intergiciels/intergicielAuth');

// Le référentiel est consommé par l'application après connexion et ne doit
// pas être exposé comme une API publique sur Internet.
router.use(intergicielAuth);

router.get('/regions', controleurGeo.listerRegions);
router.get('/departements', controleurGeo.listerDepartements);
router.get('/arrondissements', controleurGeo.listerArrondissements);
router.get('/communes', controleurGeo.listerCommunes);
router.get('/communes/recherche', controleurGeo.rechercherCommunes);

module.exports = router;

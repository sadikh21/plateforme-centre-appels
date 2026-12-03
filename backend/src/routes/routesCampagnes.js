const express = require('express');
const router = express.Router();
const multer = require('multer');
const intergicielAuth = require('../intergiciels/intergicielAuth');

// Stockage en mémoire pour le fichier Excel téléversé
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const extension = file.originalname.toLowerCase().split('.').pop();
    callback(null, ['xlsx', 'csv'].includes(extension));
  },
});

const {
  listerCampagnes,
  listerCampagnesArchivees,
  listerSuperviseursDisponibles,
  creerCampagne,
  modifierCampagne,
  supprimerCampagne,
  archiverCampagne,
  televerserExcelCampagne,
  creerContactsCampagne,
  listerClientsCampagne,
  affecterAgentClient,
  affecterLotClients,
  modifierLotClients,
  supprimerLotClients,
  modifierLocaliteClientCampagne,
  modifierCommentaireClientCampagne,
  repartirClientsAutomatique,
  cloturerAppelCampagne,
  obtenirHistoriqueCampagne,
  obtenirKpisCampagne
} = require('../controleurs/controleurCampagnes');

// Toutes les routes nécessitent l'authentification JWT
router.use(intergicielAuth);

// Réservé aux superviseurs/admin : création, modification, import, affectation.
function exigerSuperviseur(req, res, next) {
  if (req.user.role !== 'superviseur' && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Action réservée aux superviseurs' });
  }
  next();
}

// Routes de gestion des campagnes (lecture ouverte à tous les authentifiés,
// écriture réservée au superviseur)
router.get('/', listerCampagnes);
router.get('/archives', listerCampagnesArchivees);
router.get('/superviseurs-disponibles', listerSuperviseursDisponibles);
router.post('/', exigerSuperviseur, creerCampagne);
router.put('/:id', exigerSuperviseur, modifierCampagne);
router.patch('/:id/archiver', exigerSuperviseur, archiverCampagne);
router.delete('/:id', exigerSuperviseur, supprimerCampagne);
router.post('/upload', exigerSuperviseur, upload.single('fichier'), televerserExcelCampagne);
router.post('/contacts', exigerSuperviseur, creerContactsCampagne);
router.get('/:id/kpis', obtenirKpisCampagne);
router.get('/history', obtenirHistoriqueCampagne);
router.get('/:id/history', obtenirHistoriqueCampagne);

// Routes des clients de campagne
router.get('/:id/clients', listerClientsCampagne);
router.patch('/clients/:clientId/affecter', exigerSuperviseur, affecterAgentClient);
router.post('/:id/affecter-lot', exigerSuperviseur, affecterLotClients);
router.patch('/:id/clients/lot', exigerSuperviseur, modifierLotClients);
router.delete('/:id/clients/lot', exigerSuperviseur, supprimerLotClients);
router.patch('/clients/:clientId/localite', modifierLocaliteClientCampagne);
router.patch('/clients/:clientId/commentaire', modifierCommentaireClientCampagne);
router.post('/:id/repartir-auto', exigerSuperviseur, repartirClientsAutomatique);
router.post('/clients/:clientId/cloturer', cloturerAppelCampagne);

module.exports = router;

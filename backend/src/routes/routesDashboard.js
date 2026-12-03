const express = require('express');
const router = express.Router();
const controleurDashboard = require('../controleurs/controleurDashboard');
const intergicielAuth = require('../intergiciels/intergicielAuth');
const exigerRole = require('../intergiciels/exigerRole');

// GET /api/dashboard/kpis — KPIs consolidés et activité des agents (UC6)
router.get('/kpis', intergicielAuth, exigerRole('superviseur', 'admin'), controleurDashboard.obtenirKpisSuperviseur);

module.exports = router;

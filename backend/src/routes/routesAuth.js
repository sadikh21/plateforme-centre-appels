const express = require('express');
const router = express.Router();
const controleurAuth = require('../controleurs/controleurAuth');

const intergicielAuth = require('../intergiciels/intergicielAuth');
const exigerRole = require('../intergiciels/exigerRole');

// POST /api/auth/login — connexion d'un agent/utilisateur (extension ou email + mot de passe) (UC8)
router.post('/login', controleurAuth.login);
router.get('/me', intergicielAuth, (req, res) => res.json({ utilisateur: req.user }));
router.post('/logout', intergicielAuth, (req, res) => {
  res.clearCookie('cc_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
  res.status(204).end();
});

// POST /api/auth/register — création d'un compte utilisateur / agent (UC8)
router.post('/register', controleurAuth.inscription);
router.post('/activation/definir-mot-de-passe', controleurAuth.definirMotDePasseActivation);

// PATCH /api/auth/statut — modification du statut de disponibilité (UC10)
router.patch('/statut', intergicielAuth, controleurAuth.changerStatut);
router.patch('/me/password', intergicielAuth, controleurAuth.changerMonMotDePasse);

// GET /api/auth/agents-statuts — liste des statuts temps réel des agents
router.get('/agents-statuts', intergicielAuth, exigerRole('superviseur', 'admin'), controleurAuth.listerStatutsAgents);

// Administration des comptes (UC8) — réservée aux administrateurs.
router.use('/admin', intergicielAuth, exigerRole('admin'));
router.get('/admin/users', controleurAuth.listerUtilisateurs);
router.post('/admin/users', controleurAuth.creerUtilisateur);
router.patch('/admin/users/:id', controleurAuth.modifierUtilisateur);
router.post('/admin/users/:id/activation', controleurAuth.renvoyerLienActivation);
router.delete('/admin/users/:id', controleurAuth.supprimerUtilisateur);

module.exports = router;

// Simulateur du PBX Yeastar
//
// Objectif : imiter le comportement des endpoints API Yeastar (authentification,
// déclenchement d'appel, notification d'appel entrant) pour permettre au backend
// de la plateforme d'être développé et testé SANS matériel réel.
//
// Une fois le vrai PBX Yeastar disponible, il suffira de changer YEASTAR_HOST
// dans le .env du backend pour pointer vers le vrai PBX — le code du backend
// (yeastarApiService.js) n'aura pas besoin de changer si les endpoints
// correspondent à la documentation officielle.

const express = require('express');
const app = express();
app.use(express.json());

const PORT = 5000;

// URL du backend de la plateforme, pour lui envoyer les événements simulés (UC2)
const BACKEND_WEBHOOK_URL = 'http://localhost:4000/api/pbx-events';

// --- Simulation de l'authentification ---
// Reproduit POST /openapi/v1.0/get_token
app.post('/openapi/v1.0/get_token', (req, res) => {
  const { username, password } = req.body;

  console.log(`[SIMULATEUR] Tentative d'authentification : ${username}`);

  // Dans la simulation, on accepte n'importe quel identifiant non vide
  if (!username || !password) {
    return res.status(401).json({ errcode: 1, errmsg: 'Identifiants manquants' });
  }

  return res.status(200).json({
    access_token: 'token-simule-' + Date.now(),
    expires_in: 3600
  });
});

// --- Simulation du déclenchement d'appel sortant (UC1) ---
// Reproduit POST /openapi/v1.0/call/dial
app.post('/openapi/v1.0/call/dial', (req, res) => {
  const { caller, callee } = req.body;

  console.log(`[SIMULATEUR] Appel demandé : extension ${caller} -> numéro ${callee}`);

  if (!caller || !callee) {
    return res.status(400).json({ errcode: 2, errmsg: 'Paramètres caller/callee manquants' });
  }

  // Simule un léger délai réseau puis une réponse de succès
  setTimeout(() => {
    console.log(`[SIMULATEUR] Appel en cours entre ${caller} et ${callee}`);
  }, 300);

  return res.status(200).json({
    errcode: 0,
    errmsg: 'success',
    call_id: 'call-' + Date.now()
  });
});

// --- Simulation du transfert d'appel ---
// Reproduit POST /openapi/v1.0/call/transfer
app.post('/openapi/v1.0/call/transfer', (req, res) => {
  const { from, to, type, call_id } = req.body;

  console.log(`[SIMULATEUR] Transfert demandé : extension ${from} -> extension ${to} (${type})`);

  if (!from || !to) {
    return res.status(400).json({ errcode: 3, errmsg: 'Paramètres from/to manquants' });
  }

  return res.status(200).json({
    errcode: 0,
    errmsg: 'success',
    call_id: call_id || 'call-' + Date.now()
  });
});

// --- Simulation manuelle d'un appel entrant (pour tester UC2 / Screen Pop) ---
// Endpoint pratique pour déclencher "à la main" un appel entrant depuis Postman/le navigateur,
// en attendant le vrai PBX qui enverrait ça automatiquement.
app.post('/simuler-appel-entrant', async (req, res) => {
  const { numero_appelant, extension_agent } = req.body;

  console.log(`[SIMULATEUR] Appel entrant simulé : ${numero_appelant} -> extension ${extension_agent}`);

  try {
    const fetch = (await import('node-fetch')).default;
    await fetch(BACKEND_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'incoming_call',
        caller: numero_appelant,
        extension: extension_agent
      })
    });
    return res.status(200).json({ message: 'Événement envoyé au backend' });
  } catch (error) {
    console.error('Erreur envoi webhook vers le backend :', error.message);
    return res.status(500).json({ message: "Impossible de contacter le backend de la plateforme" });
  }
});

app.listen(PORT, () => {
  console.log(`Simulateur Yeastar démarré sur http://localhost:${PORT}`);
  console.log(`Pour simuler un appel entrant : POST http://localhost:${PORT}/simuler-appel-entrant`);
});

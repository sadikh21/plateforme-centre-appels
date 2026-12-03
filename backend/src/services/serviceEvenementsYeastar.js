// Écoute les états d'appels Yeastar Cloud et les transforme en événements
// utilisés par Callcenter ANSD pour le screen-pop et le statut agent.
const WebSocket = require('ws');
const db = require('../config/baseDeDonnees');
const { getAccessToken } = require('./serviceApiYeastar');
const validerHotePbx = require('./validerHotePbx');
const { traiterEvenementPbx } = require('../controleurs/controleurEvenementsPbx');
const { diffuserChangementStatut, obtenirStatutAgent } = require('../tempsReel/serveurSocket');

const TOPICS = [30008, 30011];
const HEARTBEAT_MS = 25 * 1000;
const TOKEN_RECONNECT_MS = 24 * 60 * 1000;

let socketActif = null;
let minuteurHeartbeat = null;
let minuteurReconnexion = null;
let minuteurRenouvellement = null;
let arretDemande = false;
let delaiReconnexion = 5000;

function nettoyerTemporisateurs() {
  clearInterval(minuteurHeartbeat);
  clearTimeout(minuteurReconnexion);
  clearTimeout(minuteurRenouvellement);
  minuteurHeartbeat = null;
  minuteurReconnexion = null;
  minuteurRenouvellement = null;
}

function programmerReconnexion() {
  nettoyerTemporisateurs();
  if (arretDemande || minuteurReconnexion) return;
  minuteurReconnexion = setTimeout(() => {
    minuteurReconnexion = null;
    connecter();
  }, delaiReconnexion);
  delaiReconnexion = Math.min(delaiReconnexion * 2, 60 * 1000);
}

function extraireMessageEvenement(donnees) {
  let evenement;
  try {
    evenement = JSON.parse(donnees.toString());
  } catch {
    return null;
  }
  if (typeof evenement.msg === 'string') {
    try {
      evenement.msg = JSON.parse(evenement.msg);
    } catch {
      return null;
    }
  }
  return evenement;
}

async function traiterEtatAppel(evenement) {
  if (Number(evenement.type) === 30008) {
    const { extension, status } = evenement.msg || {};
    if (!extension) return;
    if (['Ringing', 'Busy'].includes(status)) {
      diffuserChangementStatut(null, extension, 'en_communication');
    } else if (status === 'Idle' && obtenirStatutAgent(extension) === 'en_communication') {
      diffuserChangementStatut(null, extension, 'disponible');
    }
    return;
  }
  if (Number(evenement.type) !== 30011) return;
  const message = evenement.msg;
  if (!message?.call_id || !Array.isArray(message.members)) return;

  const membreEntrant = message.members.find(membre => membre.inbound)?.inbound;

  for (const membre of message.members) {
    const infoExtension = membre.extension;
    if (!infoExtension || typeof infoExtension !== 'object') continue;
    const extension = infoExtension.number;
    if (!extension) continue;

    if (membreEntrant) {
      const etat = String(infoExtension.member_status || '').toUpperCase();
      if (etat === 'RING' && membreEntrant.from) {
        await traiterEvenementPbx({
          event: 'incoming_call',
          caller: membreEntrant.from,
          extension,
          pbx_call_id: message.call_id,
        });
      } else if (['ANSWER', 'ANSWERED'].includes(etat)) {
        await traiterEvenementPbx({ event: 'call_answered', extension, pbx_call_id: message.call_id });
      } else if (etat === 'BYE') {
        await traiterEvenementPbx({ event: 'call_end', extension, pbx_call_id: message.call_id });
      }
      continue;
    }

    const sortant = message.members.find(membreAppel => membreAppel.outbound)?.outbound;
    if (!sortant) continue;
    const etatExtension = String(infoExtension.member_status || '').toUpperCase();
    const etatSortant = String(sortant.member_status || '').toUpperCase();
    // Pour un appel sortant, l'état du trunk (outbound) est la référence :
    // l'extension peut être ANSWERED dès que Linkus a pris l'appel, alors que
    // le numéro appelé sonne encore. Seul ANSWER confirme la réponse distante.
    const etat = etatSortant || etatExtension;

    await traiterEvenementPbx({
      event: 'outgoing_call_state',
      caller: sortant.from,
      callee: sortant.to,
      extension,
      status: etat,
      pbx_call_id: message.call_id,
      channel_id: infoExtension.channel_id,
    });
  }
}

async function connecter() {
  if (arretDemande || (socketActif && socketActif.readyState <= WebSocket.OPEN)) return;

  try {
    const [config] = await db.query('SELECT host FROM config_pbx WHERE id = 1');
    if (!config.length || !config[0].host?.trim()) {
      console.info('[YEASTAR] API PBX non configurée; surveillance des appels en attente.');
      programmerReconnexion();
      return;
    }

    const token = await getAccessToken();
    const url = new URL(await validerHotePbx(config[0].host));
    url.protocol = 'wss:';
    url.pathname = '/openapi/v1.0/subscribe';
    url.search = new URLSearchParams({ access_token: token }).toString();

    const ws = new WebSocket(url.toString());
    socketActif = ws;

    ws.on('open', () => {
      delaiReconnexion = 5000;
      ws.send(JSON.stringify({ topic_list: TOPICS }));
      minuteurHeartbeat = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send('heartbeat');
      }, HEARTBEAT_MS);
      minuteurRenouvellement = setTimeout(() => ws.close(), TOKEN_RECONNECT_MS);
      console.info('[YEASTAR] Flux d’événements PBX connecté.');
    });

    ws.on('message', donnees => {
      const evenement = extraireMessageEvenement(donnees);
      if (!evenement || evenement.type === undefined) return;
      traiterEtatAppel(evenement).catch(error => {
        console.error('[YEASTAR] Échec de traitement d’un événement :', error.message);
      });
    });

    ws.on('error', error => {
      console.error('[YEASTAR] Erreur du flux d’événements :', error.message);
    });

    ws.on('close', () => {
      if (socketActif === ws) socketActif = null;
      nettoyerTemporisateurs();
      if (!arretDemande) {
        console.warn('[YEASTAR] Flux d’événements fermé; nouvelle tentative programmée.');
        programmerReconnexion();
      }
    });
  } catch (error) {
    console.error('[YEASTAR] Connexion au flux d’événements impossible :', error.message);
    programmerReconnexion();
  }
}

function demarrerSurveillanceEvenements() {
  arretDemande = false;
  connecter();
}

function arreterSurveillanceEvenements() {
  arretDemande = true;
  nettoyerTemporisateurs();
  if (socketActif) socketActif.close();
  socketActif = null;
}

module.exports = { demarrerSurveillanceEvenements, arreterSurveillanceEvenements };

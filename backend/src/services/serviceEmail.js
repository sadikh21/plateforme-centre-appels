require('dotenv').config();
const nodemailer = require('nodemailer');

const libellesRoles = {
  agent: 'Téléopérateur',
  superviseur: 'Superviseur',
  admin: 'Administrateur',
};

function obtenirTransporteur() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    throw new Error("L'envoi e-mail n'est pas configuré. Renseignez SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD et SMTP_FROM.");
  }
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });
}

async function envoyerLienActivation({ nom, email, role, token }) {
  const transporteur = obtenirTransporteur();
  const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
  const lienActivation = `${baseUrl}/?activation=${encodeURIComponent(token)}`;
  await transporteur.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: 'Acitver votre compte - Calcenter ANSD ',
    text: `Bonjour ${nom},\n\n Votre compte Callcententer ANSD  (${libellesRoles[role] || role}) a été créé.\n\nDéfinissez votre mot de passe en ouvrant ce lien, valable 24 heures :\n${lienActivation}\n\nCe lien est personnel et ne peut être utilisé qu'une seule fois. Aucun mot de passe ne vous sera envoyé par e-mail.`,
  });
}

async function envoyerMiseAJourDemande({ nom, email, numeroTicket, statut, description }) {
  const transporteur = obtenirTransporteur();
  const statuts = {
    en_cours: 'prise en charge',
    cloturee: 'clôturée',
  };
  const statutLisible = statuts[statut];
  if (!statutLisible) throw new Error('Statut non prévu pour une notification client.');

  await transporteur.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: `Mise à jour de votre demande ${numeroTicket}`,
    text: `Bonjour ${nom || 'Madame, Monsieur'},\n\nVotre demande ${numeroTicket} est maintenant ${statutLisible}.\n\nObjet de la demande : ${description}\n\nCordialement,\nCallCenter ANSD`,
  });
}

module.exports = { envoyerLienActivation, envoyerMiseAJourDemande };

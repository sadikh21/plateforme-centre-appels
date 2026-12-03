const dns = require('node:dns/promises');
const ipaddr = require('ipaddr.js');

async function validerHotePbx(hoteSaisi) {
  const erreurConfiguration = message => Object.assign(new Error(message), { statusCode: 400 });
  let url;
  try {
    url = new URL(String(hoteSaisi || '').trim());
  } catch {
    throw erreurConfiguration('Adresse du PBX invalide.');
  }

  const production = process.env.NODE_ENV === 'production';
  if ((production && url.protocol !== 'https:') || (!production && !['http:', 'https:'].includes(url.protocol))) {
    throw erreurConfiguration('Le PBX doit utiliser HTTPS en production.');
  }
  if (url.username || url.password || url.port || !['', '/'].includes(url.pathname) || url.search || url.hash) {
    throw erreurConfiguration('Saisissez uniquement le nom d’hôte du PBX, sans port ni chemin.');
  }
  if (!production) return url.origin;

  const nomHote = url.hostname.toLowerCase();
  if (!nomHote.includes('.') || nomHote === 'localhost' || nomHote.endsWith('.local') || ipaddr.isValid(nomHote)) {
    throw erreurConfiguration('En production, le PBX doit être identifié par son nom DNS public Yeastar Cloud.');
  }

  let adresses;
  try {
    adresses = await dns.lookup(nomHote, { all: true, verbatim: true });
  } catch {
    throw erreurConfiguration('Le nom DNS Yeastar Cloud ne peut pas être résolu depuis le serveur.');
  }
  if (!adresses.length || adresses.some(({ address }) => {
    try {
      return ipaddr.parse(address).range() !== 'unicast';
    } catch {
      return true;
    }
  })) {
    throw erreurConfiguration('Le nom DNS du PBX doit pointer uniquement vers des adresses IP publiques.');
  }
  return url.origin;
}

module.exports = validerHotePbx;

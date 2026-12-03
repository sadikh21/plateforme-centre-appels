const crypto = require('crypto');

function obtenirCle() {
  const valeur = process.env.PBX_ENCRYPTION_KEY || '';
  if (!/^[a-f0-9]{64}$/i.test(valeur)) {
    throw new Error('PBX_ENCRYPTION_KEY doit contenir 64 caractères hexadécimaux (32 octets).');
  }
  return Buffer.from(valeur, 'hex');
}

function chiffrerSecret(valeur) {
  if (!valeur) return '';
  const cle = obtenirCle();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', cle, iv);
  const chiffre = Buffer.concat([cipher.update(valeur, 'utf8'), cipher.final()]);
  return `enc:v1:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${chiffre.toString('hex')}`;
}

function dechiffrerSecret(valeur) {
  if (!valeur || !valeur.startsWith('enc:v1:')) return valeur || '';
  const [, , ivHex, tagHex, chiffreHex] = valeur.split(':');
  const decipher = crypto.createDecipheriv('aes-256-gcm', obtenirCle(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(chiffreHex, 'hex')), decipher.final()]).toString('utf8');
}

module.exports = { chiffrerSecret, dechiffrerSecret };

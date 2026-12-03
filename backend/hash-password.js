const bcrypt = require('bcryptjs');
const { stdin, stdout } = require('process');

function saisirMotDePasse() {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      reject(new Error('Exécutez cette commande dans un terminal interactif.'));
      return;
    }

    let motDePasse = '';
    stdout.write('Mot de passe initial (12 caractères minimum) : ');
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    stdin.on('data', function lireCaractere(saisie) {
      for (const caractere of saisie) {
        if (caractere === '\u0003') {
          stdin.setRawMode(false);
          stdout.write('\n');
          process.exit(1);
        }
        if (caractere === '\r' || caractere === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', lireCaractere);
          stdout.write('\n');
          resolve(motDePasse);
          return;
        }
        if (caractere === '\u007f' || caractere === '\b') {
          motDePasse = Array.from(motDePasse).slice(0, -1).join('');
        } else {
          motDePasse += caractere;
        }
      }
    });
  });
}

async function genererHash() {
  const motDePasse = await saisirMotDePasse();
  if (motDePasse.length < 12) {
    throw new Error('Utilisez un mot de passe de 12 caractères minimum.');
  }

  const hash = await bcrypt.hash(motDePasse, 12);
  console.log('Hash bcrypt à copier dans premier_admin.sql :');
  console.log(hash);
}

genererHash().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

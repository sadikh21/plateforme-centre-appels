const db = require('../config/baseDeDonnees');
const { diffuserMiseAJourCampagne } = require('../tempsReel/serveurSocket');

async function archiverCampagnesExpirees() {
  const [campagnes] = await db.query(
    `SELECT c.id
     FROM campagnes c
     WHERE c.date_fin IS NOT NULL
       AND c.date_fin <= CURDATE()
       AND c.statut <> 'archivee'`
  );
  if (campagnes.length) {
    const ids = campagnes.map(campagne => campagne.id);
    await db.query(
      `UPDATE campagnes SET statut = 'archivee'
       WHERE id IN (${ids.map(() => '?').join(', ')}) AND statut <> 'archivee'`,
      ids
    );
    ids.forEach(id => diffuserMiseAJourCampagne(id, 'campagne_archivee'));
  }
  return campagnes.map(campagne => campagne.id);
}

module.exports = { archiverCampagnesExpirees };

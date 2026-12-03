const db = require('../config/baseDeDonnees');/** connection  à la base **/

async function listerRegions(req, res) {
  try {
    const [regions] = await db.query('SELECT * FROM regions ORDER BY nom');// Récupère toutes les régions de la base de données
    return res.status(200).json({ regions });
  } catch (error) {
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

async function listerDepartements(req, res) {
  const { region_id } = req.query;
  try {
    const [departements] = await db.query(
      'SELECT * FROM departements WHERE region_id = ? ORDER BY nom',        // Récupère tous les départements d'une region
      [region_id]
    );
    return res.status(200).json({ departements });
  } catch (error) {
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

async function listerArrondissements(req, res) {
  const { departement_id } = req.query;
  try {
    const [arrondissements] = await db.query(
      'SELECT * FROM arrondissements WHERE departement_id = ? ORDER BY nom',   // Récupère tous les arrondissements d'un département
      [departement_id]
    );
    return res.status(200).json({ arrondissements });
  } catch (error) {
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Liste les communes selon l'arrondissement OU directement le département
 * (certaines communes n'ont pas d'arrondissement).
 */
async function listerCommunes(req, res) {
  const { arrondissement_id, departement_id } = req.query;
  try {
    let communes;
    if (arrondissement_id) {
      [communes] = await db.query(
        'SELECT * FROM communes WHERE arrondissement_id = ? ORDER BY nom',  // si l'arrondissement_id est fourni, Récupère toutes les communes d'un arrondissement
        [arrondissement_id]
      );
    } else if (departement_id) {
      [communes] = await db.query(
        'SELECT * FROM communes WHERE departement_id = ? ORDER BY nom',  // sinonsi Récupère toutes les communes d'un département
        
        [departement_id]
      );
    } else {
      return res.status(400).json({ message: 'arrondissement_id ou departement_id requis' });
    }
    return res.status(200).json({ communes });
  } catch (error) {
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

/**
 * Recherche rapide de communes par nom (pour la barre de recherche).
 */
async function rechercherCommunes(req, res) {
  const { q } = req.query; // Récupère le paramètre de requête 'q' pour la recherche de communes
  if (!q || q.trim().length < 2) {
    return res.status(200).json({ communes: [] });
  }
  try {
    const [communes] = await db.query(
      `SELECT c.id, c.nom AS commune, a.nom AS arrondissement, d.nom AS departement, r.nom AS region
       FROM communes c
       LEFT JOIN arrondissements a ON c.arrondissement_id = a.id
       LEFT JOIN departements d ON COALESCE(a.departement_id, c.departement_id) = d.id
       LEFT JOIN regions r ON d.region_id = r.id
       WHERE c.nom LIKE ?
       ORDER BY c.nom
       LIMIT 20`,
      [`%${q}%`]// Recherche les communes dont le nom contient la chaîne de caractères 'q' et limite les résultats à 20
    );
    return res.status(200).json({ communes });
  } catch (error) {
    return res.status(500).json({ message: 'Une erreur interne est survenue.' });
  }
}

module.exports = {
  listerRegions,
  listerDepartements,
  listerArrondissements,
  listerCommunes,
  rechercherCommunes,
};
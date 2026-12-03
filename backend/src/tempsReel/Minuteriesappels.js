// Gère les minuteurs qui détectent automatiquement un appel manqué :
// si un appel entrant n'est pas décroché dans les 30 secondes, il est
// automatiquement marqué comme "manque".

const db = require('../config/baseDeDonnees');
const { diffuserChangementStatut, notifierAppelManque } = require('./serveurSocket');

const DELAI_APPEL_MANQUE_MS = 30 * 1000;

// callLogId -> objet Timeout, pour pouvoir annuler si l'agent répond ou raccroche avant
const minuteursActifs = new Map();

/**
 * Démarre le minuteur de 30s pour un appel entrant qui vient de sonner.
 * À appeler juste après l'insertion du call_log avec statut = 'sonnerie'.
 */
function demarrerMinuteurAppelManque(callLogId, extension, userId) {
  const minuteur = setTimeout(async () => {
    minuteursActifs.delete(callLogId);

    try {
      // On ne marque "manque" que si l'appel est toujours en sonnerie
      // (l'agent n'a ni répondu, ni l'appel n'a été raccroché entre-temps).
      const [resultat] = await db.query(
        `UPDATE call_logs SET statut = 'manque' WHERE id = ? AND statut = 'sonnerie'`,
        [callLogId]
      );

      if (resultat.affectedRows > 0) {
        console.log(`[MINUTEUR] Appel #${callLogId} déclaré manqué (30s sans réponse)`);
        diffuserChangementStatut(userId, extension, 'disponible');
        notifierAppelManque(extension, { callLogId });
      }
    } catch (error) {
      console.error('Erreur minuteur appel manqué :', error.message);
    }
  }, DELAI_APPEL_MANQUE_MS);

  minuteursActifs.set(callLogId, minuteur);
}

/**
 * Annule le minuteur d'un appel (l'agent a répondu, ou l'appel a été raccroché/terminé).
 * À appeler dès que le statut de l'appel change explicitement.
 */
function annulerMinuteurAppelManque(callLogId) {
  const minuteur = minuteursActifs.get(callLogId);
  if (minuteur) {
    clearTimeout(minuteur);
    minuteursActifs.delete(callLogId);
  }
}

module.exports = { demarrerMinuteurAppelManque, annulerMinuteurAppelManque };
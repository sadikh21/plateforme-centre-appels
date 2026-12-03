// Hiérarchie des permissions : chaque rôle supérieur hérite des actions
// opérationnelles des rôles inférieurs.
const rolesHerites = {
  agent: ['agent'],
  superviseur: ['agent', 'superviseur'],
  admin: ['agent', 'superviseur', 'admin'],
};

function exigerRole(...rolesAutorises) {
  return (req, res, next) => {
    const rolesDuCompte = rolesHerites[req.user?.role] || [];
    if (!rolesAutorises.some(role => rolesDuCompte.includes(role))) {
      return res.status(403).json({ message: 'Droits insuffisants pour cette action.' });
    }
    next();
  };
}

module.exports = exigerRole;

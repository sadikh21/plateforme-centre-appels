const db = require("../config/baseDeDonnees");
const ExcelJS = require("exceljs");
const { parse: parseCsv } = require("csv-parse/sync");
const { diffuserMiseAJourCampagne } = require("../tempsReel/serveurSocket");
const { archiverCampagnesExpirees } = require("../services/serviceArchivageCampagnes");

const estAdmin = user => user.role === "admin";
const estSuperviseur = user => user.role === "superviseur";
const emailAnsdValide = email => /^[^\s@]+@ansd\.sn$/i.test(email);

function telephoneValide(telephone) {
  return /^\d{9}$/.test(telephone);
}

function normaliserTelephoneImport(telephone) {
  let chiffres = String(telephone || "").replace(/\D/g, "");
  if (chiffres.length === 12 && chiffres.startsWith("221")) {
    chiffres = chiffres.slice(3);
  }
  return chiffres;
}

async function verifierAccesCampagne(req, res, campagneId, { gestion = false } = {}) {
  const [campagnes] = await db.query("SELECT id, cree_par, superviseur_id FROM campagnes WHERE id = ?", [campagneId]);
  if (!campagnes.length) {
    res.status(404).json({ message: "Campagne introuvable" });
    return null;
  }
  const campagne = campagnes[0];
  if (estAdmin(req.user)) {
    return campagne;
  }
  if (estSuperviseur(req.user)) {
    if (Number(campagne.superviseur_id || campagne.cree_par) === Number(req.user.id)) return campagne;
    res.status(403).json({ message: "Cette campagne appartient à un autre superviseur" });
    return null;
  }
  if (gestion) {
    res.status(403).json({ message: "Action réservée au superviseur de la campagne" });
    return null;
  }
  const [affectations] = await db.query(
    `SELECT 1 FROM campagne_agents WHERE campagne_id = ? AND agent_id = ?
     UNION SELECT 1 FROM campagne_clients WHERE campagne_id = ? AND agent_id = ? LIMIT 1`,
    [campagneId, req.user.id, campagneId, req.user.id]
  );
  if (affectations.length) return campagne;
  res.status(403).json({ message: "Vous n'êtes pas affecté à cette campagne" });
  return null;
}

async function reserverAgentPourCampagne(campagneId, agentId) {
  const [agents] = await db.query("SELECT id FROM users WHERE id = ? AND role = 'agent' AND actif = 1", [agentId]);
  if (!agents.length) throw new Error("Téléopérateur introuvable ou inactif");
  const [conflits] = await db.query(
    `SELECT c.libelle FROM campagne_agents ca JOIN campagnes c ON c.id = ca.campagne_id
     WHERE ca.agent_id = ? AND ca.campagne_id <> ? AND c.statut = 'active' LIMIT 1`,
    [agentId, campagneId]
  );
  if (conflits.length) throw new Error(`Ce téléopérateur est déjà réservé par la campagne active « ${conflits[0].libelle} »`);
  await db.query("INSERT IGNORE INTO campagne_agents (campagne_id, agent_id) VALUES (?, ?)", [campagneId, agentId]);
}

/**
 * 1. Lister les campagnes avec leurs compteurs calculés en temps réel.
 */
async function listerCampagnes(req, res) {
  try {
    await archiverCampagnesExpirees();
    const user = req.user;
    let filtre = " WHERE c.statut <> 'archivee' ";
    const params = [];
    const selectParams = [user.id, user.id];
    if (estSuperviseur(user)) {
      filtre += " AND COALESCE(c.superviseur_id, c.cree_par) = ? ";
      params.push(user.id);
    } else if (user.role === "agent") {
      filtre += ` AND (EXISTS (SELECT 1 FROM campagne_agents ca WHERE ca.campagne_id = c.id AND ca.agent_id = ?)
        OR EXISTS (SELECT 1 FROM campagne_clients cca WHERE cca.campagne_id = c.id AND cca.agent_id = ?)) `;
      params.push(user.id, user.id);
    }
    const [campagnes] = await db.query(
      `
      SELECT 
        c.id, 
        c.libelle, 
        c.date_debut, 
        c.date_fin, 
        c.description, 
        c.statut, 
        c.date_creation, 
        u.nom AS cree_par_nom,
        ${user.role === "agent"
          ? "COUNT(CASE WHEN cc.agent_id = ? THEN 1 END)"
          : "COUNT(cc.id)"} AS total_clients,
        COUNT(CASE WHEN ${user.role === "agent" ? "cc.agent_id = ? AND " : ""}cc.statut = 'a_appeler' THEN 1 END) AS total_a_appeler,
        COUNT(CASE WHEN ${user.role === "agent" ? "cc.agent_id = ? AND " : ""}cc.statut = 'occupe_reporte' THEN 1 END) AS total_occupes,
        COUNT(CASE WHEN ${user.role === "agent" ? "cc.agent_id = ? AND " : ""}cc.statut = 'rendez_vous' THEN 1 END) AS total_rendezvous,
        COUNT(CASE WHEN ${user.role === "agent" ? "cc.agent_id = ? AND " : ""}cc.statut = 'traite' THEN 1 END) AS total_traites,
        COUNT(CASE WHEN cc.agent_id = ? AND cc.statut != 'traite' THEN 1 END) AS mes_clients_a_appeler,
        COUNT(CASE WHEN cc.agent_id = ? AND cc.statut = 'traite' THEN 1 END) AS mes_clients_traites
      FROM campagnes c
      LEFT JOIN users u ON u.id = COALESCE(c.superviseur_id, c.cree_par)
      LEFT JOIN campagne_clients cc ON c.id = cc.campagne_id
      ${filtre}
      GROUP BY c.id
      ORDER BY c.date_creation DESC, c.id DESC
    `,
      [
        ...(user.role === "agent" ? [user.id, user.id, user.id, user.id, user.id] : []),
        ...selectParams,
        ...params,
      ]
    );

    const resultats = campagnes.map(c => {
      const total = parseInt(c.total_clients, 10) || 0;
      const traites = parseInt(c.total_traites, 10) || 0;
      return {
        ...c,
        total_clients: total,
        total_a_appeler: parseInt(c.total_a_appeler, 10) || 0,
        total_occupes: parseInt(c.total_occupes, 10) || 0,
        total_rendezvous: parseInt(c.total_rendezvous, 10) || 0,
        total_traites: traites,
        mes_clients_a_appeler: parseInt(c.mes_clients_a_appeler, 10) || 0,
        mes_clients_traites: parseInt(c.mes_clients_traites, 10) || 0,
        taux_progression: total > 0 ? Math.round((traites / total) * 100) : 0,
      };
    });

    return res.status(200).json({ campagnes: resultats });
  } catch (error) {
    console.error("Erreur listerCampagnes :", error);
    return res
      .status(500)
      .json({
        message: "Erreur lors de la récupération des campagnes",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

async function listerSuperviseursDisponibles(req, res) {
  if (!estAdmin(req.user)) return res.status(403).json({ message: "Action réservée à l’administrateur." });
  try {
    await archiverCampagnesExpirees();
    const [superviseurs] = await db.query(
      `SELECT u.id, u.nom, u.email
       FROM users u
       WHERE u.role = 'superviseur' AND u.actif = 1
         AND NOT EXISTS (
           SELECT 1 FROM campagnes c
           WHERE COALESCE(c.superviseur_id, c.cree_par) = u.id
             AND c.statut IN ('active', 'en_pause')
         )
       ORDER BY u.nom`
    );
    return res.json({ superviseurs });
  } catch (error) {
    console.error("Erreur listerSuperviseursDisponibles :", error);
    return res.status(500).json({ message: "Impossible de charger les superviseurs disponibles." });
  }
}

async function listerCampagnesArchivees(req, res) {
  if (!estAdmin(req.user) && !estSuperviseur(req.user)) {
    return res.status(403).json({ message: "Les archives sont réservées aux superviseurs et à l’administrateur." });
  }
  try {
    await archiverCampagnesExpirees();
    const filtre = estAdmin(req.user) ? "" : "AND COALESCE(c.superviseur_id, c.cree_par) = ?";
    const params = estAdmin(req.user) ? [] : [req.user.id];
    const [campagnes] = await db.query(
      `SELECT c.id, c.libelle, c.date_debut, c.date_fin, c.description, c.statut,
              c.date_creation, u.nom AS superviseur_nom,
              COUNT(cc.id) AS total_membres,
              COUNT(CASE WHEN cc.statut = 'traite' THEN 1 END) AS total_traites
       FROM campagnes c
       LEFT JOIN users u ON u.id = COALESCE(c.superviseur_id, c.cree_par)
       LEFT JOIN campagne_clients cc ON cc.campagne_id = c.id
       WHERE c.statut = 'archivee' ${filtre}
       GROUP BY c.id
       ORDER BY c.date_fin DESC, c.id DESC`,
      params
    );
    return res.json({ campagnes: campagnes.map(campagne => ({
      ...campagne,
      total_membres: Number(campagne.total_membres) || 0,
      total_traites: Number(campagne.total_traites) || 0,
      taux_progression: Number(campagne.total_membres)
        ? Math.round((Number(campagne.total_traites) / Number(campagne.total_membres)) * 100)
        : 0,
    })) });
  } catch (error) {
    console.error("Erreur listerCampagnesArchivees :", error);
    return res.status(500).json({ message: "Impossible de charger les campagnes archivées." });
  }
}

/**
 * 2. Créer une nouvelle campagne manuellement.
 */
async function creerCampagne(req, res) {
  try {
    const { libelle, date_debut, date_fin, description, superviseur_id } = req.body;
    if (!libelle || !libelle.trim()) {
      return res
        .status(400)
        .json({ message: "Le libellé de la campagne est obligatoire" });
    }

    if (date_debut && date_fin && new Date(date_fin) < new Date(date_debut)) {
      return res.status(400).json({ message: "La date de fin doit être postérieure ou égale à la date de début." });
    }
    const responsableId = estAdmin(req.user)
      ? (Number(superviseur_id) || Number(req.user.id))
      : Number(req.user.id);
    if (!responsableId) {
      return res.status(400).json({ message: "Choisissez un superviseur pour cette campagne." });
    }
    const [responsables] = await db.query(
      "SELECT id FROM users WHERE id = ? AND role IN ('superviseur', 'admin') AND actif = 1",
      [responsableId]
    );
    if (!responsables.length) return res.status(400).json({ message: "Le superviseur sélectionné est invalide ou inactif." });

    await archiverCampagnesExpirees();
    const [campagnesEnCours] = await db.query(
      `SELECT libelle FROM campagnes
       WHERE COALESCE(superviseur_id, cree_par) = ? AND statut IN ('active', 'en_pause')
       LIMIT 1`,
      [responsableId]
    );
    if (campagnesEnCours.length) {
      return res.status(409).json({ message: `Ce superviseur dirige déjà la campagne « ${campagnesEnCours[0].libelle} ».` });
    }

    const [result] = await db.query(
      `
      INSERT INTO campagnes (libelle, date_debut, date_fin, description, statut, cree_par, superviseur_id)
      VALUES (?, ?, ?, ?, 'active', ?, ?)
    `,
      [
        libelle.trim(),
        date_debut || null,
        date_fin || null,
        description ? description.trim() : null,
        req.user.id,
        responsableId,
      ]
    );

    const [nouvelle] = await db.query("SELECT * FROM campagnes WHERE id = ?", [
      result.insertId,
    ]);
    return res
      .status(201)
      .json({ message: "Campagne créée avec succès", campagne: nouvelle[0] });
  } catch (error) {
    console.error("Erreur creerCampagne :", error);
    return res
      .status(500)
      .json({
        message: "Erreur lors de la création de la campagne",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

/**
 * 3. Modifier une campagne existante (libellé, dates, statut, description).
 */
async function modifierCampagne(req, res) {
  try {
    const { id } = req.params;
    const { libelle, date_debut, date_fin, description, statut } = req.body;
    if (!await verifierAccesCampagne(req, res, id, { gestion: true })) return;

    await db.query(
      `
      UPDATE campagnes 
      SET 
        libelle = COALESCE(?, libelle),
        date_debut = ?,
        date_fin = ?,
        description = ?,
        statut = COALESCE(?, statut)
      WHERE id = ?
    `,
      [
        libelle ? libelle.trim() : null,
        date_debut || null,
        date_fin || null,
        description !== undefined ? description : null,
        statut || null,
        id,
      ]
    );

    const [miseAJour] = await db.query("SELECT * FROM campagnes WHERE id = ?", [
      id,
    ]);
    if (miseAJour.length === 0) {
      return res.status(404).json({ message: "Campagne introuvable" });
    }
    return res
      .status(200)
      .json({ message: "Campagne mise à jour", campagne: miseAJour[0] });
  } catch (error) {
    console.error("Erreur modifierCampagne :", error);
    return res
      .status(500)
      .json({ message: "Erreur mise à jour campagne", erreur: 'Une erreur interne est survenue.' });
  }
}

/** Suppression définitive d'une campagne et de ses membres, réservée à la supervision. */
async function supprimerCampagne(req, res) {
  try {
    const { id } = req.params;
    if (!await verifierAccesCampagne(req, res, id, { gestion: true })) return;
    const [resultat] = await db.query("DELETE FROM campagnes WHERE id = ?", [id]);
    if (!resultat.affectedRows) {
      return res.status(404).json({ message: "Campagne introuvable" });
    }
    return res.json({ message: "Campagne supprimée." });
  } catch (error) {
    console.error("Erreur supprimerCampagne :", error);
    return res.status(500).json({ message: "Impossible de supprimer la campagne." });
  }
}

/** Archive manuellement une campagne sans supprimer ses membres ni son historique. */
async function archiverCampagne(req, res) {
  try {
    const { id } = req.params;
    if (!await verifierAccesCampagne(req, res, id, { gestion: true })) return;

    const [resultat] = await db.query(
      "UPDATE campagnes SET statut = 'archivee' WHERE id = ? AND statut <> 'archivee'",
      [id]
    );
    if (resultat.affectedRows > 0) {
      diffuserMiseAJourCampagne(id, 'campagne_archivee');
      return res.json({ message: 'Campagne archivée.' });
    }
    return res.json({ message: 'Cette campagne est déjà archivée.' });
  } catch (error) {
    console.error('Erreur archiverCampagne :', error.message);
    return res.status(500).json({ message: 'Impossible d’archiver la campagne.' });
  }
}

/**
 * 4. Téléverser un fichier Excel / CSV pour créer une campagne ou alimenter une campagne existante.
 */
async function televerserExcelCampagne(req, res) {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: "Aucun fichier fourni" });
    }

    const { libelle, date_debut, date_fin, description, campagne_id } =
      req.body;

    const extensionFichier = req.file.originalname.toLowerCase().split('.').pop();
    let rawRows;
    if (extensionFichier === 'csv') {
      rawRows = parseCsv(req.file.buffer, {
        bom: true, columns: true, skip_empty_lines: true,
        trim: true, relax_column_count: true, max_record_size: 20_000,
      });
    } else if (extensionFichier === 'xlsx') {
      if (req.file.buffer.subarray(0, 2).toString() !== 'PK') {
        return res.status(400).json({ message: 'Le fichier .xlsx est invalide.' });
      }
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(req.file.buffer);
      const worksheet = workbook.worksheets[0];
      if (!worksheet) return res.status(400).json({ message: 'Le fichier Excel est vide.' });
      if (worksheet.rowCount > 25_001) return res.status(413).json({ message: 'Le fichier dépasse la limite de 25 000 contacts.' });
      const enTexte = valeur => {
        if (valeur == null) return '';
        if (typeof valeur !== 'object') return String(valeur).trim();
        if (valeur.text) return String(valeur.text).trim();
        if (Array.isArray(valeur.richText)) return valeur.richText.map(partie => partie.text || '').join('').trim();
        if (valeur.result != null) return String(valeur.result).trim();
        return '';
      };
      const entetes = worksheet.getRow(1).values.slice(1).map(enTexte);
      rawRows = [];
      for (let numeroLigne = 2; numeroLigne <= worksheet.rowCount; numeroLigne += 1) {
        const ligne = worksheet.getRow(numeroLigne);
        const row = Object.fromEntries(entetes.map((entete, index) => [entete, enTexte(ligne.getCell(index + 1).value)]));
        if (Object.values(row).some(Boolean)) rawRows.push(row);
      }
    } else {
      return res.status(400).json({ message: 'Format accepté : .xlsx ou .csv.' });
    }
    if (rawRows.length > 25_000) return res.status(413).json({ message: 'Le fichier dépasse la limite de 25 000 contacts.' });
    if (!rawRows.length) {
      return res.status(400).json({ message: 'Aucune ligne de contact détectée dans le fichier' });
    }

    // Détection flexible des colonnes : nom, téléphone, localité
    const normaliserCle = cle =>
      cle
        .toString()
        .toLowerCase()
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    const contactsExtraits = [];
    for (const row of rawRows) {
      const entrees = Object.entries(row);
      let nomVal = "";
      let telVal = "";
      let emailVal = "";
      let locVal = "";

      for (const [k, v] of entrees) {
        const normK = normaliserCle(k);
        const strV = v ? v.toString().trim() : "";
        if (
          normK.includes("nom") ||
          normK.includes("client") ||
          normK.includes("membre") ||
          normK === "name"
        ) {
          nomVal = strV;
        } else if (normK.includes("email") || normK.includes("courriel") || normK.includes("mail")) {
          emailVal = strV;
        } else if (
          normK.includes("tel") ||
          normK.includes("phone") ||
          normK.includes("numero") ||
          normK.includes("contact")
        ) {
          telVal = strV;
        } else if (
          normK.includes("loc") ||
          normK.includes("commune") ||
          normK.includes("ville") ||
          normK.includes("adresse") ||
          normK.includes("region")
        ) {
          locVal = strV;
        }
      }

      // Si pas détecté par mot-clé, repli positionnel (nom, téléphone, localité, e-mail facultatif)
      const valeurs = Object.values(row).map(v =>
        v ? v.toString().trim() : ""
      );
      if (!nomVal && valeurs[0]) nomVal = valeurs[0];
      if (!telVal && valeurs[1]) telVal = valeurs[1];
      if (!locVal && valeurs[2]) locVal = valeurs[2];
      if (!emailVal && valeurs[3]) emailVal = valeurs[3];

      // Accepter les séparateurs et l’indicatif +221, puis stocker le format local à 9 chiffres.
      const nom = nomVal.trim();
      const telephone = normaliserTelephoneImport(telVal);
      const email = emailVal.trim().toLowerCase();
      if (!nom || nom.length > 100 || !telephoneValide(telephone) || telephone.length > 30 || !locVal) {
        return res.status(400).json({
          message: `Ligne ${contactsExtraits.length + 2} invalide : nom, téléphone valide et localité obligatoires.`,
        });
      }
      contactsExtraits.push({ nom, telephone, email: email || null, localite: locVal });
    }

    if (contactsExtraits.length === 0) {
      return res
        .status(400)
        .json({
          message: "Aucun contact avec numéro de téléphone valide trouvé",
        });
    }

    if (!campagne_id && estSuperviseur(req.user)) {
      const [campagnesEnCours] = await db.query(
        "SELECT id FROM campagnes WHERE COALESCE(superviseur_id, cree_par) = ? AND statut IN ('active', 'en_pause') LIMIT 1",
        [req.user.id]
      );
      if (campagnesEnCours.length) return res.status(409).json({ message: "Vous dirigez déjà une campagne en cours." });
    }

    let cibleCampagneId = campagne_id ? parseInt(campagne_id, 10) : null;

    if (cibleCampagneId && !await verifierAccesCampagne(req, res, cibleCampagneId, { gestion: true })) return;

    // Si pas de campagne_id, on crée une nouvelle campagne
    if (!cibleCampagneId) {
      const nomCampagne =
        (libelle && libelle.trim()) ||
        req.file.originalname.replace(/\.[^/.]+$/, "") ||
        "Nouvelle Campagne";
      const [resC] = await db.query(
        `
        INSERT INTO campagnes (libelle, date_debut, date_fin, description, statut, cree_par, superviseur_id)
        VALUES (?, ?, ?, ?, 'active', ?, ?)
      `,
        [
          nomCampagne,
          date_debut || null,
          date_fin || null,
          description
            ? description.trim()
            : `Importé depuis ${req.file.originalname}`,
          req.user.id,
          req.user.id,
        ]
      );
      cibleCampagneId = resC.insertId;
    }

    // Récupérer le plus grand ordre actuel pour la campagne
    const [maxOrdreRes] = await db.query(
      "SELECT COALESCE(MAX(ordre), 0) AS max_ordre FROM campagne_clients WHERE campagne_id = ?",
      [cibleCampagneId]
    );
    let ordreDepart = maxOrdreRes[0].max_ordre;

    // Insertion groupée dans campagne_clients
    const batchData = contactsExtraits.map(c => [
      cibleCampagneId,
      c.nom,
      c.telephone,
      c.email,
      c.localite,
      "a_appeler",
      ++ordreDepart,
    ]);

    await db.query(
      `
      INSERT INTO campagne_clients (campagne_id, nom, telephone, email, localite, statut, ordre)
      VALUES ?
    `,
      [batchData]
    );

    const [campagneFinal] = await db.query(
      "SELECT * FROM campagnes WHERE id = ?",
      [cibleCampagneId]
    );

    return res.status(201).json({
      message: `${contactsExtraits.length} contact(s) importé(s) avec succès dans la campagne`,
      campagne: campagneFinal[0],
      total_importes: contactsExtraits.length,
    });
  } catch (error) {
    console.error("Erreur televerserExcelCampagne :", error);
    return res
      .status(500)
      .json({
        message: "Erreur lors de l'import du fichier Excel",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

async function creerContactsCampagne(req, res) {
  try {
    const { campagne_id, libelle, contacts } = req.body || {};
    if (!Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ message: "Ajoutez au moins un contact" });
    }
    const contactsValides = contacts.map(contact => ({
      nom: String(contact.nom || "").trim(),
      telephone: String(contact.telephone || "").trim(),
      email: String(contact.email || "").trim().toLowerCase(),
      localite_id: Number(contact.localite_id),
    }));
    if (contactsValides.some(contact => !contact.nom || contact.nom.length > 100 || !telephoneValide(contact.telephone) || contact.telephone.length > 30 || (contact.email && (!emailAnsdValide(contact.email) || contact.email.length > 254)) || !Number.isInteger(contact.localite_id) || contact.localite_id <= 0)) {
      return res.status(400).json({ message: "Pour chaque membre, saisissez un nom, un téléphone valide et choisissez une commune. L’e-mail est facultatif mais doit respecter le format nom@ansd.sn s’il est fourni." });
    }
    const idsCommunes = [...new Set(contactsValides.map(contact => contact.localite_id))];
    const [communes] = await db.query(
      `SELECT id, nom FROM communes WHERE id IN (${idsCommunes.map(() => "?").join(",")})`,
      idsCommunes
    );
    if (communes.length !== idsCommunes.length) {
      return res.status(400).json({ message: "Une ou plusieurs communes sélectionnées sont introuvables" });
    }
    const nomsCommunes = new Map(communes.map(commune => [Number(commune.id), commune.nom]));

    let campagneId = Number(campagne_id);
    if (!campagneId) {
      if (estSuperviseur(req.user)) {
        const [campagnesEnCours] = await db.query(
          "SELECT id FROM campagnes WHERE COALESCE(superviseur_id, cree_par) = ? AND statut IN ('active', 'en_pause') LIMIT 1",
          [req.user.id]
        );
        if (campagnesEnCours.length) return res.status(409).json({ message: "Vous dirigez déjà une campagne en cours." });
      }
      const libelleCampagne = String(libelle || "").trim();
      if (!libelleCampagne) {
        return res.status(400).json({ message: "Le nom de la campagne est obligatoire" });
      }
      const [resultatCampagne] = await db.query(
        "INSERT INTO campagnes (libelle, statut, cree_par, superviseur_id) VALUES (?, 'active', ?, ?)",
        [libelleCampagne, req.user.id, req.user.id]
      );
      campagneId = resultatCampagne.insertId;
    } else if (!await verifierAccesCampagne(req, res, campagneId, { gestion: true })) {
      return;
    }

    const [ordre] = await db.query(
      "SELECT COALESCE(MAX(ordre), 0) AS max_ordre FROM campagne_clients WHERE campagne_id = ?",
      [campagneId]
    );
    let ordreSuivant = Number(ordre[0].max_ordre);
    const lignes = contactsValides.map(contact => [
      campagneId, contact.nom, contact.telephone, contact.email || null, nomsCommunes.get(contact.localite_id), "a_appeler", ++ordreSuivant,
    ]);
    await db.query(
      `INSERT INTO campagne_clients (campagne_id, nom, telephone, email, localite, statut, ordre) VALUES ?`,
      [lignes]
    );
    return res.status(201).json({
      message: `${contactsValides.length} contact(s) créé(s) avec succès`,
      campagne_id: campagneId,
      total_crees: contactsValides.length,
    });
  } catch (error) {
    console.error("Erreur creerContactsCampagne :", error);
    return res.status(500).json({ message: "Erreur lors de la création des contacts" });
  }
}

/**
 * 5. Lister les clients d'une campagne donnée.
 * - Si Agent : filtre sur ses contacts affectés (sauf si mode superviseur).
 * - Tri : 'a_appeler' en priorité, puis 'rendez_vous' et 'occupe_reporte' en fin de file (ordre ASC, id ASC).
 */
async function listerClientsCampagne(req, res) {
  try {
    const { id } = req.params;
    const { statut, vue, agent_id } = req.query;
    const user = req.user;
    if (!await verifierAccesCampagne(req, res, id)) return;

    const estAgent = user.role === "agent";
    const forcerMesClients = vue === "agent" || estAgent;

    let sql = `
      SELECT 
        cc.id,
        cc.campagne_id,
        cc.nom,
        cc.telephone,
        cc.email,
        cc.localite,
        cc.agent_id,
        cc.statut,
        cc.ordre,
        cc.call_log_id,
        cc.date_ajout,
        cc.date_derniere_tentative,
        cc.date_traitement,
        cc.date_rendezvous,
        u.nom AS agent_nom,
        cl.statut AS call_log_statut,
        cl.duree_secondes AS call_log_duree
      FROM campagne_clients cc
      LEFT JOIN users u ON cc.agent_id = u.id
      LEFT JOIN call_logs cl ON cc.call_log_id = cl.id
      WHERE cc.campagne_id = ?
    `;
    const params = [id];

    if (forcerMesClients) {
      sql += ` AND cc.agent_id = ? `;
      params.push(user.id);
    } else if (agent_id) {
      if (agent_id === "non_affecte") {
        sql += ` AND cc.agent_id IS NULL `;
      } else {
        sql += ` AND cc.agent_id = ? `;
        params.push(agent_id);
      }
    }

    if (statut) {
      if (statut === "en_attente") {
        sql += ` AND cc.statut IN ('a_appeler', 'occupe_reporte', 'rendez_vous') `;
      } else {
        sql += ` AND cc.statut = ? `;
        params.push(statut);
      }
    }

    // Règle de tri primordiale demandée par le client :
    // Les 'a_appeler' sont tout en haut,
    // Les 'rendez_vous' et 'occupe_reporte' retombent en fin de file d'attente,
    // Les 'traite' sont en historique.
    sql += `
      ORDER BY 
        CASE 
          WHEN cc.statut = 'a_appeler' THEN 0 
          WHEN cc.statut = 'rendez_vous' THEN 1 
          WHEN cc.statut = 'occupe_reporte' THEN 2 
          ELSE 3 
        END ASC,
        cc.ordre ASC,
        cc.id ASC
    `;

    const [clients] = await db.query(sql, params);
    return res.status(200).json({ clients });
  } catch (error) {
    console.error("Erreur listerClientsCampagne :", error);
    return res
      .status(500)
      .json({
        message: "Erreur lors de la récupération des clients",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

/**
 * 6. Affecter ou réaffecter un client à un agent.
 */
async function affecterAgentClient(req, res) {
  try {
    const { clientId } = req.params;
    const { agent_id } = req.body;
    const [contacts] = await db.query("SELECT campagne_id FROM campagne_clients WHERE id = ?", [clientId]);
    if (!contacts.length) return res.status(404).json({ message: "Contact de campagne introuvable" });
    if (!await verifierAccesCampagne(req, res, contacts[0].campagne_id, { gestion: true })) return;
    const agentId = agent_id ? parseInt(agent_id, 10) : null;
    if (agent_id && !agentId) return res.status(400).json({ message: "Téléopérateur invalide" });
    if (agentId) await reserverAgentPourCampagne(contacts[0].campagne_id, agentId);

    await db.query("UPDATE campagne_clients SET agent_id = ? WHERE id = ?", [
      agentId,
      clientId,
    ]);

    const [updated] = await db.query(
      `
      SELECT cc.*, u.nom AS agent_nom 
      FROM campagne_clients cc 
      LEFT JOIN users u ON cc.agent_id = u.id 
      WHERE cc.id = ?
    `,
      [clientId]
    );

    return res
      .status(200)
      .json({ message: "Contact affecté avec succès", client: updated[0] });
  } catch (error) {
    console.error("Erreur affecterAgentClient :", error);
    return res
      .status(500)
      .json({ message: "Erreur lors de l'affectation", erreur: 'Une erreur interne est survenue.' });
  }
}

/**
 * Affecte en une seule action un lot de membres non traités à un agent.
 * Cette opération représente la liste d'appels confiée à l'agent pour la journée.
 */
async function affecterLotClients(req, res) {
  try {
    const { id } = req.params;
    const { client_ids, agent_id } = req.body || {};
    const agentId = Number(agent_id);
    const ids = [...new Set((Array.isArray(client_ids) ? client_ids : []).map(Number))]
      .filter(Number.isInteger)
      .filter(value => value > 0);

    if (!ids.length || !agentId) {
      return res.status(400).json({ message: "Sélectionnez au moins une personne et un téléopérateur." });
    }
    if (!await verifierAccesCampagne(req, res, id, { gestion: true })) return;
    await reserverAgentPourCampagne(id, agentId);

    const placeholders = ids.map(() => "?").join(", ");
    const [resultat] = await db.query(
      `UPDATE campagne_clients
       SET agent_id = ?
       WHERE campagne_id = ? AND id IN (${placeholders}) AND statut <> 'traite'`,
      [agentId, id, ...ids]
    );
    return res.json({
      message: `${resultat.affectedRows} personne(s) affectée(s) au téléopérateur.`,
      total_affectes: resultat.affectedRows,
    });
  } catch (error) {
    console.error("Erreur affecterLotClients :", error);
    return res.status(500).json({ message: "Erreur lors de l'affectation du lot.", erreur: 'Une erreur interne est survenue.' });
  }
}

async function modifierLotClients(req, res) {
  try {
    const { id } = req.params;
    const { client_ids, nom, telephone, email, localite_id } = req.body || {};
    const ids = [...new Set((Array.isArray(client_ids) ? client_ids : []).map(Number))]
      .filter(Number.isInteger)
      .filter(value => value > 0);
    const champs = [];
    const valeurs = [];

    if (typeof nom === 'string' && nom.trim()) {
      if (nom.trim().length > 100) return res.status(400).json({ message: 'Le nom ne doit pas dépasser 100 caractères.' });
      champs.push('nom = ?');
      valeurs.push(nom.trim());
    }
    if (typeof telephone === 'string' && telephone.trim()) {
      if (telephone.trim().length > 30) return res.status(400).json({ message: 'Le téléphone ne doit pas dépasser 30 caractères.' });
      if (!telephoneValide(telephone.trim())) return res.status(400).json({ message: 'Le téléphone doit contenir exactement 9 chiffres.' });
      champs.push('telephone = ?');
      valeurs.push(telephone.trim());
    }
    if (typeof email === 'string' && email.trim()) {
      const emailNormalise = email.trim().toLowerCase();
      if (emailNormalise.length > 254) return res.status(400).json({ message: 'L’e-mail est trop long.' });
      if (!emailAnsdValide(emailNormalise)) return res.status(400).json({ message: 'L’e-mail doit respecter le format obligatoire nom@ansd.sn.' });
      champs.push('email = ?');
      valeurs.push(emailNormalise);
    }
    if (localite_id !== undefined && localite_id !== null && localite_id !== '') {
      const communeId = Number(localite_id);
      if (!Number.isInteger(communeId) || communeId < 1) {
        return res.status(400).json({ message: 'Sélectionnez une commune valide.' });
      }
      const [communes] = await db.query('SELECT nom FROM communes WHERE id = ?', [communeId]);
      if (!communes.length) return res.status(400).json({ message: 'La commune sélectionnée est introuvable.' });
      champs.push('localite = ?');
      valeurs.push(communes[0].nom);
    }
    if (ids.length !== 1 || !champs.length) {
      return res.status(400).json({ message: 'Modifiez un seul membre à la fois et renseignez au moins un champ.' });
    }
    if (!await verifierAccesCampagne(req, res, id, { gestion: true })) return;

    const placeholders = ids.map(() => '?').join(', ');
    const [resultat] = await db.query(
      `UPDATE campagne_clients SET ${champs.join(', ')}
       WHERE campagne_id = ? AND id IN (${placeholders}) AND statut <> 'traite'`,
      [...valeurs, id, ...ids]
    );
    return res.json({ message: `${resultat.affectedRows} membre(s) modifié(s).`, total_modifies: resultat.affectedRows });
  } catch (error) {
    console.error('Erreur modifierLotClients :', error);
    return res.status(500).json({ message: 'Impossible de modifier les membres sélectionnés.' });
  }
}

async function supprimerLotClients(req, res) {
  try {
    const { id } = req.params;
    const ids = [...new Set((Array.isArray(req.body?.client_ids) ? req.body.client_ids : []).map(Number))]
      .filter(Number.isInteger)
      .filter(value => value > 0);
    if (!ids.length) return res.status(400).json({ message: 'Sélectionnez au moins un membre à supprimer.' });
    if (!await verifierAccesCampagne(req, res, id, { gestion: true })) return;

    const placeholders = ids.map(() => '?').join(', ');
    const [resultat] = await db.query(
      `DELETE FROM campagne_clients
       WHERE campagne_id = ? AND id IN (${placeholders}) AND statut <> 'traite'`,
      [id, ...ids]
    );
    if (resultat.affectedRows > 0) diffuserMiseAJourCampagne(id, 'membres_supprimes');
    return res.json({ message: `${resultat.affectedRows} membre(s) supprimé(s).`, total_supprimes: resultat.affectedRows });
  } catch (error) {
    console.error('Erreur supprimerLotClients :', error);
    return res.status(500).json({ message: 'Impossible de supprimer les membres sélectionnés.' });
  }
}

/**
 * Met à jour la localité d'un membre depuis le screen pop de campagne.
 */
async function modifierLocaliteClientCampagne(req, res) {
  try {
    const { clientId } = req.params;
    const { commune_id } = req.body;
    const [contacts] = await db.query(
      "SELECT id, agent_id, campagne_id FROM campagne_clients WHERE id = ?",
      [clientId]
    );

    if (contacts.length === 0) {
      return res
        .status(404)
        .json({ message: "membre de campagne introuvable" });
    }
    if (!await verifierAccesCampagne(req, res, contacts[0].campagne_id)) return;

    const peutGerer = estAdmin(req.user) || estSuperviseur(req.user);
    if (!peutGerer && Number(contacts[0].agent_id) !== Number(req.user.id)) {
      return res
        .status(403)
        .json({ message: "Ce membre n'est pas affecté à votre compte" });
    }

    if (!commune_id) {
      return res.status(400).json({ message: "La commune est obligatoire" });
    }
    const [communes] = await db.query(
      "SELECT id, nom FROM communes WHERE id = ?",
      [commune_id]
    );
    if (communes.length === 0) {
      return res.status(400).json({ message: "Commune introuvable" });
    }

    // La table campagne_clients stocke actuellement le libellé de la localité.
    // Le sélecteur garantit que cette valeur provient bien de la hiérarchie géographique.
    await db.query("UPDATE campagne_clients SET localite = ? WHERE id = ?", [
      communes[0].nom,
      clientId,
    ]);
    const [client] = await db.query(
      "SELECT * FROM campagne_clients WHERE id = ?",
      [clientId]
    );
    return res
      .status(200)
      .json({ message: "Localité mise à jour", client: client[0] });
  } catch (error) {
    console.error("Erreur modifierLocaliteClientCampagne :", error);
    return res
      .status(500)
      .json({
        message: "Erreur lors de la mise à jour de la localité",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

/** Enregistre une note liée à un membre de campagne. */
async function modifierCommentaireClientCampagne(req, res) {
  try {
    const { clientId } = req.params;
    const { commentaire } = req.body || {};
    const [contacts] = await db.query("SELECT agent_id, campagne_id FROM campagne_clients WHERE id = ?", [clientId]);
    if (!contacts.length) return res.status(404).json({ message: "Membre de campagne introuvable" });
    if (!await verifierAccesCampagne(req, res, contacts[0].campagne_id)) return;
    const peutGerer = estAdmin(req.user) || estSuperviseur(req.user);
    if (!peutGerer && Number(contacts[0].agent_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: "Ce membre n'est pas affecté à votre compte" });
    }
    await db.query("UPDATE campagne_clients SET commentaire = ? WHERE id = ?", [String(commentaire || "").trim(), clientId]);
    return res.json({ message: "Commentaire enregistré." });
  } catch (error) {
    console.error("Erreur modifierCommentaireClientCampagne :", error);
    return res.status(500).json({ message: "Impossible d'enregistrer le commentaire. Exécutez la migration de campagne si nécessaire." });
  }
}

/**
 * 7. Répartition automatique équitable des contacts non affectés d'une campagne entre des agents.
 */
async function repartirClientsAutomatique(req, res) {
  try {
    const { id } = req.params; // campagne_id
    const { agentIds } = req.body; // array of user IDs
    if (!await verifierAccesCampagne(req, res, id, { gestion: true })) return;

    if (!Array.isArray(agentIds) || agentIds.length === 0) {
      return res
        .status(400)
        .json({
          message:
            "Veuillez sélectionner au moins un téléopérateur pour la répartition",
        });
    }

    const agentsUniques = [...new Set(agentIds.map(Number).filter(Boolean))];
    if (!agentsUniques.length) return res.status(400).json({ message: "Téléopérateurs invalides" });
    for (const agentId of agentsUniques) await reserverAgentPourCampagne(id, agentId);

    // Récupérer tous les contacts non affectés de la campagne
    const [nonAffectes] = await db.query(
      "SELECT id FROM campagne_clients WHERE campagne_id = ? AND agent_id IS NULL ORDER BY ordre ASC, id ASC",
      [id]
    );

    if (nonAffectes.length === 0) {
      return res
        .status(200)
        .json({
          message: "Aucun contact non affecté à répartir",
          total_repartis: 0,
        });
    }

    let idx = 0;
    for (const client of nonAffectes) {
      const cibleAgentId = agentsUniques[idx % agentsUniques.length];
      await db.query("UPDATE campagne_clients SET agent_id = ? WHERE id = ?", [
        cibleAgentId,
        client.id,
      ]);
      idx++;
    }

    return res.status(200).json({
      message: `${nonAffectes.length} contact(s) répartis équitablement entre ${agentsUniques.length} téléopérateur(s)`,
      total_repartis: nonAffectes.length,
    });
  } catch (error) {
    console.error("Erreur repartirClientsAutomatique :", error);
    return res
      .status(500)
      .json({
        message: "Erreur lors de la répartition automatique",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

/**
 * 8. Clôturer un appel de campagne (collaboré, non_collaboré, occupé, rendez_vous, manqué, échec).
 * - Collaboré / Non collaboré / Manqué / Échec -> passe en 'traite' (quitte la file "à appeler").
 * - Occupé -> passe en 'occupe_reporte', ordre incrémenté pour retomber en bas de file.
 * - Rendez-vous -> passe en 'rendez_vous' avec date/heure, ordre incrémenté pour retomber en bas de file.
 */
async function cloturerAppelCampagne(req, res) {
  try {
    const { clientId } = req.params;
    const { appreciation, dateRendezVous, callLogId } = req.body;

    // Récupérer le contact pour connaître sa campagne
    const [clientRes] = await db.query(
      "SELECT * FROM campagne_clients WHERE id = ?",
      [clientId]
    );
    if (clientRes.length === 0) {
      return res
        .status(404)
        .json({ message: "Contact de campagne introuvable" });
    }
    const client = clientRes[0];
    if (!await verifierAccesCampagne(req, res, client.campagne_id)) return;

    // Un agent ne peut clôturer que ses propres contacts affectés ; le
    // superviseur/admin peut clôturer n'importe lequel.
    const peutGerer = estAdmin(req.user) || estSuperviseur(req.user);
    if (!peutGerer && Number(client.agent_id) !== Number(req.user.id)) {
      return res
        .status(403)
        .json({ message: "Ce contact n'est pas affecté à votre compte" });
    }

    // Trouver le plus grand ordre actuel pour renvoyer en fin de file
    const [maxOrdreRes] = await db.query(
      "SELECT COALESCE(MAX(ordre), 0) AS max_ordre FROM campagne_clients WHERE campagne_id = ?",
      [client.campagne_id]
    );
    const nouvelOrdreFinDeFile = maxOrdreRes[0].max_ordre + 1;

    let nouveauStatut = "traite";
    let dateTraitement = new Date();
    let dateRdv = null;

    if (appreciation === "occupe") {
      nouveauStatut = "occupe_reporte";
      dateTraitement = null;
    } else if (appreciation === "rendez_vous") {
      if (!dateRendezVous || Number.isNaN(new Date(dateRendezVous).getTime())) {
        return res
          .status(400)
          .json({
            message: "La date et l’heure du rendez-vous sont obligatoires",
          });
      }
      nouveauStatut = "rendez_vous";
      dateRdv = new Date(dateRendezVous);
      dateTraitement = null;
    }

    await db.query(
      `
      UPDATE campagne_clients 
      SET 
        statut = ?,
        ordre = CASE WHEN ? = 'traite' THEN ordre ELSE ? END,
        call_log_id = COALESCE(?, call_log_id),
        date_derniere_tentative = NOW(),
        date_traitement = ?,
        date_rendezvous = ?
      WHERE id = ?
    `,
      [
        nouveauStatut,
        nouveauStatut,
        nouvelOrdreFinDeFile,
        callLogId || null,
        dateTraitement,
        dateRdv,
        clientId,
      ]
    );

    const [clientAjour] = await db.query(
      "SELECT * FROM campagne_clients WHERE id = ?",
      [clientId]
    );

    return res.status(200).json({
      message: "Résultat d'appel de campagne enregistré",
      statut: nouveauStatut,
      client: clientAjour[0],
    });
  } catch (error) {
    console.error("Erreur cloturerAppelCampagne :", error);
    return res
      .status(500)
      .json({
        message: "Erreur lors de la clôture de l'appel de campagne",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

/**
 * 9. Historique des appels traités d'une campagne.
 */
async function obtenirHistoriqueCampagne(req, res) {
  try {
    const { id } = req.params; // campagne_id (optionnel)
    if (id && !await verifierAccesCampagne(req, res, id)) return;
    const aDroitSupervision = req.user.role === "superviseur" || req.user.role === "admin";
    let sql = `
      SELECT 
        cc.id,
        cc.nom AS membre_nom,
        cc.telephone,
        cc.localite,
        cc.statut,
        cc.date_traitement,
        cc.date_derniere_tentative,
        c.libelle AS campagne_nom,
        u.nom AS agent_nom,
        cl.statut AS call_log_statut,
        cl.duree_secondes,
        cl.date_appel
      FROM campagne_clients cc
      JOIN campagnes c ON cc.campagne_id = c.id
      LEFT JOIN users u ON cc.agent_id = u.id
      LEFT JOIN call_logs cl ON cc.call_log_id = cl.id
      WHERE cc.statut = 'traite'
        AND u.role = 'agent'
    `;
    const params = [];
    if (id) {
      sql += " AND cc.campagne_id = ? ";
      params.push(id);
    }
    if (!aDroitSupervision) {
      sql += " AND cc.agent_id = ? ";
      params.push(req.user.id);
    }
    if (estSuperviseur(req.user) && !estAdmin(req.user)) {
      sql += " AND COALESCE(c.superviseur_id, c.cree_par) = ? ";
      params.push(req.user.id);
    }
    sql += " ORDER BY cc.date_traitement DESC, cc.id DESC LIMIT 200";

    const [historique] = await db.query(sql, params);
    return res.status(200).json({ historique });
  } catch (error) {
    console.error("Erreur obtenirHistoriqueCampagne :", error);
    return res
      .status(500)
      .json({
        message: "Erreur récupération historique campagne",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

/**
 * 10. KPIs d'une campagne.
 *
 * L'agent ne voit que les contacts qui lui sont affectés. Le superviseur et
 * l'administrateur voient l'ensemble de la campagne. Cette séparation évite
 * qu'un agent puisse déduire les résultats de ses collègues.
 */
async function obtenirKpisCampagne(req, res) {
  try {
    const { id } = req.params;
    if (!await verifierAccesCampagne(req, res, id)) return;
    const estSuperviseur =
      req.user.role === "superviseur" || req.user.role === "admin";
    const filtreAgent = estSuperviseur ? "" : " AND cc.agent_id = ?";
    const params = estSuperviseur ? [id] : [id, req.user.id];

    const [campagnes] = await db.query(
      "SELECT id, libelle, statut FROM campagnes WHERE id = ?",
      [id]
    );
    if (campagnes.length === 0) {
      return res.status(404).json({ message: "Campagne introuvable" });
    }

    const [resumeContacts] = await db.query(
      `
      SELECT 
        COUNT(cc.id) AS total_leads,
        COUNT(CASE WHEN cc.statut = 'traite' THEN 1 END) AS total_traites,
        COUNT(CASE WHEN cc.statut = 'a_appeler' THEN 1 END) AS total_a_appeler,
        COUNT(CASE WHEN cc.statut = 'occupe_reporte' THEN 1 END) AS total_occupes,
        COUNT(CASE WHEN cc.statut = 'rendez_vous' THEN 1 END) AS total_rendezvous
      FROM campagne_clients cc
      WHERE cc.campagne_id = ? ${filtreAgent}
    `,
      params
    );

    const [resumeAppels] = await db.query(
      `
      SELECT 
        COUNT(cl.id) AS total_appels,
        SUM(CASE WHEN cl.direction = 'entrant' THEN 1 ELSE 0 END) AS appels_entrants,
        SUM(CASE WHEN cl.direction = 'sortant' THEN 1 ELSE 0 END) AS appels_sortants,
        SUM(CASE WHEN cl.statut IN ('decroche', 'collabore', 'non_collabore', 'occupe', 'transfere') THEN 1 ELSE 0 END) AS appels_decroches,
        SUM(CASE WHEN cl.statut = 'collabore' THEN 1 ELSE 0 END) AS appels_collabores,
        SUM(CASE WHEN cl.statut = 'non_collabore' THEN 1 ELSE 0 END) AS appels_non_collabores,
        SUM(CASE WHEN cl.statut = 'occupe' THEN 1 ELSE 0 END) AS appels_occupes,
        SUM(CASE WHEN cl.statut = 'manque' THEN 1 ELSE 0 END) AS appels_manques,
        SUM(CASE WHEN cl.statut = 'echec' THEN 1 ELSE 0 END) AS appels_echecs,
        COALESCE(ROUND(AVG(cl.duree_secondes), 0), 0) AS duree_moyenne_secondes
      FROM campagne_clients cc
      LEFT JOIN call_logs cl ON cc.call_log_id = cl.id
      WHERE cc.campagne_id = ? ${filtreAgent}
    `,
      params
    );

    const row = resumeContacts[0];
    const appels = resumeAppels[0] || {};
    const totalLeads = parseInt(row.total_leads, 10) || 0;
    const totalTraites = parseInt(row.total_traites, 10) || 0;
    const totalAppels = parseInt(appels.total_appels, 10) || 0;
    const appelsDecroches = parseInt(appels.appels_decroches, 10) || 0;

    let performanceAgents = [];
    if (estSuperviseur) {
      const [agents] = await db.query(
        `
        SELECT
          u.id AS agent_id,
          u.nom AS agent_nom,
          e.numero_extension AS extension,
          COUNT(cl.id) AS total_appels,
          SUM(CASE WHEN cl.statut = 'collabore' THEN 1 ELSE 0 END) AS appels_collabores,
          COALESCE(ROUND(AVG(CASE WHEN cl.statut = 'collabore' THEN cl.duree_secondes END), 0), 0) AS duree_moyenne_collabore_secondes
        FROM campagne_clients cc
        JOIN users u ON u.id = cc.agent_id AND u.role = 'agent'
        LEFT JOIN extensions e ON e.user_id = u.id
        LEFT JOIN call_logs cl ON cl.id = cc.call_log_id
        WHERE cc.campagne_id = ?
        GROUP BY u.id, u.nom, e.numero_extension
        ORDER BY appels_collabores DESC, duree_moyenne_collabore_secondes ASC, total_appels DESC, u.nom ASC
      `,
        [id]
      );
      performanceAgents = agents.map(agent => ({
        ...agent,
        total_appels: parseInt(agent.total_appels, 10) || 0,
        appels_collabores: parseInt(agent.appels_collabores, 10) || 0,
        duree_moyenne_collabore_secondes:
          parseInt(agent.duree_moyenne_collabore_secondes, 10) || 0,
      }));
    }

    return res.status(200).json({
      kpis: {
        campagne: campagnes[0],
        perimetre: estSuperviseur ? "campagne_complete" : "mes_contacts",
        total_leads: totalLeads,
        total_traites: totalTraites,
        total_a_appeler: parseInt(row.total_a_appeler, 10) || 0,
        total_occupes: parseInt(row.total_occupes, 10) || 0,
        total_rendezvous: parseInt(row.total_rendezvous, 10) || 0,
        taux_progression:
          totalLeads > 0 ? Math.round((totalTraites / totalLeads) * 100) : 0,
        appels: {
          ...appels,
          total_appels: totalAppels,
          appels_decroches: appelsDecroches,
          taux_decroche_pourcentage:
            totalAppels > 0 ? Math.round((appelsDecroches / totalAppels) * 100) : 0,
        },
        meilleur_agent: performanceAgents[0] || null,
        performance_agents: performanceAgents,
      },
    });
  } catch (error) {
    console.error("Erreur obtenirKpisCampagne :", error);
    return res
      .status(500)
      .json({
        message: "Erreur récupération KPIs campagne",
        erreur: 'Une erreur interne est survenue.',
      });
  }
}

module.exports = {
  listerCampagnes,
  listerCampagnesArchivees,
  listerSuperviseursDisponibles,
  creerCampagne,
  modifierCampagne,
  supprimerCampagne,
  archiverCampagne,
  televerserExcelCampagne,
  creerContactsCampagne,
  listerClientsCampagne,
  affecterAgentClient,
  affecterLotClients,
  modifierLotClients,
  supprimerLotClients,
  modifierLocaliteClientCampagne,
  modifierCommentaireClientCampagne,
  repartirClientsAutomatique,
  cloturerAppelCampagne,
  obtenirHistoriqueCampagne,
  obtenirKpisCampagne,
};

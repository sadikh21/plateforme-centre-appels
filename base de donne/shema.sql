-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Hôte : 127.0.0.1:3306
-- Généré le : jeu. 08 oct. 2026 à 21:45
-- Version du serveur : 9.1.0
-- Version de PHP : 8.3.14

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de données : `shema`
--

-- --------------------------------------------------------

--
-- Structure de la table `activations_comptes`
--

DROP TABLE IF EXISTS `activations_comptes`;
CREATE TABLE IF NOT EXISTS `activations_comptes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `token_hash` char(64) NOT NULL,
  `expire_le` datetime NOT NULL,
  `utilise_le` datetime DEFAULT NULL,
  `cree_le` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `idx_activations_user` (`user_id`)
) ENGINE=MyISAM AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `activations_comptes`
--

INSERT INTO `activations_comptes` (`id`, `user_id`, `token_hash`, `expire_le`, `utilise_le`, `cree_le`) VALUES
(7, 12, 'd47e73346ff1e7eb519505762e9eb93103f623e031387a5283365b42770a9e2d', '2026-09-19 15:37:49', NULL, '2026-09-18 15:37:48'),
(8, 13, 'ca017ba7d25a1fc5607dcb89a3b4050922dd76c170833dd326eab8d2d5cc1c99', '2026-09-19 15:38:02', NULL, '2026-09-18 15:38:01'),
(9, 10, '116c60191a64064485a8907676be157ff7ddb528c8de40525c3cc28444703e7b', '2026-10-01 16:17:10', NULL, '2026-09-30 16:17:09'),
(11, 1, '7ee504204ac902db310ee8d59a986530b4c84833cbf3442a3826754a16f45545', '2026-10-01 16:17:13', NULL, '2026-09-30 16:17:13'),
(12, 14, '5e6b19b0cde72ab40b22842a04fb5b50816b4e6e7d39f0828746b61b1236528b', '2026-10-04 23:52:44', NULL, '2026-10-03 23:52:44');

-- --------------------------------------------------------

--
-- Structure de la table `agents_competences`
--

DROP TABLE IF EXISTS `agents_competences`;
CREATE TABLE IF NOT EXISTS `agents_competences` (
  `user_id` int NOT NULL,
  `competence_id` int NOT NULL,
  `niveau_ponderation` int NOT NULL DEFAULT '1',
  PRIMARY KEY (`user_id`,`competence_id`),
  KEY `competence_id` (`competence_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `agents_files`
--

DROP TABLE IF EXISTS `agents_files`;
CREATE TABLE IF NOT EXISTS `agents_files` (
  `user_id` int NOT NULL,
  `file_id` int NOT NULL,
  `priorite` int NOT NULL DEFAULT '1',
  PRIMARY KEY (`user_id`,`file_id`),
  KEY `file_id` (`file_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `arrondissements`
--

DROP TABLE IF EXISTS `arrondissements`;
CREATE TABLE IF NOT EXISTS `arrondissements` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(100) NOT NULL,
  `departement_id` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `departement_id` (`departement_id`)
) ENGINE=MyISAM AUTO_INCREMENT=126 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `arrondissements`
--

INSERT INTO `arrondissements` (`id`, `nom`, `departement_id`) VALUES
(1, 'Dakar – Plateau', 1),
(2, 'Grand Dakar', 1),
(3, 'Almadies', 1),
(4, 'Parcelles Assainies', 1),
(5, 'Sam Notaire', 2),
(6, 'Wakhinane Nimzath', 2),
(7, 'Yeumbeul', 3),
(8, 'Malika', 3),
(9, 'Jaxaay', 3),
(10, 'Pikine Dagoudane', 4),
(11, 'Thiaroye', 4),
(12, 'Diamniadio', 5),
(13, 'Rufisque Est', 5),
(14, 'Sangalkam', 5),
(15, 'Ndoulo', 6),
(16, 'Ndindy', 6),
(17, 'Baba Garage', 7),
(18, 'Ngoye', 7),
(19, 'Lambaye', 7),
(20, 'Ndame', 8),
(21, 'Kael', 8),
(22, 'Taïf', 8),
(23, 'Ndiop', 9),
(24, 'Fimela', 9),
(25, 'Niakhar', 9),
(26, 'Tattaguine', 9),
(27, 'Toubacouta', 10),
(28, 'Djilor', 10),
(29, 'Niodior', 10),
(30, 'Colobane', 11),
(31, 'Katakel', 12),
(32, 'Keur Mboucki', 13),
(33, 'Mabo', 13),
(34, 'Darou Minam 2', 14),
(35, 'Sagna', 14),
(36, 'Missira Wadène', 15),
(37, 'Ida Mouride', 15),
(38, 'Lour Escale', 15),
(39, 'Koumbal', 16),
(40, 'Ndiédieng', 16),
(41, 'Ngothie', 16),
(42, 'Mbadakhoune', 17),
(43, 'Nguélou', 17),
(44, 'Médina Sabakh', 18),
(45, 'Paoscoto', 18),
(46, 'Wack Ngouna', 18),
(47, 'Bandafassi', 19),
(48, 'Fongolembi', 19),
(49, 'Fongolembi', 20),
(50, 'Dar Salam', 20),
(51, 'Bembou', 21),
(52, 'Sabodala', 21),
(53, 'Mampatim', 22),
(54, 'Saré Bidji', 22),
(55, 'Dioulacolon', 22),
(56, 'Fafacourou', 23),
(57, 'Ndorna', 23),
(58, 'Niaming', 23),
(59, 'Saré Coly Sallé', 24),
(60, 'Pakour', 24),
(61, 'Bonconto', 24),
(62, 'Coki', 25),
(63, 'Keur Momar Sarr', 25),
(64, 'Mbédiène', 25),
(65, 'Sakal', 25),
(66, 'Ndande', 26),
(67, 'Darou Mousty', 26),
(68, 'Sagatta', 26),
(69, 'Barkédji', 27),
(70, 'Sagatta Dioloff', 27),
(71, 'Dodji', 27),
(72, 'Yang Yang', 27),
(73, 'Agnam-Civol', 28),
(74, 'Ogo', 28),
(75, 'Vélingara', 29),
(76, 'Wouro Sidy', 30),
(77, 'Orkadiéré', 30),
(78, 'Rao', 31),
(79, 'Ndiaye', 32),
(80, 'Mbane', 32),
(81, 'Cas-Cas', 33),
(82, 'Gamadji Saré', 33),
(83, 'Thillé Boubacar', 33),
(84, 'Saldé', 33),
(85, 'Djirédji', 34),
(86, 'Diendé', 34),
(87, 'Djibabouya', 34),
(88, 'Boghal', 35),
(89, 'Bona', 35),
(90, 'Diaroumé', 35),
(91, 'Djibanar', 36),
(92, 'Simbandi Brassou', 36),
(93, 'Karantaba', 36),
(94, 'Makacoulibantang', 37),
(95, 'Missirah', 37),
(96, 'Koussanar', 37),
(97, 'Boynguel Bamba', 38),
(98, 'Dianké Makha', 38),
(99, 'Koulor', 38),
(100, 'Bala', 38),
(101, 'Bélé', 39),
(102, 'Kéniéba', 39),
(103, 'Moudery', 39),
(104, 'Bamba Thialène', 40),
(105, 'Kouthiaba Wolof', 40),
(106, 'Thies Sud', 41),
(107, 'Thiès Nord', 41),
(108, 'Thiénéba', 41),
(109, 'Keur Moussa', 41),
(110, 'Notto', 41),
(111, 'Fissel', 42),
(112, 'Séssène', 42),
(113, 'Sindia', 42),
(114, 'Méouane', 43),
(115, 'Mérina Dakhar', 43),
(116, 'Niakhène', 43),
(117, 'Pambal', 43),
(118, 'Niaguis', 44),
(119, 'Niassia', 44),
(120, 'Kataba 1', 45),
(121, 'Tenghory', 45),
(122, 'Tendouck', 45),
(123, 'Sindian', 45),
(124, 'Cabrousse', 46),
(125, 'Loudia Ouoloff', 46);

-- --------------------------------------------------------

--
-- Structure de la table `call_logs`
--

DROP TABLE IF EXISTS `call_logs`;
CREATE TABLE IF NOT EXISTS `call_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `pbx_call_id` varchar(100) DEFAULT NULL,
  `client_id` int DEFAULT NULL,
  `user_id` int DEFAULT NULL,
  `file_attente_id` int DEFAULT NULL,
  `numero_appelant` varchar(20) NOT NULL,
  `numero_appele` varchar(50) DEFAULT NULL,
  `direction` enum('sortant','entrant') NOT NULL,
  `statut` enum('sonnerie','decroche','collabore','non_collabore','occupe','rendez_vous','manque','echec','transfere') NOT NULL DEFAULT 'sonnerie',
  `duree_secondes` int DEFAULT '0',
  `duree_attente_secondes` int DEFAULT '0',
  `date_appel` datetime DEFAULT CURRENT_TIMESTAMP,
  `est_enquete` tinyint(1) NOT NULL DEFAULT '0',
  `est_bascule_forcee` tinyint(1) NOT NULL DEFAULT '0',
  `info_legale_donnee` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `idx_call_logs_date` (`date_appel`),
  KEY `idx_call_logs_client` (`client_id`)
) ENGINE=MyISAM AUTO_INCREMENT=98 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `call_logs`
--

INSERT INTO `call_logs` (`id`, `pbx_call_id`, `client_id`, `user_id`, `file_attente_id`, `numero_appelant`, `numero_appele`, `direction`, `statut`, `duree_secondes`, `duree_attente_secondes`, `date_appel`, `est_enquete`, `est_bascule_forcee`, `info_legale_donnee`) VALUES
(1, NULL, 11, 4, NULL, '771234567', NULL, 'sortant', 'collabore', 30, 0, '2026-09-16 15:22:02', 0, 0, 0),
(2, NULL, 14, 1, NULL, '77 12 34 567', NULL, 'sortant', 'occupe', 34, 0, '2026-09-16 15:25:50', 0, 0, 0),
(3, NULL, 10, 5, NULL, '+221781234567', NULL, 'sortant', 'collabore', 5, 0, '2026-09-16 15:27:29', 0, 0, 0),
(4, NULL, 15, 5, NULL, '770000000', NULL, 'sortant', 'non_collabore', 17, 0, '2026-09-16 15:35:23', 0, 0, 0),
(5, NULL, 13, 5, NULL, '781234567', NULL, 'sortant', 'occupe', 11, 0, '2026-09-16 15:35:45', 0, 0, 0),
(6, NULL, 13, 5, NULL, '781234567', NULL, 'sortant', 'collabore', 4, 0, '2026-09-16 15:36:01', 0, 0, 0),
(7, NULL, 18, 1, NULL, '0102030405', NULL, 'sortant', 'non_collabore', 10, 0, '2026-09-16 15:37:49', 0, 0, 0),
(8, NULL, 14, 1, NULL, '77 12 34 567', NULL, 'sortant', 'collabore', 5, 0, '2026-09-16 15:38:02', 0, 0, 0),
(9, NULL, 17, 1, NULL, '77-98-76-543', NULL, 'sortant', 'non_collabore', 5, 0, '2026-09-16 15:38:10', 0, 0, 0),
(10, NULL, 11, 2, NULL, '771234567', NULL, 'sortant', 'collabore', 10, 0, '2026-09-16 15:41:22', 0, 0, 0),
(11, NULL, 3, 2, NULL, '775978602', NULL, 'sortant', 'collabore', 5, 0, '2026-09-16 15:55:07', 0, 0, 0),
(12, NULL, 11, 2, NULL, '771234567', NULL, 'sortant', 'decroche', 20, 0, '2026-09-16 15:58:41', 0, 0, 0),
(13, NULL, 11, 5, NULL, '771234567', NULL, 'sortant', 'occupe', 40, 0, '2026-09-16 16:02:22', 0, 0, 0),
(14, NULL, 10, 2, NULL, '+221781234567', NULL, 'sortant', 'occupe', 34, 0, '2026-09-16 16:36:29', 0, 0, 0),
(15, NULL, 10, 2, NULL, '+221781234567', NULL, 'sortant', 'decroche', 0, 0, '2026-09-16 16:37:17', 0, 0, 0),
(16, NULL, 15, 5, NULL, '770000000', NULL, 'sortant', 'collabore', 21, 0, '2026-09-16 16:48:18', 0, 0, 0),
(17, NULL, 13, 5, NULL, '781234567', NULL, 'sortant', 'decroche', 25, 0, '2026-09-16 21:54:23', 0, 0, 0),
(18, NULL, 13, 5, NULL, '781234567', NULL, 'sortant', 'non_collabore', 6, 0, '2026-09-16 21:54:57', 0, 0, 0),
(19, NULL, 6, 5, NULL, '774978659', NULL, 'sortant', 'occupe', 5, 0, '2026-09-16 22:13:19', 0, 0, 0),
(20, NULL, 11, 5, NULL, '771234567', NULL, 'sortant', 'occupe', 10, 0, '2026-09-16 22:13:36', 0, 0, 0),
(21, NULL, 10, 5, NULL, '+221781234567', NULL, 'sortant', 'decroche', 0, 0, '2026-09-17 09:42:27', 0, 0, 0),
(22, NULL, 10, 5, NULL, '+221781234567', NULL, 'sortant', 'occupe', 37, 0, '2026-09-17 11:28:45', 0, 0, 0),
(23, NULL, 10, 5, NULL, '+221781234567', NULL, 'sortant', 'non_collabore', 21, 0, '2026-09-17 11:29:31', 0, 0, 0),
(24, NULL, 11, 5, NULL, '771234567', NULL, 'sortant', 'non_collabore', 39, 0, '2026-09-17 12:50:22', 0, 0, 0),
(25, NULL, 15, 5, NULL, '770000000', NULL, 'sortant', 'occupe', 7, 0, '2026-09-17 15:52:34', 0, 0, 0),
(26, NULL, 11, 2, NULL, '771234567', NULL, 'sortant', 'occupe', 3, 0, '2026-09-17 16:03:02', 0, 0, 0),
(27, NULL, 10, 5, NULL, '+221781234567', NULL, 'sortant', 'occupe', 69, 0, '2026-09-17 16:24:10', 0, 0, 0),
(28, NULL, 6, 5, NULL, '774978659', NULL, 'sortant', 'decroche', 0, 0, '2026-09-17 19:58:10', 0, 0, 0),
(29, NULL, 6, 5, NULL, '774978659', NULL, 'sortant', 'decroche', 0, 0, '2026-09-17 19:58:26', 0, 0, 0),
(30, NULL, 3, 5, NULL, '775978602', NULL, 'sortant', 'collabore', 12, 0, '2026-09-17 19:58:41', 0, 0, 0),
(31, NULL, 15, 5, NULL, '770000000', NULL, 'sortant', 'collabore', 29, 0, '2026-09-17 20:14:40', 0, 0, 0),
(32, NULL, 13, 5, NULL, '781234567', NULL, 'sortant', 'occupe', 8, 0, '2026-09-17 20:35:54', 0, 0, 0),
(33, NULL, 4, 5, NULL, '774978609', NULL, 'sortant', 'occupe', 9, 0, '2026-09-17 20:45:14', 0, 0, 0),
(34, NULL, 16, 5, NULL, '774978602', NULL, 'sortant', 'occupe', 7, 0, '2026-09-17 20:45:34', 0, 0, 0),
(35, NULL, 6, 4, NULL, '774978659', NULL, 'sortant', 'occupe', 7, 0, '2026-09-18 09:16:48', 0, 0, 0),
(36, NULL, 11, 10, NULL, '771234567', NULL, 'sortant', 'occupe', 36, 0, '2026-09-18 10:05:22', 0, 0, 0),
(37, NULL, 10, 11, NULL, '+221781234567', NULL, 'sortant', 'non_collabore', 10, 0, '2026-09-18 10:44:51', 0, 0, 0),
(38, NULL, 14, 10, NULL, '77 12 34 567', NULL, 'sortant', 'occupe', 201, 0, '2026-09-18 10:58:21', 0, 0, 0),
(39, NULL, 15, 11, NULL, '770000000', NULL, 'sortant', 'occupe', 16, 0, '2026-09-18 16:09:37', 0, 0, 0),
(40, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'occupe', 13, 0, '2026-09-19 22:43:30', 0, 0, 0),
(41, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'decroche', 0, 0, '2026-09-19 23:25:01', 0, 0, 0),
(42, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'decroche', 0, 0, '2026-09-19 23:25:15', 0, 0, 0),
(43, NULL, 6, 2, NULL, '774978659', NULL, 'sortant', 'decroche', 0, 0, '2026-09-19 23:26:19', 0, 0, 0),
(44, NULL, 6, 2, NULL, '774978659', NULL, 'sortant', 'decroche', 0, 0, '2026-09-19 23:27:14', 0, 0, 0),
(45, NULL, 6, 2, NULL, '774978659', NULL, 'sortant', 'occupe', 10, 0, '2026-09-19 23:27:21', 0, 0, 0),
(46, NULL, 6, 2, NULL, '774978659', NULL, 'sortant', 'decroche', 0, 0, '2026-09-19 23:27:36', 0, 0, 0),
(47, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'occupe', 116, 0, '2026-09-20 21:53:33', 0, 0, 0),
(48, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'occupe', 28, 0, '2026-09-20 21:55:32', 0, 0, 0),
(49, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'occupe', 85, 0, '2026-09-20 21:56:03', 0, 0, 0),
(50, NULL, NULL, 10, NULL, '*43', NULL, 'sortant', 'occupe', 10, 0, '2026-09-21 15:55:40', 0, 0, 0),
(51, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'occupe', 9, 0, '2026-09-21 17:07:10', 0, 0, 0),
(52, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'occupe', 6, 0, '2026-09-21 17:08:26', 0, 0, 0),
(53, NULL, 18, 10, NULL, '0102030405', NULL, 'sortant', 'occupe', 21, 0, '2026-09-21 17:16:12', 0, 0, 0),
(54, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'occupe', 216, 0, '2026-09-21 17:19:00', 0, 0, 0),
(55, NULL, 11, 10, NULL, '771234567', NULL, 'sortant', 'occupe', 7, 0, '2026-09-22 01:54:44', 0, 0, 0),
(56, NULL, 11, 10, NULL, '771234567', NULL, 'sortant', 'occupe', 6, 0, '2026-09-23 11:15:22', 0, 0, 0),
(57, NULL, 6, 4, NULL, '774978659', NULL, 'sortant', 'occupe', 27, 0, '2026-09-30 11:38:31', 0, 0, 0),
(58, NULL, 10, 4, NULL, '+221781234567', NULL, 'sortant', 'occupe', 7, 0, '2026-10-02 10:14:45', 0, 0, 0),
(59, NULL, 6, 4, NULL, '774978659', NULL, 'sortant', 'occupe', 15, 0, '2026-10-02 10:41:16', 0, 0, 0),
(60, NULL, 14, 4, NULL, '77 12 34 567', NULL, 'sortant', 'occupe', 14, 0, '2026-10-02 10:42:26', 0, 0, 0),
(61, NULL, 19, 1, NULL, '0612345678', NULL, 'entrant', 'manque', 0, 0, '2026-10-02 11:40:13', 0, 0, 0),
(62, NULL, 19, 1, NULL, '0612345678', NULL, 'entrant', 'manque', 0, 0, '2026-10-02 11:40:41', 0, 0, 0),
(63, NULL, 13, 11, NULL, '781234567', NULL, 'sortant', 'occupe', 22, 0, '2026-10-03 22:21:39', 0, 0, 0),
(64, NULL, 13, 11, NULL, '781234567', NULL, 'sortant', 'non_collabore', 7, 0, '2026-10-05 11:35:19', 0, 0, 0),
(65, NULL, 11, 10, NULL, '771234567', NULL, 'sortant', 'occupe', 92, 0, '2026-10-06 12:32:29', 0, 0, 0),
(66, NULL, 10, 10, NULL, '+221781234567', NULL, 'sortant', 'occupe', 31, 0, '2026-10-06 12:59:37', 0, 0, 0),
(67, NULL, 4, 4, NULL, '774978609', NULL, 'sortant', 'occupe', 17, 0, '2026-10-06 13:01:19', 0, 0, 0),
(68, NULL, 4, 4, NULL, '774978609', NULL, 'sortant', 'occupe', 190, 0, '2026-10-06 13:01:39', 0, 0, 0),
(69, NULL, 4, 4, NULL, '774978609', NULL, 'sortant', 'occupe', 12, 0, '2026-10-06 13:05:04', 0, 0, 0),
(70, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'occupe', 57, 0, '2026-10-06 13:19:00', 0, 0, 0),
(71, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'collabore', 75, 0, '2026-10-06 13:24:37', 0, 0, 0),
(72, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'occupe', 69, 0, '2026-10-06 13:28:14', 0, 0, 0),
(73, NULL, 17, 13, NULL, '77-98-76-543', NULL, 'sortant', 'occupe', 107, 0, '2026-10-06 13:30:30', 0, 0, 0),
(74, NULL, NULL, 13, NULL, '77 12 34 554', NULL, 'sortant', 'occupe', 74, 0, '2026-10-06 13:57:45', 0, 0, 0),
(75, NULL, 11, 13, NULL, '771234567', NULL, 'sortant', 'occupe', 67, 0, '2026-10-06 14:18:27', 0, 0, 0),
(76, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'occupe', 28, 0, '2026-10-07 10:00:10', 0, 0, 0),
(77, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'occupe', 9, 0, '2026-10-07 10:00:45', 0, 0, 0),
(78, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'decroche', 0, 0, '2026-10-07 10:01:41', 0, 0, 0),
(79, NULL, 14, 10, NULL, '77 12 34 567', NULL, 'sortant', 'occupe', 12, 0, '2026-10-07 14:33:05', 0, 0, 0),
(80, NULL, 15, 10, NULL, '770000000', NULL, 'sortant', 'occupe', 12, 0, '2026-10-07 14:33:24', 0, 0, 0),
(81, NULL, 17, 10, NULL, '77-98-76-543', NULL, 'sortant', 'occupe', 10, 0, '2026-10-07 14:33:49', 0, 0, 0),
(82, NULL, NULL, 10, NULL, '775240961', NULL, 'sortant', 'occupe', 14, 0, '2026-10-07 14:51:24', 0, 0, 0),
(83, NULL, 18, 10, NULL, '0102030405', NULL, 'sortant', 'occupe', 109, 0, '2026-10-07 15:14:28', 0, 0, 0),
(84, NULL, 10, 10, NULL, '+221781234567', NULL, 'sortant', 'occupe', 0, 0, '2026-10-07 15:28:36', 0, 0, 0),
(85, NULL, NULL, 10, NULL, '77 12 34 554', NULL, 'sortant', 'occupe', 25, 0, '2026-10-07 15:36:47', 0, 0, 0),
(86, NULL, 11, 10, NULL, '771234567', NULL, 'sortant', 'occupe', 321, 0, '2026-10-07 16:06:41', 0, 0, 0),
(87, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'occupe', 23, 0, '2026-10-08 13:14:04', 0, 0, 0),
(88, NULL, 17, 13, NULL, '77-98-76-543', NULL, 'sortant', 'occupe', 9, 0, '2026-10-08 13:14:31', 0, 0, 0),
(89, NULL, 6, 10, NULL, '774978659', NULL, 'sortant', 'occupe', 9, 0, '2026-10-08 14:03:33', 0, 0, 0),
(90, NULL, 6, 4, NULL, '774978659', NULL, 'sortant', 'occupe', 8, 0, '2026-10-08 14:09:09', 0, 0, 0),
(91, NULL, 11, 13, NULL, '771234567', NULL, 'sortant', 'occupe', 36, 0, '2026-10-08 14:16:17', 0, 0, 0),
(92, NULL, 11, 13, NULL, '771234567', NULL, 'sortant', 'occupe', 12, 0, '2026-10-08 14:18:09', 0, 0, 0),
(93, NULL, 11, 13, NULL, '771234567', NULL, 'sortant', 'occupe', 3, 0, '2026-10-08 14:21:16', 0, 0, 0),
(94, NULL, 11, 13, NULL, '771234567', NULL, 'sortant', 'occupe', 15, 0, '2026-10-08 14:34:40', 0, 0, 0),
(95, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'occupe', 9, 0, '2026-10-08 14:34:59', 0, 0, 0),
(96, NULL, 4, 13, NULL, '774978609', NULL, 'sortant', 'occupe', 6, 0, '2026-10-08 14:35:48', 0, 0, 0),
(97, NULL, 11, 13, NULL, '771234567', NULL, 'sortant', 'occupe', 13, 0, '2026-10-08 16:25:34', 0, 0, 0);

-- --------------------------------------------------------

--
-- Structure de la table `campagnes`
--

DROP TABLE IF EXISTS `campagnes`;
CREATE TABLE IF NOT EXISTS `campagnes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `libelle` varchar(150) NOT NULL,
  `date_debut` date DEFAULT NULL,
  `date_fin` date DEFAULT NULL,
  `description` text,
  `statut` enum('active','en_pause','terminee','archivee') NOT NULL DEFAULT 'active',
  `cree_par` int DEFAULT NULL,
  `superviseur_id` int DEFAULT NULL,
  `date_creation` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `cree_par` (`cree_par`),
  KEY `fk_camp_superviseur` (`superviseur_id`)
) ENGINE=MyISAM AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `campagnes`
--

INSERT INTO `campagnes` (`id`, `libelle`, `date_debut`, `date_fin`, `description`, `statut`, `cree_par`, `superviseur_id`, `date_creation`) VALUES
(8, 'racasement 2001', '2026-10-04', '2026-10-05', NULL, 'archivee', 10, 10, '2026-10-04 00:08:10');

-- --------------------------------------------------------

--
-- Structure de la table `campagne_agents`
--

DROP TABLE IF EXISTS `campagne_agents`;
CREATE TABLE IF NOT EXISTS `campagne_agents` (
  `campagne_id` int NOT NULL,
  `agent_id` int NOT NULL,
  `date_affectation` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`campagne_id`,`agent_id`),
  KEY `idx_campagne_agents_agent` (`agent_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `campagne_agents`
--

INSERT INTO `campagne_agents` (`campagne_id`, `agent_id`, `date_affectation`) VALUES
(1, 5, '2026-09-18 09:59:31'),
(1, 1, '2026-09-18 09:59:31'),
(2, 1, '2026-09-18 09:59:31'),
(2, 5, '2026-09-18 09:59:31'),
(3, 1, '2026-09-18 09:59:31'),
(3, 5, '2026-09-18 09:59:31'),
(4, 11, '2026-09-18 10:36:14'),
(4, 9, '2026-09-18 10:36:14'),
(8, 12, '2026-10-04 00:19:26'),
(8, 11, '2026-10-05 11:28:08'),
(8, 13, '2026-10-06 13:29:58');

-- --------------------------------------------------------

--
-- Structure de la table `campagne_clients`
--

DROP TABLE IF EXISTS `campagne_clients`;
CREATE TABLE IF NOT EXISTS `campagne_clients` (
  `id` int NOT NULL AUTO_INCREMENT,
  `campagne_id` int NOT NULL,
  `nom` varchar(150) NOT NULL,
  `telephone` varchar(20) NOT NULL,
  `email` varchar(254) DEFAULT NULL,
  `localite` varchar(150) DEFAULT NULL,
  `agent_id` int DEFAULT NULL,
  `statut` enum('a_appeler','occupe_reporte','rendez_vous','traite','non_contactable') NOT NULL DEFAULT 'a_appeler',
  `ordre` int NOT NULL DEFAULT '0',
  `call_log_id` int DEFAULT NULL,
  `date_ajout` datetime DEFAULT CURRENT_TIMESTAMP,
  `date_derniere_tentative` datetime DEFAULT NULL,
  `date_traitement` datetime DEFAULT NULL,
  `date_rendezvous` datetime DEFAULT NULL,
  `commentaire` text,
  PRIMARY KEY (`id`),
  KEY `campagne_id` (`campagne_id`),
  KEY `call_log_id` (`call_log_id`),
  KEY `idx_campagne_clients_agent` (`agent_id`,`statut`,`ordre`)
) ENGINE=MyISAM AUTO_INCREMENT=59 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `campagne_clients`
--

INSERT INTO `campagne_clients` (`id`, `campagne_id`, `nom`, `telephone`, `email`, `localite`, `agent_id`, `statut`, `ordre`, `call_log_id`, `date_ajout`, `date_derniere_tentative`, `date_traitement`, `date_rendezvous`, `commentaire`) VALUES
(1, 1, 'Amadou Diop', '771234567', NULL, 'Médina', 5, 'occupe_reporte', 11, 20, '2026-09-16 15:58:32', '2026-09-16 22:13:47', NULL, NULL, NULL),
(2, 1, 'Fatou Ndiaye', '+221781234567', NULL, 'Malika', 5, 'occupe_reporte', 9, 14, '2026-09-16 15:58:32', '2026-09-16 16:37:12', NULL, NULL, NULL),
(3, 1, 'Moussa Sall', '77 12 34 567', NULL, 'Malika', 1, 'a_appeler', 3, NULL, '2026-09-16 15:58:32', NULL, NULL, NULL, NULL),
(4, 1, 'Contact', '770000000', NULL, NULL, 5, 'traite', 4, 16, '2026-09-16 15:58:32', '2026-09-16 16:48:39', '2026-09-16 16:48:39', NULL, NULL),
(5, 1, 'Ibrahima Fall', '0102030405', NULL, 'Malika', 1, 'a_appeler', 5, NULL, '2026-09-16 15:58:32', NULL, NULL, NULL, NULL),
(6, 1, 'Awa Diallo', '781234567', NULL, 'Ngohé', 5, 'traite', 10, 18, '2026-09-16 15:58:32', '2026-09-16 21:55:03', '2026-09-16 21:55:04', NULL, NULL),
(7, 1, 'Cheikh Gueye', '77-98-76-543', NULL, 'Malika', 1, 'a_appeler', 7, NULL, '2026-09-16 15:58:32', NULL, NULL, NULL, NULL),
(8, 2, 'Amadou Diop', '771234567', NULL, 'Médina', 1, 'occupe_reporte', 11, 26, '2026-09-17 11:26:57', '2026-09-17 16:03:06', NULL, NULL, NULL),
(9, 2, 'Fatou Ndiaye', '+221781234567', NULL, 'Mermoz-Sacré Cœur', 5, 'traite', 9, 23, '2026-09-17 11:26:57', '2026-09-17 11:29:53', '2026-09-17 11:29:53', NULL, NULL),
(10, 2, 'Moussa Sall', '77 12 34 567', NULL, 'Malika', 1, 'a_appeler', 3, NULL, '2026-09-17 11:26:57', NULL, NULL, NULL, NULL),
(11, 2, 'Mouha Fall', '770000000', NULL, 'Médina', 5, 'occupe_reporte', 10, 25, '2026-09-17 11:26:57', '2026-09-17 15:52:41', NULL, NULL, NULL),
(12, 2, 'Ibrahima Fall', '0102030405', NULL, 'Malika', 1, 'a_appeler', 5, NULL, '2026-09-17 11:26:57', NULL, NULL, NULL, NULL),
(13, 2, 'Awa Diallo', '781234567', NULL, 'Malika', 5, 'a_appeler', 6, NULL, '2026-09-17 11:26:57', NULL, NULL, NULL, NULL),
(14, 2, 'Cheikh Gueye', '77-98-76-543', NULL, 'Malika', 1, 'a_appeler', 7, NULL, '2026-09-17 11:26:57', NULL, NULL, NULL, NULL),
(15, 2, 'abdou Ndiaye', '77 12 34 554', NULL, 'Mermozz', 5, 'a_appeler', 8, NULL, '2026-09-17 11:26:57', NULL, NULL, NULL, NULL),
(16, 3, 'Amadou Diop', '771234567', NULL, 'Médina', 1, 'a_appeler', 1, NULL, '2026-09-17 16:14:23', NULL, NULL, NULL, NULL),
(17, 3, 'Fatou Ndiaye', '+221781234567', NULL, 'Malika', 5, 'occupe_reporte', 9, 27, '2026-09-17 16:14:23', '2026-09-17 16:25:20', NULL, NULL, NULL),
(18, 3, 'Moussa Sall', '77 12 34 567', NULL, 'Malika', 1, 'a_appeler', 3, NULL, '2026-09-17 16:14:23', NULL, NULL, NULL, NULL),
(19, 3, 'Mouha Fall', '770000000', NULL, 'Médina', 5, 'traite', 4, 31, '2026-09-17 16:14:23', '2026-09-17 20:15:10', '2026-09-17 20:15:10', NULL, NULL),
(20, 3, 'Ibrahima Fall', '0102030405', NULL, 'Malika', 1, 'a_appeler', 5, NULL, '2026-09-17 16:14:23', NULL, NULL, NULL, NULL),
(21, 3, 'Awa Diallo', '781234567', NULL, 'Malika', 5, 'occupe_reporte', 10, 32, '2026-09-17 16:14:23', '2026-09-17 20:36:02', NULL, NULL, NULL),
(22, 3, 'Cheikh Gueye', '77-98-76-543', NULL, 'Malika', 1, 'a_appeler', 7, NULL, '2026-09-17 16:14:23', NULL, NULL, NULL, NULL),
(23, 3, 'abdou Ndiaye', '77 12 34 554', NULL, 'Mermozz', 5, 'a_appeler', 8, NULL, '2026-09-17 16:14:23', NULL, NULL, NULL, NULL),
(25, 4, 'Fatou Ndiaye', '+221781234567', NULL, 'Malika', 11, 'traite', 2, 37, '2026-09-18 09:30:30', '2026-09-18 10:45:02', '2026-09-18 10:45:02', NULL, NULL),
(26, 4, 'Moussa Sall', '77 12 34 567', NULL, 'Malika', 9, 'occupe_reporte', 10, 38, '2026-09-18 09:30:30', '2026-09-18 11:01:50', NULL, NULL, NULL),
(27, 4, 'Mouha Fall', '770000000', NULL, 'Médina', 11, 'occupe_reporte', 11, 39, '2026-09-18 09:30:30', '2026-09-18 16:09:53', NULL, NULL, NULL),
(28, 4, 'Ibrahima Fall', '0102030405', NULL, 'Malika', 11, 'occupe_reporte', 12, 53, '2026-09-18 09:30:30', '2026-09-21 17:16:34', NULL, NULL, NULL),
(29, 4, 'Awa Diallo', '781234567', NULL, 'Malika', 11, 'occupe_reporte', 13, 63, '2026-09-18 09:30:30', '2026-10-03 22:22:02', NULL, NULL, NULL),
(30, 4, 'Cheikh Gueye', '77-98-76-543', NULL, 'Malika', 11, 'a_appeler', 7, NULL, '2026-09-18 09:30:30', NULL, NULL, NULL, NULL),
(31, 4, 'abdou Ndiaye', '77 12 34 554', NULL, 'Mermozz', 11, 'a_appeler', 8, NULL, '2026-09-18 09:30:30', NULL, NULL, NULL, NULL),
(33, 5, 'Fatou Ndiaye', '+221781234567', NULL, 'Thiès', NULL, 'a_appeler', 2, NULL, '2026-09-22 01:54:41', NULL, NULL, NULL, NULL),
(34, 5, 'Moussa Sall', '77 12 34 567', NULL, 'Rufisque', NULL, 'a_appeler', 3, NULL, '2026-09-22 01:54:41', NULL, NULL, NULL, NULL),
(35, 5, 'Contact', '770000000', NULL, 'Kaolack', NULL, 'a_appeler', 4, NULL, '2026-09-22 01:54:41', NULL, NULL, NULL, NULL),
(36, 5, 'Ibrahima Fall', '0102030405', NULL, 'Saint-Louis', NULL, 'a_appeler', 5, NULL, '2026-09-22 01:54:41', NULL, NULL, NULL, NULL),
(37, 5, 'Awa Diallo', '781234567', NULL, 'Non spécifiée', NULL, 'a_appeler', 6, NULL, '2026-09-22 01:54:41', NULL, NULL, NULL, NULL),
(38, 5, 'Cheikh Gueye', '77-98-76-543', NULL, 'Ziguinchor', NULL, 'a_appeler', 7, NULL, '2026-09-22 01:54:41', NULL, NULL, NULL, NULL),
(40, 6, 'Fatou Ndiaye', '+221781234567', NULL, 'Malika', NULL, 'occupe_reporte', 11, 58, '2026-09-22 13:04:04', '2026-10-02 10:14:53', NULL, NULL, NULL),
(41, 6, 'Moussa Sall', '77 12 34 567', NULL, 'Malika', NULL, 'occupe_reporte', 12, 60, '2026-09-22 13:04:04', '2026-10-02 10:42:41', NULL, NULL, NULL),
(42, 6, 'marie diop', '770000000', NULL, 'Médina', NULL, 'a_appeler', 4, NULL, '2026-09-22 13:04:04', NULL, NULL, NULL, NULL),
(43, 6, 'marie diop', '0102030405', NULL, 'Malika', NULL, 'a_appeler', 5, NULL, '2026-09-22 13:04:04', NULL, NULL, NULL, NULL),
(44, 6, 'Awa Diallo', '781234567', NULL, 'Malika', NULL, 'a_appeler', 6, NULL, '2026-09-22 13:04:04', NULL, NULL, NULL, NULL),
(45, 6, 'Cheikh Gueye', '77-98-76-543', NULL, 'Malika', NULL, 'a_appeler', 7, NULL, '2026-09-22 13:04:04', NULL, NULL, NULL, NULL),
(46, 6, 'abdou Ndiaye', '77 12 34 554', NULL, 'Mermozz', NULL, 'a_appeler', 8, NULL, '2026-09-22 13:04:04', NULL, NULL, NULL, NULL),
(48, 7, 'lamine Diop', '774978609', NULL, 'Fann-Point E-Amitié', NULL, 'a_appeler', 1, NULL, '2026-10-03 22:58:01', NULL, NULL, NULL, NULL),
(47, 6, 'ABDOU MBENGUE', '+221 773425644', NULL, 'Mermoz-Sacré Cœur', NULL, 'a_appeler', 10, NULL, '2026-09-23 11:41:24', NULL, NULL, NULL, NULL),
(49, 8, 'Amadou Diop', '771234567', NULL, 'Médina', 13, 'occupe_reporte', 23, 86, '2026-10-04 00:18:55', '2026-10-07 16:12:02', NULL, NULL, NULL),
(50, 8, 'Fatou Ndiaye', '+221781234567', NULL, 'Malika', 12, 'occupe_reporte', 21, 84, '2026-10-04 00:18:55', '2026-10-07 15:29:21', NULL, NULL, NULL),
(51, 8, 'Moussa Sall', '77 12 34 567', NULL, 'Malika', 12, 'occupe_reporte', 17, 79, '2026-10-04 00:18:55', '2026-10-07 14:33:18', NULL, NULL, NULL),
(52, 8, 'Mouha Fall', '770000000', NULL, 'Médina', 12, 'occupe_reporte', 18, 80, '2026-10-04 00:18:55', '2026-10-07 14:33:37', NULL, NULL, NULL),
(53, 8, 'Ibrahima Fall', '0102030405', NULL, 'Malika', 12, 'occupe_reporte', 20, 83, '2026-10-04 00:18:55', '2026-10-07 15:16:18', NULL, NULL, NULL),
(54, 8, 'Awa Diallo', '781234567', NULL, 'Malika', 11, 'traite', 6, 64, '2026-10-04 00:18:55', '2026-10-05 11:35:27', '2026-10-05 11:35:27', NULL, NULL),
(55, 8, 'Cheikh Gueye', '77-98-76-543', NULL, 'Malika', 13, 'occupe_reporte', 25, 88, '2026-10-04 00:18:55', '2026-10-08 13:14:40', NULL, NULL, NULL),
(56, 8, 'abdou Ndiaye', '77 12 34 554', NULL, 'Mermozz', 13, 'occupe_reporte', 22, 85, '2026-10-04 00:18:55', '2026-10-07 15:37:13', NULL, NULL, NULL),
(58, 8, 'MODOU DIAGNE', '774978609', NULL, 'Malika', 13, 'occupe_reporte', 24, 87, '2026-10-07 09:59:48', '2026-10-08 13:14:27', NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Structure de la table `clients`
--

DROP TABLE IF EXISTS `clients`;
CREATE TABLE IF NOT EXISTS `clients` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(150) DEFAULT NULL,
  `prenom` varchar(100) DEFAULT NULL,
  `telephone` varchar(20) NOT NULL,
  `email` varchar(150) DEFAULT NULL,
  `localite` varchar(150) DEFAULT NULL,
  `commentaire` text,
  `date_creation` datetime DEFAULT CURRENT_TIMESTAMP,
  `date_modification` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `commune_id` int DEFAULT NULL,
  `consentement_rgpd` tinyint(1) NOT NULL DEFAULT '1',
  `date_consentement` datetime DEFAULT CURRENT_TIMESTAMP,
  `anonyme` tinyint(1) NOT NULL DEFAULT '0',
  `created_by` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `telephone` (`telephone`),
  KEY `idx_clients_telephone` (`telephone`),
  KEY `commune_id` (`commune_id`),
  KEY `fk_client_created_by` (`created_by`)
) ENGINE=MyISAM AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `clients`
--

INSERT INTO `clients` (`id`, `nom`, `prenom`, `telephone`, `email`, `localite`, `commentaire`, `date_creation`, `date_modification`, `commune_id`, `consentement_rgpd`, `date_consentement`, `anonyme`, `created_by`) VALUES
(1, 'faye', 'Abdoulaye', '774978604', NULL, NULL, NULL, '2026-09-02 15:08:23', '2026-09-02 15:08:23', 4, 1, '2026-09-02 15:32:08', 0, NULL),
(2, 'Diop', 'Diarra', '775978604', NULL, NULL, '', '2026-09-02 15:09:26', '2026-09-11 15:15:43', 126, 1, '2026-09-02 15:32:08', 0, NULL),
(3, 'bOYE', 'moussa', '775978602', NULL, NULL, '', '2026-09-02 16:27:23', '2026-09-03 10:03:24', 6, 1, '2026-09-02 16:27:23', 0, NULL),
(4, 'Diop', 'Modou', '774978609', NULL, NULL, NULL, '2026-09-03 08:52:49', '2026-09-03 08:52:49', 476, 1, '2026-09-03 08:52:49', 0, NULL),
(5, 'Ndiaye', 'Amadou', '774978109', NULL, NULL, NULL, '2026-09-03 10:38:33', '2026-09-03 10:38:33', 1, 1, '2026-09-03 10:38:33', 0, NULL),
(6, 'appel', 'annonyme', '774978659', NULL, NULL, NULL, '2026-09-03 10:41:39', '2026-09-03 10:41:39', 20, 1, '2026-09-03 10:41:39', 0, NULL),
(7, 'DIOP', 'abdou', '774970609', NULL, NULL, '', '2026-09-04 11:36:42', '2026-09-16 12:42:29', 55, 1, '2026-09-04 11:36:42', 1, NULL),
(8, 'DIOP', NULL, '774948609', NULL, NULL, NULL, '2026-09-07 16:20:22', '2026-09-07 16:20:22', 5, 1, '2026-09-07 16:20:22', 0, NULL),
(13, 'Ndiaye', 'lamine', '781234567', NULL, NULL, NULL, '2026-09-16 15:42:07', '2026-09-16 15:42:07', 14, 1, '2026-09-16 15:42:07', 0, NULL),
(10, 'Contact +221781234567', NULL, '+221781234567', NULL, NULL, NULL, '2026-09-11 16:24:00', '2026-09-11 16:24:00', 28, 1, '2026-09-11 16:24:00', 0, NULL),
(11, 'dieng', 'Demba', '771234567', NULL, NULL, '', '2026-09-11 16:24:24', '2026-09-16 16:03:30', 12, 1, '2026-09-11 16:24:24', 0, NULL),
(12, 'diop', 'ibra', '555555', NULL, NULL, NULL, '2026-09-15 13:33:48', '2026-09-15 13:33:48', 56, 1, '2026-09-15 13:33:48', 0, NULL),
(14, 'Diop', 'Ablaye', '77 12 34 567', NULL, NULL, NULL, '2026-09-16 15:42:27', '2026-09-16 15:42:27', 57, 1, '2026-09-16 15:42:27', 0, NULL),
(15, 'pouye', 'Abdou', '770000000', NULL, NULL, NULL, '2026-09-16 16:03:55', '2026-09-16 16:03:55', 160, 1, '2026-09-16 16:03:55', 0, NULL),
(16, 'Diba', 'Cheich', '774978602', NULL, NULL, NULL, '2026-09-23 11:55:11', '2026-09-23 11:55:11', 127, 1, '2026-09-23 11:55:11', 0, NULL),
(17, 'lima', 'gabriel', '77-98-76-543', NULL, NULL, NULL, '2026-09-23 11:55:57', '2026-09-23 11:55:57', 382, 1, '2026-09-23 11:55:57', 0, NULL),
(18, 'oliviera', 'Junior', '0102030405', NULL, NULL, NULL, '2026-09-23 11:56:25', '2026-09-23 11:56:25', 216, 1, '2026-09-23 11:56:25', 0, NULL),
(19, 'koban', 'Baye Dame', '0612345678', NULL, NULL, NULL, '2026-10-03 23:10:27', '2026-10-03 23:10:27', 321, 1, '2026-10-03 23:10:27', 0, NULL);

-- --------------------------------------------------------

--
-- Structure de la table `communes`
--

DROP TABLE IF EXISTS `communes`;
CREATE TABLE IF NOT EXISTS `communes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(150) NOT NULL,
  `arrondissement_id` int DEFAULT NULL,
  `departement_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `arrondissement_id` (`arrondissement_id`),
  KEY `departement_id` (`departement_id`)
) ENGINE=MyISAM AUTO_INCREMENT=554 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `communes`
--

INSERT INTO `communes` (`id`, `nom`, `arrondissement_id`, `departement_id`) VALUES
(1, 'Dakar – Plateau', 1, NULL),
(2, 'Gorée', 1, NULL),
(3, 'Médina', 1, NULL),
(4, 'Gueule Tapée -Fass-Colobane', 1, NULL),
(5, 'Fann-Point E-Amitié', 1, NULL),
(6, 'Hann-Bel Air', 2, NULL),
(7, 'Grand Dakar', 2, NULL),
(8, 'Biscuiterie', 2, NULL),
(9, 'Dieuppeul-Derklé', 2, NULL),
(10, 'Sicap-Liberté', 2, NULL),
(11, 'HLM', 2, NULL),
(12, 'Mermoz-Sacré Cœur', 3, NULL),
(13, 'Ouakam', 3, NULL),
(14, 'Ngor', 3, NULL),
(15, 'Yoff', 3, NULL),
(16, 'Grand Yoff', 4, NULL),
(17, 'Patte d’Oie', 4, NULL),
(18, 'Parcelles Assainies', 4, NULL),
(19, 'Cambérène', 4, NULL),
(20, 'Golf Sud', 5, NULL),
(21, 'Sam Notaire', 5, NULL),
(22, 'Ndiaréme Limamoulaye', 6, NULL),
(23, 'Médina Gounass', 6, NULL),
(24, 'Wakhinane Nimzath', 6, NULL),
(25, 'Yeumbeul Nord', 7, NULL),
(26, 'Yeumbeul Sud', 7, NULL),
(27, 'Keur Massar Nord', 8, NULL),
(28, 'Malika', 8, NULL),
(29, 'Keur Massar Sud', 9, NULL),
(30, 'Jaxaay-Parcelles', 9, NULL),
(31, 'Pikine Ouest', 10, NULL),
(32, 'Pikine Est', 10, NULL),
(33, 'Pikine Nord', 10, NULL),
(34, 'Dalifort Foirail', 10, NULL),
(35, 'Djidah Thiaroye Kao', 10, NULL),
(36, 'Guinaw Rail Nord', 10, NULL),
(37, 'Guinaw Rail Sud', 10, NULL),
(38, 'Thiaroye Gare', 11, NULL),
(39, 'Mbao', 11, NULL),
(40, 'Thiaroye sur Mer', 11, NULL),
(41, 'Tivaouane Diack Sao', 11, NULL),
(42, 'Diamaguéne Sicap Mbao', 11, NULL),
(43, 'Bargny', NULL, 5),
(44, 'Sendou', NULL, 5),
(45, 'Diamniadio', 12, NULL),
(46, 'Yenne', 12, NULL),
(47, 'Sébikotane', 12, NULL),
(48, 'Rufisque Est', 13, NULL),
(49, 'Rufisque Nord', 13, NULL),
(50, 'Rufisque Ouest', 13, NULL),
(51, 'Sangalkam', 14, NULL),
(52, 'Bambylor', 14, NULL),
(53, 'Tivaouane Peulh-Niaga', 14, NULL),
(54, 'DIOURBEL', NULL, 6),
(55, 'Ndoulo', 15, NULL),
(56, 'Ngohé', 15, NULL),
(57, 'Patar', 15, NULL),
(58, 'Tocky Gare', 15, NULL),
(59, 'Touré Bonde', 15, NULL),
(60, 'Dankh Sène', 16, NULL),
(61, 'Gade Escale', 16, NULL),
(62, 'Keur Ngalgou', 16, NULL),
(63, 'Ndindy', 16, NULL),
(64, 'Taïba Moutoupha', 16, NULL),
(65, 'Touba Lappé', 16, NULL),
(66, 'BAMBEY', NULL, 7),
(67, 'Dinguiraye', 17, NULL),
(68, 'Baba Garage', 17, NULL),
(69, 'Keur Samba Kane', 17, NULL),
(70, 'Ngoye', 18, NULL),
(71, 'Thiakhar', 18, NULL),
(72, 'Ndondol', 18, NULL),
(73, 'Dangalma', 18, NULL),
(74, 'Gawane', 19, NULL),
(75, 'Lambaye', 19, NULL),
(76, 'Ngogom', 19, NULL),
(77, 'Réfane', 19, NULL),
(78, 'MBACKE', NULL, 8),
(79, 'Dalla Ngabou', 20, NULL),
(80, 'Missirah', 20, NULL),
(81, 'Nghaye', 20, NULL),
(82, 'Touba Fall', 20, NULL),
(83, 'Touba Mosquée', 20, NULL),
(84, 'Darou Nahim', 21, NULL),
(85, 'Darou Salam Typ', 21, NULL),
(86, 'Dendey Gouyegui', 21, NULL),
(87, 'Kael', 21, NULL),
(88, 'Madina', 21, NULL),
(89, 'Ndioumane', 21, NULL),
(90, 'Taïba Thiékène', 21, NULL),
(91, 'Touba Mboul', 21, NULL),
(92, 'Taïf', 22, NULL),
(93, 'Sadio', 22, NULL),
(94, 'FATICK', NULL, 9),
(95, 'Diofior', NULL, 9),
(96, 'Diakhao', NULL, 9),
(97, 'Diaoulé', 23, NULL),
(98, 'Mbélacadiao', 23, NULL),
(99, 'Ndiop', 23, NULL),
(100, 'Thiaré Ndialgui', 23, NULL),
(101, 'Djilasse', 24, NULL),
(102, 'Fimela', 24, NULL),
(103, 'Loul Séssène', 24, NULL),
(104, 'Palmarin Facao', 24, NULL),
(105, 'Ngayokhème', 25, NULL),
(106, 'Niakhar', 25, NULL),
(107, 'Patar', 25, NULL),
(108, 'Diarrère', 26, NULL),
(109, 'Diouroup', 26, NULL),
(110, 'Tattaguine', 26, NULL),
(111, 'FOUNDIOUGNE', NULL, 10),
(112, 'Sokone', NULL, 10),
(113, 'Keur Saloum Diané', 27, NULL),
(114, 'Keur Samba Guèye', 27, NULL),
(115, 'Nioro Alassane Tall', 27, NULL),
(116, 'Toubacouta', 27, NULL),
(117, 'Karang Poste', 27, NULL),
(118, 'Passy', 28, NULL),
(119, 'Soum', 28, NULL),
(120, 'Diagane Barka', 28, NULL),
(121, 'Diossong', 28, NULL),
(122, 'Djilor', 28, NULL),
(123, 'Mbam', 28, NULL),
(124, 'Niassène', 28, NULL),
(125, 'Bassoul', 29, NULL),
(126, 'Dionewar', 29, NULL),
(127, 'Djirnda', 29, NULL),
(128, 'GOSSAS', NULL, 11),
(129, 'Colobane', 30, NULL),
(130, 'Mbar', 30, NULL),
(131, 'Ndiéné Lagane', 30, NULL),
(132, 'Ouadiour', 30, NULL),
(133, 'Patar Lia', 30, NULL),
(134, 'KAFFRINE', NULL, 12),
(135, 'Nganda', 31, NULL),
(136, 'Diamagadio', 31, NULL),
(137, 'Diokoul Mbelbouck', 31, NULL),
(138, 'Kathiotte', 31, NULL),
(139, 'Médinatou Salam 2', 31, NULL),
(140, 'Boulel', 31, NULL),
(141, 'Gniby', 31, NULL),
(142, 'Kahi', 31, NULL),
(143, 'BIRKELANE', NULL, 13),
(144, 'Diamal', 32, NULL),
(145, 'Keur Mboucki', 32, NULL),
(146, 'Touba Mbella', 32, NULL),
(147, 'Mabo', 33, NULL),
(148, 'Mbeuleup', 33, NULL),
(149, 'Ndiognik', 33, NULL),
(150, 'Ségré-Gata', 33, NULL),
(151, 'MALEM HODDAR', NULL, 14),
(152, 'Darou Minam', 34, NULL),
(153, 'Khelcom', 34, NULL),
(154, 'Ndiobène Samba Lamo', 34, NULL),
(155, 'Ndioum Ngainth', 34, NULL),
(156, 'Dianké Souf', 35, NULL),
(157, 'Sagna', 35, NULL),
(158, 'KOUNGHEUL', NULL, 15),
(159, 'Gainthe Pathé', 36, NULL),
(160, 'Maka-Yop', 36, NULL),
(161, 'Missirah Wadène', 36, NULL),
(162, 'Fass Thiékène', 37, NULL),
(163, 'Ida Mouride', 37, NULL),
(164, 'Saly Escale', 37, NULL),
(165, 'Lour Escale', 38, NULL),
(166, 'Ribot Escale', 38, NULL),
(167, 'KAOLACK', NULL, 16),
(168, 'Kahone', NULL, 16),
(169, 'Keur Baka', 39, NULL),
(170, 'Latmingué', 39, NULL),
(171, 'Thiaré', 39, NULL),
(172, 'Ndoffane', 39, NULL),
(173, 'Keur Socé', 40, NULL),
(174, 'Ndiaffatte', 40, NULL),
(175, 'Ndiédieng', 40, NULL),
(176, 'Dya', 41, NULL),
(177, 'Ndiébel', 41, NULL),
(178, 'Thiomby', 41, NULL),
(179, 'Gandiaye', 41, NULL),
(180, 'Sibassor', 41, NULL),
(181, 'GUINGUINEO', NULL, 17),
(182, 'Khelcom Birane', 42, NULL),
(183, 'Mbadakhoune', 42, NULL),
(184, 'Ndiago', 42, NULL),
(185, 'Ngathie Naoudé', 42, NULL),
(186, 'Fass', 42, NULL),
(187, 'Mboss', 43, NULL),
(188, 'Dara Mboss', 43, NULL),
(189, 'Gagnick', 43, NULL),
(190, 'Nguélou', 43, NULL),
(191, 'Ourour', 43, NULL),
(192, 'Panal Wolof', 43, NULL),
(193, 'NIORO DU RIP', NULL, 18),
(194, 'Kayemor', 44, NULL),
(195, 'Médina Sabakh', 44, NULL),
(196, 'Ngayène', 44, NULL),
(197, 'Dabaly', 45, NULL),
(198, 'Darou Salam', 45, NULL),
(199, 'Gainte Kaye', 45, NULL),
(200, 'Paos Koto', 45, NULL),
(201, 'Porokhane', 45, NULL),
(202, 'Taïba Niassène', 45, NULL),
(203, 'Keur Maba Diakhou', 46, NULL),
(204, 'Keur Madongo', 46, NULL),
(205, 'Ndramé Escale', 46, NULL),
(206, 'Wack Ngouna', 46, NULL),
(207, 'Keur Madiabel', 46, NULL),
(208, 'KEDOUGOU', NULL, 19),
(209, 'Bandafassi', 47, NULL),
(210, 'Dindifello', 47, NULL),
(211, 'Ninéfecha', 47, NULL),
(212, 'Tomboroncoto', 47, NULL),
(213, 'Fongolembi', 48, NULL),
(214, 'Dimboli', 48, NULL),
(215, 'SALEMATA', 49, NULL),
(216, 'Kévoye', 49, NULL),
(217, 'Dakateli', 49, NULL),
(218, 'Dar Salam', 50, NULL),
(219, 'Ethiolo', 50, NULL),
(220, 'Oubadji', 50, NULL),
(221, 'SARAYA', NULL, 21),
(222, 'Bembou', 51, NULL),
(223, 'Médina Baffé', 51, NULL),
(224, 'Sabodala', 52, NULL),
(225, 'Khossanto', 52, NULL),
(226, 'Missirah Sirimana', 52, NULL),
(227, 'KOLDA', NULL, 22),
(228, 'Bagadadji', 53, NULL),
(229, 'Coumbacara', 53, NULL),
(230, 'Dialambéré', 53, NULL),
(231, 'Mampatim', 53, NULL),
(232, 'Médina Chériff', 53, NULL),
(233, 'Dabo', 53, NULL),
(234, 'Saré Bidji', 54, NULL),
(235, 'Thietty', 54, NULL),
(236, 'Salikégné', 55, NULL),
(237, 'Saré Yoba Diéga', 55, NULL),
(238, 'Dioulacolon', 55, NULL),
(239, 'Guiro Yéro Bocar', 55, NULL),
(240, 'Médina El Hadji', 55, NULL),
(241, 'Tankanto Escale', 55, NULL),
(242, 'MEDINA YORO FOULAH', NULL, 23),
(243, 'Badion', 56, NULL),
(244, 'Fafacourou', 56, NULL),
(245, 'Bignarabé', 57, NULL),
(246, 'Bourouco', 57, NULL),
(247, 'Koulinto', 57, NULL),
(248, 'Ndorna', 57, NULL),
(249, 'Niaming', 58, NULL),
(250, 'Pata', 58, NULL),
(251, 'Dinguiraye', 58, NULL),
(252, 'Kéréwane', 58, NULL),
(253, 'VELINGARA', NULL, 24),
(254, 'Diaobé-Kabendou', NULL, 24),
(255, 'Kounkané', NULL, 24),
(256, 'Kandia', 59, NULL),
(257, 'Kandiaye', 59, NULL),
(258, 'Némataba', 59, NULL),
(259, 'Saré Coly Sallé', 59, NULL),
(260, 'Pakour', 60, NULL),
(261, 'Paroumba', 60, NULL),
(262, 'Ouassadou', 60, NULL),
(263, 'Bonconto', 61, NULL),
(264, 'Linkering', 61, NULL),
(265, 'Médina Gounass', 61, NULL),
(266, 'Sinthiang Koundara', 61, NULL),
(267, 'LOUGA', NULL, 25),
(268, 'Coki', 62, NULL),
(269, 'Guet Ardo', 62, NULL),
(270, 'Pété Ouarack', 62, NULL),
(271, 'Thiamène Cayor', 62, NULL),
(272, 'Ndiagne', 62, NULL),
(273, 'Keur Momar Sarr', 63, NULL),
(274, 'Ngande', 63, NULL),
(275, 'Nguer Malal', 63, NULL),
(276, 'Syer', 63, NULL),
(277, 'Kelle Guèye', 64, NULL),
(278, 'Mbédiène', 64, NULL),
(279, 'Nguidilé', 64, NULL),
(280, 'Niomré', 64, NULL),
(281, 'Léona', 65, NULL),
(282, 'Ngeune Sarr', 65, NULL),
(283, 'Sakal', 65, NULL),
(284, 'KEBEMER', NULL, 26),
(285, 'Bandègne Ouolof', 66, NULL),
(286, 'Diokoul Diawrigne', 66, NULL),
(287, 'Kab Gaye', 66, NULL),
(288, 'Ndande', 66, NULL),
(289, 'Thieppe', 66, NULL),
(290, 'Guéoul', 66, NULL),
(291, 'Darou Marnane', 67, NULL),
(292, 'Darou Mousty', 67, NULL),
(293, 'Mbacké Cajor', 67, NULL),
(294, 'Mbadiane', 67, NULL),
(295, 'Ndoyène', 67, NULL),
(296, 'Sam Yabal', 67, NULL),
(297, 'Touba Mérina', 67, NULL),
(298, 'Kanène Ndiob', 68, NULL),
(299, 'Loro', 68, NULL),
(300, 'Ngourane Ouolof', 68, NULL),
(301, 'Sagatta Gueth', 68, NULL),
(302, 'Thiolom Fall', 68, NULL),
(303, 'LINGUERE', NULL, 27),
(304, 'Dahra', NULL, 27),
(305, 'Barkédji', 69, NULL),
(306, 'Gassane', 69, NULL),
(307, 'Thiarny', 69, NULL),
(308, 'Thiel', 69, NULL),
(309, 'Affé Djoloff', 70, NULL),
(310, 'Boulal', 70, NULL),
(311, 'Déali', 70, NULL),
(312, 'Sagatta Djoloff', 70, NULL),
(313, 'Thiamène Djoloff', 70, NULL),
(314, 'Dodji', 71, NULL),
(315, 'Labgar', 71, NULL),
(316, 'Ouarkhokh', 71, NULL),
(317, 'Kamb', 72, NULL),
(318, 'Mboula', 72, NULL),
(319, 'Téssékéré Forage', 72, NULL),
(320, 'Yang Yang', 72, NULL),
(321, 'Mbeuleukhé', 72, NULL),
(322, 'MATAM', NULL, 28),
(323, 'Ourossogui', NULL, 28),
(324, 'Nguidjilone', 73, NULL),
(325, 'Thilogne', 73, NULL),
(326, 'Agnam-Civol', 73, NULL),
(327, 'Dabia', 73, NULL),
(328, 'Oréfondé', 73, NULL),
(329, 'Bokidiawé', 74, NULL),
(330, 'Nabadji-Civol', 74, NULL),
(331, 'Ogo', 74, NULL),
(332, 'RANEROU FERLO', NULL, 29),
(333, 'Lougré-Thioly', 75, NULL),
(334, 'Oudalaye', 75, NULL),
(335, 'Vélingara', 75, NULL),
(336, 'KANEL', NULL, 30),
(337, 'Odobéré', 76, NULL),
(338, 'Wouro Sidy', 76, NULL),
(339, 'Ndendory', 76, NULL),
(340, 'Sinthiou Bamambé-Banadji', 76, NULL),
(341, 'Hamady Ounaré', 76, NULL),
(342, 'Waoundé', 77, NULL),
(343, 'Aouré', 77, NULL),
(344, 'Bokiladji', 77, NULL),
(345, 'Orkadiéré', 77, NULL),
(346, 'Dembancané', 77, NULL),
(347, 'Semmé', 77, NULL),
(348, 'SAINT-LOUIS', NULL, 31),
(349, 'Fass Ngom', 78, NULL),
(350, 'Gandon', 78, NULL),
(351, 'Ndiébène Gandiol', 78, NULL),
(352, 'Mpal', 78, NULL),
(353, 'DAGANA', NULL, 32),
(354, 'Richard Toll', NULL, 32),
(355, 'Ross Béthio', 79, NULL),
(356, 'Rosso Sénégal', 79, NULL),
(357, 'Diama', 79, NULL),
(358, 'Ngnith', 79, NULL),
(359, 'Ronkh', 79, NULL),
(360, 'Gaé', 80, NULL),
(361, 'Ndombo Sandjiry', 80, NULL),
(362, 'Bokhol', 80, NULL),
(363, 'Mbane', 80, NULL),
(364, 'Ndioum', NULL, 33),
(365, 'PODOR', NULL, 33),
(366, 'Méry', 81, NULL),
(367, 'Doumga Lao', 81, NULL),
(368, 'Madina-Ndiathbé', 81, NULL),
(369, 'Golléré', 81, NULL),
(370, 'Mboumba', 81, NULL),
(371, 'Walaldé', 81, NULL),
(372, 'Aéré Lao', 81, NULL),
(373, 'Gamadji Saré', 82, NULL),
(374, 'Dodel', 82, NULL),
(375, 'Guédé Village', 82, NULL),
(376, 'Guédé Chantier', 82, NULL),
(377, 'Démette', 82, NULL),
(378, 'Bodé Lao', 82, NULL),
(379, 'Fanaye', 83, NULL),
(380, 'Ndiayène Pendao', 83, NULL),
(381, 'Niandane', 83, NULL),
(382, 'Mbolo Birane', 84, NULL),
(383, 'Boké Dialloubé', 84, NULL),
(384, 'Galoya Toucouleur', 84, NULL),
(385, 'Pété', 84, NULL),
(386, 'SEDHIOU', NULL, 34),
(387, 'Marsassoum', NULL, 34),
(388, 'Bambali', 85, NULL),
(389, 'Djirédji', 85, NULL),
(390, 'Oudoucar', 86, NULL),
(391, 'Sama Kanta Peulh', 86, NULL),
(392, 'Diannah Ba', 86, NULL),
(393, 'Koussy', 86, NULL),
(394, 'Sakar', 86, NULL),
(395, 'Diendé', 86, NULL),
(396, 'Dianah Malary', 86, NULL),
(397, 'Sansamba', 87, NULL),
(398, 'Bémet-Bijini', 87, NULL),
(399, 'Djibabouya', 87, NULL),
(400, 'BOUNKILING', NULL, 35),
(401, 'Ndiamacouta', 88, NULL),
(402, 'Boghal', 88, NULL),
(403, 'Djinany', 88, NULL),
(404, 'Ndiamalathiel', 88, NULL),
(405, 'Tankon', 88, NULL),
(406, 'Diacounda', 89, NULL),
(407, 'Inor', 89, NULL),
(408, 'Kandion Mangana', 89, NULL),
(409, 'Bona', 89, NULL),
(410, 'Diambaty', 90, NULL),
(411, 'Diaroumé', 90, NULL),
(412, 'Faoune', 90, NULL),
(413, 'Madina Wandifa', 90, NULL),
(414, 'GOUDOMP', NULL, 36),
(415, 'Diattacounda', 91, NULL),
(416, 'Samine', 91, NULL),
(417, 'Yarang Balante', 91, NULL),
(418, 'Mangaroungou Santo', 91, NULL),
(419, 'Simbandi Balante', 91, NULL),
(420, 'Djibanar', 91, NULL),
(421, 'Kaour', 91, NULL),
(422, 'Dioudoubou', 92, NULL),
(423, 'Simbandi Brassou', 92, NULL),
(424, 'Baghère', 92, NULL),
(425, 'Niagha', 92, NULL),
(426, 'Tanaff', 92, NULL),
(427, 'Karantaba', 93, NULL),
(428, 'Kolibantang', 93, NULL),
(429, 'TAMBACOUNDA', NULL, 37),
(430, 'Makacoulibantang', 94, NULL),
(431, 'Niani Toucouleur', 94, NULL),
(432, 'Ndoga Boubacar', 94, NULL),
(433, 'Missirah', 95, NULL),
(434, 'Netté Boulou', 95, NULL),
(435, 'Dialacoto', 95, NULL),
(436, 'Sinthiou Malem', 96, NULL),
(437, 'Koussanar', 96, NULL),
(438, 'Kothiary', NULL, 38),
(439, 'GOUDIRY', NULL, 38),
(440, 'Boynguel Bamba', 97, NULL),
(441, 'Sinthiou Mamadou Boubou', 97, NULL),
(442, 'Koussan', 97, NULL),
(443, 'Dougué', 97, NULL),
(444, 'Dianké Makha', 98, NULL),
(445, 'Bani Israél', 98, NULL),
(446, 'Boutoucoufara', 98, NULL),
(447, 'Sinthiou Bocar Ali', 99, NULL),
(448, 'Koulor', 99, NULL),
(449, 'Komoti', 99, NULL),
(450, 'Bala', 100, NULL),
(451, 'Goumbayel', 100, NULL),
(452, 'Koar', 100, NULL),
(453, 'BAKEL', NULL, 39),
(454, 'Bélé', 101, NULL),
(455, 'Sinthiou Fissa', 101, NULL),
(456, 'Kidira', 101, NULL),
(457, 'Gathiary', 102, NULL),
(458, 'Madina Foulbé', 102, NULL),
(459, 'Sadatou', 102, NULL),
(460, 'Toumbara', 102, NULL),
(461, 'Moudéry', 103, NULL),
(462, 'Ballou', 103, NULL),
(463, 'Gabou', 103, NULL),
(464, 'Diawara', NULL, 39),
(465, 'KOUMPENTOUM', NULL, 40),
(466, 'Ndame', 104, NULL),
(467, 'Méréto', 104, NULL),
(468, 'Kahène', 104, NULL),
(469, 'Bamba Thialène', 104, NULL),
(470, 'Payar', 105, NULL),
(471, 'Kouthiaba Wolof', 105, NULL),
(472, 'Kouthia Guaydi', 105, NULL),
(473, 'Pass Koto', 105, NULL),
(474, 'Malem Niani', 105, NULL),
(475, 'Khombole', NULL, 41),
(476, 'Pout', NULL, 41),
(477, 'Thiès Est', 106, NULL),
(478, 'Thiès Ouest', 106, NULL),
(479, 'Thiès Nord', 107, NULL),
(480, 'Thiénaba', 108, NULL),
(481, 'Ngoundiane', 108, NULL),
(482, 'Ndiayène Sirakh', 108, NULL),
(483, 'Touba Toul', 108, NULL),
(484, 'Keur Moussa', 109, NULL),
(485, 'Diender Guédji', 109, NULL),
(486, 'Fandène', 109, NULL),
(487, 'Kayar', 109, NULL),
(488, 'Notto', 110, NULL),
(489, 'Tassette', 110, NULL),
(490, 'MBOUR', NULL, 42),
(491, 'Joal Fadiouth', NULL, 42),
(492, 'Fissel', 111, NULL),
(493, 'Ndiaganiao', 111, NULL),
(494, 'Séssène', 112, NULL),
(495, 'Sandiara', 112, NULL),
(496, 'Ngéniène', 112, NULL),
(497, 'Thiadiaye', 112, NULL),
(498, 'Sindia', 113, NULL),
(499, 'Malicounda', 113, NULL),
(500, 'Diass', 113, NULL),
(501, 'Nguékokh', 113, NULL),
(502, 'Saly Portudal', 113, NULL),
(503, 'Ngaparou', 113, NULL),
(504, 'Somone', 113, NULL),
(505, 'Popenguine-Ndayane', 113, NULL),
(506, 'TIVAOUANE', NULL, 43),
(507, 'Méckhé', NULL, 43),
(508, 'Mboro', 114, NULL),
(509, 'Méouane', 114, NULL),
(510, 'Darou Khoudoss', 114, NULL),
(511, 'Taïba Ndiaye', 114, NULL),
(512, 'Mérina Dakhar', 115, NULL),
(513, 'Koul', 115, NULL),
(514, 'Pékesse', 115, NULL),
(515, 'Mbayène', 116, NULL),
(516, 'Ngandiouf', 116, NULL),
(517, 'Niakhène', 116, NULL),
(518, 'Thilmakha', 116, NULL),
(519, 'Notto Gouye Diama', 117, NULL),
(520, 'Mont Rolland', 117, NULL),
(521, 'Pire Gourèye', 117, NULL),
(522, 'Chérif Lô', 117, NULL),
(523, 'Pambal', 117, NULL),
(524, 'ZIGUINCHOR', NULL, 44),
(525, 'Niaguis', 118, NULL),
(526, 'Adéane', 118, NULL),
(527, 'Boutoupa Camaracounda', 118, NULL),
(528, 'Niassia', 119, NULL),
(529, 'Enampore', 119, NULL),
(530, 'BIGNONA', NULL, 45),
(531, 'Thionck Essyl', NULL, 45),
(532, 'Kataba 1', 120, NULL),
(533, 'Djinaki', 120, NULL),
(534, 'Kafountine', 120, NULL),
(535, 'Diouloulou', 120, NULL),
(536, 'Tenghory', 121, NULL),
(537, 'Niamone', 121, NULL),
(538, 'Ouonck', 121, NULL),
(539, 'Coubalan', 121, NULL),
(540, 'Ballingore', 122, NULL),
(541, 'Diégoune', 122, NULL),
(542, 'Karthiack', 122, NULL),
(543, 'Mangagoulack', 122, NULL),
(544, 'Mlomp', 122, NULL),
(545, 'Djibidione', 123, NULL),
(546, 'Oulampane', 123, NULL),
(547, 'Sindian', 123, NULL),
(548, 'Suelle', 123, NULL),
(549, 'OUSSOUYE', NULL, 46),
(550, 'Djembéring', 124, NULL),
(551, 'Santhiaba Manjak', 124, NULL),
(552, 'Oukout', 125, NULL),
(553, 'Mlomp', 125, NULL);

-- --------------------------------------------------------

--
-- Structure de la table `competences`
--

DROP TABLE IF EXISTS `competences`;
CREATE TABLE IF NOT EXISTS `competences` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `libelle` varchar(100) NOT NULL,
  `description` text,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `config_pbx`
--

DROP TABLE IF EXISTS `config_pbx`;
CREATE TABLE IF NOT EXISTS `config_pbx` (
  `id` int NOT NULL DEFAULT '1',
  `host` varchar(255) NOT NULL DEFAULT '',
  `api_user` varchar(100) NOT NULL DEFAULT '',
  `api_password` varchar(255) NOT NULL DEFAULT '',
  `dernier_test_ok` datetime DEFAULT NULL COMMENT 'Date du dernier test de connexion réussi',
  `mis_a_jour_le` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `mis_a_jour_par` int DEFAULT NULL COMMENT 'ID de l''administrateur qui a fait la dernière modification',
  PRIMARY KEY (`id`)
) ;

--
-- Déchargement des données de la table `config_pbx`
--

INSERT INTO `config_pbx` (`id`, `host`, `api_user`, `api_password`, `dernier_test_ok`, `mis_a_jour_le`, `mis_a_jour_par`) VALUES
(1, 'https://demo-callcenter.euycm.yeastarcloud.com', '6Amzd8FyjlSoh5RFKSBhYwDGnyGIIm3S', 'CTo8J6bAR3IUljBqiEwuNMXJ3jRRknFQ', '2026-10-07 09:27:09', '2026-10-07 09:27:09', 4);

-- --------------------------------------------------------

--
-- Structure de la table `demandes`
--

DROP TABLE IF EXISTS `demandes`;
CREATE TABLE IF NOT EXISTS `demandes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `numero_ticket` varchar(24) NOT NULL,
  `client_id` int NOT NULL,
  `call_log_id` int DEFAULT NULL,
  `user_id` int DEFAULT NULL,
  `description` text NOT NULL,
  `commentaire` text,
  `priorite` enum('faible','normal','urgent','critique') DEFAULT 'normal',
  `statut` enum('ouverte','en_cours','resolue','cloturee','en_attente') DEFAULT 'ouverte',
  `date_creation` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_demande_numero_ticket` (`numero_ticket`),
  KEY `client_id` (`client_id`),
  KEY `fk_demandes_call_log` (`call_log_id`),
  KEY `fk_demandes_user` (`user_id`)
) ENGINE=MyISAM AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `demandes`
--

INSERT INTO `demandes` (`id`, `numero_ticket`, `client_id`, `call_log_id`, `user_id`, `description`, `commentaire`, `priorite`, `statut`, `date_creation`) VALUES
(1, 'TCK-2026-000001', 5, NULL, 1, 'ALERTE SUR LES FAILLES DE SECURITES', NULL, 'critique', 'resolue', '2026-08-31 16:40:25'),
(2, 'TCK-2026-000002', 5, NULL, 1, 'METTRE EN PLACE DU DOCUMENT', NULL, 'urgent', 'resolue', '2026-08-31 16:45:22'),
(3, 'TCK-2026-000003', 6, NULL, 1, 'je veut changer de localiter', NULL, 'normal', 'resolue', '2026-09-02 15:03:37'),
(4, 'TCK-2026-000004', 1, NULL, 1, 'Demande de vérification de zone et inscription pédagogique', 'Prise en charge par agent', 'urgent', 'resolue', '2026-09-02 15:56:58'),
(5, 'TCK-2026-000005', 3, NULL, 1, 'CHAGEMENT DE LOCALITE', NULL, 'critique', 'cloturee', '2026-09-02 16:27:50'),
(6, 'TCK-2026-000006', 4, NULL, 1, 'Erreur de communication', NULL, 'normal', 'resolue', '2026-09-03 08:53:26');

-- --------------------------------------------------------

--
-- Structure de la table `departements`
--

DROP TABLE IF EXISTS `departements`;
CREATE TABLE IF NOT EXISTS `departements` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(100) NOT NULL,
  `region_id` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `region_id` (`region_id`)
) ENGINE=MyISAM AUTO_INCREMENT=47 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `departements`
--

INSERT INTO `departements` (`id`, `nom`, `region_id`) VALUES
(1, 'Dakar', 1),
(2, 'Guédiawaye', 1),
(3, 'Keur Massar', 1),
(4, 'Pikine', 1),
(5, 'Rufisque', 1),
(6, 'Diourbel', 2),
(7, 'Bambey', 2),
(8, 'Mbacké', 2),
(9, 'Fatick', 3),
(10, 'Foundiougne', 3),
(11, 'Gossas', 3),
(12, 'Kaffrine', 4),
(13, 'Birekelane', 4),
(14, 'Malem Hoddar', 4),
(15, 'Koungheul', 4),
(16, 'Kaolack', 5),
(17, 'Guinguinéo', 5),
(18, 'Nioro du Rip', 5),
(19, 'Kédougou', 6),
(20, 'Salémata', 6),
(21, 'Saraya', 6),
(22, 'Kolda', 7),
(23, 'Médina Yoro Foulah', 7),
(24, 'Vélingara', 7),
(25, 'Louga', 8),
(26, 'Kébémer', 8),
(27, 'Linguère', 8),
(28, 'Matam', 9),
(29, 'Ranérou Ferlo', 9),
(30, 'Kanel', 9),
(31, 'Saint-Louis', 10),
(32, 'Dagana', 10),
(33, 'Podor', 10),
(34, 'Sédhiou', 11),
(35, 'Bounkiling', 11),
(36, 'Goudomp', 11),
(37, 'Tambacounda', 12),
(38, 'Goudiry', 12),
(39, 'Bakel', 12),
(40, 'Koumpentoum', 12),
(41, 'Thiès', 13),
(42, 'Mbour', 13),
(43, 'Tivaouane', 13),
(44, 'Ziguinchor', 14),
(45, 'Bignona', 14),
(46, 'Oussouye', 14);

-- --------------------------------------------------------

--
-- Structure de la table `enregistrements`
--

DROP TABLE IF EXISTS `enregistrements`;
CREATE TABLE IF NOT EXISTS `enregistrements` (
  `id` int NOT NULL AUTO_INCREMENT,
  `call_log_id` int NOT NULL,
  `chemin_fichier` varchar(255) NOT NULL,
  `format_audio` varchar(10) NOT NULL DEFAULT 'wav',
  `est_compresse_zip` tinyint(1) NOT NULL DEFAULT '1',
  `taille_octets` int DEFAULT NULL,
  `date_expiration_rgpd` datetime DEFAULT NULL,
  `purge_effectuee` tinyint(1) NOT NULL DEFAULT '0',
  `date_creation` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `call_log_id` (`call_log_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `evaluations_qualite`
--

DROP TABLE IF EXISTS `evaluations_qualite`;
CREATE TABLE IF NOT EXISTS `evaluations_qualite` (
  `id` int NOT NULL AUTO_INCREMENT,
  `call_log_id` int NOT NULL,
  `superviseur_id` int NOT NULL,
  `agent_id` int NOT NULL,
  `note_globale` int NOT NULL,
  `grille_criteres_json` json DEFAULT NULL,
  `commentaire_pedagogique` text,
  `date_evaluation` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `call_log_id` (`call_log_id`),
  KEY `superviseur_id` (`superviseur_id`),
  KEY `agent_id` (`agent_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `extensions`
--

DROP TABLE IF EXISTS `extensions`;
CREATE TABLE IF NOT EXISTS `extensions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `numero_extension` varchar(20) NOT NULL,
  `date_creation` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `numero_extension` (`numero_extension`),
  KEY `user_id` (`user_id`)
) ENGINE=MyISAM AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `extensions`
--

INSERT INTO `extensions` (`id`, `user_id`, `numero_extension`, `date_creation`) VALUES
(6, 1, '100', '2026-09-16 10:47:36'),
(2, 2, '101', '2026-09-03 09:27:13'),
(3, 4, '103', '2026-09-16 09:53:54'),
(4, 5, '201', '2026-09-16 10:13:40'),
(7, 6, '202', '2026-09-17 21:19:35'),
(8, 7, '203', '2026-09-17 21:21:50'),
(9, 8, '120', '2026-09-17 21:33:39'),
(18, 9, '104', '2026-09-23 11:22:03'),
(14, 10, '124', '2026-09-18 11:38:00'),
(13, 11, '105', '2026-09-18 09:21:28'),
(16, 12, '209', '2026-09-18 12:04:21'),
(19, 13, '1000', '2026-10-06 13:17:43');

-- --------------------------------------------------------

--
-- Structure de la table `files_attente`
--

DROP TABLE IF EXISTS `files_attente`;
CREATE TABLE IF NOT EXISTS `files_attente` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(100) NOT NULL,
  `numero_file` varchar(20) NOT NULL,
  `strategie_routage` enum('round_robin','longest_idle','competence_score') NOT NULL DEFAULT 'longest_idle',
  `temps_attente_max_secondes` int NOT NULL DEFAULT '120',
  `musique_attente` varchar(255) DEFAULT NULL,
  `actif` tinyint(1) NOT NULL DEFAULT '1',
  `date_creation` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `numero_file` (`numero_file`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `journaux_audit`
--

DROP TABLE IF EXISTS `journaux_audit`;
CREATE TABLE IF NOT EXISTS `journaux_audit` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `entite_cible` varchar(100) NOT NULL,
  `entite_id` int DEFAULT NULL,
  `details_json` json DEFAULT NULL,
  `adresse_ip` varchar(50) DEFAULT NULL,
  `date_action` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `rappels_programmes`
--

DROP TABLE IF EXISTS `rappels_programmes`;
CREATE TABLE IF NOT EXISTS `rappels_programmes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `client_id` int DEFAULT NULL,
  `call_log_origine_id` int DEFAULT NULL,
  `numero_telephone` varchar(50) NOT NULL,
  `date_heure_prevue` datetime NOT NULL,
  `agent_assigne_id` int DEFAULT NULL,
  `statut` enum('en_attente','en_cours','effectue','echoue','reporte') NOT NULL DEFAULT 'en_attente',
  `nombre_tentatives` int NOT NULL DEFAULT '0',
  `motif` text,
  `date_creation` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `client_id` (`client_id`),
  KEY `call_log_origine_id` (`call_log_origine_id`),
  KEY `agent_assigne_id` (`agent_assigne_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `regions`
--

DROP TABLE IF EXISTS `regions`;
CREATE TABLE IF NOT EXISTS `regions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nom` (`nom`)
) ENGINE=MyISAM AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `regions`
--

INSERT INTO `regions` (`id`, `nom`) VALUES
(1, 'DAKAR'),
(2, 'DIOURBEL'),
(3, 'FATICK'),
(4, 'KAFFRINE'),
(5, 'KAOLACK'),
(6, 'KEDOUGOU'),
(7, 'KOLDA'),
(8, 'LOUGA'),
(9, 'MATAM'),
(10, 'SAINT-LOUIS'),
(11, 'SEDHIOU'),
(12, 'TAMBACOUNDA'),
(13, 'THIES'),
(14, 'ZIGUINCHOR');

-- --------------------------------------------------------

--
-- Structure de la table `sessions_supervision`
--

DROP TABLE IF EXISTS `sessions_supervision`;
CREATE TABLE IF NOT EXISTS `sessions_supervision` (
  `id` int NOT NULL AUTO_INCREMENT,
  `call_log_id` int NOT NULL,
  `superviseur_id` int NOT NULL,
  `agent_id` int NOT NULL,
  `mode` enum('whisper_discret','coaching_agent','barge_in_direct') NOT NULL,
  `date_debut` datetime DEFAULT CURRENT_TIMESTAMP,
  `date_fin` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `call_log_id` (`call_log_id`),
  KEY `superviseur_id` (`superviseur_id`),
  KEY `agent_id` (`agent_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `seuils_alertes_kpi`
--

DROP TABLE IF EXISTS `seuils_alertes_kpi`;
CREATE TABLE IF NOT EXISTS `seuils_alertes_kpi` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code_indicateur` varchar(50) NOT NULL,
  `valeur_seuil_critique` float NOT NULL,
  `libelle` varchar(150) NOT NULL,
  `actif` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `code_indicateur` (`code_indicateur`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `transferts_appels`
--

DROP TABLE IF EXISTS `transferts_appels`;
CREATE TABLE IF NOT EXISTS `transferts_appels` (
  `id` int NOT NULL AUTO_INCREMENT,
  `call_log_id` int NOT NULL,
  `agent_source_id` int NOT NULL,
  `agent_cible_id` int DEFAULT NULL,
  `file_cible_id` int DEFAULT NULL,
  `type_transfert` enum('froid','chaud') NOT NULL,
  `statut` enum('en_cours','accepte','refuse','annule') NOT NULL DEFAULT 'en_cours',
  `contexte_transmis` text,
  `date_transfert` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `call_log_id` (`call_log_id`),
  KEY `agent_source_id` (`agent_source_id`),
  KEY `agent_cible_id` (`agent_cible_id`),
  KEY `file_cible_id` (`file_cible_id`)
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Structure de la table `users`
--

DROP TABLE IF EXISTS `users`;
CREATE TABLE IF NOT EXISTS `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `mot_de_passe` varchar(255) NOT NULL,
  `token_version` int NOT NULL DEFAULT '0',
  `role` enum('agent','superviseur','admin') NOT NULL DEFAULT 'agent',
  `actif` tinyint(1) NOT NULL DEFAULT '1',
  `date_creation` datetime DEFAULT CURRENT_TIMESTAMP,
  `statut_disponibilite` enum('disponible','en_communication','en_pause','indisponible') NOT NULL DEFAULT 'indisponible',
  `date_dernier_statut` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `max_appels_simultanes` int NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=MyISAM AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Déchargement des données de la table `users`
--

INSERT INTO `users` (`id`, `nom`, `email`, `mot_de_passe`, `token_version`, `role`, `actif`, `date_creation`, `statut_disponibilite`, `date_dernier_statut`, `max_appels_simultanes`) VALUES
(1, 'MAKHTAR', 'agent@test.com', '$2b$10$OWp9t6KhDX4Rf3a4MT68ceRaMR80A9INabHCaqPo0n782KTzFlLj6', 0, 'agent', 1, '2026-08-31 15:57:42', 'indisponible', '2026-09-16 10:47:36', 1),
(2, 'Superviseur Centre', 'superviseur@test.com', '$2b$10$wehH7Yd4GQ.6NPBLltn4luZT6NDnREqMdE3In/DZ18M9ts41w3PPy', 0, 'superviseur', 1, '2026-09-03 09:27:13', 'indisponible', '2026-09-07 16:21:27', 1),
(4, 'Sadikh Diouf', 'sadikh@ansd.sn', '$2b$10$NQwNO8b0oXfO1i76uTpm/esoWXxe2IAPNzesRTkFmibnH.m901tHK', 0, 'admin', 1, '2026-09-16 09:53:54', 'indisponible', '2026-09-16 09:53:54', 1),
(5, 'modou diop', 'modou@ansd.sn', '$2b$10$sEt.L4Q036NRkrThsJQBS.X9S6m66KX05qgsFTuw6xbtoXGMtsI1K', 0, 'agent', 1, '2026-09-16 10:13:40', 'indisponible', '2026-09-16 10:13:40', 1),
(10, 'babacar fall', 'sadikhmouride19@gmail.com', '$2b$10$yRnJ92mNsrpSauYg.XcNE.kDLhn4z.sqIu4.illi8QPFYtdBZD4RO', 0, 'superviseur', 1, '2026-09-17 22:43:35', 'indisponible', '2026-09-18 11:38:00', 1),
(9, 'Ameth fall', 'sadikhmouride19@ansd.sn', '$2b$10$0tX9NybBfVhha1gJvaNrc.G7Ec4BOaOrJloiUdP5jTO4.9nNB0RIK', 0, 'agent', 1, '2026-09-17 22:25:45', 'indisponible', '2026-09-23 11:22:03', 1),
(11, 'Mouhamed Fall', 'imame@ansd.sn', '$2b$10$LM8OPXQ4.amCExI6mc6d2eHpaSzlKvKytPJvvZ9BXlthT549XLFBW', 0, 'agent', 1, '2026-09-18 09:21:28', 'indisponible', '2026-09-18 09:21:28', 1),
(12, 'abdou fall', 'fallimam2005@gmail.com', '$2b$10$y7jtqRekRIQpV0jiO4YDW.RNKKcvv4jfVn0z/h0Lm1licyJ194iR.', 0, 'agent', 1, '2026-09-18 12:02:50', 'indisponible', '2026-09-18 12:04:21', 1),
(13, 'mathias Ouedrago', 'ouedragomathias58@gmail.com', '$2b$10$tYaYIBkILtZ41s3ZqkC/zeQQjPO4Tq9KthJmj7fdpWkys6dQXzPTe', 0, 'agent', 1, '2026-09-18 12:05:44', 'indisponible', '2026-09-18 12:08:01', 1);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

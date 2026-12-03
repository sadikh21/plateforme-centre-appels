# Plateforme Click-to-Call ANSD

Application web de centre d’appels intégrée à Yeastar. Elle regroupe le suivi des appels, la gestion des clients et des campagnes, les demandes, l’administration et un tableau de bord. Le backend reçoit aussi les événements PBX et met à jour l’interface en temps réel.

## Fonctionnalités

- Gestion des appels, des clients, des campagnes et des demandes
- Authentification et routes d’administration
- Tableau de bord et vues de localisation
- Intégration à l’API Yeastar et événements en temps réel avec Socket.IO
- Simulateur Yeastar pour le développement sans PBX

## Technologies

- **Interface :** React, Vite et Tailwind CSS
- **Serveur :** Node.js, Express et Socket.IO
- **Données :** MySQL
- **Téléphonie :** API Yeastar et WebSocket

## Démarrage local

Prérequis : Node.js et une base MySQL. Le simulateur Yeastar est facultatif.

1. Prépare la base avec le schéma SQL situé dans `base de donne/shema.sql`.
2. Dans `backend`, installe les dépendances avec `npm ci`, copie `.env.example` vers `.env`, puis renseigne les paramètres locaux et tes propres secrets.
3. Démarre le serveur depuis `backend` avec `npm run dev`.
4. Dans un autre terminal, installe les dépendances dans `frontend` avec `npm ci`, puis lance `npm run dev`.
5. Pour utiliser le simulateur, installe ses dépendances dans `simulateur-yeastar` avec `npm ci`, puis lance `npm start`.

Les fichiers `.env` contenant les identifiants réels ne doivent jamais être publiés. Le dépôt ne contient que le modèle `.env.example`.
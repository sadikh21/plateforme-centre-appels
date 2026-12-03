# Préparation Supabase — CALLCENTER

## État

`migrations/20261009164300_initial_schema.sql` a été créée avec la Supabase CLI et contient une conversion initiale du schéma MySQL vers PostgreSQL. Elle crée uniquement les 25 tables et les index ; elle ne contient aucune donnée métier ni aucun identifiant d'accès. RLS est activé sur toutes les tables publiques, sans politique d'accès direct. La migration n'a pas encore été appliquée ni validée par un serveur PostgreSQL.

Le backend actuel utilise `mysql2` et plusieurs fonctions SQL propres à MySQL. Il ne peut donc pas encore se connecter à Supabase. Il faudra remplacer/adapter le connecteur et convertir les requêtes avant le déploiement. Le frontend et le backend devront être publiés séparément.

## Architecture visée

- Supabase héberge PostgreSQL.
- Le frontend React/Vite est publié en HTTPS sur un hébergeur statique.
- Le backend Express reste sur un serveur persistant, avec HTTPS/WSS, car il maintient Socket.IO et une connexion WebSocket sortante vers Yeastar.
- Les clés et mots de passe restent dans les variables secrètes de l'hébergeur backend. Aucune clé Supabase n'est requise dans le navigateur pour le modèle actuel où l'API Express gère l'authentification.

## Étapes avant mise en service

1. Créer un projet Supabase vide et conserver son URL ainsi que les paramètres de connexion PostgreSQL dans le gestionnaire de secrets du backend.
2. Valider et appliquer cette migration sur le projet vide avec Supabase CLI (`supabase link`, puis `supabase db push`). Ne pas l'appliquer à une base qui contient déjà des tables.
3. Implémenter le connecteur PostgreSQL du backend et adapter ses requêtes MySQL (`?`, `INSERT IGNORE`, `FIELD`, fonctions de date, inserts multiples et résultats `insertId`).
4. Vérifier les parcours de l'application sur une base de préproduction vide avant de basculer les utilisateurs.
5. Faire une sauvegarde et décider séparément si les données existantes doivent être migrées. La migration de schéma ne les copie pas.
6. Renseigner les variables de production (`DATABASE_URL`, `JWT_SECRET`, `PBX_ENCRYPTION_KEY`, `FRONTEND_URL`, variables SMTP et Yeastar) dans l'hébergeur, puis publier le frontend et le backend.

## Sécurité des données sources

Le dump MySQL local contient des données personnelles et des identifiants PBX en clair. Ne pas l'envoyer dans un dépôt ou un service cloud. Avant toute mise en production, remplacer/faire tourner les identifiants PBX concernés et préparer une sauvegarde protégée. Aucune donnée ni aucun secret n'a été transféré dans cette préparation.

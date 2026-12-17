Une base PostgreSQL tourne en arrière-plan, et personne ne la regarde. Quand elle sature ou ralentit, on s'en aperçoit trop tard, parce que les utilisateurs se plaignent que l'application est lente ou plantée.

PostgreSQL connaît pourtant son propre état : nombre de connexions, requêtes en cours, verrous, taille. Il le montre en instantané, sans historique et sans prévenir personne. Votre application ajoute ce qui manque, comme un moniteur cardiaque pour une base de données :

Mesurer : toutes les 30 secondes, elle relève les indicateurs.
Mémoriser : elle garde l'historique, donc on voit si un problème est ponctuel ou progressif.
Alerter : elle compare chaque mesure à des seuils et crée une alerte au dépassement.
Afficher : le tableau de bord montre l'état actuel (vert, orange ou rouge), l'évolution et les alertes.
Ce que chaque indicateur révèle
Indicateur	Problème qu'il révèle	Action possible
Connexions utilisées	Le serveur approche de sa limite : de nouveaux utilisateurs seront refusés	Fermer des connexions inutiles, augmenter la limite
Requêtes longues	Une requête mal écrite monopolise le serveur	Identifier et optimiser ou annuler la requête
Sessions bloquées	Une transaction oubliée bloque les autres : l'application « gèle »	Trouver et fermer la session bloquante
Taux de réussite du cache	Trop de lectures sur le disque : manque de mémoire ou d'index	Ajouter un index, revoir la configuration
Taille de la base	La base grossit, avec un risque de disque plein	Planifier l'espace, archiver
Lignes mortes	Des données supprimées ou modifiées ne sont pas nettoyées	Lancer un VACUUM
Transactions annulées	Beaucoup d'erreurs dans l'application	Chercher la cause dans les journaux
Un scénario concret

Lundi matin, tout le monde se connecte à l'application de consultations. Les connexions montent à 75 % : une alerte avertissement apparaît. À 92 %, elle devient critique. L'administrateur voit sur la courbe que la montée a commencé à 8 h, et qu'une requête longue occupait le serveur depuis 7 h 50. Il agit avant que les utilisateurs ne soient bloqués. Le tableau de bord sert à repérer, à comprendre et à anticiper.

Vos bases de consultations et de télémédecine, déjà surveillées, en sont de bons exemples : une application réelle y génère de l'activité.

Le voir en action

Pour que l'application devienne concrète, provoquez vous-même un incident. Dans le Query Tool de pgAdmin, ouvert sur une base surveillée, lancez :

sql
SELECT pg_sleep(100);

Cette requête reste active 100 secondes. En une à deux minutes, la carte « Requêtes en cours depuis plus de 60 s » passe à 1 et devient orange, et une alerte d'avertissement apparaît dans le tableau. Quand la requête se termine, l'alerte passe à RESOLUE toute seule.

Pour simuler un blocage (deux sessions pgAdmin sur une table de votre base), ouvrez deux onglets de requêtes :

sql
 Onglet 1 : ouvre une transaction et ne la termine pas
BEGIN;
UPDATE nom_de_table SET nom_de_colonne = nom_de_colonne WHERE id = 1;
sql
 Onglet 2 : attend la fin de la transaction de l'onglet 1
UPDATE nom_de_table SET nom_de_colonne = nom_de_colonne WHERE id = 1;

La carte « Sessions bloquées » passe à 1. Terminez ensuite l'onglet 1 avec ROLLBACK; pour tout débloquer.

Les limites actuelles
L'application dit « quoi » et « quand », pas « pourquoi ». Elle signale qu'une requête est longue, sans la montrer.
Les alertes ne sont visibles que si l'on regarde l'écran. Aucun e-mail ni SMS n'est envoyé. C'est la limite la plus importante pour une vraie surveillance, et un ajout très utile.
Les seuils sont génériques. À 70 % de connexions, l'avertissement convient à un cas moyen, mais chaque base a ses propres habitudes.
Le serveur lui-même n'est pas surveillé (processeur, mémoire, disque).





# Supervision PostgreSQL

Application web qui surveille des bases PostgreSQL. Une base PostgreSQL tourne en arrière-plan, et personne ne la regarde. Quand elle sature ou ralentit, on s'en aperçoit trop tard, parce que les utilisateurs se plaignent que l'application est lente ou plantée.
## Le principe

PostgreSQL sait très bien dire ce qu'il se passe dans une base (connexions, requêtes en cours, verrous, taille), mais seulement à l'instant T, sans historique et sans prévenir personne. Mon application comble ce manque : toutes les 30 secondes, elle relève ces indicateurs, les enregistre dans une base à part, les compare à des seuils et affiche le résultat dans un tableau de bord. Quand un seuil est dépassé, une alerte est créée ; elle se résout toute seule quand la valeur redevient normale.

Elle peut surveiller plusieurs bases à la fois. Aujourd'hui je l'utilise sur GESTION_DE_CONSULTATIONS_ET_DE PAIEMENTS, telemedecine et supervision_pg

## Ce que l'on voit dans le tableau de bord

- l'état actuel de huit indicateurs, en vert, orange ou rouge selon les seuils ;
- la courbe d'évolution de l'indicateur choisi ;
- la liste des alertes ;
- un formulaire pour ajouter ou supprimer une base à surveiller.

Les indicateurs : connexions utilisées, sessions actives, requêtes longues, sessions bloquées, taux de réussite du cache, taille de la base, lignes mortes, transactions annulées.

Chaque carte correspond à un indicateur et affiche son nom, sa valeur actuelle et ses seuils. La barre colorée à gauche de la carte donne son état :

verte : la valeur est normale ;
orange : le seuil d'avertissement est dépassé ;
rouge : le seuil critique est dépassé.

## Comment c'est fait

- **PostgreSQL** pour la base de supervision (instances, métriques, mesures, alertes).
- **Node.js avec NestJS** Node.js est un environnement qui permet d'exécuter du JavaScript en dehors du navigateur, directement sur un serveur. Dans ce projet, il fait fonctionner tout le backend : le collecteur de métriques, l'évaluation des alertes et l'API. NestJS est un framework construit par-dessus Node.js, qui organise ce code en modules.  
- **HTML, CSS et JavaScript** pour l'interface, sans framework. J'ai choisi de rester simple. Le graphique est dessiné en SVG à la main.

Le collecteur et l'API sont dans `backend`, l'interface dans `frontend`.

## Installation

1. Créer la base : `psql -U postgres -c "CREATE DATABASE supervision_pg;"` puis `psql -U postgres -d supervision_pg -f sql/schema.sql`
2. Créer `backend/.env` avec les accès aux bases (`SUPERVISION_DB_*` pour la base de supervision, `CIBLE_DB_*` pour la base à surveiller), plus `CLE_CHIFFREMENT` (64 caractères hexadécimaux) et `ADMIN_TOKEN`. Les deux dernières valeurs se génèrent avec :
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"
   ```
3. Lancer le backend : `cd backend`, `npm install`, `npm run start:dev` (port 3000)
4. Lancer l'interface depuis la racine : `npx serve frontend -l 5173`, puis ouvrir `http://localhost:5173`

Pour surveiller un autre serveur que le mien, l'utilisateur PostgreSQL doit avoir le rôle `pg_monitor`.

## Ce que j'ai appris et les problèmes rencontrés

1- Le nom de la base contenait un espace (le plus long à résoudre). PostgreSQL répondait « la base n'existe pas », alors qu'elle existait. Le vrai nom est GESTION_DE_CONSULTATIONS_ET_DE PAIEMENTS, avec un espace avant PAIEMENTS, et non un tiret bas comme on le supposait. Après plusieurs pistes écartées (la casse, le port, l'adresse IPv6), la solution a été de mettre le nom exact entre guillemets dans le .env.
2- Je ne voulais pas stocker en clair les mots de passe des bases ajoutées depuis l'interface. Je les chiffre en AES-256-GCM avant de les enregistrer, la clé reste dans le `.env`.
3- Une base injoignable ne doit pas bloquer les autres : chaque base a sa propre connexion, avec un délai maximum de 5 secondes.
7- Des détails d'environnement.
Les imports devaient se terminer par .js (mode ESM avec Vitest, choisi à la création du projet).
Les 8 métriques n'avaient pas été insérées dans la table ("metriques": 0).
L'interface affichait ERR_CONNECTION_REFUSED parce que le serveur serve n'était plus lancé.
Le graphique était écrasé par les interruptions du collecteur, d'où la fenêtre limitée aux 30 dernières minutes.
## Limites et suite

- L'application surveille les bases, pas le serveur (processeur, mémoire, disque).
- Les alertes ne s'affichent qu'à l'écran : aucun e-mail n'est envoyé.
- Je pense ajouter : la connexion des utilisateurs, l'affichage de la base concernée dans les alertes, la purge des anciennes mesures.

L'application est faite pour fonctionner en local : sur HTTP, le jeton et les mots de passe circulent en clair. Le fichier `backend/.env` ne doit jamais être publié.


Démarrage: http://localhost:3000/

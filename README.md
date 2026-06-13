# NAJAH-AI — Plateforme d'apprentissage adaptatif intelligent

## Description generale

NAJAH-AI est une plateforme d'apprentissage adaptatif intelligent concue et deployee
dans le cadre de l'Ecole Nationale des Sciences Appliquees de Marrakech (ENSA Marrakech,
Universite Cadi Ayyad). Elle vise a anticiper le decrochage universitaire en analysant
des indicateurs comportementaux hebdomadaires collectes pour chaque etudiant : temps
passe sur la plateforme, interactions, connexions, scores aux quiz, soumissions
d'exercices, publications sur les forums, vues de videos et clics sur les ressources.

Le projet integre trois axes complementaires d'intelligence artificielle ainsi qu'un
module natif de conformite au Reglement General sur la Protection des Donnees (RGPD).

## Sommaire

- Architecture generale
- Fonctionnalites
- Architecture d'intelligence artificielle
- Module RGPD et anonymisation
- Structure du projet
- Prerequis
- Installation et lancement avec Docker Compose
- Installation manuelle (sans Docker)
- Variables d'environnement
- Entrainement des modeles
- Initialisation et donnees de demonstration
- Utilisation de l'API
- Comptes de test
- Securite
- Limites connues
- Perspectives d'evolution
- Licence

## Architecture generale

La plateforme repose sur un modele client-serveur decouple compose de trois
composants principaux :

- Un frontend React (compile avec Vite), servi en tant qu'application monopage (SPA).
- Un backend Flask exposant une API REST securisee par JSON Web Token (JWT).
- Une base de donnees PostgreSQL 16 stockant les utilisateurs, les indicateurs
  d'engagement, les alertes, les consentements, les seuils, les conversations et
  les journaux d'audit.

Le frontend communique exclusivement avec le backend via des requetes HTTPS/JSON,
avec un jeton JWT transmis dans l'en-tete Authorization. Le controle d'acces est
fonde sur les roles (etudiant, professeur, admin), applique via un decorateur
Python d'authentification par role.

Le deploiement est orchestre par Docker Compose avec deux services :

- najah_postgres : base de donnees PostgreSQL 16 Alpine, avec verification de sante
  (healthcheck) garantissant que le backend ne demarre qu'apres la disponibilite
  effective de la base.
- najah_backend : image Python personnalisee construite a partir du Dockerfile du
  projet, exposant l'API Flask sur le port 5000 et servant egalement le build Vite
  du frontend.

## Fonctionnalites

### Portail Etudiant

- Inscription securisee avec restriction de domaine email institutionnel
  (uniquement les adresses se terminant par le domaine de l'universite).
- Confirmation de compte par email via un jeton a duree de vie limitee a 24 heures.
- Reinitialisation de mot de passe par email.
- Tableau de bord personnel avec jauge numerique du score d'engagement hebdomadaire.
- Visualisation des indicateurs comportementaux bruts (temps passe, clics sur les
  ressources, vues de videos, etc.).
- Consultation des matieres et credits.
- Gestion independante de trois types de consentement RGPD : analytique,
  personnalisation et partage de donnees.
- Demande d'effacement des donnees (droit a l'oubli) avec archivage securise.
- Messagerie bidirectionnelle avec le corps professoral.

### Portail Professeur

- Tableau de bord analytique presentant les etudiants regroupes par categorie
  d'engagement (Engage, Modere, A risque), identifies exclusivement par un
  identifiant anonyme stable au format ANO-XXXXXXXX.
- Declenchement manuel d'une prediction IA par etudiant, combinant les trois axes
  de modelisation (classification, projection temporelle, detection d'anomalies).
- Visualisation des probabilites de classe, du score continu, du vecteur de scores
  prevus pour les trois semaines suivantes et du statut d'anomalie.
- Configuration de seuils d'engagement personnalises par matiere
  (threshold_engage et threshold_risk, par defaut 68 et 38).
- Envoi de recommandations pedagogiques, generant automatiquement une conversation
  associee a une alerte.
- Messagerie bidirectionnelle avec les etudiants (identifies de maniere anonyme).
- Consultation du journal d'audit des operations sensibles.
- Gestion des demandes d'archivage et d'effacement de comptes etudiants.

## Architecture d'intelligence artificielle

L'architecture de prediction repose sur trois axes fonctionnels independants et
complementaires, implementes dans le module backend/ml_engine.py et entraines via
backend/train_models.py.

### Axe 1 — Classification comparative de l'engagement

Une etude comparative est realisee entre trois classifieurs entraines sur les
memes donnees et evalues avec les memes metriques :

- Random Forest (n_estimators=200, max_depth=12, class_weight="balanced") :
  robustesse au bruit et stabilite face au desequilibre des classes.
- XGBoost (n_estimators=200, max_depth=6, learning_rate=0.1, subsample=0.8) :
  modele de reference retenu en production pour sa gestion efficace du
  desequilibre de classes et sa convergence rapide.
- SVM a noyau RBF (C=10, gamma="scale", class_weight="balanced") : encapsule
  dans un pipeline scikit-learn avec standardisation (StandardScaler).

La variable cible est discretisee en trois classes : Engage (score superieur ou
egal a 68), Modere (score entre 38 et 67) et A risque (score inferieur a 38). Ces
seuils par defaut sont configurables par le corps professoral via la table
thresholds. Pour chaque classifieur, un regresseur complementaire est entraine en
parallele pour produire un score continu sur l'intervalle 0-100. En l'absence de
regresseur, le score est estime par projection lineaire des probabilites de classe.

### Axe 2 — Prediction temporelle (LSTM)

Un reseau de neurones recurrents de type LSTM (Long Short-Term Memory), entraine
avec Keras/TensorFlow, anticipe l'evolution du score d'engagement sur les trois
semaines suivantes. L'architecture comprend deux couches LSTM (64 puis 32 unites)
suivies de couches Dropout (taux de 0,20), d'une couche dense de 16 neurones
(activation ReLU) et d'une couche de sortie a un neurone (activation sigmoide).

L'entree du reseau est une fenetre glissante de six semaines consecutives encodee
sur six variables (score d'engagement, temps passe, interactions, score au quiz,
soumissions et connexions). L'optimiseur Adam (taux d'apprentissage 0.001) minimise
l'erreur quadratique moyenne, avec un mecanisme d'arret anticipe (early stopping,
patience de 5 epoques).

Lorsque l'historique disponible pour un etudiant est inferieur a trois semaines
d'activite, le backend bascule automatiquement vers un modele de regression
lineaire de secours (fallback), garantissant qu'aucune erreur n'est retournee a
l'interface via l'endpoint /api/predict/trajectory.

### Axe 3 — Detection d'anomalies (Isolation Forest)

L'algorithme Isolation Forest identifie en temps reel des comportements
d'engagement inhabituels : chute brutale d'activite, absence prolongee de
connexion, soumissions massives en fin de semaine, score de quiz nul malgre un
nombre eleve de connexions, etc. Les hyperparametres retenus sont :
n_estimators=200, max_samples="auto", contamination=0.07 et random_state=42.

Contrairement aux modeles supervises, Isolation Forest ne necessite pas de donnees
etiquetees. Lorsqu'une anomalie est detectee, le statut anomaly de la semaine
concernee est mis a jour dans la base de donnees, ce qui declenche une alerte
visible dans le tableau de bord professeur.

### Sources de donnees

L'entrainement s'appuie sur deux jeux de donnees publics, completes si necessaire
par des donnees synthetiques generees de maniere controlee :

- OULAD (Open University Learning Analytics Dataset), comportements d'apprentissage
  de plus de 32 000 etudiants de l'Open University britannique.
- Predict Students' Dropout and Academic Success Dataset, issu d'un etablissement
  d'enseignement superieur portugais.

En l'absence de ces jeux de donnees, un generateur de donnees synthetiques produit
des distributions realistes d'engagement etudiant sur plusieurs semaines, avec
injection de tendances de decrochage progressif et de ruptures comportementales.

## Module RGPD et anonymisation

Le module backend/privacy.py implemente la couche d'anonymisation requise par le
RGPD :

- make_anonymous_id() genere un identifiant stable et deterministe pour chaque
  etudiant a partir de son identifiant interne, via un hachage djb2 formate en
  hexadecimal sur 8 caracteres (format ANO-XXXXXXXX). Cet algorithme est applique
  de maniere identique cote backend Python et cote frontend JavaScript, garantissant
  une correspondance exacte entre les deux portails.
- anonymize_student_row() supprime systematiquement les champs prenom, nom et email
  de toute reponse API destinee au role professeur, avant la serialisation JSON.

La gestion des consentements repose sur la table consents, qui stocke trois types de
consentement independants : analytique, personnalisation et partage de donnees. Le
droit a l'oubli est implemente par archivage du compte dans la table
archived_users, avec anonymisation des donnees personnelles restantes, plutot que
par une suppression definitive irreversible.

La fiabilite et la tracabilite du pipeline de donnees reposent egalement sur :

- des requetes systematiquement parametrees cote API Flask (prepared statements via
  psycopg2), eliminant le risque d'injection SQL ;
- une table audit_log enregistrant toute lecture ou ecriture sur des donnees
  sensibles, avec horodatage, adresse IP, action, ressource et statut de
  l'operation ;
- l'insertion automatique d'une ligne d'engagement initiale a zero pour la semaine 0
  lors de la creation d'un compte etudiant, evitant les conditions limites lors du
  calcul de la derniere semaine active.

## Structure du projet

```
najah_v5/
|-- docker-compose.yml        Orchestration PostgreSQL + Backend
|-- Dockerfile                Image Python du backend
|-- .env                       Variables d'environnement (JWT, SMTP, PostgreSQL...)
|-- .env.example               Modele de configuration
|
|-- backend/
|   |-- app.py                 API Flask principale (routes, authentification, JWT)
|   |-- config.py              Configuration centralisee (objet cfg)
|   |-- db.py                  Pool de connexions PostgreSQL (psycopg2)
|   |-- ml_engine.py           Moteur d'inference ML (trois axes)
|   |-- train_models.py        Entrainement Random Forest / XGBoost / SVM / LSTM
|   |-- privacy.py             Anonymisation RGPD (make_anonymous_id)
|   |-- alerts_service.py      Generation et gestion des alertes
|   |-- init_db.py             Creation du schema PostgreSQL
|   |-- seed_db.py             Donnees de demonstration
|   |-- mail.py                Envoi d'emails (confirmation, reinitialisation)
|   |-- requirements.txt       Dependances Python
|
|-- frontend/
|   |-- index.html             Point d'entree HTML
|   |-- src/                   Code source React (pages etudiant et professeur)
|   |-- dist/                  Build Vite (sert par Flask en production)
|
|-- data/                      Jeux de donnees ML (OULAD, Dropout, synthetiques)
|-- models/                    Modeles entraines (.pkl, .keras)
```

## Prerequis

- Docker et Docker Compose (recommande pour le deploiement complet).
- Python 3.10 ou superieur (pour une installation manuelle du backend).
- Node.js 18 ou superieur et npm (pour le developpement du frontend).
- PostgreSQL 16 (si la base n'est pas executee via Docker).

## Installation et lancement avec Docker Compose

1. Cloner le depot et se placer a la racine du projet (najah_v5/).
2. Copier le fichier d'exemple de variables d'environnement et le completer :

```
cp .env.example .env
```

Renseigner au minimum SECRET_KEY, JWT_SECRET ainsi que les parametres SMTP
(SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, MAIL_FROM_NAME) pour
l'envoi des emails de confirmation et de reinitialisation de mot de passe.

3. Construire et demarrer les conteneurs :

```
docker-compose up --build
```

Ce processus demarre deux services :

- najah_postgres : base de donnees PostgreSQL 16, ecoute sur le port 5432, avec
  verification de sante automatique.
- najah_backend : API Flask et frontend compile, ecoute sur le port 5000, ne
  demarre qu'apres que la base de donnees soit consideree comme saine.

4. Initialiser le schema de la base de donnees (premiere execution uniquement) :

```
docker exec -it najah_backend python init_db.py
```

5. Charger des donnees de demonstration (optionnel) :

```
docker exec -it najah_backend python seed_db.py
```

6. La plateforme est accessible a l'adresse http://localhost:5000.

Pour arreter les services :

```
docker-compose down
```

Pour arreter les services et supprimer le volume persistant de la base de donnees :

```
docker-compose down -v
```

## Installation manuelle (sans Docker)

### Base de donnees

Installer PostgreSQL 16 localement, creer une base de donnees nommee najah_ai et
renseigner les variables POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER
et POSTGRES_PASSWORD dans le fichier .env en consequence.

### Backend

```
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python init_db.py
python seed_db.py
python app.py
```

Le backend est par defaut accessible sur http://localhost:5000.

### Frontend (mode developpement)

```
cd frontend
npm install
npm run dev
```

Le serveur de developpement Vite est par defaut accessible sur http://localhost:5173
(ou le port indique dans le terminal). Pour generer le build de production servi par
Flask :

```
npm run build
```

Le contenu genere dans frontend/dist/ est automatiquement servi par le backend Flask.

## Variables d'environnement

Le fichier .env (a partir de .env.example) definit les variables suivantes :

| Variable | Description | Valeur par defaut |
|---|---|---|
| POSTGRES_HOST | Hote de la base PostgreSQL | localhost |
| POSTGRES_PORT | Port PostgreSQL | 5432 |
| POSTGRES_DB | Nom de la base de donnees | najah_ai |
| POSTGRES_USER | Utilisateur PostgreSQL | postgres |
| POSTGRES_PASSWORD | Mot de passe PostgreSQL | postgres |
| SECRET_KEY | Cle secrete Flask | a definir |
| JWT_SECRET | Cle de signature des jetons JWT | a definir |
| JWT_EXPIRY_HOURS | Duree de validite des jetons JWT (heures) | 8 |
| SMTP_HOST | Serveur SMTP pour l'envoi d'emails | sandbox.smtp.mailtrap.io |
| SMTP_PORT | Port SMTP | 2525 |
| SMTP_USER | Identifiant SMTP | a definir |
| SMTP_PASS | Mot de passe SMTP | a definir |
| MAIL_FROM | Adresse d'expedition des emails | noreply@najah-ai.ma |
| MAIL_FROM_NAME | Nom affiche de l'expediteur | NAJAH-AI Platform |
| APP_ENV | Environnement d'execution (development ou production) | development |
| APP_URL | URL publique du backend | http://localhost:5000 |
| FRONTEND_URL | URL publique du frontend | http://localhost:5000 |
| RATE_LIMIT_LOGIN | Limite de tentatives de connexion | 5 per minute |
| RATE_LIMIT_REGISTER | Limite de tentatives d'inscription | 3 per hour |

En mode production (APP_ENV=production), les cookies de session sont configures
avec les attributs HttpOnly, SameSite=Lax et Secure=True.

## Entrainement des modeles

L'entrainement des trois axes de modelisation est effectue par le script
backend/train_models.py. Ce script :

1. Tente de charger les jeux de donnees OULAD et Dropout depuis le dossier data/ ;
   en leur absence, il genere un jeu de donnees synthetique (par defaut 3000
   echantillons).
2. Entraine et evalue les classifieurs Random Forest, XGBoost et SVM (accuracy,
   F1 macro, AUC-ROC, MAE, temps d'entrainement et d'inference).
3. Entraine le modele Isolation Forest pour la detection d'anomalies.
4. Construit les sequences temporelles et entraine le reseau LSTM sur 30 epoques
   maximum, avec arret anticipe.
5. Sauvegarde l'ensemble des modeles (.pkl pour scikit-learn/XGBoost,
   .keras pour le LSTM) dans le dossier models/, ainsi qu'un fichier de synthese
   des metriques models/metrics_comparison.json.

Pour relancer l'entrainement (par exemple via Docker) :

```
docker exec -it najah_backend python train_models.py
```

Le reentrainement periodique depuis PostgreSQL permet de reduire progressivement le
biais initial introduit par les jeux de donnees OULAD et Dropout, issus de contextes
academiques etrangers, en integrant les donnees comportementales reelles collectees
au sein de l'ENSA Marrakech.

## Initialisation et donnees de demonstration

- backend/init_db.py cree l'integralite du schema PostgreSQL (tables users, courses,
  thresholds, engagement, alerts, consents, chat_rooms, chat_messages, audit_log,
  archived_users, etc.).
- backend/seed_db.py insere des comptes et des donnees d'engagement de demonstration
  permettant de tester rapidement les deux portails.
- seed_alerts.py genere des alertes de demonstration supplementaires.
- update_emails.py permet de mettre a jour en masse les adresses email des comptes
  existants (utile lors des phases de test).

## Utilisation de l'API

L'API REST est exposee par le backend Flask et securisee par JSON Web Token. Les
principaux endpoints incluent, sans s'y limiter :

- Authentification : inscription, confirmation d'email, connexion, reinitialisation
  de mot de passe.
- Engagement : consultation et historique des indicateurs comportementaux par
  etudiant et par semaine.
- Predictions : /api/predict/{anon_id} declenche les trois axes d'inference
  (classification, trajectoire LSTM, detection d'anomalies) pour un etudiant donne,
  identifie par son identifiant anonyme.
- /api/predict/trajectory : retourne la projection temporelle du score
  d'engagement, avec bascule automatique vers le modele de secours si l'historique
  est insuffisant.
- Consentements : lecture et mise a jour des trois types de consentement RGPD.
- Droit a l'oubli : declenchement de la demande d'archivage et d'anonymisation d'un
  compte.
- Seuils : lecture et configuration des seuils d'engagement par matiere.
- Messagerie : creation de conversations, envoi et recuperation de messages.
- Audit : consultation du journal des operations sensibles (reserve au role admin
  ou professeur selon la configuration).

Toutes les requetes authentifiees doivent inclure l'en-tete suivant :

```
Authorization: Bearer <token_jwt>
```

## Comptes de test

Apres execution de seed_db.py, des comptes de demonstration sont crees pour les
roles etudiant et professeur. Se referer au contenu du script backend/seed_db.py
pour la liste exacte des identifiants generes, les mots de passe par defaut devant
imperativement etre modifies avant tout deploiement en environnement de production.

## Securite

- Authentification par JSON Web Token (JWT), avec duree de validite configurable
  (par defaut 8 heures).
- Controle d'acces fonde sur les roles (etudiant, professeur, admin) via un
  decorateur d'authentification applique a chaque route sensible.
- Requetes systematiquement parametrees (prepared statements) pour eliminer le
  risque d'injection SQL.
- Limitation de debit (rate limiting) sur les routes d'authentification et
  d'inscription via Flask-Limiter, afin de limiter les attaques par force brute.
- Cookies de session configures avec les attributs HttpOnly, SameSite=Lax et
  Secure=True en mode production, reduisant la surface d'attaque XSS et CSRF.
- Anonymisation systematique des donnees personnelles dans toutes les reponses API
  destinees au role professeur.
- Journalisation complete des operations sensibles dans la table audit_log
  (acteur, action, ressource, statut, adresse IP, horodatage).

## Limites connues

- Le vecteur de caracteristiques repose exclusivement sur des indicateurs
  quantitatifs de comportement numerique et ne capture pas les dimensions
  qualitatives de l'apprentissage (motivation intrinseque, comprehension profonde).
- Les modeles entraines initialement sur les jeux de donnees OULAD et Dropout
  peuvent presenter un biais de distribution par rapport au contexte marocain et
  aux specificites de l'ENSA Marrakech.
- Le mecanisme de secours (regression lineaire) pour les etudiants disposant de
  moins de trois semaines d'historique est fonctionnel mais structurellement moins
  precis que le modele LSTM.
- Le systeme de messagerie repose sur un mecanisme de polling cote client toutes
  les quatre secondes, ce qui genere une charge reseau constante et limite la
  scalabilite a grande echelle.

## Perspectives d'evolution

- Enrichissement du vecteur de caracteristiques avec des indicateurs qualitatifs
  issus des forums pedagogiques (analyse semantique et de sentiment).
- Remplacement du mecanisme de polling par une architecture evenementielle
  (WebSocket ou Server-Sent Events).
- Mise en oeuvre d'un mecanisme d'apprentissage federe permettant d'entrainer les
  modeles sur plusieurs etablissements sans centraliser les donnees personnelles.
- Integration de techniques d'explicabilite (Explainable AI), notamment SHAP, afin
  de fournir aux enseignants une justification comprehensible des predictions.
- Evaluation longitudinale sur plusieurs semestres afin de constituer un jeu de
  donnees annote propre au contexte de l'ENSA Marrakech et d'ameliorer la
  calibration des seuils de classification.

## Licence

Projet academique realise dans le cadre d'un Projet de Fin de Semestre, filiere
Genie Cyber-Defense et Systemes de Telecommunications Embarques, ENSA Marrakech,
Universite Cadi Ayyad, annee universitaire 2025-2026.

Auteurs : EZBIRI Amira et SAS Houda.
Encadrants : Professeur A. Latif et Professeur A. Ouqour.

# NAJAH-AI — Plateforme d'Apprentissage Adaptatif Intelligent

<div align="center">

![NAJAH-AI Banner](https://img.shields.io/badge/NAJAH--AI-v5.0-black?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-3.x-blue?style=for-the-badge&logo=python)
![Flask](https://img.shields.io/badge/Flask-REST_API-lightgrey?style=for-the-badge&logo=flask)
![React](https://img.shields.io/badge/React_/_Vite-Frontend-61DAFB?style=for-the-badge&logo=react)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=for-the-badge&logo=postgresql)
![Docker](https://img.shields.io/badge/Docker_Compose-Deployed-2496ED?style=for-the-badge&logo=docker)
![RGPD](https://img.shields.io/badge/RGPD-Privacy_by_Design-green?style=for-the-badge)

**Système de détection d'engagement étudiant & Module éthique et anonymisation des données**

*École Nationale des Sciences Appliquées de Marrakech — Université Cadi Ayyad*
*Filière GCDSTE — Promotion 2026*

</div>

---

## Table des Matières

- [À Propos](#-à-propos)
- [Architecture du Système](#-architecture-du-système)
- [Fonctionnalités](#-fonctionnalités)
- [Stack Technologique](#-stack-technologique)
- [Structure du Projet](#-structure-du-projet)
- [Prérequis](#-prérequis)
- [Installation & Déploiement](#-installation--déploiement)
- [Configuration](#-configuration)
- [Modèles d'Intelligence Artificielle](#-modèles-dintelligence-artificielle)
- [API REST — Endpoints](#-api-rest--endpoints)
- [Module RGPD](#-module-rgpd)
- [Sécurité](#-sécurité)
- [Tests](#-tests)
- [Données & Datasets](#-données--datasets)
- [Auteurs](#-auteurs)
- [Encadrants](#-encadrants)
- [Licence](#-licence)

---

##  À Propos

**NAJAH-AI** est une plateforme d'apprentissage adaptatif intelligent conçue pour anticiper le décrochage universitaire en analysant des indicateurs comportementaux hebdomadaires des étudiants. Le système exploite trois axes complémentaires d'intelligence artificielle tout en garantissant une conformité native au **Règlement Général sur la Protection des Données (RGPD)**.

https://youtu.be/JkB_KXUeX9g

### Problématique

Le décrochage universitaire constitue un enjeu majeur pour les institutions d'enseignement supérieur. Les équipes pédagogiques, souvent confrontées à de grands effectifs, peinent à identifier les étudiants en difficulté avant que la situation ne devienne critique. NAJAH-AI répond à cette problématique en proposant un système automatisé, objectif et respectueux de la vie privée.

### Contribution principale

> NAJAH-AI démontre qu'il est possible de concevoir un système d'IA éducative à la fois **performant**, **éthique** et **conforme aux exigences réglementaires**, sans que ces trois propriétés ne s'excluent mutuellement.

---

## Architecture du Système

```
┌─────────────────────────────────────────────────────────────┐
│                     Navigateur Web                          │
│                  React SPA (Vite build)                     │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS / JSON (JWT Bearer)
┌──────────────────────────▼──────────────────────────────────┐
│                  Docker Compose                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │           najah_backend (Python 3.x)                │   │
│  │  ┌─────────────┐  ┌──────────────┐  ┌───────────┐  │   │
│  │  │ Flask API   │  │  Moteur IA   │  │privacy.py │  │   │
│  │  │ REST+JWT    │  │ ml_engine.py │  │  (RGPD)   │  │   │
│  │  └──────┬──────┘  └──────┬───────┘  └───────────┘  │   │
│  └─────────┼───────────────-┼─────────────────────────┘   │
│            │                │ SQLAlchemy / psycopg2         │
│  ┌─────────▼────────────────▼─────────────────────────┐   │
│  │         najah_postgres (PostgreSQL 16)              │   │
│  │                   najah_ai DB                       │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Pipeline de données

```
PostgreSQL       Extraction      Prétraitement
(engagement) ──► SQLAlchemy ──►  (NaN → 0)
                                      │
                    ┌─────────────────┼──────────────────┐
                    ▼                 ▼                   ▼
             StandardScaler     Données brutes    Fenêtre glissante
                (SVM)            (XGB, RF)        6 sem. (LSTM)
                    │                 │                   │
                    └─────────────────┼───────────────────┘
                                      ▼
                               Inférence modèles
                                      │
                               API Flask JSON (JWT)
```

---

##  Fonctionnalités

### Portail Étudiant
-  **Tableau de bord d'engagement** — jauge colorée du score hebdomadaire
-  **Visualisation des métriques** — temps passé, clics ressources, vidéos vues
-  **Inscription sécurisée** — vérification email institutionnel `@uca.ac.ma`
-  **Console RGPD** — gestion des consentements (analytique, personnalisation, partage)
-  **Droit à l'oubli** — effacement transactionnel des données personnelles

### Portail Professeur
-  **Vue cohorte anonymisée** — identifiants `ANO-XXXXXXXX` uniquement
-  **Moteur IA tri-axe** — classification, projection temporelle, détection d'anomalies
-  **Indicateurs visuels** — pastilles rouge/orange/vert par niveau de risque
-  **Messagerie asynchrone sécurisée** — communication anonyme étudiant↔professeur
-  **Configuration des seuils** — personnalisation des seuils `threshold_engage` et `threshold_risk`

### Intelligence Artificielle
-  **Axe 1** — Classification comparative XGBoost / Random Forest / SVM
-  **Axe 2** — Prédiction temporelle LSTM sur 3 semaines (S+1, S+2, S+3)
-  **Axe 3** — Détection d'anomalies comportementales par Isolation Forest

---

## 🛠 Stack Technologique

| Couche | Technologie | Version |
|--------|-------------|---------|
| **Backend** | Flask (Python) | 3.x |
| **Frontend** | React + Vite | 18.x |
| **Base de données** | PostgreSQL | 16 Alpine |
| **ORM / Driver** | SQLAlchemy + psycopg2 | — |
| **ML — Classification** | XGBoost, scikit-learn (RF, SVM) | — |
| **ML — Temporel** | Keras / TensorFlow (LSTM) | 2.x |
| **ML — Anomalies** | scikit-learn (Isolation Forest) | — |
| **Authentification** | JWT (JSON Web Token) | — |
| **Conteneurisation** | Docker Compose | — |
| **Rate Limiting** | Flask-Limiter | — |
| **Email** | SMTP (mail.py) | — |

---

## Structure du Projet

```
najah_v5/
├── docker-compose.yml        # Orchestration PostgreSQL + Backend
├── Dockerfile                # Image Python du backend
├── .env                      # Variables d'environnement (JWT, SMTP...)
├── .env.example              # Modèle de configuration
│
├── backend/
│   ├── app.py                # API Flask principale (routes, auth, JWT)
│   ├── config.py             # Configuration centralisée (cfg)
│   ├── db.py                 # Pool de connexions PostgreSQL (psycopg2)
│   ├── ml_engine.py          # Moteur d'inférence ML (3 axes)
│   ├── train_models.py       # Entraînement RF / XGBoost / SVM / LSTM
│   ├── privacy.py            # Anonymisation RGPD (make_anonymous_id)
│   ├── alerts_service.py     # Génération et gestion des alertes
│   ├── init_db.py            # Création du schéma PostgreSQL
│   ├── seed_db.py            # Données de démonstration
│   ├── mail.py               # Envoi d'emails (confirmation, reset)
│   └── requirements.txt      # Dépendances Python
│
├── frontend/
│   ├── index.html            # Point d'entrée HTML
│   └── dist/                 # Build Vite (déployé par Flask)
│       ├── index.html
│       └── assets/
│
├── data/                     # Datasets ML (OULAD, Dropout, synthétiques)
└── models/                   # Modèles entraînés (.pkl, .keras)
```

---

## Prérequis

- **Docker** ≥ 24.x et **Docker Compose** ≥ 2.x
- **Python** ≥ 3.9 (si exécution hors Docker)
- **Node.js** ≥ 18.x (si rebuild du frontend)
- Accès SMTP pour l'envoi d'emails de confirmation

---

## Installation & Déploiement

### 1. Cloner le dépôt

```bash
git clone https://github.com/votre-org/najah-ai.git
cd najah-ai
```

### 2. Configurer les variables d'environnement

```bash
cp .env.example .env
# Éditer .env avec vos valeurs
```

### 3. Lancer avec Docker Compose

```bash
docker compose up --build -d
```

Le backend démarre automatiquement **après** que PostgreSQL soit healthy (health check intégré).

### 4. Initialiser la base de données

```bash
docker compose exec najah_backend python init_db.py
```

### 5. (Optionnel) Charger les données de démonstration

```bash
docker compose exec najah_backend python seed_db.py
```

### 6. Entraîner les modèles ML

```bash
docker compose exec najah_backend python train_models.py
```

### 7. Accéder à la plateforme

| Service | URL |
|---------|-----|
| Application web | `http://localhost:5000` |
| API REST | `http://localhost:5000/api` |
| PostgreSQL | `localhost:5432` |

---

## Configuration

### Fichier `.env`

```env
# Base de données
POSTGRES_DB=najah_ai
POSTGRES_USER=najah_user
POSTGRES_PASSWORD=votre_mot_de_passe_sécurisé
DATABASE_URL=postgresql://najah_user:password@najah_postgres:5432/najah_ai

# JWT
JWT_SECRET_KEY=votre_clé_secrète_jwt_longue_et_aléatoire
JWT_EXPIRY_HOURS=24

# SMTP (email de confirmation)
SMTP_HOST=smtp.votre-domaine.ma
SMTP_PORT=587
SMTP_USER=noreply@uca.ac.ma
SMTP_PASSWORD=votre_mot_de_passe_smtp

# Domaine autorisé pour l'inscription
ALLOWED_EMAIL_DOMAIN=@uca.ac.ma

# Seuils ML par défaut (configurables via interface)
DEFAULT_THRESHOLD_ENGAGE=68
DEFAULT_THRESHOLD_RISK=38

# Isolation Forest
IF_CONTAMINATION=0.07
```

### Seuils d'engagement

| Classe | Seuil par défaut | Percentile OULAD |
|--------|-----------------|-----------------|
| **Engagé** | score ≥ 68 | ≥ 65e percentile |
| **Modéré** | 38 ≤ score < 68 | 30e–65e percentile |
| **À risque** | score < 38 | < 30e percentile |

> Les seuils sont entièrement reconfigurables par le corps professoral via l'interface de gestion.

---

## Modèles d'Intelligence Artificielle

### Axe 1 — Classification comparative

| Modèle | Hyperparamètres clés | Accuracy | Rappel (À risque) |
|--------|---------------------|----------|-------------------|
| **XGBoost** *(production)* | `n_estimators=200`, `max_depth=6`, `lr=0.1` | 87,8% | **93%** |
| Random Forest | `n_estimators=200`, `max_depth=12` | 89,2% | 92% |
| SVM RBF | `C=10`, `gamma=scale` | 89,2% | 91% |

> **XGBoost est retenu en production** pour son rappel maximal sur la classe critique « À risque » (minimisation des faux négatifs).

### Axe 2 — Prédiction temporelle LSTM

```
Architecture :
  LSTM(64 unités, return_sequences=True)
    → Dropout(0.20)
  LSTM(32 unités, return_sequences=False)
    → Dropout(0.20)
  Dense(16, ReLU)
  Dense(1, Sigmoid)

Entrée   : fenêtre glissante de 6 semaines × 6 variables
Sortie   : score prédit sur [0, 1] (dénormalisé vers [0, 100])
Optimizer: Adam (lr=0.001), MSE
Résultats: Loss=0.0048, MAE normalisée=0.0551
Fallback : régression linéaire si historique < 3 semaines
```

### Axe 3 — Isolation Forest

| Hyperparamètre | Valeur | Justification |
|----------------|--------|---------------|
| `n_estimators` | 200 | Stabilisation du score d'anomalie |
| `max_samples` | auto | min(256, n) |
| `contamination` | 0.07 | Référence taux atypique OULAD (6,8%) |
| `random_state` | 42 | Reproductibilité |

**Scénarios détectés :**
- Chute brutale du score d'engagement (> 40 pts en 1 semaine)
- Absence totale de connexion sur 2–3 semaines consécutives
- Soumissions massives concentrées en fin de semaine (*cramming*)
- Score quiz nul avec maintien de connexions élevées

### Entraînement des modèles

```bash
# Entraînement complet (RF, XGBoost, SVM, LSTM, Isolation Forest)
python backend/train_models.py

# Les modèles sont sauvegardés dans models/
# Format : .pkl (scikit-learn), .keras (LSTM)
```

---

## API REST — Endpoints

### Authentification

| Méthode | Endpoint | Description | Auth |
|---------|----------|-------------|------|
| `POST` | `/api/auth/register` | Inscription étudiant | — |
| `GET` | `/api/auth/confirm/<token>` | Confirmation email | — |
| `POST` | `/api/auth/login` | Connexion (retourne JWT) | — |
| `POST` | `/api/auth/logout` | Déconnexion | JWT |

### Étudiant

| Méthode | Endpoint | Description | Auth |
|---------|----------|-------------|------|
| `GET` | `/api/student/dashboard` | Score et métriques hebdomadaires | JWT (étudiant) |
| `GET` | `/api/student/history` | Historique d'engagement | JWT (étudiant) |
| `GET` | `/api/student/consents` | Lire les consentements | JWT (étudiant) |
| `PUT` | `/api/student/consents` | Mettre à jour les consentements | JWT (étudiant) |
| `DELETE` | `/api/student/forget-me` | Droit à l'oubli | JWT (étudiant) |

### Professeur

| Méthode | Endpoint | Description | Auth |
|---------|----------|-------------|------|
| `GET` | `/api/prof/cohort` | Vue cohorte anonymisée | JWT (professeur) |
| `GET` | `/api/prof/student/<anon_id>` | Profil anonyme étudiant | JWT (professeur) |
| `POST` | `/api/predict/<anon_id>` | Lancer inférence IA complète | JWT (professeur) |
| `GET` | `/api/predict/trajectory/<anon_id>` | Projection LSTM 3 semaines | JWT (professeur) |
| `GET` | `/api/prof/alerts` | Liste des alertes actives | JWT (professeur) |
| `PUT` | `/api/prof/thresholds` | Configurer les seuils | JWT (professeur) |

### Messagerie

| Méthode | Endpoint | Description | Auth |
|---------|----------|-------------|------|
| `POST` | `/api/chat/open/<anon_id>` | Ouvrir une salle de chat | JWT (professeur) |
| `GET` | `/api/chat/messages/<room_id>` | Lire les messages | JWT |
| `POST` | `/api/chat/send/<room_id>` | Envoyer un message | JWT |

### Exemple de réponse — Inférence IA

```json
{
  "anon_id": "ANO-3a7f2b1c",
  "label": "À risque",
  "score": 31.4,
  "probabilities": {
    "xgboost": {"À risque": 0.93, "Modéré": 0.07, "Engagé": 0.00},
    "random_forest": {"À risque": 0.88, "Modéré": 0.10, "Engagé": 0.02},
    "svm": {"À risque": 0.85, "Modéré": 0.13, "Engagé": 0.02}
  },
  "forecast": {
    "S+1": 28.1,
    "S+2": 24.7,
    "S+3": 21.3,
    "trend": "declining"
  },
  "anomaly": true,
  "anomaly_score": -0.42,
  "inference_ms": 187
}
```

---

## Module RGPD

### Anonymisation

```python
# privacy.py — make_anonymous_id()
# Hash djb2 déterministe → identifiant hexadécimal 8 caractères
# Exemple : user_id "uuid-1234..." → "ANO-3a7f2b1c"

def make_anonymous_id(user_id: str) -> str:
    h = 5381
    for c in str(user_id):
        h = ((h << 5) + h) + ord(c)
    return f"ANO-{(h & 0xFFFFFFFF):08x}"
```

### Schéma des consentements

```sql
-- Table consents
student_id       TEXT FK     -- référence étudiant
analytique       BOOLEAN     -- analyse logs statistiques
personnalisation BOOLEAN     -- personnalisation IA du parcours
partage          BOOLEAN     -- partage anonymisé des résultats
updated_at       TIMESTAMPTZ -- horodatage dernière modification
```

### Droit à l'oubli (Art. 17 RGPD)

La procédure d'effacement suit une transaction `BEGIN/COMMIT` stricte :

1. **Purge** des données nominatives (nom, prénom, email) des tables actives
2. **Cascade** automatique sur les tables dépendantes (`ON DELETE CASCADE`)
3. **Archivage** des métriques anonymisées dans `archived_users`
4. **Déconnexion** immédiate de la session utilisateur

### Conformité testée

| Article RGPD | Test | Résultat |
|-------------|------|----------|
| Art. 5 — Minimisation | Non-réidentification des payloads JSON | ✅ Validé |
| Art. 7 — Consentement | Révocation dynamique avec exclusion ML | ✅ Validé |
| Art. 17 — Droit à l'oubli | Transaction `BEGIN/COMMIT` complète | ✅ Validé |
| Art. 25 — Privacy by Design | Anonymisation systématique côté backend | ✅ Validé |
| Art. 30 — Accountability | `audit_log` exhaustif avec IP + timestamp | ✅ Validé |

---

## 🛡 Sécurité

### Tests de pénétration réalisés

| Vecteur d'attaque | Mécanisme de protection | Code HTTP | Résultat |
|-------------------|------------------------|-----------|----------|
| Injection SQL | Requêtes paramétrées `psycopg2` | 401 | ✅ Bloqué |
| Brute force | `Flask-Limiter` (5 req/h par IP) | 429 | ✅ Bloqué |
| XSS | `HttpOnly` + `SameSite=Lax` | — | ✅ Protégé |
| CSRF | `SameSite=Lax` + JWT Bearer | 401 | ✅ Protégé |
| Réidentification | Hash djb2 déterministe | — | ✅ Bloqué |
| Accès non autorisé | `require_auth(role)` RBAC | 403 | ✅ Bloqué |
| Fuite données nominatives | `anonymize_student_row()` backend | — | ✅ Bloqué |
| Inscriptions automatisées | Validation domaine `@uca.ac.ma` + JWT email | — | ✅ Bloqué |

### Configuration des cookies

```python
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE   = True   # HTTPS en production
```

### Contrôle d'accès (RBAC)

```python
# Décorateur appliqué sur chaque route sensible
@require_auth(role="professeur")
def get_cohort():
    ...
```

Rôles disponibles : `etudiant`, `professeur`, `admin`

---

## Tests

### Tests de sécurité

```bash
# Test injection SQL manuel
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin'\'' OR '\''1'\''='\''1", "password": "test"}'
# Attendu : HTTP 401 "Identifiants invalides"

# Test rate limiting (brute force)
for i in {1..6}; do
  curl -X POST http://localhost:5000/api/auth/login \
    -d '{"email":"test@uca.ac.ma","password":"wrong"}'
done
# Attendu : HTTP 429 à la 6e tentative
```

### Tests RGPD

```bash
# Vérifier qu'aucune donnée nominative ne transite vers le professeur
curl -H "Authorization: Bearer <JWT_PROF>" \
  http://localhost:5000/api/prof/cohort | \
  python -c "import sys,json; data=json.load(sys.stdin); \
  assert all('nom' not in s and 'email' not in s for s in data['students']); \
  print(' Anonymisation OK')"
```

### Ré-entraînement des modèles

```bash
# Déclenche l'extraction depuis PostgreSQL + ré-entraînement complet
docker compose exec najah_backend python train_models.py

# Vérifier les modèles générés
ls -lh models/
# rf_classifier.pkl, xgb_classifier.pkl, svm_classifier.pkl
# lstm_model.keras, isolation_forest.pkl
```

---

##  Données & Datasets

### Sources utilisées

| Dataset | Source | Étudiants | Usage |
|---------|--------|-----------|-------|
| **OULAD** | Open University (UK) | 32 000+ | Entraînement principal |
| **Dropout Dataset** | Université portugaise | ~4 400 | Entraînement complémentaire |
| **Synthétique** | Générateur interne | Variable | Fallback + tests |

### Variables du vecteur de caractéristiques

| Variable | Description | Type |
|----------|-------------|------|
| `time_spent_min` | Temps total sur la plateforme (min) | Réel |
| `interactions` | Interactions avec les ressources | Entier |
| `quiz_score` | Score moyen aux évaluations (0–100) | Réel |
| `submissions` | Soumissions d'exercices | Entier |
| `logins` | Connexions à la plateforme | Entier |
| `forum_posts` | Publications sur les forums | Entier |
| `video_views` | Vidéos pédagogiques consultées | Entier |
| `resource_clicks` | Clics sur les ressources | Entier |
| `week` | Numéro de la semaine académique | Entier |

---

##  Auteurs

| Nom | Rôle |
|-----|------|
| **EZBIRI Amira** | Développement & Intégration |
| **SAS Houda** | Développement & Intégration |

*ENSA Marrakech — Université Cadi Ayyad*
*Filière : Génie Cyber-Défense et Systèmes de Télécommunications Embarqués (GCDSTE)*
*Promotion 2026*

---

##  Encadrants

- **Professeur A. Latif** — ENSA Marrakech
- **Professeur A. Ouqour** — HEEC Marrakech

---

##  Références

1. Kuzilek et al. (2017) — *Open University Learning Analytics Dataset* — [DOI](https://doi.org/10.1038/sdata.2017.171)
2. Realinho et al. (2022) — *Predicting Student Dropout and Academic Success* — [DOI](https://doi.org/10.3390/data7110146)
3. Chen & Guestrin (2016) — *XGBoost: A Scalable Tree Boosting System* — [DOI](https://doi.org/10.1145/2939672.2939785)
4. Breiman (2001) — *Random Forests* — [DOI](https://doi.org/10.1023/A:1010933404324)
5. Liu et al. (2008) — *Isolation Forest* — [DOI](https://doi.org/10.1109/ICDM.2008.17)
6. Hochreiter & Schmidhuber (1997) — *Long Short-Term Memory* — [DOI](https://doi.org/10.1162/neco.1997.9.8.1735)
7. Règlement (UE) 2016/679 — *RGPD* — [EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
8. Lundberg & Lee (2017) — *SHAP: A Unified Approach to Interpreting Model Predictions* — [arXiv](https://arxiv.org/abs/1705.07874)

---

##  Licence

Ce projet est développé dans le cadre académique de l'ENSA Marrakech.
Tous droits réservés — EZBIRI Amira & SAS Houda — 2026.

---

<div align="center">

*NAJAH-AI — Année Universitaire 2025–2026*
*ENSA Marrakech — Université Cadi Ayyad*

</div>

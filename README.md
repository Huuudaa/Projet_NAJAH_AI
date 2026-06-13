# NAJAH-AI v5 — Plateforme de Detection du Decrochage Etudiant

Plateforme pedagogique intelligente basee sur l'analyse de l'engagement etudiant.

---

## Architecture

- **Backend** : Flask (Python) + PostgreSQL
- **Frontend** : React.js + Vite
- **ML** : Axe 1 (Random Forest, XGBoost, SVM) + Axe 2 (LSTM)
- **Infrastructure** : Docker Compose

---

## Installation rapide

### Prerequis
- Python 3.11+
- Node.js 18+
- PostgreSQL 14+ (ou Docker)

### 1. Configurer les variables d'environnement
```bash
cp .env.example .env
# Editer .env avec vos parametres PostgreSQL et SMTP
```

### 2. Backend
```bash
cd backend
pip install -r requirements.txt

# Initialiser la base de donnees
python init_db.py

# Inserer les donnees de demonstration
python seed_db.py

# Entrainer les modeles ML (prend 5-15 min)
python train_models.py

# Demarrer le serveur Flask
python app.py
```
Backend disponible sur : http://localhost:5000

### 3. Frontend (React)
```bash
cd frontend
npm install
npm run dev
```
Frontend disponible sur : http://localhost:3000

---

## Comptes de demonstration

| Role        | Email                          | Mot de passe |
|-------------|--------------------------------|--------------|
| Professeur  | zineb.achbarou@uca.ma          | prof12025    |
| Professeur  | fatima.berrada@uca.ma          | prof22025    |
| Professeur  | nadia.senhaji@uca.ma           | prof32025    |
| Etudiant    | karim.ouali1@etu.uca.ma        | stu12025     |
| Etudiant    | amine.mekouar2@etu.uca.ma      | stu22025     |

---

## Modeles ML

### Axe 1 - Detection (Etude comparative)
| Modele       | Usage                        |
|--------------|------------------------------|
| Random Forest| Classification + regression  |
| XGBoost      | Haute performance            |
| SVM          | Kernel RBF                   |

### Axe 2 - Prediction temporelle
| Modele            | Usage                            |
|-------------------|----------------------------------|
| LSTM              | Prediction trajectoire 3 semaines|
| Regression lineaire| Reference tendance              |

---

## Fonctionnalites

- Inscription avec confirmation par email
- Alertes de decrochage par email (seuils configurables par prof/matiere)
- Archivage au lieu de suppression definitive (ethique RGPD)
- Comparaison de 3 modeles de detection avec metriques completes
- Prediction temporelle LSTM + regression lineaire
- Journal d'audit complet (DevSecOps)
- Gestion des consentements RGPD

---

## Configuration SMTP (emails)

Dans `.env` :
```
# Mailtrap (test)
SMTP_HOST=sandbox.smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=votre_user_mailtrap
SMTP_PASS=votre_pass_mailtrap

# Ou Gmail
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=votre@gmail.com
SMTP_PASS=votre_app_password
```

---

## Docker

```bash
docker-compose up -d
```

---

Unite AI2S - ENSA Marrakech - UCA - 2025

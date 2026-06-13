"""
NAJAH-AI v5 — Donnees de demonstration PostgreSQL
Lancer APRES init_db.py : python backend/seed_db.py

Cree :
- 3 professeurs + 60 etudiants (avec mots de passe bcrypt)
- 6 cours avec seuils configurables
- 12 semaines d'engagement par etudiant
- Alertes automatiques pour les scores faibles
- Consentements RGPD
- Termes acceptes
"""
import os, sys, random
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bcrypt
from db import qexec, qexec_many, qone, qall, audit

random.seed(42)

def hp(password: str) -> str:
    """Hache un mot de passe avec bcrypt."""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def seed():
    print("Insertion des donnees de demonstration...")

    # ── Professeurs ───────────────────────────────────────────
    profs_data = [
        ("PROF001", "Zineb",  "Achbarou", "zineb.achbarou@uca.ac.ma",  "prof12025", "IA et Data",      "B201"),
        ("PROF002", "Fatima", "Berrada",  "fatima.berrada@uca.ac.ma",  "prof22025", "Informatique",    "B202"),
        ("PROF003", "Nadia",  "Senhaji",  "nadia.senhaji@uca.ac.ma",   "prof32025", "Genie Logiciel",  "B203"),
    ]
    for uid, pr, no, em, pwd, sp, bu in profs_data:
        existing = qone("SELECT user_id FROM users WHERE user_id = %s", (uid,))
        if not existing:
            qexec("""
                INSERT INTO users (
                    user_id, prenom, nom, email, password_hash, role,
                    specialite, bureau, email_confirmed, terms_accepted
                ) VALUES (%s, %s, %s, %s, %s, 'professeur', %s, %s, TRUE, TRUE)
            """, (uid, pr, no, em, hp(pwd), sp, bu))
    print(f"  Professeurs : {len(profs_data)} inseres")

    # ── Cours ────────────────────────────────────────────────
    courses_data = [
        ("CS101", "Introduction a l'Intelligence Artificielle", "PROF001", "IA et Data",     4),
        ("CS102", "Machine Learning et Deep Learning",         "PROF001", "IA et Data",     5),
        ("CS201", "Algorithmique et Structures de Donnees",    "PROF002", "Informatique",   4),
        ("CS202", "Bases de Donnees Avancees",                 "PROF002", "Informatique",   3),
        ("CS301", "Genie Logiciel et Methodes Agiles",         "PROF003", "Genie Logiciel", 4),
        ("CS302", "Architecture et Developpement Web",         "PROF003", "Genie Logiciel", 3),
    ]
    for cid, title, prof_id, filiere, credits in courses_data:
        existing = qone("SELECT course_id FROM courses WHERE course_id = %s", (cid,))
        if not existing:
            qexec("""
                INSERT INTO courses (course_id, title, prof_id, filiere, credits, alert_enabled)
                VALUES (%s, %s, %s, %s, %s, TRUE)
            """, (cid, title, prof_id, filiere, credits))
    print(f"  Cours : {len(courses_data)} inseres")

    # ── Seuils par cours ──────────────────────────────────────
    thresholds_data = [
        ("PROF001", "CS101", 70.0, 40.0, True),
        ("PROF001", "CS102", 65.0, 35.0, True),
        ("PROF002", "CS201", 68.0, 38.0, True),
        ("PROF002", "CS202", 72.0, 42.0, True),
        ("PROF003", "CS301", 65.0, 35.0, True),
        ("PROF003", "CS302", 60.0, 32.0, True),
    ]
    for prof_id, course_id, t_engage, t_risk, email_enabled in thresholds_data:
        existing = qone(
            "SELECT id FROM thresholds WHERE prof_id = %s AND course_id = %s",
            (prof_id, course_id)
        )
        if not existing:
            qexec("""
                INSERT INTO thresholds (prof_id, course_id, threshold_engage, threshold_risk, alert_email_enabled)
                VALUES (%s, %s, %s, %s, %s)
            """, (prof_id, course_id, t_engage, t_risk, email_enabled))
    print(f"  Seuils : {len(thresholds_data)} inseres")

    # ── Etudiants ────────────────────────────────────────────
    fnames  = ["Karim","Amine","Nour","Sara","Youssef","Leila","Omar",
               "Hind","Mehdi","Rania","Tarik","Samira","Adil","Loubna",
               "Hamza","Zineb","Khalid","Imane","Sami","Douae"]
    lnames  = ["Ouali","Mekouar","Benbrahim","Tazi","Idrissi",
               "Hajji","Ziani","Benali","Fassi","Rochdi"]
    filieres= ["IA et Data", "Informatique", "Genie Logiciel"]

    students = []
    for i in range(60):
        fn   = fnames[i % len(fnames)]
        ln   = lnames[i % len(lnames)]
        uid  = f"ETU{i+1:03d}"
        em   = f"{fn.lower()}.{ln.lower()}{i+1}@uca.ac.ma"
        pwd  = f"stu{i+1}2025"
        fil  = filieres[i % 3]
        ann  = random.choice([3, 4, 5])

        existing = qone("SELECT user_id FROM users WHERE user_id = %s", (uid,))
        if not existing:
            qexec("""
                INSERT INTO users (
                    user_id, prenom, nom, email, password_hash, role,
                    filiere, annee, email_confirmed, terms_accepted
                ) VALUES (%s, %s, %s, %s, %s, 'etudiant', %s, %s, TRUE, TRUE)
            """, (uid, fn, ln, em, hp(pwd), fil, ann))
        students.append({"user_id": uid, "prenom": fn, "nom": ln,
                         "email": em, "filiere": fil, "annee": ann})

    print(f"  Etudiants : {len(students)} inseres")

    # ── Engagement (12 semaines) ──────────────────────────────
    eng_rows = []
    for s in students:
        base = random.uniform(28, 88)
        drift = random.uniform(-0.8, 0.5)
        for week in range(1, 13):
            noise  = random.uniform(-10, 10)
            score  = max(0, min(100, base + drift * week + noise))
            ts     = int(random.uniform(10, 200))
            inter  = random.randint(0, 35)
            quiz   = random.uniform(20, 100)
            subs   = random.randint(0, 5)
            logins = random.randint(1, 14)
            forum  = random.randint(0, 8)
            videos = random.randint(0, 15)
            clicks = random.randint(0, 25)
            anom   = score < 22 or (ts < 15 and inter < 2)
            lbl    = "Engage" if score >= 68 else ("Modere" if score >= 38 else "A risque")
            eng_rows.append((
                s["user_id"], week, ts, inter, round(quiz, 1), subs,
                logins, forum, videos, clicks, round(score, 1), lbl, anom
            ))

    for row in eng_rows:
        existing = qone(
            "SELECT id FROM engagement WHERE student_id = %s AND week = %s",
            (row[0], row[1])
        )
        if not existing:
            qexec("""
                INSERT INTO engagement (
                    student_id, week, time_spent_min, interactions, quiz_score,
                    submissions, logins, forum_posts, video_views, resource_clicks,
                    engagement_score, engagement_label, anomaly
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """, row)

    print(f"  Engagement : {len(eng_rows)} lignes inserees")

    # ── Alertes ───────────────────────────────────────────────
    alerts_count = 0
    course_filiere_map = {cd[0]: (cd[3], cd[1]) for cd in courses_data}

    for row in eng_rows:
        sid, week = row[0], row[1]
        score     = row[10]
        lbl       = row[11]

        if lbl == "A risque":
            sev = "critique" if score < 25 else "elevee"
            msg = "Score critique — intervention urgente" if score < 25 else "Engagement faible — suivi conseille"
            s_data = next((s for s in students if s["user_id"] == sid), None)
            if not s_data:
                continue

            course = next(
                ((cid, title) for cid, title, _, fil, _ in courses_data if fil == s_data["filiere"]),
                None
            )
            if not course:
                continue

            existing = qone(
                "SELECT alert_id FROM alerts WHERE student_id = %s AND week = %s AND course_id = %s",
                (sid, week, course[0])
            )
            if not existing:
                resolved = random.choice([False, False, True])
                res_at   = (datetime(2025, 9, 1, tzinfo=timezone.utc) + timedelta(weeks=week + 1)) if resolved else None
                qexec("""
                    INSERT INTO alerts (
                        student_id, course_id, week, score, severity, message,
                        resolved, resolved_at, resolved_by, email_sent
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE)
                """, (
                    sid, course[0], week, score, sev, msg,
                    resolved, res_at,
                    "zineb.achbarou@uca.ac.ma" if resolved else None
                ))
                alerts_count += 1

    print(f"  Alertes : {alerts_count} inserees")

    consent_types = ["analytique", "personalisation", "partage"]
    consent_count = 0
    base_date = datetime(2025, 9, 1, tzinfo=timezone.utc)

    for s in students:
        for ct in consent_types:
            existing = qone(
                "SELECT id FROM consents WHERE student_id = %s AND consent_type = %s",
                (s["user_id"], ct)
            )
            if existing:
                continue
            given    = random.random() > 0.12
            given_at = base_date + timedelta(days=random.randint(0, 30))
            withdrawn= (base_date + timedelta(days=random.randint(31, 60))) if not given else None
            qexec("""
                INSERT INTO consents (student_id, consent_type, given, given_at, withdrawn_at)
                VALUES (%s, %s, %s, %s, %s)
            """, (s["user_id"], ct, given, given_at, withdrawn))
            consent_count += 1

    print(f"  Consentements : {consent_count} inseres")

    # ── Audit initial ─────────────────────────────────────────
    audit("system", "SEED", "database", "success", {"students": len(students), "profs": 3})

    print("\nDonnees de demonstration inserees avec succes.")
    print("\nComptes de demonstration :")
    for uid, pr, no, em, pwd, sp, bu in profs_data:
        print(f"  Professeur : {em} / {pwd}")
    print(f"  Etudiant   : karim.ouali1@uca.ac.ma / stu12025")
    print(f"  Etudiant   : amine.mekouar2@uca.ac.ma / stu22025")


if __name__ == "__main__":
    seed()

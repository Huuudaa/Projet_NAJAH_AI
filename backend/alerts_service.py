"""
NAJAH-AI v5 — Service d'alertes automatiques
Genere les alertes de decrochage et envoie les emails aux professeurs.
Les seuils sont configures par professeur et par matiere dans la table `thresholds`.
"""
import logging
from datetime import datetime
from db import qall, qone, qexec, audit
import mail as mailer

logger = logging.getLogger(__name__)


def get_effective_threshold(prof_id: str, course_id: str) -> dict:
    """
    Retourne le seuil effectif pour un prof et une matiere.
    Priorite : seuil specifique (prof+matiere) > seuil du prof > seuil par defaut.
    """
    # Seuil specifique prof + matiere
    row = qone(
        "SELECT * FROM thresholds WHERE prof_id = %s AND course_id = %s",
        (prof_id, course_id)
    )
    if row:
        return row

    # Seuil global du prof (sans matiere specifique)
    row = qone(
        "SELECT * FROM thresholds WHERE prof_id = %s AND course_id IS NULL",
        (prof_id,)
    )
    if row:
        return row

    # Seuil par defaut systeme
    return {
        "threshold_engage": 68.0,
        "threshold_risk": 38.0,
        "alert_email_enabled": True
    }


def evaluate_severity(score: float, threshold_engage: float, threshold_risk: float) -> str | None:
    """
    Determine la severite de l'alerte selon le score et les seuils.
    Retourne None si aucune alerte necessaire.
    """
    if score < threshold_risk * 0.65:  # < 65% du seuil risque = critique
        return "critique"
    elif score < threshold_risk:
        return "elevee"
    elif score < threshold_engage * 0.75:  # zone moderee
        return "normale"
    return None


def run_alert_scan(week: int = None, triggered_by: str = "system") -> dict:
    """
    Analyse tous les etudiants de la derniere semaine et genere les alertes.
    Envoie les emails aux professeurs si les seuils sont depasses.
    Returns: dict avec statistiques du scan.
    """
    # Semaine a analyser
    if week is None:
        row = qone("SELECT MAX(week) as w FROM engagement")
        week = row["w"] if row and row["w"] else 1

    # Tous les etudiants avec leur score de la semaine
    students = qall("""
        SELECT
            u.user_id, u.prenom, u.nom, u.email, u.filiere,
            e.engagement_score as score, e.week,
            e.anomaly
        FROM users u
        JOIN engagement e ON e.student_id = u.user_id AND e.week = %s
        WHERE u.role = 'etudiant' AND u.is_archived = FALSE
    """, (week,))

    if not students:
        return {"week": week, "scanned": 0, "alerts_created": 0, "emails_sent": 0}

    # Tous les professeurs avec leurs cours et seuils
    profs = qall("""
        SELECT u.user_id as prof_id, u.prenom, u.nom, u.email,
               c.course_id, c.title as course_title, c.filiere,
               c.alert_enabled
        FROM users u
        JOIN courses c ON c.prof_id = u.user_id
        WHERE u.role = 'professeur' AND u.is_archived = FALSE AND c.alert_enabled = TRUE
    """)

    alerts_created = 0
    emails_sent = 0

    for prof in profs:
        prof_id     = prof["prof_id"]
        course_id   = prof["course_id"]
        course_title= prof["course_title"]
        filiere     = prof["filiere"]

        thresholds = get_effective_threshold(prof_id, course_id)
        t_engage   = float(thresholds["threshold_engage"])
        t_risk     = float(thresholds["threshold_risk"])
        email_enabled = bool(thresholds.get("alert_email_enabled", True))

        # Etudiants de la filiere du cours
        relevant = [s for s in students if s["filiere"] == filiere]

        for student in relevant:
            score = float(student["score"] or 0)
            severity = evaluate_severity(score, t_engage, t_risk)
            if severity is None:
                continue

            # Verifier si une alerte similaire existe deja cette semaine
            existing = qone("""
                SELECT alert_id, email_sent FROM alerts
                WHERE student_id = %s AND course_id = %s AND week = %s
                AND resolved = FALSE
            """, (student["user_id"], course_id, week))

            if existing:
                # Alerte deja existante — renvoyer l'email si pas encore envoye
                if email_enabled and not existing["email_sent"]:
                    sent = mailer.send_dropout_alert_email(
                        prof_email=prof["email"],
                        prof_prenom=prof["prenom"],
                        student_id=student["user_id"],
                        student_prenom=student["prenom"],
                        student_nom=student["nom"],
                        student_email=student["email"],
                        course_title=course_title,
                        score=score,
                        threshold=t_risk,
                        severity=severity,
                        week=week
                    )
                    if sent:
                        qexec(
                            "UPDATE alerts SET email_sent = TRUE, email_sent_at = NOW() WHERE alert_id = %s",
                            (existing["alert_id"],)
                        )
                        emails_sent += 1
                continue  # Ne pas dupliquer l'alerte
            # Creer l'alerte
            msg_map = {
                "critique": "Score critique — intervention urgente recommandee",
                "elevee":   "Engagement faible — suivi pedagogique conseille",
                "normale":  "Risque modere detecte — surveillance recommandee",
            }

            alert_id = qexec("""
                INSERT INTO alerts (
                    student_id, course_id, week, score,
                    severity, message, email_sent
                ) VALUES (%s, %s, %s, %s, %s, %s, FALSE)
                RETURNING alert_id
            """, (
                student["user_id"], course_id, week, score,
                severity, msg_map[severity]
            ))

            if alert_id:
                alerts_created += 1
                audit(triggered_by, "ALERT_CREATED", f"alert/{alert_id}", "success", {
                    "student": student["email"], "score": score,
                    "severity": severity, "course": course_title
                })

            # Envoyer l'email si active
            if email_enabled and alert_id:
                sent = mailer.send_dropout_alert_email(
                    prof_email=prof["email"],
                    prof_prenom=prof["prenom"],
                    student_id=student["user_id"],
                    student_prenom=student["prenom"],
                    student_nom=student["nom"],
                    student_email=student["email"],
                    course_title=course_title,
                    score=score,
                    threshold=t_risk,
                    severity=severity,
                    week=week
                )
                if sent and alert_id:
                    qexec(
                        "UPDATE alerts SET email_sent = TRUE, email_sent_at = NOW() WHERE alert_id = %s",
                        (alert_id,)
                    )
                    emails_sent += 1

    logger.info(
        "Scan semaine %d : %d etudiants analyses, %d alertes creees, %d emails envoyes",
        week, len(students), alerts_created, emails_sent
    )

    return {
        "week": week,
        "scanned": len(students),
        "alerts_created": alerts_created,
        "emails_sent": emails_sent
    }

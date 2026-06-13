import sys
sys.path.insert(0, 'backend')
from db import qexec, qall, qone

# Verifier les alertes actuelles
count = qone('SELECT COUNT(*) as n FROM alerts')
print(f'Alertes actuelles: {count["n"]}')

# Recuperer les etudiants avec score faible sur la derniere semaine
low = qall("""
    SELECT u.user_id, u.prenom, u.nom, e.week, e.engagement_score, e.engagement_label
    FROM users u
    JOIN engagement e ON e.student_id = u.user_id
    WHERE u.role = 'etudiant' AND u.is_archived = FALSE
    AND e.engagement_score < 55
    AND e.week = (SELECT MAX(week) FROM engagement WHERE student_id = u.user_id)
    ORDER BY e.engagement_score ASC
    LIMIT 25
""")
print(f'Etudiants score < 55: {len(low)}')

# Creer des alertes pour ces etudiants
created = 0
for s in low:
    existing = qone(
        'SELECT alert_id FROM alerts WHERE student_id = %s AND week = %s',
        (s['user_id'], s['week'])
    )
    if not existing:
        score = float(s['engagement_score'])
        if score < 30:
            sev = 'critique'
            msg = 'Score critique — intervention immediate et soutien personnalise requis.'
        elif score < 42:
            sev = 'elevee'
            msg = 'Score faible — suivi pedagogique urgent recommande.'
        else:
            sev = 'normale'
            msg = 'Risque modere detecte — surveillance rapprochee et encouragements.'

        qexec(
            'INSERT INTO alerts (student_id, week, score, severity, message, resolved, email_sent) VALUES (%s, %s, %s, %s, %s, FALSE, FALSE)',
            (s['user_id'], s['week'], round(score, 1), sev, msg)
        )
        created += 1

print(f'Alertes creees: {created}')

total = qone('SELECT COUNT(*) as n FROM alerts')
print(f'Total alertes en base: {total["n"]}')

# Verifier
sample = qall("""
    SELECT a.alert_id, a.score, a.severity, u.prenom, u.nom
    FROM alerts a
    JOIN users u ON u.user_id = a.student_id
    LIMIT 5
""")
for r in sample:
    print(f'  Alerte #{r["alert_id"]}: {r["prenom"]} {r["nom"]} | Score {r["score"]} | Severite: {r["severity"]}')

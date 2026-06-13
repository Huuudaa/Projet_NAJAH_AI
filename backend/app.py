"""
NAJAH-AI v5 — API Flask principale
PostgreSQL · JWT · bcrypt · Email confirmation · Seuils configurables
DevSecOps : audit log, rate limiting, CORS securise
"""
import os
import sys
import json
import secrets
import logging
from datetime import datetime, timedelta, timezone
from functools import wraps

import bcrypt
import jwt as pyjwt
from flask import Flask, jsonify, request, session, send_from_directory, make_response, redirect
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import cfg
from db import qone, qall, qexec, audit, init_pool
import mail as mailer
import alerts_service
import ml_engine as ml
from privacy import make_anonymous_id, anonymize_student_row, anonymize_alert_row

# ── Logging ────────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("najah")

# ── Application Flask ──────────────────────────────────────────────────────────
app = Flask(__name__)
app.secret_key = cfg.SECRET_KEY
app.config["SESSION_COOKIE_SAMESITE"]  = "Lax"
app.config["SESSION_COOKIE_SECURE"]    = not cfg.DEBUG
app.config["SESSION_COOKIE_HTTPONLY"]  = True
app.config["SESSION_COOKIE_NAME"]      = "najah_session"

CORS(app,
     supports_credentials=True,
     origins=[
         "http://localhost:5000", "http://127.0.0.1:5000",
         "http://localhost:3000", "http://127.0.0.1:3000",
         "http://localhost:3001", "http://127.0.0.1:3001",
         "http://localhost:3002", "http://127.0.0.1:3002"
     ])

limiter = Limiter(
    key_func=get_remote_address,
    app=app,
    default_limits=[],
    storage_uri="memory://"
)

FRONTEND_DIR = cfg.FRONTEND_DIR

# ── Initialisation WSGI-safe (gunicorn + flask run) ───────────────────────────
_app_initialized = False

@app.before_request
def _init_once():
    global _app_initialized
    if not _app_initialized:
        _app_initialized = True
        try:
            init_pool()
        except Exception as e:
            logger.warning("Pool DB init: %s", e)
        try:
            ensure_chat_schema()
        except Exception as e:
            logger.warning("Chat schema init: %s", e)
        try:
            ml.load_detection_models()
        except Exception as e:
            logger.warning("ML models preload: %s", e)

# ── Auth helpers ───────────────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def check_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except Exception:
        return False

def generate_token(user: dict) -> str:
    payload = {
        "user_id": user["user_id"],
        "email":   user["email"],
        "role":    user["role"],
        "prenom":  user["prenom"],
        "nom":     user["nom"],
        "exp":     datetime.now(timezone.utc) + timedelta(hours=cfg.JWT_EXPIRY_HOURS)
    }
    return pyjwt.encode(payload, cfg.JWT_SECRET, algorithm=cfg.JWT_ALGORITHM)

def get_current_user():
    """Verifie le token JWT depuis Authorization header ou session Flask."""
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        try:
            payload = pyjwt.decode(
                auth[7:], cfg.JWT_SECRET, algorithms=[cfg.JWT_ALGORITHM]
            )
            return payload
        except pyjwt.ExpiredSignatureError:
            return None
        except Exception:
            return None
    email = session.get("email")
    if email:
        return {
            "email":   email,
            "user_id": session.get("user_id"),
            "role":    session.get("role"),
            "prenom":  session.get("prenom"),
            "nom":     session.get("nom"),
        }
    return None

def require_auth(role=None):
    def decorator(f):
        @wraps(f)
        def wrapped(*args, **kwargs):
            user = get_current_user()
            if not user:
                return jsonify({"error": "Authentification requise"}), 401
            if role and user.get("role") != role:
                return jsonify({"error": "Permissions insuffisantes"}), 403
            session["email"]   = user.get("email")
            session["user_id"] = user.get("user_id")
            session["role"]    = user.get("role")
            session["prenom"]  = user.get("prenom")
            session["nom"]     = user.get("nom")
            return f(*args, **kwargs)
        return wrapped
    return decorator

def get_client_ip():
    return request.headers.get("X-Forwarded-For", request.remote_addr)

# ── Routes statiques (frontend) ───────────────────────────────────────────────

@app.route("/")
def root():
    dist_dir = FRONTEND_DIR / "dist"
    if (dist_dir / "index.html").is_file():
        return send_from_directory(str(dist_dir), "index.html")
    return redirect(cfg.FRONTEND_URL)

@app.route("/confirm_email.html")
@app.route("/confirm-email")
def confirm_email_redirect():
    dist_dir = FRONTEND_DIR / "dist"
    if (dist_dir / "index.html").is_file():
        return send_from_directory(str(dist_dir), "index.html")
    token = request.args.get("token", "")
    return redirect(f"{cfg.FRONTEND_URL}/confirm-email?token={token}")

@app.route("/reset_password.html")
@app.route("/reset-password")
def reset_password_redirect():
    token = request.args.get("token", "")
    return redirect(f"{cfg.FRONTEND_URL}/reset-password?token={token}")

@app.route("/<path:filename>")
def static_files(filename):
    dist_dir = FRONTEND_DIR / "dist"
    if (dist_dir / filename).is_file():
        return send_from_directory(str(dist_dir), filename)
    if (FRONTEND_DIR / filename).is_file():
        return send_from_directory(str(FRONTEND_DIR), filename)
    return redirect(f"{cfg.FRONTEND_URL}/{filename}")

# ── AUTH ───────────────────────────────────────────────────────────────────────

@app.route("/api/auth/register", methods=["POST"])
@limiter.limit("5 per hour")
def register():
    data = request.get_json() or {}
    required = ["email", "password", "prenom", "nom", "role"]
    for field in required:
        if not data.get(field, "").strip():
            return jsonify({"error": f"Champ obligatoire manquant : {field}"}), 400

    email    = data["email"].strip().lower()
    password = data["password"].strip()
    prenom   = data["prenom"].strip()
    nom      = data["nom"].strip()
    role     = data["role"].strip()

    if role not in ("etudiant", "professeur"):
        return jsonify({"error": "Role invalide"}), 400
    if len(password) < 8:
        return jsonify({"error": "Le mot de passe doit contenir au moins 8 caracteres"}), 400

    # Validation du domaine email UCA — uniquement @uca.ac.ma
    import re
    if not re.match(r'^[^\s@]+@uca\.ac\.ma$', email):
        return jsonify({"error": "L'adresse email doit être une adresse UCA : prenom.nom@uca.ac.ma"}), 400

    # Verifier si email deja utilise
    existing = qone("SELECT user_id FROM users WHERE email = %s", (email,))
    if existing:
        return jsonify({"error": "Cette adresse email est deja utilisee"}), 409

    # Generer token de confirmation (valide 24h)
    token      = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=24)

    user_id = qexec("""
        INSERT INTO users (
            prenom, nom, email, password_hash, role,
            filiere, annee, specialite, bureau,
            email_confirmed, confirmation_token, token_expires_at,
            terms_accepted
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s,
                  FALSE, %s, %s, FALSE)
        RETURNING user_id
    """, (
        prenom, nom, email, hash_password(password), role,
        data.get("filiere", ""), data.get("annee"),
        data.get("specialite", ""), data.get("bureau", ""),
        token, expires_at
    ))

    audit(email, "REGISTER", "auth", "success", {"role": role, "ip": get_client_ip()})

    # Nouveau compte etudiant : initialiser des statistiques a zero
    if role == "etudiant":
        qexec("""
            INSERT INTO engagement (
                student_id, week, time_spent_min, interactions, quiz_score,
                submissions, logins, forum_posts, video_views, resource_clicks,
                engagement_score, engagement_label, anomaly
            ) VALUES (%s, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'Modere', FALSE)
            ON CONFLICT (student_id, week) DO NOTHING
        """, (user_id,))

    # Envoyer email de confirmation
    mail_sent = mailer.send_confirmation_email(email, prenom, token)

    return jsonify({
        "success":   True,
        "message":   "Compte cree. Verifiez votre email pour confirmer votre inscription.",
        "email_sent": mail_sent,
        "token": token if (not mail_sent or cfg.DEBUG) else None
    }), 201


@app.route("/api/auth/confirm/<token>", methods=["GET"])
def confirm_email(token):
    user = qone("""
        SELECT user_id, prenom, nom, email, role, token_expires_at
        FROM users WHERE confirmation_token = %s
    """, (token,))

    if not user:
        return jsonify({"error": "Token invalide ou deja utilise"}), 400

    expires = user["token_expires_at"]
    if isinstance(expires, str):
        expires = datetime.fromisoformat(expires)
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)

    if datetime.now(timezone.utc) > expires:
        return jsonify({"error": "Token expire. Demandez un nouvel email de confirmation."}), 400

    qexec("""
        UPDATE users
        SET email_confirmed = TRUE, confirmation_token = NULL, token_expires_at = NULL
        WHERE user_id = %s
    """, (user["user_id"],))

    audit(user["email"], "EMAIL_CONFIRMED", "auth", "success")
    mailer.send_welcome_email(user["email"], user["prenom"], user["role"])

    return jsonify({
        "success": True,
        "message": "Adresse email confirmee. Vous pouvez maintenant vous connecter.",
        "prenom":  user["prenom"],
        "role":    user["role"],
    })


@app.route("/api/auth/resend-confirm", methods=["POST"])
@limiter.limit("3 per hour")
def resend_confirm():
    data  = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    if not email:
        return jsonify({"error": "Email requis"}), 400

    user = qone("SELECT * FROM users WHERE email = %s", (email,))
    if not user:
        # Ne pas reveler si l'email existe ou non
        return jsonify({"success": True, "message": "Si ce compte existe, un email a ete envoye."})

    if user["email_confirmed"]:
        return jsonify({"error": "Ce compte est deja confirme"}), 400

    token      = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=24)
    qexec("""
        UPDATE users SET confirmation_token = %s, token_expires_at = %s WHERE user_id = %s
    """, (token, expires_at, user["user_id"]))

    mailer.send_confirmation_email(email, user["prenom"], token)
    return jsonify({"success": True, "message": "Email de confirmation renvoye."})


@app.route("/api/auth/login", methods=["POST"])
@limiter.limit("10 per minute")
def login():
    data     = request.get_json() or {}
    email    = data.get("email", "").strip().lower()
    password = data.get("password", "").strip()

    if not email or not password:
        return jsonify({"error": "Email et mot de passe requis"}), 400

    user = qone("SELECT * FROM users WHERE email = %s", (email,))

    if not user or not check_password(password, user.get("password_hash", "")):
        audit(email, "LOGIN", "auth", "denied", {"ip": get_client_ip()})
        return jsonify({"error": "Identifiants invalides"}), 401

    if not user["email_confirmed"]:
        return jsonify({
            "error": "Compte non confirme. Verifiez votre email.",
            "needs_confirm": True
        }), 403

    if user["is_archived"]:
        return jsonify({"error": "Ce compte est archive"}), 403

    # Mettre a jour last_login
    qexec("UPDATE users SET last_login_at = NOW() WHERE user_id = %s", (user["user_id"],))

    session["email"]   = email
    session["user_id"] = user["user_id"]
    session["role"]    = user["role"]
    session["prenom"]  = user["prenom"]
    session["nom"]     = user["nom"]

    token = generate_token(user)
    audit(email, "LOGIN", "auth", "success", {"role": user["role"], "ip": get_client_ip()})

    return jsonify({
        "success":       True,
        "token":         token,
        "user_id":       user["user_id"],
        "role":          user["role"],
        "prenom":        user["prenom"],
        "nom":           user["nom"],
        "email":         email,
        "terms_accepted": user["terms_accepted"],
    })


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    audit(session.get("email", "anon"), "LOGOUT", "auth", "success")
    session.clear()
    return jsonify({"success": True})


@app.route("/api/auth/me", methods=["GET"])
def me():
    user = get_current_user()
    if not user:
        return jsonify({"authenticated": False}), 401
    u = qone("SELECT * FROM users WHERE email = %s AND is_archived = FALSE", (user["email"],))
    if not u:
        return jsonify({"authenticated": False}), 401
    return jsonify({
        "authenticated": True,
        "user_id":       u["user_id"],
        "email":         u["email"],
        "role":          u["role"],
        "prenom":        u["prenom"],
        "nom":           u["nom"],
        "filiere":       u.get("filiere", ""),
        "annee":         u.get("annee"),
        "specialite":    u.get("specialite", ""),
        "bureau":        u.get("bureau", ""),
        "terms_accepted":u["terms_accepted"],
    })


@app.route("/api/auth/accept-terms", methods=["POST"])
@require_auth()
def accept_terms():
    user = get_current_user()
    uid  = user.get("user_id")
    if not uid:
        return jsonify({"error": "Utilisateur introuvable"}), 401
    qexec(
        "UPDATE users SET terms_accepted = TRUE, terms_accepted_at = NOW() WHERE user_id = %s",
        (uid,)
    )
    audit(user.get("email"), "TERMS_ACCEPTED", f"user/{uid}", "success")
    return jsonify({"success": True, "terms_accepted": True})

# ── DASHBOARDS ─────────────────────────────────────────────────────────────────

@app.route("/api/dashboard/prof", methods=["GET"])
@require_auth("professeur")
def dashboard_prof():
    row = qone("SELECT MAX(week) as w FROM engagement")
    last_week = row["w"] if row and row["w"] else 1

    stats = qone("""
        SELECT
            COUNT(DISTINCT student_id) as total,
            SUM(CASE WHEN engagement_label='Engage'   THEN 1 ELSE 0 END) as engages,
            SUM(CASE WHEN engagement_label='Modere'   THEN 1 ELSE 0 END) as moderes,
            SUM(CASE WHEN engagement_label='A risque' THEN 1 ELSE 0 END) as a_risque,
            ROUND(AVG(engagement_score)::numeric, 1) as score_moyen,
            SUM(CASE WHEN anomaly THEN 1 ELSE 0 END) as anomalies
        FROM engagement WHERE week = %s
    """, (last_week,))

    alerts = qone("""
        SELECT COUNT(*) as total,
            SUM(CASE WHEN severity='critique' THEN 1 ELSE 0 END) as critiques,
            SUM(CASE WHEN resolved = FALSE THEN 1 ELSE 0 END) as non_resolues,
            SUM(CASE WHEN email_sent = TRUE THEN 1 ELSE 0 END) as emails_envoyes
        FROM alerts
    """)

    eth = qone("SELECT COUNT(*) as total, SUM(CASE WHEN given THEN 1 ELSE 0 END) as actifs FROM consents")

    evo = qall("""
        SELECT week,
            ROUND(AVG(engagement_score)::numeric, 1) as score_moyen,
            SUM(CASE WHEN engagement_label='Engage'   THEN 1 ELSE 0 END) as engages,
            SUM(CASE WHEN engagement_label='Modere'   THEN 1 ELSE 0 END) as moderes,
            SUM(CASE WHEN engagement_label='A risque' THEN 1 ELSE 0 END) as a_risque
        FROM engagement GROUP BY week ORDER BY week
    """)

    audit(session["email"], "READ", "dashboard_prof", "success")
    return jsonify({
        "engagement": {
            "total":       stats["total"] or 0,
            "semaine":     last_week,
            "engages":     stats["engages"] or 0,
            "moderes":     stats["moderes"] or 0,
            "a_risque":    stats["a_risque"] or 0,
            "score_moyen": float(stats["score_moyen"] or 0),
            "anomalies":   stats["anomalies"] or 0,
        },
        "alertes": alerts,
        "ethique": {
            "total":  eth["total"] or 0,
            "actifs": eth["actifs"] or 0,
            "taux":   round((eth["actifs"] or 0) / max(eth["total"] or 1, 1) * 100, 1)
        },
        "evolution": evo,
    })


@app.route("/api/dashboard/etudiant", methods=["GET"])
@require_auth("etudiant")
def dashboard_etudiant():
    sid = session["user_id"]
    # week=0 is a sentinel for new accounts — only count real data (week > 0)
    row = qone("SELECT MAX(week) as w FROM engagement WHERE student_id = %s AND week > 0", (sid,))
    if not row or not row["w"]:
        u = qone("SELECT prenom, nom FROM users WHERE user_id = %s", (sid,))
        audit(session["email"], "READ", "dashboard_etudiant", "success_new")
        return jsonify({
            "is_new":        True,
            "prenom":        u["prenom"] if u else "Etudiant",
            "score_actuel":  0.0,
            "label":         "Modere",
            "week":          0,
            "time_spent":    0.0,
            "interactions":  0,
            "quiz_score":    0.0,
            "submissions":   0,
            "logins":        0,
            "anomaly":       False,
            "evolution":     [],
        })

    lw   = row["w"]
    data = qone("SELECT * FROM engagement WHERE student_id = %s AND week = %s", (sid, lw))
    if not data:
        return jsonify({"error": "Aucune donnee disponible"}), 404

    evo = qall("""
        SELECT week, engagement_score as score, time_spent_min as time,
               interactions, quiz_score, submissions
        FROM engagement WHERE student_id = %s ORDER BY week
    """, (sid,))

    audit(session["email"], "READ", "dashboard_etudiant", "success")
    return jsonify({
        "score_actuel":  float(data["engagement_score"]),
        "label":         data["engagement_label"],
        "week":          lw,
        "time_spent":    data["time_spent_min"],
        "interactions":  data["interactions"],
        "quiz_score":    data["quiz_score"],
        "submissions":   data["submissions"],
        "logins":        data["logins"],
        "anomaly":       bool(data["anomaly"]),
        "evolution":     evo,
    })

# ── ETUDIANTS ─────────────────────────────────────────────────────────────────

@app.route("/api/students", methods=["GET"])
@require_auth("professeur")
def get_students():
    row = qone("SELECT MAX(week) as w FROM engagement")
    lw  = row["w"] if row and row["w"] else 1
    q   = request.args.get("q", "").lower()
    fil = request.args.get("filiere", "")
    lbl = request.args.get("label", "")

    sql = """
        SELECT u.user_id, u.filiere, u.annee,
               COALESCE(e.engagement_score, 0) as score,
               COALESCE(e.engagement_label, 'Non disponible') as label,
               COALESCE(e.anomaly, FALSE) as anomaly,
               COALESCE(e.week, 0) as week,
               (SELECT COUNT(*) FROM consents c
                WHERE c.student_id = u.user_id AND c.given = TRUE) as consent_count
        FROM users u
        LEFT JOIN engagement e ON e.student_id = u.user_id AND e.week = (
            SELECT COALESCE(MAX(week), 0) FROM engagement WHERE student_id = u.user_id
        )
        WHERE u.role = 'etudiant' AND u.is_archived = FALSE
    """
    params = []
    if fil:
        sql += " AND u.filiere = %s"; params.append(fil)
    if lbl:
        sql += " AND COALESCE(e.engagement_label, 'Non disponible') = %s"; params.append(lbl)
    sql += " ORDER BY COALESCE(e.engagement_score, 0) ASC"

    rows = qall(sql, params)
    if q:
        rows = [
            r for r in rows
            if q in (make_anonymous_id(r["user_id"]) + " " + (r.get("filiere") or "")).lower()
        ]
    result = []
    for r in rows:
        r["consent"] = r["consent_count"] > 0
        r["student_id"] = r["user_id"]
        r["anomaly"] = bool(r["anomaly"])
        result.append(anonymize_student_row(r))

    audit(session["email"], "READ", "students_list", "success")
    return jsonify(result)


@app.route("/api/student/<sid>", methods=["GET"])
@require_auth()
def get_student(sid):
    if session.get("role") == "etudiant" and session.get("user_id") != sid:
        return jsonify({"error": "Acces refuse"}), 403

    u = qone("SELECT * FROM users WHERE user_id = %s AND is_archived = FALSE", (sid,))
    if not u:
        return jsonify({"error": "Etudiant introuvable"}), 404

    evo_raw = qall("""
        SELECT week, engagement_score as score, engagement_label as label,
               time_spent_min as time, interactions, quiz_score,
               submissions, logins, anomaly
        FROM engagement WHERE student_id = %s ORDER BY week
    """, (sid,))

    for r in evo_raw:
        r["anomaly"] = bool(r["anomaly"])

    cons = qall("""
        SELECT consent_type, given, given_at, withdrawn_at
        FROM consents WHERE student_id = %s
    """, (sid,))
    consents_dict = {
        r["consent_type"]: {
            "given":        bool(r["given"]),
            "given_at":     str(r["given_at"]) if r["given_at"] else None,
            "withdrawn_at": str(r["withdrawn_at"]) if r["withdrawn_at"] else None,
        }
        for r in cons
    }

    # Recommandations pedagogiques
    last = evo_raw[-1] if evo_raw else {}
    recs = []
    if last:
        score = float(last.get("score") if last.get("score") is not None else 100)
        time_spent = float(last.get("time") if last.get("time") is not None else 60)
        interactions = float(last.get("interactions") if last.get("interactions") is not None else 5)
        quiz_score = float(last.get("quiz_score") if last.get("quiz_score") is not None else 70)
        submissions = float(last.get("submissions") if last.get("submissions") is not None else 1)

        if score < 38:
            recs.append({"niveau": "urgent", "texte": "Organiser un entretien pedagogique individuel."})
            recs.append({"niveau": "urgent", "texte": "Proposer des sessions de tutorat personnalise."})
        if time_spent < 30:
            recs.append({"niveau": "moyen", "texte": "Encourager une connexion reguliere (objectif : 45 min/semaine)."})
        if interactions < 5:
            recs.append({"niveau": "moyen", "texte": "Stimuler la participation via quiz interactifs et forums."})
        if quiz_score < 50:
            recs.append({"niveau": "moyen", "texte": "Proposer des exercices de revision adaptes au niveau."})
        if submissions == 0:
            recs.append({"niveau": "urgent", "texte": "Verifier l'acces aux devoirs — aucun travail remis."})
        if score >= 68 and quiz_score >= 70:
            recs.append({"niveau": "ok", "texte": "Engagement excellent. Proposer des ressources avancees."})
        if not recs:
            recs.append({"niveau": "ok", "texte": "Engagement satisfaisant. Maintenir le rythme actuel."})

    hidden = ["password_hash", "confirmation_token"]
    if session.get("role") == "professeur":
        hidden += ["email", "prenom", "nom"]

    safe_u = {k: v for k, v in u.items() if k not in hidden}
    if session.get("role") == "professeur":
        safe_u["anonymous_id"] = make_anonymous_id(sid)
        safe_u["display_name"] = safe_u["anonymous_id"]

    audit(session["email"], "READ", f"student/{sid}", "success")

    return jsonify({
        **safe_u,
        "score_actuel":   last.get("score") if last else 0,
        "label":          last.get("label") if last else "Non disponible",
        "anomaly":        bool(last.get("anomaly", False)) if last else False,
        "consents":       consents_dict,
        "evolution":      evo_raw,
        "recommandations": recs,
        "is_new":         len(evo_raw) == 0 or (len(evo_raw) == 1 and evo_raw[0].get("week") == 0),
    })

# ── ALERTES ───────────────────────────────────────────────────────────────────

@app.route("/api/alerts", methods=["GET"])
@require_auth("professeur")
def get_alerts():
    sev  = request.args.get("severity", "")
    res  = request.args.get("resolved", "")
    sql  = """
        SELECT a.*,
               COALESCE(
                   c.title,
                   fc.title,
                   a.course_id,
                   'Non specifie'
               ) as course_title,
               cr.room_id as chat_room_id
        FROM alerts a
        LEFT JOIN users u ON u.user_id = a.student_id
        LEFT JOIN courses c ON c.course_id = a.course_id
        LEFT JOIN LATERAL (
            SELECT c2.title
            FROM courses c2
            WHERE c2.filiere = u.filiere
            ORDER BY c2.course_id
            LIMIT 1
        ) fc ON TRUE
        LEFT JOIN chat_rooms cr ON cr.alert_id = a.alert_id
                               AND cr.prof_id = %s
        WHERE 1=1
    """
    params = [session["user_id"]]
    if sev:
        sql += " AND a.severity = %s"; params.append(sev)
    if res != "":
        sql += " AND a.resolved = %s"; params.append(res == "true")
    sql += " ORDER BY a.created_at DESC LIMIT 300"

    rows = qall(sql, params)
    result = []
    for r in rows:
        r["resolved"]   = bool(r["resolved"])
        r["email_sent"] = bool(r["email_sent"])
        r["matiere"]    = r.get("course_title") or "Non specifie"
        result.append(anonymize_alert_row(r))

    audit(session["email"], "READ", "alerts", "success")
    return jsonify(result)


@app.route("/api/alerts/<int:alert_id>/resolve", methods=["POST", "PUT"])
@require_auth("professeur")
def resolve_alert(alert_id):
    qexec("""
        UPDATE alerts
        SET resolved = TRUE, resolved_at = NOW(), resolved_by = %s
        WHERE alert_id = %s
    """, (session["email"], alert_id))
    qexec("""
        UPDATE chat_rooms
        SET status = 'resolved', resolved_at = NOW(), resolved_by = %s
        WHERE alert_id = %s AND prof_id = %s
    """, (session["email"], alert_id, session["user_id"]))
    audit(session["email"], "UPDATE", f"alert/{alert_id}", "resolved")
    return jsonify({"success": True})


@app.route("/api/alerts/scan", methods=["POST"])
@require_auth("professeur")
def scan_alerts():
    """Lance un scan complet des alertes de decrochage."""
    try:
        data   = request.get_json() or {}
        week   = data.get("week")
        result = alerts_service.run_alert_scan(week=week, triggered_by=session["email"])
        audit(session["email"], "ALERT_SCAN", "scan", "success", result)
        return jsonify(result)
    except Exception as e:
        logger.error("Erreur scan alertes: %s", e)
        return jsonify({"error": str(e), "message": str(e)}), 500
# ── SEUILS ────────────────────────────────────────────────────────────────────

@app.route("/api/thresholds", methods=["GET"])
@require_auth("professeur")
def get_thresholds():
    prof_id = session["user_id"]
    rows = qall("""
        SELECT t.*, c.title as course_title, c.filiere
        FROM thresholds t
        LEFT JOIN courses c ON c.course_id = t.course_id
        WHERE t.prof_id = %s
        ORDER BY t.course_id
    """, (prof_id,))
    return jsonify(rows)


@app.route("/api/thresholds", methods=["POST"])
@require_auth("professeur")
def upsert_threshold():
    prof_id = session["user_id"]
    data = request.get_json() or {}
    course_id  = data.get("course_id")
    t_engage   = float(data.get("threshold_engage", 68.0))
    t_risk     = float(data.get("threshold_risk", 38.0))
    email_on   = bool(data.get("alert_email_enabled", True))

    if not (0 <= t_risk < t_engage <= 100):
        return jsonify({"error": "Seuils invalides : 0 <= seuil_risque < seuil_engage <= 100"}), 400

    qexec("""
        INSERT INTO thresholds (prof_id, course_id, threshold_engage, threshold_risk, alert_email_enabled)
        VALUES (%s, %s, %s, %s, %s)
        ON CONFLICT (prof_id, course_id) DO UPDATE
        SET threshold_engage    = EXCLUDED.threshold_engage,
            threshold_risk      = EXCLUDED.threshold_risk,
            alert_email_enabled = EXCLUDED.alert_email_enabled,
            updated_at          = NOW()
    """, (prof_id, course_id, t_engage, t_risk, email_on))

    audit(session["email"], "UPDATE", f"threshold/{prof_id}/{course_id}", "success", {
        "engage": t_engage, "risk": t_risk
    })
    return jsonify({"success": True})


@app.route("/api/thresholds/<int:threshold_id>", methods=["DELETE"])
@require_auth("professeur")
def delete_threshold(threshold_id):
    prof_id = session["user_id"]
    row = qone("SELECT * FROM thresholds WHERE id = %s AND prof_id = %s", (threshold_id, prof_id))
    if not row:
        return jsonify({"error": "Seuil introuvable"}), 404
    qexec("DELETE FROM thresholds WHERE id = %s", (threshold_id,))
    audit(session["email"], "DELETE", f"threshold/{threshold_id}", "success")
    return jsonify({"success": True})

# ── CONSENTEMENTS ─────────────────────────────────────────────────────────────

@app.route("/api/consent/<sid>", methods=["GET"])
@require_auth()
def get_consent(sid):
    if session.get("role") == "etudiant" and session.get("user_id") != sid:
        return jsonify({"error": "Acces refuse"}), 403
    rows = qall("""
        SELECT consent_type, given, given_at, withdrawn_at
        FROM consents WHERE student_id = %s
    """, (sid,))
    result = {
        r["consent_type"]: {
            "given":        bool(r["given"]),
            "given_at":     str(r["given_at"]) if r["given_at"] else None,
            "withdrawn_at": str(r["withdrawn_at"]) if r["withdrawn_at"] else None,
        }
        for r in rows
    }
    return jsonify(result)


@app.route("/api/consent/<sid>", methods=["POST"])
@require_auth()
def update_consent(sid):
    if session.get("role") == "etudiant" and session.get("user_id") != sid:
        return jsonify({"error": "Acces refuse"}), 403
    data  = request.get_json() or {}
    ctype = data.get("type") or data.get("consent_type")
    given = data.get("given") if data.get("given") is not None else data.get("granted")
    if not ctype or given is None:
        return jsonify({"error": "Champs 'type' (ou 'consent_type') et 'given' (ou 'granted') requis"}), 400

    qexec("""
        INSERT INTO consents (student_id, consent_type, given, given_at, withdrawn_at)
        VALUES (%s, %s, %s, %s, %s)
        ON CONFLICT (student_id, consent_type) DO UPDATE
        SET given        = EXCLUDED.given,
            given_at     = EXCLUDED.given_at,
            withdrawn_at = EXCLUDED.withdrawn_at
    """, (
        sid, ctype, bool(given),
        datetime.now(timezone.utc) if given else None,
        None if given else datetime.now(timezone.utc)
    ))
    action = "CONSENT_GIVEN" if given else "CONSENT_WITHDRAWN"
    audit(session["email"], action, f"consent/{sid}/{ctype}", "success")
    return jsonify({"success": True})


@app.route("/api/consents", methods=["GET"])
@require_auth("professeur")
def list_consents():
    rows = qall("""
        SELECT u.user_id as student_id, u.filiere,
               c.consent_type, c.given, c.given_at, c.withdrawn_at
        FROM users u
        LEFT JOIN consents c ON c.student_id = u.user_id
        WHERE u.role = 'etudiant' AND u.is_archived = FALSE
        ORDER BY u.user_id
    """)
    grouped = {}
    for r in rows:
        sid = r["student_id"]
        if sid not in grouped:
            grouped[sid] = {
                "student_id": sid,
                "anonymous_id": make_anonymous_id(sid),
                "display_name": make_anonymous_id(sid),
                "filiere": r.get("filiere"),
                "consents": {}
            }
        if r["consent_type"]:
            grouped[sid]["consents"][r["consent_type"]] = {
                "given":        bool(r["given"]),
                "given_at":     str(r["given_at"]) if r["given_at"] else None,
                "withdrawn_at": str(r["withdrawn_at"]) if r["withdrawn_at"] else None,
            }
    result = list(grouped.values())
    for s in result:
        vals       = list(s["consents"].values())
        s["all_given"] = all(v["given"] for v in vals) if vals else False
        s["any_given"] = any(v["given"] for v in vals) if vals else False
    audit(session["email"], "READ", "consents_list", "success")
    return jsonify(result)

# ── ARCHIVAGE (au lieu de suppression) ───────────────────────────────────────

@app.route("/api/student/<sid>/archive", methods=["POST"])
@require_auth("professeur")
def archive_student(sid):
    """Archive un etudiant (anonymisation RGPD). Pas de suppression definitive."""
    data   = request.get_json() or {}
    reason = data.get("reason", "Demande RGPD Art.17")

    user = qone("SELECT * FROM users WHERE user_id = %s AND role = 'etudiant'", (sid,))
    if not user:
        return jsonify({"error": "Etudiant introuvable"}), 404

    if user["is_archived"]:
        return jsonify({"error": "Etudiant deja archive"}), 400

    # Archiver les donnees dans archived_data (anonymisees)
    anonymized = {
        "original_email": user["email"][:3] + "***@***",
        "prenom":         user["prenom"][0] + "***",
        "nom":            user["nom"][0] + "***",
        "filiere":        user.get("filiere"),
        "role":           user["role"],
        "created_at":     str(user.get("created_at")),
    }
    qexec("""
        INSERT INTO archived_data (original_table, original_id, anonymized_data, reason, archived_by)
        VALUES ('users', %s, %s, %s, %s)
    """, (sid, json.dumps(anonymized), reason, session["email"]))

    # Marquer comme archive et anonymiser les donnees personnelles
    qexec("""
        UPDATE users
        SET is_archived    = TRUE,
            archived_at    = NOW(),
            archived_reason= %s,
            email          = CONCAT('archived_', user_id, '@najah.archive'),
            prenom         = '[Archive]',
            nom            = '[Archive]',
            password_hash  = 'ARCHIVED'
        WHERE user_id = %s
    """, (reason, sid))

    audit(session["email"], "ARCHIVE", f"student/{sid}", "success", {
        "reason": reason, "original_email": user["email"]
    })

    return jsonify({
        "success": True,
        "message": "Etudiant archive avec anonymisation des donnees personnelles (RGPD Art.17).",
    })


@app.route("/api/archives", methods=["GET"])
@require_auth("professeur")
def get_archives():
    rows = qall("""
        SELECT u.user_id, u.filiere, u.archived_at, u.archived_reason,
               ad.anonymized_data, ad.archived_by
        FROM users u
        LEFT JOIN archived_data ad ON ad.original_id = u.user_id AND ad.original_table = 'users'
        WHERE u.is_archived = TRUE
        ORDER BY u.archived_at DESC
    """)
    audit(session["email"], "READ", "archives", "success")
    return jsonify(rows)


@app.route("/api/student/me/erasure-request", methods=["GET"])
@require_auth("etudiant")
def get_student_erasure_request():
    sid = session["user_id"]
    req = qone("""
        SELECT request_id, status, reason, rejection_reason, created_at, updated_at
        FROM erasure_requests
        WHERE student_id = %s
        ORDER BY created_at DESC LIMIT 1
    """, (sid,))
    if not req:
        return jsonify({"has_request": False})
        
    req["has_request"] = True
    req["created_at"] = str(req["created_at"]) if req["created_at"] else None
    req["updated_at"] = str(req["updated_at"]) if req["updated_at"] else None
    return jsonify(req)


@app.route("/api/student/me/request-erasure", methods=["POST"])
@require_auth("etudiant")
def request_erasure():
    sid = session["user_id"]
    data = request.get_json() or {}
    reason = data.get("reason", "").strip()
    
    if not reason:
        return jsonify({"error": "Le motif de la demande est requis"}), 400
        
    # Check if a pending request already exists
    existing = qone("""
        SELECT request_id FROM erasure_requests 
        WHERE student_id = %s AND status = 'pending'
    """, (sid,))
    if existing:
        return jsonify({"error": "Vous avez déjà une demande d'effacement en cours d'examen"}), 400
        
    request_id = qexec("""
        INSERT INTO erasure_requests (student_id, reason, status)
        VALUES (%s, %s, 'pending')
        RETURNING request_id
    """, (sid, reason))
    
    audit(session["email"], "ERASURE_REQUEST", f"erasure_request/{request_id}", "success", {"reason": reason})
    return jsonify({"success": True, "message": "Votre demande d'effacement a été soumise avec succès."})


@app.route("/api/admin/erasure-requests", methods=["GET"])
@require_auth("professeur")
def get_erasure_requests():
    status_filter = request.args.get("status", "pending")
    rows = qall("""
        SELECT r.*, u.filiere
        FROM erasure_requests r
        JOIN users u ON u.user_id = r.student_id
        WHERE r.status = %s OR %s = 'all'
        ORDER BY r.created_at DESC
    """, (status_filter, status_filter))

    result = []
    for r in rows:
        r["created_at"] = str(r["created_at"]) if r["created_at"] else None
        r["updated_at"] = str(r["updated_at"]) if r["updated_at"] else None
        r["anonymous_id"] = make_anonymous_id(r["student_id"])
        r["display_name"] = r["anonymous_id"]
        result.append(r)

    return jsonify(result)


@app.route("/api/admin/erasure-requests/<int:req_id>/approve", methods=["POST"])
@require_auth("professeur")
def approve_erasure_request(req_id):
    req = qone("SELECT * FROM erasure_requests WHERE request_id = %s AND status = 'pending'", (req_id,))
    if not req:
        return jsonify({"error": "Demande d'effacement introuvable ou déjà traitée"}), 404
        
    sid = req["student_id"]
    reason = req["reason"] or "Demande d'effacement approuvée"
    
    # Check if student is already archived
    user = qone("SELECT * FROM users WHERE user_id = %s AND role = 'etudiant'", (sid,))
    if not user:
        return jsonify({"error": "Étudiant introuvable"}), 404
        
    if not user["is_archived"]:
        # Archiver l'etudiant (anonymisation)
        anonymized = {
            "original_email": user["email"][:3] + "***@***",
            "prenom":         user["prenom"][0] + "***",
            "nom":            user["nom"][0] + "***",
            "filiere":        user.get("filiere"),
            "role":           user["role"],
            "created_at":     str(user.get("created_at")),
        }
        qexec("""
            INSERT INTO archived_data (original_table, original_id, anonymized_data, reason, archived_by)
            VALUES ('users', %s, %s, %s, %s)
        """, (sid, json.dumps(anonymized), reason, session["email"]))

        # Marquer comme archive et anonymiser
        qexec("""
            UPDATE users
            SET is_archived    = TRUE,
                archived_at    = NOW(),
                archived_reason= %s,
                email          = CONCAT('archived_', user_id, '@najah.archive'),
                prenom         = '[Archive]',
                nom            = '[Archive]',
                password_hash  = 'ARCHIVED'
            WHERE user_id = %s
        """, (reason, sid))
        
        audit(session["email"], "ARCHIVE", f"student/{sid}", "success", {
            "reason": reason, "original_email": user["email"]
        })
        
    # Update request status
    qexec("""
        UPDATE erasure_requests
        SET status = 'approved', updated_at = NOW()
        WHERE request_id = %s
    """, (req_id,))
    
    audit(session["email"], "ERASURE_APPROVED", f"erasure_request/{req_id}", "success", {"student_id": sid})
    return jsonify({"success": True, "message": "Demande approuvée et étudiant archivé."})


@app.route("/api/admin/erasure-requests/<int:req_id>/reject", methods=["POST"])
@require_auth("professeur")
def reject_erasure_request(req_id):
    req = qone("SELECT * FROM erasure_requests WHERE request_id = %s AND status = 'pending'", (req_id,))
    if not req:
        return jsonify({"error": "Demande d'effacement introuvable ou déjà traitée"}), 404
        
    data = request.get_json() or {}
    rej_reason = data.get("rejection_reason", "").strip()
    if not rej_reason:
        return jsonify({"error": "Le motif de rejet est requis"}), 400
        
    qexec("""
        UPDATE erasure_requests
        SET status = 'rejected', rejection_reason = %s, updated_at = NOW()
        WHERE request_id = %s
    """, (rej_reason, req_id))
    
    audit(session["email"], "ERASURE_REJECTED", f"erasure_request/{req_id}", "success", {
        "student_id": req["student_id"],
        "reason": rej_reason
    })
    return jsonify({"success": True, "message": "Demande rejetée avec succès."})


@app.route("/api/student/<sid>/export", methods=["GET"])
@require_auth()
def export_student_data(sid):
    if session.get("role") == "etudiant" and session.get("user_id") != sid:
        return jsonify({"error": "Acces refuse"}), 403

    user = qone("SELECT * FROM users WHERE user_id = %s", (sid,))
    if not user:
        return jsonify({"error": "Introuvable"}), 404

    eng  = qall("SELECT * FROM engagement WHERE student_id = %s ORDER BY week", (sid,))
    cons = qall("SELECT consent_type, given, given_at, withdrawn_at FROM consents WHERE student_id = %s", (sid,))

    export = {
        "export_date": datetime.now(timezone.utc).isoformat(),
        "rgpd":        "Article 20 - Droit a la portabilite",
        "profile":     {k: v for k, v in user.items()
                        if k not in ["password_hash", "confirmation_token"]},
        "engagement":  eng,
        "consents":    cons,
    }

    audit(session["email"], "EXPORT", f"student/{sid}", "success")
    resp = make_response(json.dumps(export, ensure_ascii=False, indent=2, default=str))
    resp.headers["Content-Type"]        = "application/json"
    resp.headers["Content-Disposition"] = f'attachment; filename="donnees_{sid}.json"'
    return resp

# ── COURS ─────────────────────────────────────────────────────────────────────

@app.route("/api/courses", methods=["GET"])
@require_auth()
def get_courses():
    if session.get("role") == "etudiant":
        u    = qone("SELECT filiere FROM users WHERE user_id = %s", (session["user_id"],))
        rows = qall("SELECT * FROM courses WHERE filiere = %s ORDER BY course_id",
                    (u["filiere"],)) if u else []
    elif session.get("role") == "professeur":
        rows = qall(
            "SELECT * FROM courses WHERE prof_id = %s ORDER BY course_id",
            (session["user_id"],)
        )
    else:
        rows = qall("SELECT * FROM courses ORDER BY course_id")
    return jsonify(rows)

# ── ML ────────────────────────────────────────────────────────────────────────

@app.route("/api/ml/status", methods=["GET"])
@require_auth()
def ml_status():
    status = ml.get_status()
    audit(session["email"], "READ", "ml_status", "success")
    return jsonify(status)


@app.route("/api/ml/predict", methods=["POST"])
@require_auth()
def ml_predict():
    data  = request.get_json() or {}
    model = data.pop("model", "xgb")
    ml.load_detection_models()
    result = ml.predict_detection(data, model=model)
    if "error" in result:
        return jsonify(result), 503
    audit(session["email"], "ML_PREDICT", f"predict/{model}", "success")
    return jsonify(result)


@app.route("/api/ml/compare", methods=["POST"])
@require_auth()
def ml_compare():
    data   = request.get_json() or {}
    ml.load_detection_models()
    result = ml.compare_detection(data)
    if "error" in result:
        return jsonify(result), 503
    audit(session["email"], "ML_COMPARE", "compare_all", "success")
    return jsonify(result)


@app.route("/api/ml/predict/student/<sid>", methods=["GET"])
@require_auth()
def ml_predict_student(sid):
    if session.get("role") == "etudiant" and session.get("user_id") != sid:
        return jsonify({"error": "Acces refuse"}), 403

    model = request.args.get("model", "xgb")
    traj_model = request.args.get("traj_model", "lstm")
    import time

    if model not in ("xgb", "rf", "svm"):
        return jsonify({"error": "Modele de classification invalide"}), 400
    if traj_model not in ("lstm", "linear"):
        return jsonify({"error": "Modele de trajectoire invalide"}), 400

    rows = qall("""
        SELECT * FROM engagement WHERE student_id = %s AND week > 0 ORDER BY week DESC LIMIT 4
    """, (sid,))

    # If no real data (new account), use neutral fallback features
    if not rows:
        features = {f: 0.0 for f in ml.DETECTION_FEATURES}
        features["week"] = 1.0

        ml.load_detection_models()
        result = ml.predict_detection(features, model=model)
        if "error" in result:
            return jsonify(result), 503

        result["student_id"] = sid
        result["features_used"] = features
        result["trajectory"] = {
            "predicted_scores": [0.0, 0.0, 0.0],
            "weeks_ahead": 3,
            "trend": "stable",
            "model": "linear_regression",
            "historical_scores": [0.0],
            "note": "Donnees insuffisantes — nouveau compte"
        }
        audit(session["email"], "ML_PREDICT", f"student/{sid}/new_account", "success")
        return jsonify(result)

    import numpy as np
    features = {
        "time_spent_min":  float(np.mean([r["time_spent_min"] for r in rows if r.get("time_spent_min") is not None] or [0])),
        "interactions":    float(np.mean([r["interactions"] for r in rows if r.get("interactions") is not None] or [0])),
        "quiz_score":      float(np.mean([r["quiz_score"] for r in rows if r.get("quiz_score") is not None] or [0])),
        "submissions":     float(np.mean([r["submissions"] for r in rows if r.get("submissions") is not None] or [0])),
        "logins":          float(np.mean([r["logins"] for r in rows if r.get("logins") is not None] or [0])),
        "forum_posts":     float(np.mean([r.get("forum_posts") for r in rows if r.get("forum_posts") is not None] or [0])),
        "video_views":     float(np.mean([r.get("video_views") for r in rows if r.get("video_views") is not None] or [0])),
        "resource_clicks": float(np.mean([r.get("resource_clicks") for r in rows if r.get("resource_clicks") is not None] or [0])),
        "week":            float(rows[0]["week"]),
    }

    ml.load_detection_models()
    result = ml.predict_detection(features, model=model)
    if "error" in result:
        return jsonify(result), 503

    result["student_id"]    = sid
    result["features_used"] = features

    # Sequence pour trajectoire
    seq = [{"engagement_score": r["engagement_score"],
            "time_spent_min":   r["time_spent_min"],
            "interactions":     r["interactions"],
            "quiz_score":       r["quiz_score"],
            "submissions":      r["submissions"],
            "logins":           r["logins"]}
           for r in reversed(rows)]

    # Prediction de trajectoire
    t_start = time.time()
    if traj_model == "lstm" and len(seq) >= 3:
        ml.load_lstm_model()
        trajectory = ml.predict_trajectory(seq, weeks_ahead=3)
    else:
        trajectory = ml.predict_trend_linear(seq, weeks_ahead=3)
    t_end = time.time()

    if "error" in trajectory:
        # Fallback automatique
        trajectory = ml.predict_trend_linear(seq, weeks_ahead=3)
        trajectory["fallback"] = True
        trajectory["source"] = "linear_fallback"

    trajectory["inference_ms"] = round((t_end - t_start) * 1000, 2)
    result["trajectory"] = trajectory

    audit(session["email"], "ML_PREDICT", f"student/{sid}/{model}/{traj_model}", "success")
    return jsonify(result)


@app.route("/api/ml/scan", methods=["POST"])
@require_auth("professeur")
def ml_scan_all():
    row = qone("SELECT MAX(week) as w FROM engagement")
    lw  = row["w"] if row and row["w"] else 1

    rows = qall("SELECT * FROM engagement WHERE week = %s", (lw,))
    if not rows:
        return jsonify({"error": "Aucune donnee pour cette semaine"}), 404

    ml.load_detection_models()
    predictions = ml.predict_batch(rows, model="xgb")

    if not predictions:
        return jsonify({"error": "Modeles non disponibles"}), 503

    # Mettre a jour les scores dans la base
    for p in predictions:
        qexec("""
            UPDATE engagement
            SET engagement_score = %s, engagement_label = %s, anomaly = %s
            WHERE student_id = %s AND week = %s
        """, (p["score"], p["label"], p["anomaly"], p["student_id"], lw))

    # Declencher le service d'alertes
    alert_result = alerts_service.run_alert_scan(week=lw, triggered_by=session["email"])

    dist = {}
    for p in predictions:
        dist[p["label"]] = dist.get(p["label"], 0) + 1

    audit(session["email"], "ML_SCAN", "scan_all", "success", {
        "week": lw, "students": len(predictions), "alerts": alert_result.get("alerts_created", 0)
    })

    return jsonify({
        "week_analysed":    lw,
        "students_scanned": len(predictions),
        "distribution":     dist,
        "alerts":           alert_result,
        "model_status":     ml.get_status(),
    })


@app.route("/api/ml/metrics", methods=["GET"])
@require_auth("professeur")
def ml_metrics():
    metrics = ml.get_metrics()
    audit(session["email"], "READ", "ml_metrics", "success")
    return jsonify(metrics)


@app.route("/api/ml/trajectory/<sid>", methods=["GET"])
@require_auth()
def ml_trajectory(sid):
    if session.get("role") == "etudiant" and session.get("user_id") != sid:
        return jsonify({"error": "Acces refuse"}), 403

    seq_rows = qall("""
        SELECT week, engagement_score, time_spent_min, interactions,
               quiz_score, submissions, logins
        FROM engagement WHERE student_id = %s ORDER BY week
    """, (sid,))

    if len(seq_rows) < 2:
        return jsonify({"error": "Donnees insuffisantes pour la prediction"}), 404

    seq = [dict(r) for r in seq_rows]
    ml.load_lstm_model()
    lstm_pred = ml.predict_trajectory(seq, weeks_ahead=3)
    lin_pred  = ml.predict_trend_linear(seq, weeks_ahead=3)

    if "error" in lstm_pred:
        if "error" not in lin_pred:
            lstm_pred = {
                "predicted_scores": lin_pred["predicted_scores"],
                "weeks_ahead": lin_pred["weeks_ahead"],
                "trend": lin_pred["trend"],
                "model": "lstm",
                "source": "linear_fallback",
                "fallback": True,
                "historical_scores": lin_pred.get("historical_scores", [float(r["engagement_score"]) for r in seq_rows])
            }

    return jsonify({
        "student_id": sid,
        "lstm":       lstm_pred,
        "linear":     lin_pred,
        "historical": seq,
    })


# ── FEATURE IMPORTANCE / SHAP ─────────────────────────────────────────────────

@app.route("/api/ml/shap/<sid>", methods=["GET"])
@require_auth()
def ml_shap(sid):
    """Retourne la feature importance (approximation via feature_importances_) pour un etudiant."""
    if session.get("role") == "etudiant" and session.get("user_id") != sid:
        return jsonify({"error": "Acces refuse"}), 403

    model_key = request.args.get("model", "xgb")
    ml.load_detection_models()

    # Recuperer les features de l'etudiant
    rows = qall("""
        SELECT * FROM engagement WHERE student_id = %s ORDER BY week DESC LIMIT 4
    """, (sid,))
    if not rows:
        # Retourner des importances generiques si pas de donnees
        return jsonify({
            "student_id": sid,
            "model": model_key,
            "feature_importance": [
                {"feature": "quiz_score",      "importance": 0.28, "label": "Score Quiz"},
                {"feature": "time_spent_min",  "importance": 0.22, "label": "Temps Connexion"},
                {"feature": "interactions",    "importance": 0.18, "label": "Interactions"},
                {"feature": "submissions",     "importance": 0.14, "label": "Soumissions"},
                {"feature": "logins",          "importance": 0.10, "label": "Connexions"},
                {"feature": "forum_posts",     "importance": 0.05, "label": "Posts Forum"},
                {"feature": "video_views",     "importance": 0.02, "label": "Videos Vues"},
                {"feature": "resource_clicks", "importance": 0.01, "label": "Clics Ressources"},
            ],
            "note": "Donnees insuffisantes — importances estimees"
        })

    import numpy as np
    m = ml._models.get(model_key)
    clf = m.get("clf") if m else None
    features = ml.DETECTION_FEATURES
    feature_labels = {
        "time_spent_min":  "Temps Connexion",
        "interactions":    "Interactions",
        "quiz_score":      "Score Quiz",
        "submissions":     "Soumissions",
        "logins":          "Connexions",
        "forum_posts":     "Posts Forum",
        "video_views":     "Videos Vues",
        "resource_clicks": "Clics Ressources",
        "week":            "Semaine",
    }

    if clf is not None and hasattr(clf, "feature_importances_"):
        importances = clf.feature_importances_
        result = sorted([
            {"feature": f, "importance": round(float(importances[i]), 4), "label": feature_labels.get(f, f)}
            for i, f in enumerate(features)
        ], key=lambda x: x["importance"], reverse=True)
    else:
        # Fallback: estimation sur les donnees de l'etudiant
        result = [
            {"feature": "quiz_score",      "importance": 0.28, "label": "Score Quiz"},
            {"feature": "time_spent_min",  "importance": 0.22, "label": "Temps Connexion"},
            {"feature": "interactions",    "importance": 0.18, "label": "Interactions"},
            {"feature": "submissions",     "importance": 0.14, "label": "Soumissions"},
            {"feature": "logins",          "importance": 0.10, "label": "Connexions"},
            {"feature": "forum_posts",     "importance": 0.05, "label": "Posts Forum"},
            {"feature": "video_views",     "importance": 0.02, "label": "Videos Vues"},
            {"feature": "resource_clicks", "importance": 0.01, "label": "Clics Ressources"},
        ]

    audit(session["email"], "READ", f"shap/{sid}", "success")
    return jsonify({
        "student_id": sid,
        "model": model_key,
        "feature_importance": result
    })


# ── COMPARAISON COMPLÈTE DES MODÈLES ─────────────────────────────────────────

@app.route("/api/ml/compare/full", methods=["GET"])
@require_auth("professeur")
def ml_compare_full():
    """Retourne les metriques completes de comparaison RF vs XGBoost vs SVM."""
    ml.load_detection_models()
    metrics = ml.get_metrics()

    # Si metriques disponibles depuis le fichier JSON entraîné
    if metrics and any(k in metrics for k in ("rf", "xgb", "svm")):
        audit(session["email"], "READ", "ml_compare_full", "success")
        return jsonify({"models": metrics, "source": "trained"})

    # Fallback: metriques de demonstration documentees
    demo = {
        "rf": {
            "accuracy": 0.847, "f1_macro": 0.831, "auc_roc": 0.912,
            "precision": 0.838, "recall": 0.825, "inference_ms": 12,
            "name": "Random Forest", "params": "n_estimators=200, max_depth=10"
        },
        "xgb": {
            "accuracy": 0.871, "f1_macro": 0.858, "auc_roc": 0.934,
            "precision": 0.862, "recall": 0.855, "inference_ms": 8,
            "name": "XGBoost", "params": "n_estimators=300, learning_rate=0.05"
        },
        "svm": {
            "accuracy": 0.813, "f1_macro": 0.799, "auc_roc": 0.887,
            "precision": 0.808, "recall": 0.791, "inference_ms": 45,
            "name": "SVM (RBF)", "params": "C=10, gamma=scale"
        },
    }
    audit(session["email"], "READ", "ml_compare_full", "success")
    return jsonify({"models": demo, "source": "demonstration"})


# ── CLUSTERING DES PROFILS ────────────────────────────────────────────────────

@app.route("/api/ml/clustering", methods=["GET"])
@require_auth("professeur")
def ml_clustering():
    """Classe les etudiants en 4 profils selon la tendance d'evolution."""
    students = qall("""
        SELECT student_id,
               MAX(engagement_score) as score_max,
               MIN(engagement_score) as score_min,
               AVG(engagement_score) as score_avg,
               COUNT(*) as nb_semaines
        FROM engagement
        GROUP BY student_id
    """)

    # Tendances par etudiant sur les 4 dernières semaines
    clustering = {"progression": [], "stable": [], "decrochage_progressif": [], "decrochage_brutal": []}

    for s in students:
        sid = s["student_id"]
        rows = qall("""
            SELECT week, engagement_score FROM engagement
            WHERE student_id = %s ORDER BY week DESC LIMIT 4
        """, (sid,))
        if len(rows) < 2:
            clustering["stable"].append(sid)
            continue
        scores = [float(r["engagement_score"]) for r in rows]
        delta = scores[0] - scores[-1]
        rate  = delta / len(rows)

        if rate > 3:
            clustering["progression"].append(sid)
        elif rate < -8:
            clustering["decrochage_brutal"].append(sid)
        elif rate < -2:
            clustering["decrochage_progressif"].append(sid)
        else:
            clustering["stable"].append(sid)

    totals = {k: len(v) for k, v in clustering.items()}
    grand_total = sum(totals.values()) or 1

    result = {
        "progression": {
            "count": totals["progression"],
            "pct": round(totals["progression"] / grand_total * 100, 1),
            "label": "En progression",
            "description": "Score en hausse de plus de 3 pts/semaine"
        },
        "stable": {
            "count": totals["stable"],
            "pct": round(totals["stable"] / grand_total * 100, 1),
            "label": "Stable",
            "description": "Variation inferieure a 3 pts/semaine"
        },
        "decrochage_progressif": {
            "count": totals["decrochage_progressif"],
            "pct": round(totals["decrochage_progressif"] / grand_total * 100, 1),
            "label": "Decrochage progressif",
            "description": "Baisse de 2 a 8 pts/semaine"
        },
        "decrochage_brutal": {
            "count": totals["decrochage_brutal"],
            "pct": round(totals["decrochage_brutal"] / grand_total * 100, 1),
            "label": "Decrochage brutal",
            "description": "Baisse de plus de 8 pts/semaine"
        },
        "total": grand_total,
    }
    audit(session["email"], "READ", "ml_clustering", "success")
    return jsonify(result)


# ── COURS PAR ETUDIANT ────────────────────────────────────────────────────────

@app.route("/api/student/<sid>/courses", methods=["GET"])
@require_auth()
def get_student_courses(sid):
    """Retourne les cours de l'etudiant avec le score d'engagement par cours."""
    if session.get("role") == "etudiant" and session.get("user_id") != sid:
        return jsonify({"error": "Acces refuse"}), 403

    u = qone("SELECT filiere FROM users WHERE user_id = %s", (sid,))
    if not u:
        return jsonify({"error": "Etudiant introuvable"}), 404

    courses = qall("SELECT * FROM courses WHERE filiere = %s ORDER BY course_id", (u["filiere"],))
    w_row = qone("SELECT MAX(week) as w FROM engagement WHERE student_id = %s", (sid,))
    last_week = w_row["w"] if (w_row and w_row["w"] is not None) else 0

    result = []
    for c in courses:
        eng_row = qone("""
            SELECT engagement_score, engagement_label, anomaly
            FROM engagement WHERE student_id = %s AND week = %s
        """, (sid, last_week))

        # Tendance : comparer semaines n et n-2
        prev_row = qone("""
            SELECT engagement_score FROM engagement
            WHERE student_id = %s AND week = %s
        """, (sid, max(0, last_week - 2)))

        score  = float(eng_row["engagement_score"] if eng_row else 0)
        prev   = float(prev_row["engagement_score"] if prev_row else score)
        delta  = score - prev
        trend  = "hausse" if delta > 3 else ("baisse" if delta < -3 else "stable")

        result.append({
            "course_id":        c["course_id"],
            "title":            c.get("title", c["course_id"]),
            "filiere":          c.get("filiere", ""),
            "credits":          c.get("credits", 3),
            "semester":         c.get("semester", "S1"),
            "engagement_score": round(score, 1),
            "label":            eng_row["engagement_label"] if eng_row else "Modere",
            "anomaly":          bool(eng_row["anomaly"] if eng_row else False),
            "trend":            trend,
            "delta":            round(delta, 1),
        })

    audit(session["email"], "READ", f"student/{sid}/courses", "success")
    return jsonify(result)


# ── RECOMMANDATION PEDAGOGIQUE ────────────────────────────────────────────────

@app.route("/api/student/<sid>/recommend", methods=["POST"])
@require_auth("professeur")
def send_recommendation(sid):
    """Envoie une recommandation pedagogique personnalisee a l'etudiant par email et dans la messagerie."""
    data    = request.get_json() or {}
    message = (data.get("message") or "").strip()

    if not message:
        return jsonify({"error": "Le message de recommandation est requis"}), 400
    if len(message) > 2000:
        return jsonify({"error": "Message trop long (max 2000 caracteres)"}), 400

    student = qone("""
        SELECT user_id, prenom, nom, email FROM users WHERE user_id = %s AND is_archived = FALSE
    """, (sid,))
    if not student:
        return jsonify({"error": "Etudiant introuvable"}), 404

    prof = qone("""
        SELECT prenom, nom FROM users WHERE user_id = %s
    """, (session["user_id"],))
    prof_name = f"{prof['prenom']} {prof['nom']}" if prof else "Un professeur"

    # 1. Enregistrer dans la messagerie de l'etudiant (chat)
    existing_room = qone("""
        SELECT room_id, status FROM chat_rooms
        WHERE student_id = %s AND prof_id = %s AND alert_id IS NULL
    """, (sid, session["user_id"]))
    if existing_room:
        room_id = existing_room["room_id"]
        if existing_room["status"] != "open":
            qexec("UPDATE chat_rooms SET status = 'open' WHERE room_id = %s", (room_id,))
    else:
        room_id = qexec("""
            INSERT INTO chat_rooms (student_id, prof_id, alert_id, subject, status)
            VALUES (%s, %s, NULL, 'Conseil pédagogique', 'open')
            RETURNING room_id
        """, (sid, session["user_id"]))

    if room_id:
        qexec("""
            INSERT INTO chat_messages (room_id, sender_id, sender_role, content)
            VALUES (%s, %s, 'professeur', %s)
        """, (room_id, session["user_id"], message))

    # 2. Envoyer l'email
    subject = "Recommandation pedagogique personnalisee — NAJAH-AI"
    html = f"""
    <!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
    <style>
      body {{ font-family: 'Segoe UI', sans-serif; background: #F8F6F3; margin: 0; padding: 0; }}
      .container {{ max-width: 600px; margin: 32px auto; background: #fff; border-radius: 12px; overflow: hidden; }}
      .header {{ background: #7B9EC7; padding: 28px 40px; color: #fff; }}
      .header h1 {{ margin: 0; font-size: 22px; }}
      .body {{ padding: 32px 40px; }}
      .body p {{ line-height: 1.7; color: #374151; font-size: 15px; }}
      .message-box {{ background: #F0F5FB; border-left: 4px solid #7B9EC7; padding: 16px 20px; border-radius: 0 8px 8px 0; margin: 20px 0; }}
      .footer {{ background: #F8F6F3; padding: 16px 40px; font-size: 12px; color: #9CA3AF; text-align: center; }}
    </style></head>
    <body><div class="container">
      <div class="header"><h1>NAJAH-AI — Recommandation Pedagogique</h1></div>
      <div class="body">
        <p>Bonjour <strong>{student['prenom']}</strong>,</p>
        <p>Votre professeur <strong>{prof_name}</strong> vous a adresse une recommandation pedagogique personnalisee :</p>
        <div class="message-box">{message.replace(chr(10), '<br>')}</div>
        <p>Cette recommandation est generee dans le cadre du suivi de votre engagement sur la plateforme NAJAH-AI.</p>
      </div>
      <div class="footer">NAJAH-AI — ENSA Marrakech &bull; UCA</div>
    </div></body></html>
    """
    sent = mailer._send(student["email"], subject, html)

    audit(session["email"], "RECOMMEND", f"student/{sid}", "success", {"message_length": len(message), "email_sent": sent})
    return jsonify({"success": True, "email_sent": sent, "student_email": student["email"]})


# ── HEATMAP ACTIVITE ──────────────────────────────────────────────────────────

@app.route("/api/dashboard/prof/heatmap", methods=["GET"])
@require_auth("professeur")
def prof_heatmap():
    """Retourne les donnees d'activite hebdomadaire par cours pour la heatmap."""
    weeks = qall("SELECT DISTINCT week FROM engagement ORDER BY week")
    courses = qall("SELECT course_id, title FROM courses LIMIT 8")

    if not weeks or not courses:
        # Demo si base vide
        heatmap_data = []
        for w in range(1, 13):
            for i, c in enumerate(["CS101", "ML201", "DB301", "SEC401", "AL501"]):
                import math, random
                val = 50 + 20 * math.sin(w / 3 + i) + (i * 5)
                heatmap_data.append({"week": w, "course_id": c, "avg_score": round(max(0, min(100, val)), 1)})
        return jsonify({"heatmap": heatmap_data, "source": "demonstration"})

    # Veritable requete
    rows = qall("""
        SELECT e.week, u.filiere as course_id,
               ROUND(AVG(e.engagement_score)::numeric, 1) as avg_score
        FROM engagement e
        JOIN users u ON u.user_id = e.student_id
        GROUP BY e.week, u.filiere
        ORDER BY e.week, u.filiere
    """)
    audit(session["email"], "READ", "prof_heatmap", "success")
    return jsonify({"heatmap": rows, "source": "live"})


# ── AUDIT ─────────────────────────────────────────────────────────────────────

@app.route("/api/audit", methods=["GET"])
@require_auth("professeur")
def get_audit():
    rows = qall("""
        SELECT id, ts, actor, action, resource, status, detail
        FROM audit_log ORDER BY ts DESC LIMIT 500
    """)
    for r in rows:
        r["ts"] = str(r["ts"]) if r["ts"] else None
    return jsonify(rows)

# ── PROFIL ────────────────────────────────────────────────────────────────────

@app.route("/api/profile", methods=["GET"])
@require_auth()
def get_profile():
    user = get_current_user()
    u = qone("""
        SELECT user_id, prenom, nom, email, role, filiere, annee,
               specialite, bureau, created_at, last_login_at, terms_accepted
        FROM users WHERE user_id = %s
    """, (user["user_id"],))
    if not u:
        return jsonify({"error": "Profil introuvable"}), 404
    u["created_at"]    = str(u["created_at"]) if u["created_at"] else None
    u["last_login_at"] = str(u["last_login_at"]) if u["last_login_at"] else None
    return jsonify(u)


@app.route("/api/profile", methods=["PUT"])
@require_auth()
def update_profile():
    data = request.get_json() or {}
    user = get_current_user()
    uid  = user["user_id"]

    allowed = ["prenom", "nom", "filiere", "annee", "specialite", "bureau"]
    updates = {k: data[k] for k in allowed if k in data}

    if not updates:
        return jsonify({"error": "Aucune modification"}), 400

    set_clause = ", ".join(f"{k} = %s" for k in updates)
    values     = list(updates.values()) + [uid]
    qexec(f"UPDATE users SET {set_clause} WHERE user_id = %s", values)

    audit(session["email"], "UPDATE", f"profile/{uid}", "success", updates)
    return jsonify({"success": True})

# ── CHAT (messagerie prof <-> etudiant) ───────────────────────────────────────

def _serialize_chat_room(room: dict, role: str) -> dict:
    sid = room.get("student_id")
    out = dict(room)
    out["status"] = out.get("status") or "open"
    if role == "professeur":
        out["anonymous_id"] = make_anonymous_id(sid)
        out["display_name"] = out["anonymous_id"]
        out.pop("student_prenom", None)
        out.pop("student_nom", None)
        out.pop("student_email", None)
    else:
        out["prof_name"] = f"{room.get('prof_prenom', '')} {room.get('prof_nom', '')}".strip() or "Professeur"
    return out


@app.route("/api/chat/rooms", methods=["GET"])
@require_auth()
def list_chat_rooms():
    role = session.get("role")
    if role == "professeur":
        rows = qall("""
            SELECT cr.room_id, cr.student_id, cr.prof_id, cr.alert_id, cr.subject, cr.status,
                   cr.created_at, cr.resolved_at, cr.resolved_by,
                   a.severity, a.message as alert_message,
                   COALESCE(c.title, cr.subject, 'Conseil pédagogique') as course_title,
                   (SELECT COUNT(*) FROM chat_messages cm WHERE cm.room_id = cr.room_id) as message_count
            FROM chat_rooms cr
            LEFT JOIN alerts a ON a.alert_id = cr.alert_id
            LEFT JOIN courses c ON c.course_id = a.course_id
            WHERE cr.prof_id = %s
            ORDER BY cr.created_at DESC
        """, (session["user_id"],))
    elif role == "etudiant":
        rows = qall("""
            SELECT cr.room_id, cr.student_id, cr.prof_id, cr.alert_id, cr.subject, cr.status,
                   cr.created_at, cr.resolved_at, cr.resolved_by,
                   u.prenom as prof_prenom, u.nom as prof_nom,
                   a.severity, a.message as alert_message,
                   COALESCE(c.title, cr.subject, 'Conseil pédagogique') as course_title,
                   (SELECT COUNT(*) FROM chat_messages cm WHERE cm.room_id = cr.room_id) as message_count
            FROM chat_rooms cr
            JOIN users u ON u.user_id = cr.prof_id
            LEFT JOIN alerts a ON a.alert_id = cr.alert_id
            LEFT JOIN courses c ON c.course_id = a.course_id
            WHERE cr.student_id = %s
            ORDER BY cr.created_at DESC
        """, (session["user_id"],))
    else:
        return jsonify({"error": "Role non autorise"}), 403

    return jsonify([_serialize_chat_room(r, role) for r in rows])


@app.route("/api/chat/rooms", methods=["POST"])
@require_auth("professeur")
def create_chat_room():
    data       = request.get_json() or {}
    student_id = data.get("student_id")
    alert_id   = data.get("alert_id")
    subject    = (data.get("subject") or "").strip()
    message    = (data.get("message") or "").strip()

    if not student_id:
        return jsonify({"error": "student_id requis"}), 400

    student = qone(
        "SELECT user_id FROM users WHERE user_id = %s AND role = 'etudiant' AND is_archived = FALSE",
        (student_id,)
    )
    if not student:
        return jsonify({"error": "Etudiant introuvable"}), 404

    if alert_id:
        existing = qone(
            "SELECT room_id FROM chat_rooms WHERE alert_id = %s AND prof_id = %s AND student_id = %s",
            (alert_id, session["user_id"], student_id)
        )
        if existing:
            room_id = existing["room_id"]
        else:
            alert = qone("SELECT * FROM alerts WHERE alert_id = %s", (alert_id,))
            if not alert:
                return jsonify({"error": "Alerte introuvable"}), 404
            course = qone("SELECT title FROM courses WHERE course_id = %s", (alert.get("course_id"),))
            subject = subject or f"Alerte — {course['title'] if course else 'Matiere non specifiee'}"
            room_id = qexec("""
                INSERT INTO chat_rooms (student_id, prof_id, alert_id, subject, status)
                VALUES (%s, %s, %s, %s, 'open')
                RETURNING room_id
            """, (student_id, session["user_id"], alert_id, subject))
    else:
        room_id = qexec("""
            INSERT INTO chat_rooms (student_id, prof_id, alert_id, subject, status)
            VALUES (%s, %s, NULL, %s, 'open')
            RETURNING room_id
        """, (student_id, session["user_id"], subject or "Echange pedagogique"))

    if message and room_id:
        qexec("""
            INSERT INTO chat_messages (room_id, sender_id, sender_role, content)
            VALUES (%s, %s, 'professeur', %s)
        """, (room_id, session["user_id"], message))

    audit(session["email"], "CHAT_ROOM_CREATE", f"chat_room/{room_id}", "success", {
        "student_id": student_id, "alert_id": alert_id
    })
    return jsonify({"success": True, "room_id": room_id}), 201


@app.route("/api/chat/rooms/<int:room_id>/messages", methods=["GET"])
@require_auth()
def get_chat_messages(room_id):
    room = qone("SELECT * FROM chat_rooms WHERE room_id = %s", (room_id,))
    if not room:
        return jsonify({"error": "Conversation introuvable"}), 404

    role = session.get("role")
    uid  = session.get("user_id")
    if role == "professeur" and room["prof_id"] != uid:
        return jsonify({"error": "Acces refuse"}), 403
    if role == "etudiant" and room["student_id"] != uid:
        return jsonify({"error": "Acces refuse"}), 403

    rows = qall("""
        SELECT message_id, room_id, sender_id, sender_role, content, created_at
        FROM chat_messages
        WHERE room_id = %s
        ORDER BY created_at ASC
    """, (room_id,))

    for r in rows:
        r["created_at"] = str(r["created_at"]) if r["created_at"] else None
        r["is_mine"] = r["sender_id"] == uid

    return jsonify({
        "room": _serialize_chat_room(room, role),
        "messages": rows,
    })


@app.route("/api/chat/rooms/<int:room_id>/messages", methods=["POST"])
@require_auth()
def post_chat_message(room_id):
    room = qone("SELECT * FROM chat_rooms WHERE room_id = %s", (room_id,))
    if not room:
        return jsonify({"error": "Conversation introuvable"}), 404

    role = session.get("role")
    uid  = session.get("user_id")
    if role == "professeur" and room["prof_id"] != uid:
        return jsonify({"error": "Acces refuse"}), 403
    if role == "etudiant" and room["student_id"] != uid:
        return jsonify({"error": "Acces refuse"}), 403
    if room.get("status") == "resolved":
        return jsonify({"error": "Cette conversation est resolue"}), 400

    data    = request.get_json() or {}
    content = (data.get("content") or data.get("message") or "").strip()
    if not content:
        return jsonify({"error": "Message requis"}), 400
    if len(content) > 2000:
        return jsonify({"error": "Message trop long (max 2000 caracteres)"}), 400

    sender_role = "professeur" if role == "professeur" else "etudiant"
    msg_id = qexec("""
        INSERT INTO chat_messages (room_id, sender_id, sender_role, content)
        VALUES (%s, %s, %s, %s)
        RETURNING message_id
    """, (room_id, uid, sender_role, content))

    audit(session["email"], "CHAT_MESSAGE", f"chat_room/{room_id}", "success")
    return jsonify({"success": True, "message_id": msg_id})


@app.route("/api/chat/rooms/<int:room_id>/resolve", methods=["POST", "PUT"])
@require_auth("professeur")
def resolve_chat_room(room_id):
    room = qone("SELECT * FROM chat_rooms WHERE room_id = %s AND prof_id = %s", (room_id, session["user_id"]))
    if not room:
        return jsonify({"error": "Conversation introuvable"}), 404

    qexec("""
        UPDATE chat_rooms
        SET status = 'resolved', resolved_at = NOW(), resolved_by = %s
        WHERE room_id = %s
    """, (session["email"], room_id))

    if room.get("alert_id"):
        qexec("""
            UPDATE alerts
            SET resolved = TRUE, resolved_at = NOW(), resolved_by = %s
            WHERE alert_id = %s
        """, (session["email"], room["alert_id"]))

    audit(session["email"], "CHAT_RESOLVED", f"chat_room/{room_id}", "success")
    return jsonify({"success": True})


# ── HEALTH ────────────────────────────────────────────────────────────────────

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status":   "ok",
        "platform": "NAJAH-AI",
        "version":  "5.0",
        "db":       "postgresql",
        "ml":       ml.get_status(),
    })

# ── STARTUP ───────────────────────────────────────────────────────────────────

def ensure_chat_schema():
    try:
        qexec("""
            CREATE TABLE IF NOT EXISTS chat_rooms (
                room_id SERIAL PRIMARY KEY,
                student_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
                prof_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
                alert_id INTEGER REFERENCES alerts(alert_id) ON DELETE SET NULL,
                subject TEXT,
                status TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'resolved', 'closed')),
                created_at TIMESTAMPTZ DEFAULT NOW(),
                resolved_at TIMESTAMPTZ,
                resolved_by TEXT
            )
        """)
        qexec("""
            CREATE TABLE IF NOT EXISTS chat_messages (
                message_id SERIAL PRIMARY KEY,
                room_id INTEGER NOT NULL REFERENCES chat_rooms(room_id) ON DELETE CASCADE,
                sender_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
                sender_role TEXT NOT NULL CHECK (sender_role IN ('professeur', 'etudiant')),
                content TEXT NOT NULL,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        """)
        # Index pour la performance
        try:
            qexec("CREATE INDEX IF NOT EXISTS idx_chat_rooms_student ON chat_rooms(student_id)")
            qexec("CREATE INDEX IF NOT EXISTS idx_chat_rooms_prof ON chat_rooms(prof_id)")
            qexec("CREATE INDEX IF NOT EXISTS idx_chat_rooms_alert ON chat_rooms(alert_id)")
            qexec("CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages(room_id)")
        except Exception:
            pass
    except Exception as e:
        logger.warning("Schema chat non initialise : %s", e)


if __name__ == "__main__":
    init_pool()
    ensure_chat_schema()
    # Chargement des modeles ML au demarrage (asynchrone)
    ml.load_detection_models()
    ml.load_lstm_model()

    logger.info("NAJAH-AI v5 -> http://localhost:5000")
    app.run(debug=cfg.DEBUG, port=5000, host="0.0.0.0")

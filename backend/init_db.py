"""
NAJAH-AI v5 — Initialisation du schema PostgreSQL
Lancer : python backend/init_db.py

Cree toutes les tables avec les nouvelles fonctionnalites :
- Confirmation email (token + expiration)
- Archivage au lieu de suppression definitive
- Seuils configurables par prof/matiere
- Alertes avec envoi email trace
- Table email_log pour audit
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import psycopg2
from config import cfg

SCHEMA = """
-- Extension pour UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- TABLE: users
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    user_id             TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    prenom              TEXT        NOT NULL,
    nom                 TEXT        NOT NULL,
    email               TEXT        UNIQUE NOT NULL,
    password_hash       TEXT        NOT NULL,
    role                TEXT        NOT NULL CHECK (role IN ('professeur', 'etudiant', 'admin')),
    filiere             TEXT,
    annee               INTEGER,
    specialite          TEXT,
    bureau              TEXT,
    -- Confirmation email
    email_confirmed     BOOLEAN     DEFAULT FALSE,
    confirmation_token  TEXT,
    token_expires_at    TIMESTAMPTZ,
    -- Ethique & RGPD
    terms_accepted      BOOLEAN     DEFAULT FALSE,
    terms_accepted_at   TIMESTAMPTZ,
    -- Archivage (au lieu de suppression definitive)
    is_archived         BOOLEAN     DEFAULT FALSE,
    archived_at         TIMESTAMPTZ,
    archived_reason     TEXT,
    -- Metadata
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    last_login_at       TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_email    ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role     ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_archived ON users(is_archived);

-- ============================================================
-- TABLE: courses
-- ============================================================
CREATE TABLE IF NOT EXISTS courses (
    course_id       TEXT        PRIMARY KEY,
    title           TEXT        NOT NULL,
    prof_id         TEXT        REFERENCES users(user_id) ON DELETE SET NULL,
    filiere         TEXT,
    credits         INTEGER     DEFAULT 3,
    alert_enabled   BOOLEAN     DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_prof ON courses(prof_id);

-- ============================================================
-- TABLE: thresholds (seuils configurables par prof + matiere)
-- ============================================================
CREATE TABLE IF NOT EXISTS thresholds (
    id                  SERIAL      PRIMARY KEY,
    prof_id             TEXT        NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    course_id           TEXT        REFERENCES courses(course_id) ON DELETE CASCADE,
    threshold_engage    REAL        DEFAULT 68.0 CHECK (threshold_engage BETWEEN 0 AND 100),
    threshold_risk      REAL        DEFAULT 38.0 CHECK (threshold_risk BETWEEN 0 AND 100),
    alert_email_enabled BOOLEAN     DEFAULT TRUE,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(prof_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_thresholds_prof   ON thresholds(prof_id);
CREATE INDEX IF NOT EXISTS idx_thresholds_course ON thresholds(course_id);

-- ============================================================
-- TABLE: engagement
-- ============================================================
CREATE TABLE IF NOT EXISTS engagement (
    id                  SERIAL      PRIMARY KEY,
    student_id          TEXT        NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    week                INTEGER     NOT NULL,
    -- Features d'engagement
    time_spent_min      REAL        DEFAULT 0,
    interactions        INTEGER     DEFAULT 0,
    quiz_score          REAL        DEFAULT 0,
    submissions         INTEGER     DEFAULT 0,
    logins              INTEGER     DEFAULT 0,
    forum_posts         INTEGER     DEFAULT 0,
    video_views         INTEGER     DEFAULT 0,
    resource_clicks     INTEGER     DEFAULT 0,
    -- Scores ML
    engagement_score    REAL        DEFAULT 0,
    engagement_label    TEXT        DEFAULT 'Modere',
    anomaly             BOOLEAN     DEFAULT FALSE,
    -- Metadata
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, week)
);

CREATE INDEX IF NOT EXISTS idx_eng_student ON engagement(student_id);
CREATE INDEX IF NOT EXISTS idx_eng_week    ON engagement(week);

-- ============================================================
-- TABLE: alerts
-- ============================================================
CREATE TABLE IF NOT EXISTS alerts (
    alert_id        SERIAL      PRIMARY KEY,
    student_id      TEXT        NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    course_id       TEXT        REFERENCES courses(course_id),
    week            INTEGER     NOT NULL,
    score           REAL,
    severity        TEXT        CHECK (severity IN ('critique', 'elevee', 'normale')),
    message         TEXT,
    -- Resolution
    resolved        BOOLEAN     DEFAULT FALSE,
    resolved_at     TIMESTAMPTZ,
    resolved_by     TEXT,
    -- Email
    email_sent      BOOLEAN     DEFAULT FALSE,
    email_sent_at   TIMESTAMPTZ,
    -- Metadata
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alerts_student  ON alerts(student_id);
CREATE INDEX IF NOT EXISTS idx_alerts_resolved ON alerts(resolved);
CREATE INDEX IF NOT EXISTS idx_alerts_week     ON alerts(week);

-- ============================================================
-- TABLE: consents (RGPD)
-- ============================================================
CREATE TABLE IF NOT EXISTS consents (
    id              SERIAL      PRIMARY KEY,
    student_id      TEXT        NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    consent_type    TEXT        NOT NULL,
    given           BOOLEAN     DEFAULT FALSE,
    given_at        TIMESTAMPTZ,
    withdrawn_at    TIMESTAMPTZ,
    ip_address      TEXT,
    UNIQUE(student_id, consent_type)
);

CREATE INDEX IF NOT EXISTS idx_consents_student ON consents(student_id);

-- ============================================================
-- TABLE: archived_data (archivage RGPD au lieu de suppression)
-- ============================================================
CREATE TABLE IF NOT EXISTS archived_data (
    id              SERIAL      PRIMARY KEY,
    original_table  TEXT        NOT NULL,
    original_id     TEXT        NOT NULL,
    anonymized_data JSONB,
    reason          TEXT,
    archived_by     TEXT,
    archived_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABLE: audit_log
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_log (
    id          BIGSERIAL   PRIMARY KEY,
    ts          TIMESTAMPTZ DEFAULT NOW(),
    actor       TEXT,
    action      TEXT,
    resource    TEXT,
    status      TEXT,
    detail      JSONB,
    ip_address  TEXT
);

CREATE INDEX IF NOT EXISTS idx_audit_ts     ON audit_log(ts DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor  ON audit_log(actor);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action);

-- ============================================================
-- TABLE: email_log (tracabilite des emails)
-- ============================================================
CREATE TABLE IF NOT EXISTS email_log (
    id          SERIAL      PRIMARY KEY,
    to_email    TEXT        NOT NULL,
    subject     TEXT        NOT NULL,
    email_type  TEXT,
    sent        BOOLEAN     DEFAULT FALSE,
    error_msg   TEXT,
    sent_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABLE: ml_metrics (metriques des modeles entraines)
-- ============================================================
CREATE TABLE IF NOT EXISTS ml_metrics (
    id          SERIAL      PRIMARY KEY,
    model_name  TEXT        NOT NULL,
    dataset     TEXT        NOT NULL,
    axis        TEXT        NOT NULL CHECK (axis IN ('detection', 'prediction')),
    accuracy    REAL,
    precision_macro REAL,
    recall_macro    REAL,
    f1_macro        REAL,
    auc_roc         REAL,
    mae             REAL,
    rmse            REAL,
    train_time_ms   REAL,
    infer_time_ms   REAL,
    trained_at  TIMESTAMPTZ DEFAULT NOW(),
    meta        JSONB
);

-- ============================================================
-- TABLE: erasure_requests (demandes d'archivage/effacement RGPD)
-- ============================================================
CREATE TABLE IF NOT EXISTS erasure_requests (
    request_id      SERIAL      PRIMARY KEY,
    student_id      TEXT        NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    reason          TEXT,
    status          TEXT        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    rejection_reason TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_erasure_student ON erasure_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_erasure_status ON erasure_requests(status);

-- ============================================================
-- TABLE: chat_rooms (messagerie prof <-> etudiant)
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_rooms (
    room_id         SERIAL      PRIMARY KEY,
    student_id      TEXT        NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    prof_id         TEXT        NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    alert_id        INTEGER     REFERENCES alerts(alert_id) ON DELETE SET NULL,
    subject         TEXT,
    status          TEXT        NOT NULL DEFAULT 'open'
                                CHECK (status IN ('open', 'resolved', 'closed')),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    resolved_at     TIMESTAMPTZ,
    resolved_by     TEXT
);

CREATE INDEX IF NOT EXISTS idx_chat_rooms_student ON chat_rooms(student_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_prof   ON chat_rooms(prof_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_alert  ON chat_rooms(alert_id);

-- ============================================================
-- TABLE: chat_messages
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
    message_id      SERIAL      PRIMARY KEY,
    room_id         INTEGER     NOT NULL REFERENCES chat_rooms(room_id) ON DELETE CASCADE,
    sender_id       TEXT        NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    sender_role     TEXT        NOT NULL CHECK (sender_role IN ('professeur', 'etudiant')),
    content         TEXT        NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages(room_id);
"""


def init_db():
    print("Connexion a PostgreSQL...")
    try:
        conn = psycopg2.connect(dsn=cfg.pg_dsn())
        conn.autocommit = True
        cur = conn.cursor()

        print("Creation des tables...")
        cur.execute(SCHEMA)
        print("Schema cree avec succes.")

        cur.close()
        conn.close()
        print("\nBase de donnees initialisee avec succes.")
        print("Prochaine etape : python backend/seed_db.py")

    except psycopg2.OperationalError as e:
        print(f"Erreur de connexion PostgreSQL : {e}")
        print(f"Verifiez que PostgreSQL est demarre et que les parametres sont corrects.")
        print(f"DSN utilise : {cfg.pg_dsn()}")
        sys.exit(1)


if __name__ == "__main__":
    init_db()

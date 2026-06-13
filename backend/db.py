"""
NAJAH-AI v5 — Module de connexion PostgreSQL
Utilise psycopg2 avec un pool de connexions simple.
"""
import psycopg2
import psycopg2.extras
import psycopg2.pool
import json
from contextlib import contextmanager
from config import cfg

# Pool de connexions (min=1, max=10)
_pool = None

def init_pool():
    global _pool
    _pool = psycopg2.pool.ThreadedConnectionPool(
        minconn=1, maxconn=10, dsn=cfg.pg_dsn()
    )

def get_pool():
    global _pool
    if _pool is None:
        init_pool()
    return _pool

@contextmanager
def get_conn():
    """Context manager pour obtenir une connexion du pool."""
    pool = get_pool()
    conn = pool.getconn()
    conn.autocommit = False
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        pool.putconn(conn)

def qone(sql, params=()):
    """Retourne une seule ligne sous forme de dict."""
    with get_conn() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(sql, params)
            row = cur.fetchone()
            return dict(row) if row else None

def qall(sql, params=()):
    """Retourne toutes les lignes sous forme de liste de dicts."""
    with get_conn() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(sql, params)
            return [dict(r) for r in cur.fetchall()]

def qexec(sql, params=()):
    """Execute une requete et retourne le lastrowid (via RETURNING id)."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            try:
                cur.execute(sql, params)
                row = cur.fetchone()
                return row[0] if row else None
            except Exception:
                return None

def qexec_many(sql, params_list):
    """Execute une requete en batch."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            psycopg2.extras.execute_batch(cur, sql, params_list)

def audit(actor, action, resource, status, detail=None):
    """Enregistre une entree dans le journal d'audit."""
    try:
        qexec(
            "INSERT INTO audit_log (actor, action, resource, status, detail) VALUES (%s, %s, %s, %s, %s)",
            (actor, action, resource, status, json.dumps(detail or {}))
        )
    except Exception:
        pass

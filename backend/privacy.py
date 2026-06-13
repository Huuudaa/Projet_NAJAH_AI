"""
NAJAH-AI v5 — Anonymisation des donnees etudiants pour les vues professeur (RGPD).
"""
import hashlib
import re


def make_anonymous_id(user_id: str) -> str:
    """Genere un identifiant anonyme stable a partir de l'ID interne."""
    if not user_id:
        return "ANO-INCONNU"
    h = 0
    for char in str(user_id):
        h = ((h << 5) - h) + ord(char)
        h = (h & 0xFFFFFFFF)
        if h >= 0x80000000:
            h -= 0x100000000
    abs_h = abs(h)
    hex_str = f"{abs_h:08X}"[:8]
    return f"ANO-{hex_str}"


def anonymize_student_row(row: dict, keep_internal_id: bool = True) -> dict:
    """Masque nom/email et expose uniquement l'ID anonyme."""
    if not row:
        return row
    sid = row.get("student_id") or row.get("user_id")
    anon = make_anonymous_id(sid)
    out = dict(row)
    out["anonymous_id"] = anon
    out["display_name"] = anon
    if keep_internal_id:
        out["student_id"] = sid
        out["user_id"] = sid
    out.pop("prenom", None)
    out.pop("nom", None)
    out.pop("email", None)
    out.pop("student_email", None)
    return out


def anonymize_alert_row(row: dict) -> dict:
    """Anonymise une alerte pour affichage professeur."""
    if not row:
        return row
    out = anonymize_student_row(row)
    out.pop("prenom", None)
    out.pop("nom", None)
    out.pop("student_email", None)
    return out

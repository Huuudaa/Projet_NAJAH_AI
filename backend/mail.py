"""
NAJAH-AI v5 — Service d'envoi d'emails
Supporte SMTP (Mailtrap / Gmail / tout serveur SMTP).
"""
import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from config import cfg

logger = logging.getLogger(__name__)


def _send(to_email: str, subject: str, html_body: str, text_body: str = "") -> bool:
    """
    Envoie un email via SMTP.
    Retourne True si succes, False sinon.
    """
    if not cfg.SMTP_USER or not cfg.SMTP_PASS:
        logger.warning("SMTP non configure — email non envoye a %s", to_email)
        logger.info("[EMAIL SIMULE] A: %s | Sujet: %s", to_email, subject)
        return False

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"]    = f"{cfg.MAIL_FROM_NAME} <{cfg.MAIL_FROM}>"
        msg["To"]      = to_email

        if text_body:
            msg.attach(MIMEText(text_body, "plain", "utf-8"))
        msg.attach(MIMEText(html_body, "html", "utf-8"))

        with smtplib.SMTP(cfg.SMTP_HOST, cfg.SMTP_PORT, timeout=10) as server:
            server.ehlo()
            server.starttls()
            server.login(cfg.SMTP_USER, cfg.SMTP_PASS)
            server.sendmail(cfg.MAIL_FROM, to_email, msg.as_string())

        logger.info("Email envoye a %s : %s", to_email, subject)
        return True

    except Exception as e:
        logger.error("Erreur envoi email a %s : %s", to_email, str(e))
        return False


_EMAIL_BASE_STYLE = """
<style>
  body { margin:0; padding:0; font-family: 'Segoe UI', Arial, sans-serif; background:#F8F6F3; color:#2D3142; }
  .container { max-width:600px; margin:32px auto; background:#fff; border-radius:12px; box-shadow:0 2px 12px rgba(0,0,0,0.07); overflow:hidden; }
  .header { background:#7B9EC7; padding:32px 40px; text-align:center; }
  .header h1 { margin:0; color:#fff; font-size:24px; font-weight:600; letter-spacing:0.5px; }
  .header p { margin:6px 0 0; color:rgba(255,255,255,0.85); font-size:14px; }
  .body { padding:36px 40px; }
  .body p { line-height:1.7; font-size:15px; color:#374151; margin:0 0 16px; }
  .btn { display:inline-block; margin:20px 0; padding:14px 32px; background:#7B9EC7; color:#fff !important; text-decoration:none; border-radius:8px; font-size:15px; font-weight:600; }
  .info-box { background:#F0F5FB; border-left:4px solid #7B9EC7; padding:16px 20px; border-radius:0 8px 8px 0; margin:20px 0; font-size:14px; }
  .footer { text-align:center; padding:20px 40px; background:#F8F6F3; font-size:12px; color:#9CA3AF; border-top:1px solid #E5E7EB; }
  .alert-critical { border-left-color:#D4848A; background:#FDF3F3; }
  .alert-high { border-left-color:#D4B896; background:#FDF8F0; }
  .badge { display:inline-block; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:600; }
  .badge-red { background:#FBEAEA; color:#C0515A; }
  .badge-orange { background:#FEF3E2; color:#B45309; }
</style>
"""


def send_confirmation_email(to_email: str, prenom: str, token: str) -> bool:
    """
    Envoie l'email de confirmation de compte.
    """
    confirm_url = f"{cfg.FRONTEND_URL}/confirm-email?token={token}"
    subject = "Confirmation de votre compte NAJAH-AI"

    html = f"""
    <!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">{_EMAIL_BASE_STYLE}</head>
    <body><div class="container">
      <div class="header">
        <h1>NAJAH-AI</h1>
        <p>Plateforme pedagogique intelligente</p>
      </div>
      <div class="body">
        <p>Bonjour <strong>{prenom}</strong>,</p>
        <p>Votre compte NAJAH-AI a ete cree avec succes. Pour finaliser votre inscription et activer votre acces, veuillez confirmer votre adresse email en cliquant sur le bouton ci-dessous.</p>
        <div style="text-align:center;">
          <a href="{confirm_url}" class="btn">Confirmer mon adresse email</a>
        </div>
        <div class="info-box">
          <strong>Ce lien est valide pendant 24 heures.</strong><br>
          Si vous n'avez pas cree de compte NAJAH-AI, ignorez cet email.
        </div>
        <p>Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br>
        <small style="color:#7B9EC7;word-break:break-all;">{confirm_url}</small></p>
      </div>
      <div class="footer">
        NAJAH-AI &mdash; Unite AI2S &bull; ENSA Marrakech &bull; UCA<br>
        Cet email est genere automatiquement, merci de ne pas y repondre.
      </div>
    </div></body></html>
    """

    text = f"Bonjour {prenom},\n\nConfirmez votre compte NAJAH-AI :\n{confirm_url}\n\nCe lien est valide 24 heures."
    return _send(to_email, subject, html, text)


def send_welcome_email(to_email: str, prenom: str, role: str) -> bool:
    """
    Email de bienvenue apres confirmation du compte.
    """
    role_label = "Professeur" if role == "professeur" else "Etudiant"
    login_url = f"{cfg.FRONTEND_URL}/login"
    subject = "Bienvenue sur NAJAH-AI"

    html = f"""
    <!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">{_EMAIL_BASE_STYLE}</head>
    <body><div class="container">
      <div class="header">
        <h1>NAJAH-AI</h1>
        <p>Plateforme pedagogique intelligente</p>
      </div>
      <div class="body">
        <p>Bonjour <strong>{prenom}</strong>,</p>
        <p>Votre compte a ete confirme avec succes. Vous etes desormais inscrit(e) en tant que <strong>{role_label}</strong> sur la plateforme NAJAH-AI.</p>
        <div style="text-align:center;">
          <a href="{login_url}" class="btn">Acceder a la plateforme</a>
        </div>
        <div class="info-box">
          Lors de votre premiere connexion, vous devrez lire et accepter les termes d'utilisation de la plateforme.
        </div>
      </div>
      <div class="footer">
        NAJAH-AI &mdash; Unite AI2S &bull; ENSA Marrakech &bull; UCA
      </div>
    </div></body></html>
    """
    return _send(to_email, subject, html)


def send_dropout_alert_email(
    prof_email: str, prof_prenom: str,
    student_id: str, student_prenom: str, student_nom: str, student_email: str,
    course_title: str, score: float, threshold: float, severity: str, week: int
) -> bool:
    """
    Alerte de decrochage envoyee au professeur.
    """
    subject = f"Alerte de decrochage — {student_prenom} {student_nom} — {course_title}"

    severity_map = {
        "critique": ("Critique", "badge-red", "alert-critical"),
        "elevee":   ("Elevee",   "badge-orange", "alert-high"),
        "normale":  ("Moderee",  "badge-orange", "alert-high"),
    }
    sev_label, sev_badge, sev_box = severity_map.get(severity, ("Moderee", "badge-orange", "alert-high"))
    detail_url = f"{cfg.FRONTEND_URL}/etudiants/{student_id}"
    year = datetime.now().year

    html = f"""
    <!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">{_EMAIL_BASE_STYLE}</head>
    <body><div class="container">
      <div class="header">
        <h1>NAJAH-AI</h1>
        <p>Alerte pedagogique automatique</p>
      </div>
      <div class="body">
        <p>Bonjour <strong>{prof_prenom}</strong>,</p>
        <p>Le systeme de surveillance d'engagement a detecte un risque de decrochage pour l'etudiant(e) suivant(e) :</p>
        <div class="info-box {sev_box}">
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:4px 0;color:#6B7280;">Etudiant</td><td><strong>{student_prenom} {student_nom}</strong></td></tr>
            <tr><td style="padding:4px 0;color:#6B7280;">Email</td><td>{student_email}</td></tr>
            <tr><td style="padding:4px 0;color:#6B7280;">Matiere</td><td><strong>{course_title}</strong></td></tr>
            <tr><td style="padding:4px 0;color:#6B7280;">Semaine</td><td>Semaine {week}</td></tr>
            <tr><td style="padding:4px 0;color:#6B7280;">Score d'engagement</td><td><strong>{score:.1f} / 100</strong></td></tr>
            <tr><td style="padding:4px 0;color:#6B7280;">Seuil configure</td><td>{threshold:.1f} / 100</td></tr>
            <tr><td style="padding:4px 0;color:#6B7280;">Severite</td><td><span class="badge {sev_badge}">{sev_label}</span></td></tr>
          </table>
        </div>
        <p>Nous vous recommandons de consulter le profil complet de l'etudiant et d'envisager un suivi pedagogique personnalise.</p>
        <div style="text-align:center;">
          <a href="{detail_url}" class="btn">Voir le profil de l'etudiant</a>
        </div>
        <p style="font-size:13px;color:#9CA3AF;">Cette alerte a ete generee automatiquement par les modeles d'analyse d'engagement de NAJAH-AI. Le seuil de declenchement est configurable dans la section "Configuration des seuils".</p>
      </div>
      <div class="footer">
        NAJAH-AI &mdash; Unite AI2S &bull; ENSA Marrakech &bull; UCA &bull; {year}
      </div>
    </div></body></html>
    """
    return _send(prof_email, subject, html)


def send_password_reset_email(to_email: str, prenom: str, token: str) -> bool:
    """
    Email de reinitialisation de mot de passe.
    """
    reset_url = f"{cfg.FRONTEND_URL}/reset-password?token={token}"
    subject = "Reinitialisation de votre mot de passe NAJAH-AI"

    html = f"""
    <!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">{_EMAIL_BASE_STYLE}</head>
    <body><div class="container">
      <div class="header"><h1>NAJAH-AI</h1><p>Reinitialisation du mot de passe</p></div>
      <div class="body">
        <p>Bonjour <strong>{prenom}</strong>,</p>
        <p>Une demande de reinitialisation de mot de passe a ete effectuee pour votre compte.</p>
        <div style="text-align:center;">
          <a href="{reset_url}" class="btn">Reinitialiser mon mot de passe</a>
        </div>
        <div class="info-box">
          Ce lien est valide pendant <strong>1 heure</strong>.<br>
          Si vous n'avez pas effectue cette demande, ignorez cet email.
        </div>
      </div>
      <div class="footer">NAJAH-AI &mdash; Unite AI2S &bull; ENSA Marrakech &bull; UCA</div>
    </div></body></html>
    """
    return _send(to_email, subject, html)

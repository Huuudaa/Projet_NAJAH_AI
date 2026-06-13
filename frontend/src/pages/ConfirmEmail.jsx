import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import api from '../api/client.js';

export default function ConfirmEmail() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState('loading'); // 'loading' | 'success' | 'error'
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendError, setResendError] = useState('');
  const [resendSuccess, setResendSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus('error');
      return;
    }

    let cancelled = false;

    api
      .get(`/api/auth/confirm/${token}`)
      .then(() => {
        if (!cancelled) setStatus('success');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    setResendError('');
    setResendSuccess(false);

    if (!resendEmail.trim()) {
      setResendError('Veuillez saisir votre adresse email.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resendEmail.trim())) {
      setResendError("L'adresse email n'est pas valide.");
      return;
    }

    setResendLoading(true);
    try {
      await api.post('/api/auth/resend-confirm', { email: resendEmail.trim() });
      setResendSuccess(true);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Une erreur est survenue. Veuillez reessayer.";
      setResendError(msg);
    } finally {
      setResendLoading(false);
    }
  };

  /* ─── Loading ─── */
  if (status === 'loading') {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <h1 className="auth-brand-title">NAJAH-AI</h1>
            <p className="auth-brand-subtitle">
              Plateforme pedagogique intelligente &middot; UCA / ENSA
            </p>
          </div>
          <div className="confirm-loading">
            <span className="spinner spinner--lg"></span>
            <p className="confirm-loading-text">Verification de votre lien de confirmation...</p>
          </div>
        </div>
      </div>
    );
  }

  /* ─── Success ─── */
  if (status === 'success') {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <h1 className="auth-brand-title">NAJAH-AI</h1>
            <p className="auth-brand-subtitle">
              Plateforme pedagogique intelligente &middot; UCA / ENSA
            </p>
          </div>

          <div className="confirm-state confirm-state--success">
            <div className="confirm-icon confirm-icon--success">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <h2 className="confirm-title">Email confirme</h2>
            <p className="confirm-message">
              Votre compte a ete active avec succes. Vous pouvez maintenant vous connecter et
              acceder a la plateforme NAJAH-AI.
            </p>
            <Link
              to="/login"
              className="btn btn-primary btn-full"
              style={{ textDecoration: 'none', textAlign: 'center', display: 'block' }}
            >
              Se connecter
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ─── Error ─── */
  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <h1 className="auth-brand-title">NAJAH-AI</h1>
          <p className="auth-brand-subtitle">
            Plateforme pedagogique intelligente &middot; UCA / ENSA
          </p>
        </div>

        <div className="confirm-state confirm-state--error">
          <div className="confirm-icon confirm-icon--error">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <h2 className="confirm-title">Lien invalide ou expire</h2>
          <p className="confirm-message">
            Ce lien de confirmation n'est plus valide. Il a peut-etre expire ou a deja ete utilise.
            Vous pouvez demander l'envoi d'un nouveau lien ci-dessous.
          </p>
        </div>

        {/* Resend form */}
        <div className="resend-section">
          <h3 className="resend-title">Renvoyer le lien de confirmation</h3>

          {resendSuccess ? (
            <div className="alert alert--success" role="alert">
              Un nouvel email de confirmation a ete envoye. Verifiez votre boite mail.
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleResend} noValidate>
              {resendError && (
                <div className="alert alert--danger" role="alert">
                  {resendError}
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="resend-email">
                  Adresse email
                </label>
                <input
                  id="resend-email"
                  type="email"
                  className="form-control"
                  placeholder="exemple@uca.ma"
                  value={resendEmail}
                  onChange={(e) => {
                    setResendEmail(e.target.value);
                    setResendError('');
                  }}
                  disabled={resendLoading}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={resendLoading}
              >
                {resendLoading ? (
                  <span className="btn-loader">
                    <span className="spinner spinner--sm"></span>
                    Envoi en cours...
                  </span>
                ) : (
                  "Renvoyer l'email de confirmation"
                )}
              </button>
            </form>
          )}
        </div>

        <div className="auth-footer">
          <Link to="/login" className="auth-link">
            Retour a la connexion
          </Link>
        </div>
      </div>
    </div>
  );
}

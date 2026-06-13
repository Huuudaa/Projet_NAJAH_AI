import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [activeTab, setActiveTab] = useState('professeur');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  const demoAccounts = {
    professeur: { email: 'zineb.achbarou@uca.ac.ma', password: 'prof12025' },
    etudiant:   { email: 'karim.ouali1@uca.ac.ma',   password: 'stu12025' },
  };

  const handleTabChange = (tab) => { setActiveTab(tab); setError(''); };

  const fillDemo = (role) => {
    setActiveTab(role);
    setEmail(demoAccounts[role].email);
    setPassword(demoAccounts[role].password);
    setDemoOpen(false);
  };

  const handleSubmit = useCallback(async (e) => {
    if (e) e.preventDefault();
    setError(''); setNeedsConfirm(false); setResendSuccess(false);
    if (!email.trim()) { setError('Veuillez saisir votre adresse email.'); return; }
    if (!password)     { setError('Veuillez saisir votre mot de passe.'); return; }
    setLoading(true);
    try {
      const { data } = await api.post('/api/auth/login', { email: email.trim(), password });
      const userData = {
        user_id: data.user_id, email: data.email, role: data.role,
        prenom: data.prenom, nom: data.nom, terms_accepted: data.terms_accepted,
      };
      login(data.token, userData);
      if (!userData.terms_accepted) navigate('/terms');
      else navigate('/dashboard');
    } catch (err) {
      if (err?.response?.data?.needs_confirm) setNeedsConfirm(true);
      const msg = err?.response?.data?.message || err?.response?.data?.error || 'Identifiants incorrects. Veuillez reessayer.';
      setError(msg);
    } finally { setLoading(false); }
  }, [email, password, navigate, login]);

  const handleResendConfirm = async () => {
    if (!email.trim()) { setError('Saisissez votre adresse email pour renvoyer la confirmation.'); return; }
    setResendLoading(true); setResendSuccess(false);
    try {
      await api.post('/api/auth/resend-confirm', { email: email.trim() });
      setResendSuccess(true); setError('');
    } catch (err) {
      setError(err?.response?.data?.message || err?.response?.data?.error || "Impossible de renvoyer l'email de confirmation.");
    } finally { setResendLoading(false); }
  };

  useEffect(() => {
    const handleKeyDown = (e) => { if (e.key === 'Enter') handleSubmit(null); };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleSubmit]);

  const s = styles;

  return (
    <div style={s.page}>
      {/* Colonne gauche — photo */}
      <div style={s.left}>
        <div style={s.leftOverlay} />
        <div style={s.leftContent}>
          <div style={s.leftLogo}>
            <div style={s.logoMark}><span style={{ color: '#fff', fontWeight: 500, fontSize: '16px' }}>N</span></div>
            <span style={s.logoName}>Najah<span style={{ color: '#F5A85A' }}>AI</span></span>
          </div>
          <div style={s.leftQuote}>
            <span style={s.quoteMark}>"</span>
            Chaque connexion est une étape de plus vers la réussite.
          </div>
          <p style={s.leftSub}>
            NajahAI accompagne étudiants et professeurs tout au long du parcours académique — avec des données, pas des suppositions.
          </p>
          <div style={s.leftStats}>
            {[['1 200+', 'Étudiants actifs'], ['48', 'Professeurs'], ['6', 'Filières']].map(([n, l]) => (
              <div key={l}>
                <div style={s.statNum}>{n}</div>
                <div style={s.statLabel}>{l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Colonne droite — formulaire */}
      <div style={s.right}>
        <div style={s.formWrap}>
          <h2 style={s.formTitle}>Connexion</h2>
          <p style={s.formSub}>Bon retour — entrez vos identifiants pour accéder à votre espace.</p>

          {/* Tabs rôle */}
          <div style={s.tabs}>
            {['professeur', 'etudiant'].map(tab => (
              <button key={tab} type="button" onClick={() => handleTabChange(tab)} style={{
                ...s.tab, ...(activeTab === tab ? s.tabActive : {}),
              }}>
                {tab === 'professeur' ? 'Professeur' : 'Étudiant'}
              </button>
            ))}
          </div>

          {error && <div style={s.alertDanger}>{error}</div>}
          {resendSuccess && <div style={s.alertSuccess}>Un nouvel email de confirmation a été envoyé. Vérifiez votre boite mail.</div>}

          {needsConfirm && (
            <div style={{ marginBottom: '16px', textAlign: 'center' }}>
              <button type="button" style={s.btnPrimary} onClick={handleResendConfirm} disabled={resendLoading}>
                {resendLoading ? 'Envoi en cours...' : "Renvoyer l'email de confirmation"}
              </button>
              <Link to="/confirm-email" style={s.link}>J'ai déjà un lien de confirmation</Link>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div style={s.formGroup}>
              <label style={s.label} htmlFor="login-email">Adresse email</label>
              <input id="login-email" type="email" style={s.input}
                placeholder="exemple@uca.ac.ma" value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email" autoFocus disabled={loading}
              />
            </div>
            <div style={s.formGroup}>
              <label style={s.label} htmlFor="login-password">Mot de passe</label>
              <div style={{ position: 'relative' }}>
                <input id="login-password" type={showPassword ? 'text' : 'password'}
                  style={{ ...s.input, paddingRight: '44px' }}
                  placeholder="Votre mot de passe" value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password" disabled={loading}
                />
                <button type="button" tabIndex={-1} onClick={() => setShowPassword(v => !v)}
                  style={s.eyeBtn} aria-label={showPassword ? 'Masquer' : 'Afficher'}>
                  {showPassword
                    ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
            </div>

            <button type="submit" style={{ ...s.btnPrimary, width: '100%', marginTop: '8px' }} disabled={loading}>
              {loading ? 'Connexion en cours...' : 'Se connecter'}
            </button>
          </form>

          <p style={s.switchText}>
            Pas encore de compte ?{' '}
            <Link to="/register" style={s.link}>Créer un compte</Link>
          </p>
          <p style={s.switchText}>
            <Link to="/" style={s.link}>← Retour à l'accueil</Link>
          </p>

          {/* Comptes démo */}
          <div style={s.demoSection}>
            <button type="button" style={s.demoToggle} onClick={() => setDemoOpen(v => !v)}>
              <span>Comptes de démonstration</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                style={{ transform: demoOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}>
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            {demoOpen && (
              <div style={s.demoPanel}>
                {(['professeur', 'etudiant']).map(role => (
                  <div key={role} style={s.demoAccount}>
                    <span style={{ ...s.demoBadge, background: role === 'professeur' ? '#EEF2F9' : '#FEF0E3', color: role === 'professeur' ? '#1D3A6E' : '#D4782A' }}>
                      {role === 'professeur' ? 'Professeur' : 'Étudiant'}
                    </span>
                    <div style={s.demoField}><span style={s.demoLabel}>Email</span><code style={s.demoVal}>{demoAccounts[role].email}</code></div>
                    <div style={s.demoField}><span style={s.demoLabel}>Mot de passe</span><code style={s.demoVal}>{demoAccounts[role].password}</code></div>
                    <button type="button" style={s.demoUseBtn} onClick={() => fillDemo(role)}>Utiliser ce compte</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { display: 'flex', minHeight: '100vh', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  left: {
    flex: '0 0 45%', position: 'relative',
    backgroundImage: 'url(https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&q=80)',
    backgroundSize: 'cover', backgroundPosition: 'center',
  },
  leftOverlay: {
    position: 'absolute', inset: 0,
    background: 'linear-gradient(160deg, rgba(29,58,110,0.92) 0%, rgba(29,58,110,0.75) 100%)',
  },
  leftContent: { position: 'relative', zIndex: 1, padding: '3rem', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' },
  leftLogo: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '3rem' },
  logoMark: { width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  logoName: { fontSize: '18px', fontWeight: 500, color: '#fff' },
  leftQuote: { fontSize: '24px', fontWeight: 500, color: '#fff', lineHeight: 1.4, marginBottom: '1.5rem', letterSpacing: '-0.3px' },
  quoteMark: { color: '#F5A85A', fontSize: '48px', lineHeight: 0, verticalAlign: '-14px', marginRight: '4px' },
  leftSub: { fontSize: '14px', color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, maxWidth: '340px', marginBottom: '3rem' },
  leftStats: { display: 'flex', gap: '2rem' },
  statNum: { fontSize: '22px', fontWeight: 500, color: '#fff' },
  statLabel: { fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginTop: '2px' },
  right: { flex: 1, background: '#FAFAF8', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' },
  formWrap: { width: '100%', maxWidth: '400px' },
  formTitle: { fontSize: '26px', fontWeight: 500, color: '#1A1A1A', marginBottom: '6px', letterSpacing: '-0.3px' },
  formSub: { fontSize: '14px', color: '#777', marginBottom: '2rem' },
  tabs: { display: 'flex', border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden', marginBottom: '1.5rem' },
  tab: { flex: 1, padding: '9px', fontSize: '14px', border: 'none', background: '#fff', cursor: 'pointer', color: '#666' },
  tabActive: { background: '#1D3A6E', color: '#fff' },
  formGroup: { marginBottom: '1.25rem' },
  label: { fontSize: '13px', fontWeight: 500, color: '#444', marginBottom: '6px', display: 'block' },
  input: { width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #ddd', background: '#fff', fontSize: '14px', color: '#1A1A1A', outline: 'none', boxSizing: 'border-box' },
  eyeBtn: { position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#888', padding: '4px' },
  btnPrimary: { padding: '11px 20px', borderRadius: '8px', background: '#1D3A6E', color: '#fff', fontSize: '14px', border: 'none', cursor: 'pointer', fontWeight: 500 },
  alertDanger: { background: '#FCEBEB', border: '1px solid #F09595', color: '#A32D2D', borderRadius: '8px', padding: '10px 14px', marginBottom: '16px', fontSize: '14px' },
  alertSuccess: { background: '#EAF3DE', border: '1px solid #97C459', color: '#3B6D11', borderRadius: '8px', padding: '10px 14px', marginBottom: '16px', fontSize: '14px' },
  switchText: { textAlign: 'center', fontSize: '13px', color: '#777', marginTop: '1rem' },
  link: { color: '#1D3A6E', fontWeight: 500, textDecoration: 'none' },
  demoSection: { marginTop: '1.5rem', borderTop: '0.5px solid #e0ddd6', paddingTop: '1rem' },
  demoToggle: { width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: '#888', padding: '4px 0' },
  demoPanel: { marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '12px' },
  demoAccount: { background: '#F7F5F0', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' },
  demoBadge: { display: 'inline-block', fontSize: '11px', fontWeight: 500, padding: '3px 8px', borderRadius: '4px', alignSelf: 'flex-start' },
  demoField: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  demoLabel: { fontSize: '12px', color: '#888' },
  demoVal: { fontSize: '12px', color: '#1A1A1A', background: '#fff', padding: '2px 6px', borderRadius: '4px', border: '0.5px solid #ddd' },
  demoUseBtn: { alignSelf: 'flex-end', fontSize: '12px', color: '#1D3A6E', background: 'none', border: '1px solid #1D3A6E', borderRadius: '6px', padding: '4px 12px', cursor: 'pointer', marginTop: '4px' },
};
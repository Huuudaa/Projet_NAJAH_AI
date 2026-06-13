import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api/client.js';

const FILIERES = [
  { value: 'IA et Data',      label: 'IA et Data' },
  { value: 'Informatique',    label: 'Informatique' },
  { value: 'Genie Logiciel',  label: 'Génie Logiciel' },
];

const ANNEES = [
  { value: '3', label: '3ème année' },
  { value: '4', label: '4ème année' },
  { value: '5', label: '5ème année' },
];

function validate(fields) {
  const errors = {};
  if (!fields.prenom.trim()) errors.prenom = 'Le prénom est requis.';
  if (!fields.nom.trim())    errors.nom    = 'Le nom est requis.';
  if (!fields.email.trim()) {
    errors.email = "L'adresse email est requise.";
  } else if (!/^[^\s@]+@uca\.ac\.ma$/.test(fields.email.trim())) {
    errors.email = "L'adresse email doit être une adresse UCA officielle : prenom.nom@uca.ac.ma";
  }
  if (!fields.password) {
    errors.password = 'Le mot de passe est requis.';
  } else if (fields.password.length < 8) {
    errors.password = 'Le mot de passe doit comporter au moins 8 caractères.';
  }
  if (!fields.confirmPassword) {
    errors.confirmPassword = 'Veuillez confirmer votre mot de passe.';
  } else if (fields.password !== fields.confirmPassword) {
    errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
  }
  if (fields.role === 'etudiant') {
    if (!fields.filiere) errors.filiere = 'La filière est requise.';
    if (!fields.annee)   errors.annee   = "L'année est requise.";
  }
  if (fields.role === 'professeur') {
    if (!fields.specialite.trim()) errors.specialite = 'La spécialité est requise.';
  }
  return errors;
}

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    prenom: '', nom: '', email: '', role: 'etudiant',
    password: '', confirmPassword: '', filiere: '', annee: '', specialite: '', bureau: '',
  });
  const [showPassword, setShowPassword]   = useState(false);
  const [showConfirm, setShowConfirm]     = useState(false);
  const [errors, setErrors]               = useState({});
  const [globalError, setGlobalError]     = useState('');
  const [success, setSuccess]             = useState(false);
  const [successToken, setSuccessToken]   = useState('');
  const [loading, setLoading]             = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const set = (field) => (e) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
    setErrors(prev => ({ ...prev, [field]: undefined }));
    setGlobalError('');
  };

  const setRole = (role) => {
    setForm(prev => ({ ...prev, role, filiere: '', annee: '', specialite: '', bureau: '' }));
    setErrors({}); setGlobalError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGlobalError('');
    const fieldErrors = validate(form);
    if (Object.keys(fieldErrors).length > 0) { setErrors(fieldErrors); return; }
    if (!termsAccepted) { setGlobalError("Vous devez accepter les termes d'utilisation pour créer un compte."); return; }
    setLoading(true);
    try {
      const payload = { prenom: form.prenom.trim(), nom: form.nom.trim(), email: form.email.trim(), role: form.role, password: form.password };
      if (form.role === 'etudiant') { payload.filiere = form.filiere; payload.annee = form.annee; }
      else { payload.specialite = form.specialite.trim(); payload.bureau = form.bureau.trim(); }
      const res = await api.post('/api/auth/register', payload);
      if (res.data?.token) setSuccessToken(res.data.token);
      setSuccess(true);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.response?.data?.error || "Une erreur est survenue lors de l'inscription. Veuillez réessayer.";
      setGlobalError(msg);
    } finally { setLoading(false); }
  };

  const s = styles;

  if (success) {
    return (
      <div style={s.page}>
        <div style={s.left}>
          <div style={s.leftOverlay} />
          <LeftContent />
        </div>
        <div style={s.right}>
          <div style={s.formWrap}>
            <div style={{ textAlign: 'center', padding: '2rem 0' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#EAF3DE', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#3B6D11" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <h2 style={{ ...s.formTitle, textAlign: 'center' }}>Inscription réussie</h2>
              <p style={{ fontSize: '14px', color: '#666', lineHeight: 1.6, margin: '0.75rem 0 1.5rem' }}>
                Un email de confirmation a été envoyé à votre adresse.<br />
                Vérifiez votre boite mail et cliquez sur le lien pour activer votre compte.
              </p>
              {successToken && (
                <div style={{ background: '#EDF3FB', border: '1px solid #7B9EC7', padding: '16px', borderRadius: '8px', marginBottom: '1.5rem' }}>
                  <p style={{ fontSize: '13px', fontWeight: 500, color: '#2D3748', marginBottom: '10px' }}>Simulation d'email (Mode Développement)</p>
                  <Link to={`/confirm-email?token=${successToken}`} style={{ display: 'inline-block', padding: '8px 16px', fontSize: '13px', borderRadius: '6px', color: '#fff', background: '#1D3A6E', textDecoration: 'none' }}>
                    Confirmer le compte directement
                  </Link>
                </div>
              )}
              <Link to="/login" style={{ display: 'block', textAlign: 'center', padding: '11px', background: '#1D3A6E', color: '#fff', borderRadius: '8px', textDecoration: 'none', fontSize: '14px', fontWeight: 500 }}>
                Retour à la connexion
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const EyeIcon = ({ show }) => show
    ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
    : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>;

  return (
    <div style={s.page}>
      <div style={s.left}>
        <div style={s.leftOverlay} />
        <LeftContent />
      </div>
      <div style={{ ...s.right, alignItems: 'flex-start', overflowY: 'auto' }}>
        <div style={{ ...s.formWrap, padding: '3rem 0' }}>
          <h2 style={s.formTitle}>Créer un compte</h2>
          <p style={s.formSub}>Choisissez votre profil et remplissez le formulaire.</p>

          {/* Toggle rôle */}
          <div style={s.tabs}>
            {['etudiant', 'professeur'].map(role => (
              <button key={role} type="button" onClick={() => setRole(role)} style={{ ...s.tab, ...(form.role === role ? s.tabActive : {}) }}>
                {role === 'etudiant' ? 'Étudiant' : 'Professeur'}
              </button>
            ))}
          </div>

          {globalError && <div style={s.alertDanger}>{globalError}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div style={s.row2}>
              <div style={s.formGroup}>
                <label style={s.label}>Prénom <span style={{ color: '#E24B4A' }}>*</span></label>
                <input type="text" style={{ ...s.input, ...(errors.prenom ? s.inputErr : {}) }}
                  placeholder="Votre prénom" value={form.prenom} onChange={set('prenom')} disabled={loading} />
                {errors.prenom && <p style={s.errMsg}>{errors.prenom}</p>}
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Nom <span style={{ color: '#E24B4A' }}>*</span></label>
                <input type="text" style={{ ...s.input, ...(errors.nom ? s.inputErr : {}) }}
                  placeholder="Votre nom" value={form.nom} onChange={set('nom')} disabled={loading} />
                {errors.nom && <p style={s.errMsg}>{errors.nom}</p>}
              </div>
            </div>

            <div style={s.formGroup}>
              <label style={s.label}>Adresse email <span style={{ color: '#E24B4A' }}>*</span></label>
              <input type="email" style={{ ...s.input, ...(errors.email ? s.inputErr : {}) }}
                placeholder="prenom.nom@uca.ac.ma" value={form.email} onChange={set('email')}
                autoComplete="email" disabled={loading} />
              {errors.email && <p style={s.errMsg}>{errors.email}</p>}
            </div>

            <div style={s.row2}>
              <div style={s.formGroup}>
                <label style={s.label}>Mot de passe <span style={{ color: '#E24B4A' }}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <input type={showPassword ? 'text' : 'password'}
                    style={{ ...s.input, paddingRight: '40px', ...(errors.password ? s.inputErr : {}) }}
                    placeholder="Min. 8 caractères" value={form.password} onChange={set('password')}
                    autoComplete="new-password" disabled={loading} />
                  <button type="button" tabIndex={-1} onClick={() => setShowPassword(v => !v)} style={s.eyeBtn}>
                    <EyeIcon show={showPassword} />
                  </button>
                </div>
                {errors.password && <p style={s.errMsg}>{errors.password}</p>}
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Confirmer <span style={{ color: '#E24B4A' }}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <input type={showConfirm ? 'text' : 'password'}
                    style={{ ...s.input, paddingRight: '40px', ...(errors.confirmPassword ? s.inputErr : {}) }}
                    placeholder="Répétez le mot de passe" value={form.confirmPassword} onChange={set('confirmPassword')}
                    autoComplete="new-password" disabled={loading} />
                  <button type="button" tabIndex={-1} onClick={() => setShowConfirm(v => !v)} style={s.eyeBtn}>
                    <EyeIcon show={showConfirm} />
                  </button>
                </div>
                {errors.confirmPassword && <p style={s.errMsg}>{errors.confirmPassword}</p>}
              </div>
            </div>

            {/* Champs étudiant */}
            {form.role === 'etudiant' && (
              <div style={s.row2}>
                <div style={s.formGroup}>
                  <label style={s.label}>Filière <span style={{ color: '#E24B4A' }}>*</span></label>
                  <select style={{ ...s.input, ...(errors.filiere ? s.inputErr : {}) }}
                    value={form.filiere} onChange={set('filiere')} disabled={loading}>
                    <option value="">-- Sélectionner --</option>
                    {FILIERES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </select>
                  {errors.filiere && <p style={s.errMsg}>{errors.filiere}</p>}
                </div>
                <div style={s.formGroup}>
                  <label style={s.label}>Année <span style={{ color: '#E24B4A' }}>*</span></label>
                  <select style={{ ...s.input, ...(errors.annee ? s.inputErr : {}) }}
                    value={form.annee} onChange={set('annee')} disabled={loading}>
                    <option value="">-- Sélectionner --</option>
                    {ANNEES.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </select>
                  {errors.annee && <p style={s.errMsg}>{errors.annee}</p>}
                </div>
              </div>
            )}

            {/* Champs professeur */}
            {form.role === 'professeur' && (
              <div style={s.row2}>
                <div style={s.formGroup}>
                  <label style={s.label}>Spécialité <span style={{ color: '#E24B4A' }}>*</span></label>
                  <input type="text" style={{ ...s.input, ...(errors.specialite ? s.inputErr : {}) }}
                    placeholder="ex. Machine Learning" value={form.specialite} onChange={set('specialite')} disabled={loading} />
                  {errors.specialite && <p style={s.errMsg}>{errors.specialite}</p>}
                </div>
                <div style={s.formGroup}>
                  <label style={s.label}>Bureau</label>
                  <input type="text" style={s.input}
                    placeholder="ex. B204" value={form.bureau} onChange={set('bureau')} disabled={loading} />
                </div>
              </div>
            )}

            {/* CGU */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', margin: '4px 0 20px' }}>
              <input id="reg-terms" type="checkbox" checked={termsAccepted}
                onChange={e => { setTermsAccepted(e.target.checked); setGlobalError(''); }}
                disabled={loading} style={{ marginTop: '3px', width: '16px', height: '16px', flexShrink: 0, accentColor: '#1D3A6E' }} />
              <label htmlFor="reg-terms" style={{ fontSize: '13px', color: '#555', lineHeight: 1.5, cursor: 'pointer' }}>
                J'ai lu et j'accepte les{' '}
                <a href="/terms-read" target="_blank" rel="noopener noreferrer" style={{ color: '#1D3A6E', fontWeight: 500 }}>
                  termes d'utilisation
                </a>{' '}
                de la plateforme NAJAH-AI et j'autorise le traitement de mes données pédagogiques conformément au RGPD.
              </label>
            </div>

            <button type="submit" style={{ ...s.btnPrimary, width: '100%' }} disabled={loading}>
              {loading ? 'Création du compte...' : 'Créer mon compte'}
            </button>
          </form>

          <p style={s.switchText}>
            Déjà un compte ?{' '}<Link to="/login" style={s.link}>Se connecter</Link>
          </p>
          <p style={s.switchText}>
            <Link to="/" style={s.link}>← Retour à l'accueil</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function LeftContent() {
  return (
    <div style={{ position: 'relative', zIndex: 1, padding: '3rem', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '3rem' }}>
        <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ color: '#fff', fontWeight: 500, fontSize: '16px' }}>N</span>
        </div>
        <span style={{ fontSize: '18px', fontWeight: 500, color: '#fff' }}>Najah<span style={{ color: '#F5A85A' }}>AI</span></span>
      </div>
      <div style={{ fontSize: '24px', fontWeight: 500, color: '#fff', lineHeight: 1.4, marginBottom: '1.5rem', letterSpacing: '-0.3px' }}>
        <span style={{ color: '#F5A85A', fontSize: '48px', lineHeight: 0, verticalAlign: '-14px', marginRight: '4px' }}>"</span>
        Votre parcours commence ici. Chaque donnée compte, chaque progrès aussi.
      </div>
      <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, maxWidth: '340px', marginBottom: '3rem' }}>
        En créant votre compte, vous rejoignez une plateforme qui suit vos progrès et vous aide à rester sur la bonne voie.
      </p>
      <div style={{ display: 'flex', gap: '2rem' }}>
        {[['100%', 'Données privées'], ['2 min', 'Pour s\'inscrire'], ['RGPD', 'Conforme']].map(([n, l]) => (
          <div key={l}>
            <div style={{ fontSize: '20px', fontWeight: 500, color: '#fff' }}>{n}</div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginTop: '2px' }}>{l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const styles = {
  page: { display: 'flex', minHeight: '100vh', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  left: {
    flex: '0 0 42%', position: 'relative',
    backgroundImage: 'url(https://images.unsplash.com/photo-1509062522246-3755977927d7?w=1200&q=80)',
    backgroundSize: 'cover', backgroundPosition: 'center',
  },
  leftOverlay: { position: 'absolute', inset: 0, background: 'linear-gradient(160deg, rgba(29,58,110,0.93) 0%, rgba(29,58,110,0.78) 100%)' },
  right: { flex: 1, background: '#FAFAF8', display: 'flex', justifyContent: 'center', padding: '0 2rem' },
  formWrap: { width: '100%', maxWidth: '420px' },
  formTitle: { fontSize: '26px', fontWeight: 500, color: '#1A1A1A', marginBottom: '6px', letterSpacing: '-0.3px' },
  formSub: { fontSize: '14px', color: '#777', marginBottom: '1.75rem' },
  tabs: { display: 'flex', border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden', marginBottom: '1.5rem' },
  tab: { flex: 1, padding: '9px', fontSize: '14px', border: 'none', background: '#fff', cursor: 'pointer', color: '#666' },
  tabActive: { background: '#1D3A6E', color: '#fff' },
  formGroup: { marginBottom: '1rem' },
  row2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' },
  label: { fontSize: '13px', fontWeight: 500, color: '#444', marginBottom: '5px', display: 'block' },
  input: { width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #ddd', background: '#fff', fontSize: '14px', color: '#1A1A1A', outline: 'none', boxSizing: 'border-box' },
  inputErr: { borderColor: '#E24B4A' },
  eyeBtn: { position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#888', padding: '4px' },
  btnPrimary: { padding: '11px 20px', borderRadius: '8px', background: '#1D3A6E', color: '#fff', fontSize: '15px', border: 'none', cursor: 'pointer', fontWeight: 500 },
  alertDanger: { background: '#FCEBEB', border: '1px solid #F09595', color: '#A32D2D', borderRadius: '8px', padding: '10px 14px', marginBottom: '16px', fontSize: '14px' },
  switchText: { textAlign: 'center', fontSize: '13px', color: '#777', marginTop: '1rem' },
  link: { color: '#1D3A6E', fontWeight: 500, textDecoration: 'none' },
  errMsg: { fontSize: '12px', color: '#E24B4A', marginTop: '4px' },
};
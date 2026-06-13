import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Spinner from '../../components/Spinner';
import { makeAnonymousId } from '../../utils/anonymize';

/* ─── Palette ─────────────────────────────────────── */
const COLOR = {
  primary: '#7B9EC7',
  danger:  '#D4848A',
  success: '#8BB5A5',
  warning: '#D4B896',
  bg:      '#F8F6F3',
  text:    '#2D3748',
  muted:   '#718096',
  border:  '#E2DDD8',
};

/* ─── Helpers ─────────────────────────────────────── */
const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  try {
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return dateStr;
  }
};

const getInitials = (prenom, nom) => {
  const p = (prenom || '').trim().charAt(0).toUpperCase();
  const n = (nom    || '').trim().charAt(0).toUpperCase();
  return (p + n) || '?';
};

const roleLabel = (role) => {
  if (!role) return 'Etudiant';
  const r = role.toLowerCase();
  if (r === 'admin')      return 'Administrateur';
  if (r === 'enseignant') return 'Enseignant';
  if (r === 'etudiant')   return 'Etudiant';
  return role;
};

const roleBadge = (role) => {
  if (!role) return 'primary';
  const r = role.toLowerCase();
  if (r === 'admin')      return 'danger';
  if (r === 'enseignant') return 'warning';
  return 'primary';
};

/* ─── Avatar ──────────────────────────────────────── */
const Avatar = ({ prenom, nom, size = 80 }) => (
  <div style={{
    width:           size,
    height:          size,
    borderRadius:    '50%',
    background:      `linear-gradient(135deg, ${COLOR.primary}, #5A7EA8)`,
    display:         'flex',
    alignItems:      'center',
    justifyContent:  'center',
    fontSize:        size * 0.35,
    fontWeight:      700,
    color:           '#fff',
    letterSpacing:   '0.05em',
    flexShrink:      0,
    userSelect:      'none',
    boxShadow:       '0 3px 10px rgba(123,158,199,0.35)',
  }}>
    {getInitials(prenom, nom)}
  </div>
);

/* ─── Form Field ──────────────────────────────────── */
const Field = ({ label, name, value, onChange, readOnly, type = 'text', options }) => {
  const inputStyle = {
    ...styles.input,
    background: readOnly ? '#EDEAE5' : '#fff',
    color:      readOnly ? COLOR.muted : COLOR.text,
    cursor:     readOnly ? 'not-allowed' : 'text',
  };

  return (
    <div style={styles.fieldGroup}>
      <label style={styles.label} htmlFor={name}>{label}</label>
      {options ? (
        <select
          id={name}
          name={name}
          value={value || ''}
          onChange={onChange}
          disabled={readOnly}
          style={{ ...inputStyle, appearance: 'auto' }}
        >
          <option value="">Selectionner...</option>
          {options.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ) : (
        <input
          id={name}
          name={name}
          type={type}
          value={value || ''}
          onChange={onChange}
          readOnly={readOnly}
          style={inputStyle}
        />
      )}
      {readOnly && (
        <p style={{ fontSize: 11, color: COLOR.muted, margin: '3px 0 0', fontStyle: 'italic' }}>
          Ce champ ne peut pas etre modifie.
        </p>
      )}
    </div>
  );
};

/* ─── Section Header ──────────────────────────────── */
const SectionHeader = ({ title, subtitle }) => (
  <div style={{ marginBottom: 16 }}>
    <h2 style={styles.sectionTitle}>{title}</h2>
    {subtitle && <p style={styles.sectionDesc}>{subtitle}</p>}
    <div style={styles.divider} />
  </div>
);

/* ─── Main Component ──────────────────────────────── */
export default function Profil() {
  const navigate = useNavigate();

  const [profile,     setProfile]     = useState(null);
  const [form,        setForm]        = useState({});
  const [loading,     setLoading]     = useState(true);
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState(null);
  const [success,     setSuccess]     = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [dirtyForm,   setDirtyForm]   = useState(false);

  /* ── Erasure request states ── */
  const [erasureStatus, setErasureStatus] = useState(null);
  const [showErasureModal, setShowErasureModal] = useState(false);
  const [erasureReason, setErasureReason] = useState('');
  const [requestingErasure, setRequestingErasure] = useState(false);

  /* ── Fetch profile ── */
  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/api/profile');
      const p   = res.data;
      setProfile(p);
      setForm({
        prenom:  p.prenom  || p.first_name  || '',
        nom:     p.nom     || p.last_name   || '',
        email:   p.email   || '',
        filiere: p.filiere || p.department  || '',
        annee:   p.annee   || p.year        || '',
      });
      // Fetch erasure request status
      try {
        const reqRes = await api.get('/api/student/me/erasure-request-status');
        setErasureStatus(reqRes.data);
      } catch (err) {
        // silent fail for status
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors du chargement du profil.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  /* ── Handle form change ── */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    setDirtyForm(true);
    setSuccess(null);
  };

  /* ── Save changes ── */
  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.prenom.trim() || !form.nom.trim()) {
      setError('Le prenom et le nom sont obligatoires.');
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.put('/api/profile', {
        prenom:  form.prenom,
        nom:     form.nom,
        filiere: form.filiere,
        annee:   form.annee,
      });
      setProfile(prev => ({ ...prev, ...res.data }));
      setDirtyForm(false);
      setSuccess('Votre profil a ete mis a jour avec succes.');
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la mise a jour du profil.');
    } finally {
      setSaving(false);
    }
  };

  /* ── Download personal data ── */
  const handleDownload = async () => {
    if (!profile?.id && !profile?.user_id) return;
    const uid = profile.id || profile.user_id;
    setDownloading(true);
    setError(null);
    try {
      const res = await api.get(`/api/student/${uid}/export`, { responseType: 'blob' });
      const url  = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href     = url;
      link.download = `mes_donnees_${uid}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors du telechargement des donnees.');
    } finally {
      setDownloading(false);
    }
  };

  /* ── Request Erasure ── */
  const handleRequestErasure = async () => {
    if (!erasureReason.trim()) return;
    setRequestingErasure(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.post('/api/student/me/request-erasure', { reason: erasureReason });
      setSuccess(res.data?.message || "Votre demande a été soumise avec succès.");
      setErasureStatus({ has_request: true, status: 'pending' });
      setShowErasureModal(false);
    } catch (err) {
      setError(err.response?.data?.error || "Erreur lors de la soumission de la demande.");
    } finally {
      setRequestingErasure(false);
    }
  };

  /* ── Loading ── */
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
        <Spinner />
      </div>
    );
  }

  /* ── Error (initial load) ── */
  if (!profile && error) {
    return (
      <div style={styles.errorBox}>
        <strong>Erreur :</strong> {error}
      </div>
    );
  }

  const fullName    = `${profile?.prenom || profile?.first_name || ''} ${profile?.nom || profile?.last_name || ''}`.trim();
  const acceptedAt  = profile?.terms_accepted_at || profile?.accepted_terms_at;
  const createdAt   = profile?.created_at        || profile?.date_creation;
  const lastLogin   = profile?.last_login        || profile?.derniere_connexion;

  return (
    <div style={styles.page}>

      {/* ── Page Title ── */}
      <h1 style={styles.pageTitle}>Mon profil</h1>
      <p style={styles.pageSubtitle}>
        Gerez vos informations personnelles et vos preferences de compte.
      </p>

      {/* ── Feedback ── */}
      {error && (
        <div style={styles.errorBox}><strong>Erreur :</strong> {error}</div>
      )}
      {success && (
        <div style={styles.successBox}>{success}</div>
      )}

      {/* ── Profile Identity Card ── */}
      <Card style={{ padding: '28px 32px', marginBottom: 28 }}>
        <div style={styles.identityRow}>
          <Avatar prenom={form.prenom} nom={form.nom} size={80} />
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: COLOR.text, margin: '0 0 4px' }}>
              {fullName || 'Utilisateur'}
            </h2>
            <p style={{ fontSize: 14, color: COLOR.muted, margin: '0 0 6px' }}>
              {profile?.email}
            </p>
            {profile?.user_id && (
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: '#EDF3FB', border: '1px solid #C3D7EE',
                borderRadius: 6, padding: '4px 10px', marginBottom: 10,
                fontSize: 12, color: '#3A5A80',
              }}>
                <span>🔒</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                  ID anonyme : {makeAnonymousId(profile.user_id)}
                </span>
                <span style={{ color: COLOR.muted, fontWeight: 400 }}>
                  (votre identifiant visible par votre professeur)
                </span>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Badge variant={roleBadge(profile?.role)}>
                {roleLabel(profile?.role)}
              </Badge>
              {profile?.filiere && (
                <Badge variant="secondary">{profile.filiere}</Badge>
              )}
              {profile?.annee && (
                <Badge variant="secondary">Annee {profile.annee}</Badge>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* ── Edit Form ── */}
      <Card style={{ padding: '28px 32px', marginBottom: 28 }}>
        <SectionHeader
          title="Informations personnelles"
          subtitle="Mettez a jour vos coordonnees. L'adresse email est geree par l'administration."
        />
        <form onSubmit={handleSave}>
          <div style={styles.formGrid}>
            <Field
              label="Prenom"
              name="prenom"
              value={form.prenom}
              onChange={handleChange}
            />
            <Field
              label="Nom"
              name="nom"
              value={form.nom}
              onChange={handleChange}
            />
            <Field
              label="Adresse email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              readOnly
            />
            <Field
              label="Filiere"
              name="filiere"
              value={form.filiere}
              onChange={handleChange}
              options={[
                { value: 'Informatique',         label: 'Informatique' },
                { value: 'Mathematiques',        label: 'Mathematiques' },
                { value: 'Physique',             label: 'Physique' },
                { value: 'Chimie',               label: 'Chimie' },
                { value: 'Genie civil',          label: 'Genie civil' },
                { value: 'Genie electrique',     label: 'Genie electrique' },
                { value: 'Sciences economiques', label: 'Sciences economiques' },
                { value: 'Droit',                label: 'Droit' },
                { value: 'Medecine',             label: 'Medecine' },
                { value: 'Autre',                label: 'Autre' },
              ]}
            />
            <Field
              label="Annee d'etude"
              name="annee"
              value={form.annee}
              onChange={handleChange}
              options={[
                { value: '1', label: '1ere annee' },
                { value: '2', label: '2eme annee' },
                { value: '3', label: '3eme annee' },
                { value: '4', label: '4eme annee' },
                { value: '5', label: '5eme annee' },
              ]}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 24 }}>
            <button
              type="submit"
              disabled={saving || !dirtyForm}
              style={{
                ...styles.btnPrimary,
                opacity: saving || !dirtyForm ? 0.6 : 1,
                cursor:  saving || !dirtyForm ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </button>
            {dirtyForm && !saving && (
              <button
                type="button"
                onClick={() => {
                  fetchProfile();
                  setDirtyForm(false);
                  setError(null);
                }}
                style={styles.btnSecondary}
              >
                Annuler
              </button>
            )}
          </div>
        </form>
      </Card>

      {/* ── Security Section ── */}
      <Card style={{ padding: '24px 32px', marginBottom: 28 }}>
        <SectionHeader
          title="Securite de la session"
          subtitle="Informations relatives a votre compte et a vos acces."
        />
        <div style={styles.infoGrid}>
          <div style={styles.infoItem}>
            <p style={styles.infoLabel}>Date de creation du compte</p>
            <p style={styles.infoValue}>{formatDate(createdAt)}</p>
          </div>
          <div style={styles.infoItem}>
            <p style={styles.infoLabel}>Derniere connexion</p>
            <p style={styles.infoValue}>{formatDate(lastLogin)}</p>
          </div>
          {profile?.ip_address && (
            <div style={styles.infoItem}>
              <p style={styles.infoLabel}>Adresse IP (derniere session)</p>
              <p style={styles.infoValue}>{profile.ip_address}</p>
            </div>
          )}
          {profile?.user_agent && (
            <div style={styles.infoItem}>
              <p style={styles.infoLabel}>Navigateur</p>
              <p style={{ ...styles.infoValue, fontSize: 12 }}>{profile.user_agent}</p>
            </div>
          )}
        </div>
      </Card>

      {/* ── Terms Section ── */}
      <Card style={{ padding: '24px 32px', marginBottom: 28 }}>
        <SectionHeader
          title="Termes d'utilisation"
          subtitle="Informations relatives a votre acceptation des conditions generales."
        />
        <div style={styles.termsRow}>
          <div>
            {acceptedAt ? (
              <p style={{ fontSize: 14, color: COLOR.text, margin: '0 0 8px' }}>
                Vous avez accepte les termes et conditions d'utilisation le{' '}
                <strong>{formatDate(acceptedAt)}</strong>.
              </p>
            ) : (
              <p style={{ fontSize: 14, color: COLOR.muted, margin: '0 0 8px', fontStyle: 'italic' }}>
                Aucune date d'acceptation enregistree.
              </p>
            )}
            <p style={{ fontSize: 13, color: COLOR.muted, margin: 0, lineHeight: 1.6 }}>
              En utilisant NAJAH, vous acceptez le traitement de vos donnees d'engagement
              dans le cadre de la detection precoce du decrochage scolaire.
            </p>
          </div>
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              onClick={() => navigate('/terms?mode=read')}
              style={styles.btnOutline}
            >
              Relire les termes
            </button>
          </div>
        </div>
      </Card>

      {/* ── Data Management Section ── */}
      <Card style={{ padding: '24px 32px' }}>
        <SectionHeader
          title="Gestion de mes donnees"
          subtitle="Exercez vos droits conformement au Reglement General sur la Protection des Donnees (RGPD)."
        />

        <div style={styles.dataActions}>

          {/* Link to consents */}
          <div style={styles.dataActionItem}>
            <div>
              <p style={{ fontWeight: 600, fontSize: 14, color: COLOR.text, margin: '0 0 3px' }}>
                Gestion des consentements
              </p>
              <p style={{ fontSize: 13, color: COLOR.muted, margin: 0, lineHeight: 1.55 }}>
                Consultez et modifiez vos consentements RGPD relatifs a l'analyse et
                au partage de vos donnees d'engagement.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/mes-consentements')}
              style={styles.btnPrimary}
            >
              Gerer mes consentements
            </button>
          </div>

          <div style={styles.dataDivider} />

          {/* Download data */}
          <div style={styles.dataActionItem}>
            <div>
              <p style={{ fontWeight: 600, fontSize: 14, color: COLOR.text, margin: '0 0 3px' }}>
                Portabilite des donnees (Art. 20 RGPD)
              </p>
              <p style={{ fontSize: 13, color: COLOR.muted, margin: 0, lineHeight: 1.55 }}>
                Telechargez l'integralite de vos donnees personnelles et d'engagement
                dans un format JSON lisible par machine.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              style={{ ...styles.btnOutline, opacity: downloading ? 0.6 : 1 }}
            >
              {downloading ? 'Preparation...' : 'Telecharger mes donnees'}
            </button>
          </div>

          <div style={styles.dataDivider} />

          {/* Erasure request */}
          <div style={styles.dataActionItem}>
            <div>
              <p style={{ fontWeight: 600, fontSize: 14, color: COLOR.text, margin: '0 0 3px' }}>
                Droit à l'effacement (Art. 17 RGPD)
              </p>
              <p style={{ fontSize: 13, color: COLOR.muted, margin: 0, lineHeight: 1.55 }}>
                Demandez la suppression de votre compte et l'anonymisation irreversible de vos donnees.
              </p>
              {erasureStatus?.has_request && erasureStatus?.status === 'pending' && (
                <Badge variant="warning" style={{ marginTop: '8px', display: 'inline-block' }}>
                  Une demande d'effacement est en cours d'examen.
                </Badge>
              )}
            </div>
            <button
              type="button"
              onClick={() => { setErasureReason(''); setShowErasureModal(true); }}
              disabled={erasureStatus?.has_request && erasureStatus?.status === 'pending'}
              style={{ ...styles.btnDanger, opacity: (erasureStatus?.has_request && erasureStatus?.status === 'pending') ? 0.6 : 1 }}
            >
              Demander l'effacement
            </button>
          </div>

        </div>
      </Card>

      {/* ── Modal : Demande d'effacement ── */}
      {showErasureModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h2 style={styles.modalTitle}>Demande d'effacement (Droit à l'oubli)</h2>
            <p style={{ fontSize: '13px', color: COLOR.muted, margin: '0 0 16px', lineHeight: '1.6' }}>
              En soumettant cette demande, vous demandez à l'administration de supprimer votre compte et d'anonymiser vos données d'engagement conformément au RGPD. Cette action est irréversible une fois approuvée.
            </p>
            <textarea
              style={styles.textarea}
              placeholder="Veuillez préciser brièvement le motif de votre demande (obligatoire)..."
              value={erasureReason}
              onChange={(e) => setErasureReason(e.target.value)}
            />
            <div style={styles.modalActions}>
              <button style={styles.btnSecondary} onClick={() => setShowErasureModal(false)}>
                Annuler
              </button>
              <button
                style={{ ...styles.btnDanger, opacity: requestingErasure || !erasureReason.trim() ? 0.7 : 1 }}
                onClick={handleRequestErasure}
                disabled={requestingErasure || !erasureReason.trim()}
              >
                {requestingErasure ? 'Soumission...' : 'Confirmer la demande'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

/* ─── Styles ──────────────────────────────────────── */
const styles = {
  page: {
    fontFamily: "'Inter', sans-serif",
    color: COLOR.text,
    maxWidth: 900,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: 700,
    color: COLOR.text,
    margin: '0 0 4px',
  },
  pageSubtitle: {
    fontSize: 14,
    color: COLOR.muted,
    margin: '0 0 28px',
  },
  identityRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 24,
    flexWrap: 'wrap',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: COLOR.text,
    margin: '0 0 2px',
  },
  sectionDesc: {
    fontSize: 13,
    color: COLOR.muted,
    margin: '0 0 10px',
    lineHeight: 1.55,
  },
  divider: {
    height: 1,
    background: COLOR.border,
    marginTop: 8,
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
    gap: '16px 24px',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
  },
  label: {
    fontSize: 12,
    fontWeight: 600,
    color: COLOR.text,
    marginBottom: 5,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  input: {
    border: `1px solid ${COLOR.border}`,
    borderRadius: 7,
    padding: '9px 13px',
    fontSize: 14,
    color: COLOR.text,
    outline: 'none',
    fontFamily: "'Inter', sans-serif",
    transition: 'border-color 0.2s',
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
    gap: '14px 24px',
  },
  infoItem: {
    background: '#FAFAF8',
    border: `1px solid ${COLOR.border}`,
    borderRadius: 8,
    padding: '12px 16px',
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: COLOR.muted,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    margin: '0 0 4px',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: 600,
    color: COLOR.text,
    margin: 0,
  },
  termsRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  dataActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
  },
  dataActionItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    padding: '14px 0',
    flexWrap: 'wrap',
  },
  dataDivider: {
    height: 1,
    background: COLOR.border,
  },
  errorBox: {
    background: '#FDE8E8',
    border: `1px solid ${COLOR.danger}`,
    borderRadius: 8,
    padding: '12px 18px',
    fontSize: 13,
    color: '#7B2B2B',
    marginBottom: 20,
  },
  successBox: {
    background: '#E8F5F1',
    border: `1px solid ${COLOR.success}`,
    borderRadius: 8,
    padding: '12px 18px',
    fontSize: 13,
    color: '#1A4A3A',
    marginBottom: 20,
  },
  btnPrimary: {
    background: COLOR.primary,
    color: '#fff',
    border: 'none',
    borderRadius: 7,
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: "'Inter', sans-serif",
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  btnSecondary: {
    background: 'transparent',
    color: COLOR.muted,
    border: `1px solid ${COLOR.border}`,
    borderRadius: 7,
    padding: '10px 18px',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    fontFamily: "'Inter', sans-serif",
  },
  btnOutline: {
    background: 'transparent',
    color: COLOR.primary,
    border: `1px solid ${COLOR.primary}`,
    borderRadius: 7,
    padding: '10px 18px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: "'Inter', sans-serif",
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  btnDanger: {
    background: COLOR.danger,
    color: '#fff',
    border: 'none',
    borderRadius: 7,
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: "'Inter', sans-serif",
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modal: {
    backgroundColor: 'white',
    borderRadius: '12px',
    padding: '32px',
    maxWidth: '480px',
    width: '100%',
    boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
  },
  modalTitle: {
    fontSize: '18px',
    fontWeight: '700',
    color: COLOR.text,
    marginBottom: '12px',
    marginTop: 0,
  },
  textarea: {
    width: '100%',
    minHeight: '100px',
    borderRadius: '8px',
    border: `1.5px solid ${COLOR.border}`,
    padding: '10px 12px',
    fontSize: '14px',
    fontFamily: "'Inter', sans-serif",
    color: COLOR.text,
    resize: 'vertical',
    boxSizing: 'border-box',
    outline: 'none',
    marginBottom: '20px',
  },
  modalActions: {
    display: 'flex',
    gap: '12px',
    justifyContent: 'flex-end',
  },
};

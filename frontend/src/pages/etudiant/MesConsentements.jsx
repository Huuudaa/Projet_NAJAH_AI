import React, { useEffect, useState, useCallback } from 'react';
import api from '../../api/client';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Spinner from '../../components/Spinner';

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

/* ─── Consent definitions ─────────────────────────── */
const CONSENT_DEFS = [
  {
    key:         'analytique',
    title:       'Analytique',
    description: "Autoriser l'analyse de mes donnees d'engagement pour la detection precoce du decrochage scolaire. Ces donnees comprennent les connexions, les soumissions, les quiz et le temps passe sur la plateforme.",
    detail:      "Utilise par les algorithmes de detection du decrochage (XGBoost, LSTM).",
  },
  {
    key:         'personalisation',
    title:       'Personalisation',
    description: "Autoriser l'utilisation de mes donnees pour personnaliser les recommandations pedagogiques qui me sont adressees chaque semaine.",
    detail:      "Permet d'adapter les suggestions en fonction de votre profil d'engagement.",
  },
  {
    key:         'partage',
    title:       'Partage des donnees',
    description: "Autoriser le partage de mes donnees d'engagement avec les professeurs et tuteurs de ma filiere afin qu'ils puissent m'accompagner de maniere proactive.",
    detail:      "Vos donnees ne sont partagees qu'avec les enseignants de votre filiere.",
  },
];

/* ─── Helpers ─────────────────────────────────────── */
const formatDate = (dateStr) => {
  if (!dateStr) return null;
  try {
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return dateStr;
  }
};

/* ─── Toggle Switch ───────────────────────────────── */
const ToggleSwitch = ({ enabled, onChange, disabled }) => {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!enabled)}
      disabled={disabled}
      style={{
        position:        'relative',
        display:         'inline-block',
        width:           48,
        height:          26,
        borderRadius:    13,
        border:          'none',
        cursor:          disabled ? 'not-allowed' : 'pointer',
        background:      enabled ? COLOR.success : '#CBD5E0',
        transition:      'background 0.25s ease',
        flexShrink:      0,
        outline:         'none',
        opacity:         disabled ? 0.6 : 1,
      }}
      aria-label={enabled ? 'Desactiver' : 'Activer'}
    >
      <span style={{
        position:   'absolute',
        top:        3,
        left:       enabled ? 25 : 3,
        width:      20,
        height:     20,
        borderRadius: '50%',
        background: '#fff',
        boxShadow:  '0 1px 3px rgba(0,0,0,0.18)',
        transition: 'left 0.25s ease',
        display:    'block',
      }} />
    </button>
  );
};

/* ─── Consent Card ────────────────────────────────── */
const ConsentCard = ({ def, consent, onToggle, saving }) => {
  const isGranted  = consent?.status === 'granted' || consent?.granted === true;
  const givenAt    = consent?.given_at    || consent?.created_at;
  const withdrawnAt = consent?.withdrawn_at;

  return (
    <Card style={styles.consentCard}>
      <div style={styles.consentHeader}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <h3 style={styles.consentTitle}>{def.title}</h3>
            <Badge variant={isGranted ? 'success' : 'secondary'}>
              {isGranted ? 'Accorde' : 'Retire'}
            </Badge>
          </div>
          <p style={styles.consentDesc}>{def.description}</p>
          <p style={styles.consentDetail}>{def.detail}</p>
        </div>
        <div style={{ marginLeft: 24, display: 'flex', alignItems: 'flex-start', paddingTop: 4 }}>
          <ToggleSwitch
            enabled={isGranted}
            onChange={(val) => onToggle(def.key, val)}
            disabled={saving}
          />
        </div>
      </div>

      {/* Dates */}
      <div style={styles.consentDates}>
        {isGranted && givenAt && (
          <span style={styles.dateTag}>
            <span style={{ color: COLOR.success, fontWeight: 600 }}>Accorde le</span>{' '}
            {formatDate(givenAt)}
          </span>
        )}
        {!isGranted && withdrawnAt && (
          <span style={styles.dateTag}>
            <span style={{ color: COLOR.danger, fontWeight: 600 }}>Retire le</span>{' '}
            {formatDate(withdrawnAt)}
          </span>
        )}
        {!isGranted && !withdrawnAt && (
          <span style={{ ...styles.dateTag, color: COLOR.muted, fontStyle: 'italic' }}>
            Consentement jamais accorde.
          </span>
        )}
      </div>
    </Card>
  );
};

/* ─── Main Component ──────────────────────────────── */
export default function MesConsentements() {
  const [consents,    setConsents]    = useState({});
  const [userId,      setUserId]      = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState(null);
  const [success,     setSuccess]     = useState(null);
  const [confirmAll,  setConfirmAll]  = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [erasureRequest, setErasureRequest] = useState(null);
  const [erasureReason, setErasureReason] = useState('');
  const [erasureSubmitting, setErasureSubmitting] = useState(false);

  /* ── Fetch consents ── */
  const fetchConsents = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      /* Get user id from profile */
      const profileRes = await api.get('/api/profile');
      const uid = profileRes.data?.id || profileRes.data?.user_id;
      setUserId(uid);

      const res = await api.get(`/api/consent/${uid}`);
      /* Normalize: expects { analytique: {...}, personalisation: {...}, partage: {...} }
         OR an array of objects with a `key` or `type` field */
      const raw = res.data;
      if (Array.isArray(raw)) {
        const map = {};
        raw.forEach(c => {
          const k = c.key || c.type || c.consent_type;
          if (k) map[k] = c;
        });
        setConsents(map);
      } else {
        setConsents(raw || {});
      }
      // Fetch erasure request status
      try {
        const reqRes = await api.get('/api/student/me/erasure-request');
        setErasureRequest(reqRes.data?.has_request ? reqRes.data : null);
      } catch (err) {
        console.error('Error fetching erasure request status:', err);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors du chargement des consentements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchConsents(); }, [fetchConsents]);

  /* ── Toggle single consent ── */
  const handleToggle = async (key, newValue) => {
    if (!userId) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.post(`/api/consent/${userId}`, {
        consent_type: key,
        granted:      newValue,
      });
      const raw = res.data;
      /* Update local state */
      setConsents(prev => ({
        ...prev,
        [key]: raw?.[key] || { ...prev[key], status: newValue ? 'granted' : 'withdrawn',
          granted: newValue, withdrawn_at: newValue ? null : new Date().toISOString(),
          given_at: newValue ? new Date().toISOString() : prev[key]?.given_at }
      }));
      setSuccess(newValue
        ? `Consentement "${key}" accorde avec succes.`
        : `Consentement "${key}" retire avec succes.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la mise a jour du consentement.');
    } finally {
      setSaving(false);
    }
  };

  /* ── Withdraw all consents ── */
  const handleWithdrawAll = async () => {
    if (!userId) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    setConfirmAll(false);
    try {
      for (const def of CONSENT_DEFS) {
        await api.post(`/api/consent/${userId}`, {
          consent_type: def.key,
          granted:      false,
        });
      }
      /* Refresh */
      await fetchConsents();
      setSuccess('Tous les consentements ont ete retires.');
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors du retrait des consentements.');
    } finally {
      setSaving(false);
    }
  };

  /* ── Download personal data ── */
  const handleDownload = async () => {
    if (!userId) return;
    setDownloading(true);
    setError(null);
    try {
      const res = await api.get(`/api/student/${userId}/export`, { responseType: 'blob' });
      const url  = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href     = url;
      link.download = `mes_donnees_${userId}.json`;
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

  /* ── Submit erasure request ── */
  const handleSubmitErasureRequest = async (e) => {
    e.preventDefault();
    if (!erasureReason.trim()) return;
    setErasureSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.post('/api/student/me/request-erasure', {
        reason: erasureReason
      });
      setSuccess(res.data.message || "Votre demande a été enregistrée.");
      setErasureReason('');
      // Reload request status
      const reqRes = await api.get('/api/student/me/erasure-request');
      setErasureRequest(reqRes.data?.has_request ? reqRes.data : null);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Erreur lors de la soumission de la demande.');
    } finally {
      setErasureSubmitting(false);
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

  return (
    <div style={styles.page}>

      {/* ── Page Title ── */}
      <h1 style={styles.pageTitle}>Mes consentements RGPD</h1>
      <p style={styles.pageSubtitle}>
        Vous controllez comment vos donnees d'engagement sont utilisees sur la plateforme NAJAH.
        Vous pouvez modifier vos choix a tout moment.
      </p>

      {/* ── Info banner ── */}
      <div style={styles.infoBanner}>
        <strong>Information :</strong> Le retrait du consentement ne supprime pas vos donnees
        existantes mais suspend leur traitement futur. Pour demander la suppression de vos donnees,
        contactez l'administration.
      </div>

      {/* ── Feedback messages ── */}
      {error && (
        <div style={styles.errorBox}>
          <strong>Erreur :</strong> {error}
        </div>
      )}
      {success && (
        <div style={styles.successBox}>
          {success}
        </div>
      )}

      {/* ── Consent Cards ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 32 }}>
        {CONSENT_DEFS.map(def => (
          <ConsentCard
            key={def.key}
            def={def}
            consent={consents[def.key]}
            onToggle={handleToggle}
            saving={saving}
          />
        ))}
      </div>

      {/* ── Withdraw All ── */}
      <Card style={{ padding: '20px 24px', marginBottom: 24, borderLeft: `4px solid ${COLOR.danger}` }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: COLOR.text, margin: '0 0 6px' }}>
          Retirer tous les consentements
        </h3>
        <p style={{ fontSize: 13, color: COLOR.muted, margin: '0 0 14px', lineHeight: 1.6 }}>
          Cette action retire simultanement tous vos consentements actifs. Votre engagement
          continuera d'etre enregistre mais ne sera plus traite par les algorithmes ni partage.
        </p>
        {!confirmAll ? (
          <button
            onClick={() => setConfirmAll(true)}
            disabled={saving}
            style={{ ...styles.btnDanger, opacity: saving ? 0.6 : 1 }}
          >
            Retirer tous les consentements
          </button>
        ) : (
          <div style={styles.confirmRow}>
            <span style={{ fontSize: 13, color: COLOR.danger, fontWeight: 600 }}>
              Confirmer le retrait de tous les consentements ?
            </span>
            <button onClick={handleWithdrawAll} disabled={saving} style={styles.btnDangerSm}>
              {saving ? 'Traitement...' : 'Oui, retirer tout'}
            </button>
            <button onClick={() => setConfirmAll(false)} style={styles.btnSecondary}>
              Annuler
            </button>
          </div>
        )}
      </Card>

      {/* ── Download Data ── */}
      <Card style={{ padding: '20px 24px', marginBottom: 24, borderLeft: `4px solid ${COLOR.primary}` }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: COLOR.text, margin: '0 0 6px' }}>
          Droit a la portabilite des donnees
        </h3>
        <p style={{ fontSize: 13, color: COLOR.muted, margin: '0 0 14px', lineHeight: 1.6 }}>
          Conformement a l'article 20 du RGPD, vous avez le droit de recevoir vos donnees
          dans un format structure et lisible par machine.
        </p>
        <button
          onClick={handleDownload}
          disabled={downloading}
          style={{ ...styles.btnPrimary, opacity: downloading ? 0.7 : 1 }}
        >
          {downloading ? 'Preparation en cours...' : 'Telecharger mes donnees (Art. 20 RGPD)'}
        </button>
      </Card>

      {/* ── Erasure Request (Right to be Forgotten - Art. 17 RGPD) ── */}
      <Card style={{ padding: '20px 24px', borderLeft: `4px solid ${COLOR.danger}` }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: COLOR.text, margin: '0 0 6px' }}>
          Droit à l'effacement / Archivage (Art. 17 RGPD)
        </h3>
        <p style={{ fontSize: 13, color: COLOR.muted, margin: '0 0 14px', lineHeight: 1.6 }}>
          Vous pouvez demander à ce que vos données personnelles soient définitivement anonymisées et archivées.
          Cette action est irréversible et doit être approuvée par un enseignant.
        </p>

        {erasureRequest ? (
          <div style={{ background: '#F7FAFC', border: '1px solid #E2E8F0', borderRadius: 8, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Statut de votre demande :</span>
              <Badge variant={
                erasureRequest.status === 'approved' ? 'success' :
                erasureRequest.status === 'rejected' ? 'danger' : 'warning'
              }>
                {erasureRequest.status === 'approved' ? 'Approuvée (Archivé)' :
                 erasureRequest.status === 'rejected' ? 'Rejetée' : 'En attente'}
              </Badge>
            </div>
            <p style={{ fontSize: 13, margin: '0 0 4px', color: '#4A5568' }}>
              <strong>Motif envoyé :</strong> {erasureRequest.reason}
            </p>
            {erasureRequest.status === 'rejected' && (
              <p style={{ fontSize: 13, margin: 0, color: '#C53030', fontWeight: 500 }}>
                <strong>Motif du rejet :</strong> {erasureRequest.rejection_reason}
              </p>
            )}
            {erasureRequest.status === 'approved' && (
              <p style={{ fontSize: 13, margin: 0, color: '#2F855A', fontWeight: 500 }}>
                Vos données ont été anonymisées. Votre compte sera restreint à votre prochaine déconnexion.
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitErasureRequest}>
            <div style={{ marginBottom: 12 }}>
              <label htmlFor="erasureReason" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Motif de votre demande d'effacement :
              </label>
              <textarea
                id="erasureReason"
                value={erasureReason}
                onChange={(e) => setErasureReason(e.target.value)}
                placeholder="Expliquez brièvement pourquoi vous souhaitez effacer vos données (ex: fin de cursus, retrait de consentement)..."
                rows={3}
                required
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 6,
                  border: '1px solid #CBD5E0',
                  fontSize: 13,
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                  resize: 'vertical'
                }}
              />
            </div>
            <button
              type="submit"
              disabled={erasureSubmitting || !erasureReason.trim()}
              style={{
                ...styles.btnDanger,
                opacity: (erasureSubmitting || !erasureReason.trim()) ? 0.6 : 1,
                cursor: (erasureSubmitting || !erasureReason.trim()) ? 'not-allowed' : 'pointer'
              }}
            >
              {erasureSubmitting ? 'Envoi en cours...' : 'Envoyer la demande d\'effacement'}
            </button>
          </form>
        )}
      </Card>

    </div>
  );
}

/* ─── Styles ──────────────────────────────────────── */
const styles = {
  page: {
    fontFamily: "'Inter', sans-serif",
    color: COLOR.text,
    maxWidth: 860,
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
    margin: '0 0 22px',
    lineHeight: 1.6,
  },
  infoBanner: {
    background: '#EDF3FB',
    border: `1px solid ${COLOR.primary}`,
    borderLeft: `4px solid ${COLOR.primary}`,
    borderRadius: 8,
    padding: '12px 18px',
    fontSize: 13,
    color: '#1A3A5C',
    marginBottom: 24,
    lineHeight: 1.55,
  },
  errorBox: {
    background: '#FDE8E8',
    border: `1px solid ${COLOR.danger}`,
    borderRadius: 8,
    padding: '12px 18px',
    fontSize: 13,
    color: '#7B2B2B',
    marginBottom: 16,
  },
  successBox: {
    background: '#E8F5F1',
    border: `1px solid ${COLOR.success}`,
    borderRadius: 8,
    padding: '12px 18px',
    fontSize: 13,
    color: '#1A4A3A',
    marginBottom: 16,
  },
  consentCard: {
    padding: '20px 24px',
  },
  consentHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
  },
  consentTitle: {
    fontSize: 15,
    fontWeight: 700,
    color: COLOR.text,
    margin: 0,
  },
  consentDesc: {
    fontSize: 13,
    color: COLOR.text,
    margin: '0 0 4px',
    lineHeight: 1.6,
  },
  consentDetail: {
    fontSize: 12,
    color: COLOR.muted,
    margin: 0,
    fontStyle: 'italic',
  },
  consentDates: {
    marginTop: 12,
    paddingTop: 10,
    borderTop: `1px solid ${COLOR.border}`,
    fontSize: 12,
  },
  dateTag: {
    color: COLOR.muted,
  },
  confirmRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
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
    transition: 'opacity 0.2s',
    fontFamily: "'Inter', sans-serif",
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
  },
  btnDangerSm: {
    background: COLOR.danger,
    color: '#fff',
    border: 'none',
    borderRadius: 7,
    padding: '8px 16px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: "'Inter', sans-serif",
  },
  btnSecondary: {
    background: 'transparent',
    color: COLOR.muted,
    border: `1px solid ${COLOR.border}`,
    borderRadius: 7,
    padding: '8px 16px',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    fontFamily: "'Inter', sans-serif",
  },
};

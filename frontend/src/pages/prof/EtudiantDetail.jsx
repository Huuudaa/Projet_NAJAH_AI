import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ComposedChart, Bar, Line, LineChart, BarChart,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, ReferenceLine,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import api from '../../api/client';
import { Card } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';
import { displayStudentName } from '../../utils/anonymize';

/* ─── Palette ────────────────────────────────────────────── */
const COLORS = {
  primary:  '#7B9EC7',
  danger:   '#D4848A',
  success:  '#8BB5A5',
  warning:  '#D4B896',
  bg:       '#F8F6F3',
  text:     '#2D3748',
  muted:    '#718096',
  border:   '#E2DDD8',
};

/* ─── Helpers ─────────────────────────────────────────────── */
const labelVariant = (label) => {
  if (!label) return 'default';
  const l = label.toLowerCase().replace(' ', '_');
  if (l === 'engage')   return 'success';
  if (l === 'modere')   return 'warning';
  if (l === 'a_risque') return 'danger';
  return 'default';
};

const recoPriorityStyle = (level) => {
  if (!level) return { borderLeft: `4px solid ${COLORS.success}`, backgroundColor: '#F0FAF6' };
  const l = level.toLowerCase();
  if (l === 'urgent') return { borderLeft: `4px solid ${COLORS.danger}`,  backgroundColor: '#FFF5F5' };
  if (l === 'moyen')  return { borderLeft: `4px solid ${COLORS.warning}`, backgroundColor: '#FFFBF0' };
  return { borderLeft: `4px solid ${COLORS.success}`, backgroundColor: '#F0FAF6' };
};

/* ─── Styles ─────────────────────────────────────────────── */
const styles = {
  page: {
    fontFamily: "'Inter', sans-serif",
    color: COLORS.text,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '28px',
    flexWrap: 'wrap',
  },
  backBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    backgroundColor: 'white',
    color: '#4A5568',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
  },
  title: {
    fontSize: '24px',
    fontWeight: '700',
    color: COLORS.text,
    margin: 0,
    flex: 1,
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: '280px 1fr',
    gap: '24px',
    marginBottom: '24px',
  },
  infoCard: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  infoRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  infoLabel: {
    fontSize: '11px',
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  infoValue: {
    fontSize: '14px',
    color: COLORS.text,
    fontWeight: '500',
  },
  scoreBig: {
    fontSize: '40px',
    fontWeight: '800',
    color: COLORS.primary,
    lineHeight: 1,
  },
  sectionTitle: {
    fontSize: '16px',
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: '16px',
    marginTop: 0,
  },
  recoCard: (level) => ({
    padding: '14px 16px',
    borderRadius: '8px',
    marginBottom: '10px',
    ...recoPriorityStyle(level),
  }),
  recoTitle: {
    fontSize: '14px',
    fontWeight: '700',
    color: COLORS.text,
    margin: 0,
  },
  recoDesc: {
    fontSize: '13px',
    color: '#4A5568',
    margin: '4px 0 0',
  },
  toggleRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 0',
    borderBottom: '1px solid #F0F0F0',
  },
  toggleLabel: {
    fontSize: '14px',
    color: COLORS.text,
    fontWeight: '500',
  },
  actionsBar: {
    display: 'flex',
    gap: '12px',
    marginTop: '8px',
    flexWrap: 'wrap',
  },
  archiveBtn: {
    padding: '9px 18px',
    borderRadius: '8px',
    border: `1.5px solid ${COLORS.danger}`,
    backgroundColor: 'white',
    color: COLORS.danger,
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  exportBtn: {
    padding: '9px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: COLORS.primary,
    color: 'white',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  recoBtn: {
    padding: '9px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: COLORS.success,
    color: 'white',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  /* ── Modals ── */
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
    color: COLORS.text,
    marginBottom: '12px',
    marginTop: 0,
  },
  modalText: {
    fontSize: '14px',
    color: '#4A5568',
    marginBottom: '24px',
    lineHeight: 1.6,
  },
  modalActions: {
    display: 'flex',
    gap: '12px',
    justifyContent: 'flex-end',
  },
  cancelBtn: {
    padding: '9px 18px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    backgroundColor: 'white',
    color: '#4A5568',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  confirmBtn: {
    padding: '9px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: COLORS.danger,
    color: 'white',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  sendBtn: {
    padding: '9px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: COLORS.success,
    color: 'white',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  textarea: {
    width: '100%',
    minHeight: '100px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    padding: '10px 12px',
    fontSize: '14px',
    fontFamily: "'Inter', sans-serif",
    color: COLORS.text,
    resize: 'vertical',
    boxSizing: 'border-box',
    outline: 'none',
    marginBottom: '20px',
  },
  /* ── ML Panel ── */
  mlPanel: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '24px',
  },
  mlSectionTitle: {
    fontSize: '15px',
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: '14px',
    borderBottom: '1.5px solid #F0F0F0',
    paddingBottom: '8px',
    marginTop: 0,
  },
  mlFormGroup: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    marginBottom: '14px',
    flexWrap: 'wrap',
  },
  mlSelect: {
    flex: 1,
    padding: '9px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    backgroundColor: 'white',
    color: COLORS.text,
    outline: 'none',
    minWidth: '140px',
  },
  mlInput: {
    flex: 1,
    padding: '9px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    backgroundColor: 'white',
    color: COLORS.text,
    outline: 'none',
    minWidth: '60px',
  },
  mlBtn: {
    padding: '10px 20px',
    borderRadius: '8px',
    border: 'none',
    color: 'white',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
    transition: 'opacity 0.2s',
    width: '100%',
  },
  mlResultBox: {
    backgroundColor: '#FAF9F6',
    border: '1px solid #E8EAF0',
    borderRadius: '8px',
    padding: '14px 16px',
    fontSize: '13px',
    marginTop: '14px',
  },
  mlResultRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '6px 0',
    borderBottom: '1px dotted #E2E8F0',
    alignItems: 'center',
  },
  mlResultRowLast: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '6px 0',
    alignItems: 'center',
  },
  mlLabel: {
    color: COLORS.muted,
    fontWeight: '500',
  },
  mlValue: {
    color: COLORS.text,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: '#FDE8E8',
    border: `1px solid ${COLORS.danger}`,
    borderRadius: '8px',
    padding: '12px 16px',
    color: '#7B2B2B',
    fontSize: '13px',
    marginBottom: '16px',
  },
  successBox: {
    backgroundColor: '#F0FAF6',
    border: `1px solid ${COLORS.success}`,
    borderRadius: '8px',
    padding: '12px 16px',
    color: '#1F5C45',
    fontSize: '13px',
    marginBottom: '16px',
  },
  /* ── SHAP bars ── */
  shapBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '8px',
  },
  shapLabel: {
    width: '110px',
    fontSize: '12px',
    color: COLORS.text,
    fontWeight: '500',
    flexShrink: 0,
    textAlign: 'right',
  },
  shapTrack: {
    flex: 1,
    height: '12px',
    backgroundColor: '#EEE',
    borderRadius: '6px',
    overflow: 'hidden',
  },
  shapFill: (pct, color) => ({
    height: '100%',
    width: `${Math.min(pct, 100)}%`,
    backgroundColor: color,
    borderRadius: '6px',
    transition: 'width 0.5s ease',
  }),
  shapValue: {
    width: '40px',
    fontSize: '12px',
    color: COLORS.muted,
    textAlign: 'right',
  },
  /* ── Live Predict Form ── */
  liveGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: '12px',
    marginBottom: '16px',
  },
  liveFieldLabel: {
    fontSize: '11px',
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: '0.4px',
    marginBottom: '4px',
    display: 'block',
  },
  liveInput: {
    width: '100%',
    padding: '9px 12px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    color: COLORS.text,
    outline: 'none',
    boxSizing: 'border-box',
  },
  probBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '6px',
  },
  probLabel: {
    width: '80px',
    fontSize: '12px',
    color: COLORS.text,
    fontWeight: '500',
    flexShrink: 0,
  },
  probTrack: {
    flex: 1,
    height: '10px',
    backgroundColor: '#EEE',
    borderRadius: '5px',
    overflow: 'hidden',
  },
  probFill: (pct, color) => ({
    height: '100%',
    width: `${Math.min(pct, 100)}%`,
    backgroundColor: color,
    borderRadius: '5px',
    transition: 'width 0.5s ease',
  }),
  probValue: {
    width: '40px',
    fontSize: '12px',
    color: COLORS.muted,
    textAlign: 'right',
  },
};

/* ─── SHAP bar colours cycling ─────────────────────────────── */
const SHAP_COLORS = [COLORS.primary, COLORS.success, COLORS.warning, '#B5A5C7', COLORS.danger, '#90C4D4'];
const PROB_COLORS = { Engage: COLORS.success, Modere: COLORS.warning, 'A risque': COLORS.danger };

/* ════════════════════════════════════════════════════════════ */
export default function EtudiantDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  /* ── Data states ── */
  const [student,    setStudent]    = useState(null);
  const [trajectory, setTrajectory] = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);
  const [consents,   setConsents]   = useState({});

  /* ── Archive modal ── */
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiving,        setArchiving]        = useState(false);

  /* ── Recommendation modal ── */
  const [showRecoModal,  setShowRecoModal]  = useState(false);
  const [recoText,       setRecoText]       = useState('');
  const [sendingReco,    setSendingReco]    = useState(false);
  const [recoSuccess,    setRecoSuccess]    = useState('');
  const [recoError,      setRecoError]      = useState('');

  /* ── ML — Classification ── */
  const [selectedClassModel,  setSelectedClassModel]  = useState('xgb');
  const [selectedTrajModel,   setSelectedTrajModel]   = useState('lstm');
  const [classResult,         setClassResult]         = useState(null);
  const [runningClass,        setRunningClass]        = useState(false);
  const [runningTraj,         setRunningTraj]         = useState(false);
  const [mlError,             setMlError]             = useState('');

  /* ── SHAP feature importance ── */
  const [shapData,    setShapData]    = useState(null);
  const [loadingShap, setLoadingShap] = useState(false);

  /* ── Live manual prediction ── */
  const [liveForm, setLiveForm] = useState({
    time_spent_min: '',
    interactions:   '',
    quiz_score:     '',
    submissions:    '',
    logins:         '',
    week:           '',
  });
  const [liveResult,   setLiveResult]   = useState(null);
  const [runningLive,  setRunningLive]  = useState(false);
  const [liveError,    setLiveError]    = useState('');

  /* ── Fetch ── */
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [studentRes, trajectoryRes] = await Promise.all([
        api.get(`/api/student/${id}`),
        api.get(`/api/ml/trajectory/${id}`).catch(() => ({ data: null })),
      ]);
      const s = studentRes.data?.student ?? studentRes.data;
      setStudent(s);
      const c = studentRes.data?.consents ?? s?.consents ?? {};
      setConsents({
        analytique:      c?.analytique?.given      ?? false,
        personalisation: c?.personalisation?.given ?? false,
        partage:         c?.partage?.given          ?? false,
      });
      setTrajectory(trajectoryRes.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement des donnees.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── Handlers ── */
  const handleArchive = async () => {
    setArchiving(true);
    try {
      await api.post(`/api/student/${id}/archive`, { reason: 'Archivage manuel par le professeur' });
      navigate('/etudiants');
    } catch (err) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || "Erreur lors de l'archivage.";
      setError(msg);
      setArchiving(false);
      setShowArchiveModal(false);
    }
  };

  const handleExport = async () => {
    try {
      const res = await api.get(`/api/student/${id}/export`, { responseType: 'blob' });
      const url  = URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `etudiant_${id}_export.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch { /* silent */ }
  };

  const handleRunDetection = async () => {
    setRunningClass(true);
    setMlError('');
    setShapData(null);
    try {
      const res = await api.get(`/api/ml/predict/student/${id}`, {
        params: { model: selectedClassModel, traj_model: selectedTrajModel },
      });
      setStudent(prev => ({ ...prev, score: res.data.score, label: res.data.label, anomaly: res.data.anomaly }));
      setClassResult(res.data);
      /* auto-fetch SHAP after detection */
      fetchShap();
    } catch (err) {
      setMlError(err?.response?.data?.message || 'Erreur lors du calcul de la détection.');
    } finally {
      setRunningClass(false);
    }
  };

  const handleRunTrajectory = async () => {
    setRunningTraj(true);
    setMlError('');
    try {
      // Use the dedicated trajectory endpoint which returns both lstm and linear
      const res = await api.get(`/api/ml/trajectory/${id}`);
      const data = res.data;
      // Merge into trajectory state preserving both models
      setTrajectory(prev => ({
        ...prev,
        lstm:     data.lstm     || prev?.lstm,
        linear:   data.linear   || prev?.linear,
        historical: data.historical || prev?.historical,
      }));
    } catch (err) {
      // Fallback: try predict endpoint with traj_model
      try {
        const res2 = await api.get(`/api/ml/predict/student/${id}`, {
          params: { model: selectedClassModel, traj_model: selectedTrajModel },
        });
        const traj = res2.data.trajectory;
        if (traj && !traj.error) {
          setTrajectory(prev => ({
            ...prev,
            [selectedTrajModel]: traj,
          }));
        } else {
          setMlError(traj?.error || 'Prediction de trajectoire indisponible — modele LSTM non charge.');
        }
      } catch (err2) {
        setMlError(err2?.response?.data?.message || 'Erreur lors du calcul de la trajectoire.');
      }
    } finally {
      setRunningTraj(false);
    }
  };

  const fetchShap = async () => {
    setLoadingShap(true);
    try {
      const res = await api.get(`/api/ml/shap/${id}`);
      setShapData(res.data);
    } catch {
      /* silent — SHAP optional */
    } finally {
      setLoadingShap(false);
    }
  };

  const handleLiveChange = (field, value) => {
    setLiveForm(prev => ({ ...prev, [field]: value }));
  };

  const handleLivePredict = async () => {
    setRunningLive(true);
    setLiveError('');
    setLiveResult(null);
    try {
      /* Try POST first; fall back to GET with params */
      let res;
      try {
        res = await api.post('/api/ml/predict', {
          ...liveForm,
          time_spent_min: Number(liveForm.time_spent_min),
          interactions:   Number(liveForm.interactions),
          quiz_score:     Number(liveForm.quiz_score),
          submissions:    Number(liveForm.submissions),
          logins:         Number(liveForm.logins),
          week:           Number(liveForm.week),
        });
      } catch {
        res = await api.get('/api/ml/predict', {
          params: {
            ...liveForm,
            student_id: id,
            model: selectedClassModel,
          },
        });
      }
      setLiveResult(res.data);
    } catch (err) {
      setLiveError(err?.response?.data?.message || 'Erreur lors de la prédiction manuelle.');
    } finally {
      setRunningLive(false);
    }
  };

  const handleSendReco = async () => {
    if (!recoText.trim()) return;
    setSendingReco(true);
    setRecoError('');
    setRecoSuccess('');
    try {
      await api.post(`/api/student/${id}/recommend`, { message: recoText });
      setRecoSuccess('Recommandation envoyée avec succès.');
      setRecoText('');
      setTimeout(() => { setShowRecoModal(false); setRecoSuccess(''); }, 2000);
    } catch (err) {
      setRecoError(err?.response?.data?.message || 'Erreur lors de l\'envoi.');
    } finally {
      setSendingReco(false);
    }
  };

  /* ── Loading / Error ── */
  if (loading) {
    return (
      <div style={{ ...styles.page, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '300px' }}>
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.page}>
        <div style={styles.errorBox}>{error}</div>
      </div>
    );
  }

  /* ── Derived data ── */
  const evolution       = student?.evolution ?? [];
  const historical      = trajectory?.historical ?? evolution;
  const trajData        = selectedTrajModel === 'lstm' ? trajectory?.lstm : trajectory?.linear;
  const predictedScores = trajData?.predicted_scores ?? [];
  const lastHistWeek    = historical.length > 0 ? historical[historical.length - 1].week : null;

  /* ComposedChart data */
  const composedData = evolution.map(h => ({
    semaine:   `S${h.week}`,
    score:      h.score ?? h.engagement_score ?? 0,
    activite:   h.time ?? h.time_spent_min ?? 0,
    predicted:  null,
  }));
  if (predictedScores.length > 0 && composedData.length > 0) {
    composedData[composedData.length - 1].predicted = composedData[composedData.length - 1].score;
  }
  predictedScores.forEach((score, idx) => {
    composedData.push({
      semaine:  lastHistWeek ? `S${lastHistWeek + idx + 1}` : `S+${idx + 1}`,
      score:    null,
      activite: null,
      predicted: score,
    });
  });

  /* RadarChart data — normalize to 0-100 */
  const lastWeek = evolution.length > 0 ? evolution[evolution.length - 1] : {};
  const normalizeTime = (v) => Math.min(Math.round((v / 300) * 100), 100);
  const normalizeInter = (v) => Math.min(Math.round((v / 50) * 100), 100);
  const normalizeLogins = (v) => Math.min(Math.round((v / 14) * 100), 100);
  const normalizeSubs = (v) => Math.min(Math.round((v / 10) * 100), 100);

  const radarData = [
    { feature: 'Temps passé',   value: normalizeTime(lastWeek.time ?? lastWeek.time_spent_min ?? 0) },
    { feature: 'Interactions',  value: normalizeInter(lastWeek.interactions ?? 0) },
    { feature: 'Score Quiz',    value: Math.round(lastWeek.quiz_score ?? student?.quiz_score ?? 0) },
    { feature: 'Soumissions',   value: normalizeSubs(lastWeek.submissions ?? 0) },
    { feature: 'Connexions',    value: normalizeLogins(lastWeek.logins ?? 0) },
    { feature: 'Progression',   value: Math.round(student?.score_actuel ?? student?.score ?? 0) },
  ];

  /* Feature bar data (simple bar chart) */
  const features    = student?.features ?? {};
  const featureData = [
    { name: 'Temps',        value: features.time          ?? lastWeek.time_spent_min ?? 0 },
    { name: 'Interactions', value: features.interactions  ?? lastWeek.interactions   ?? 0 },
    { name: 'Quiz',         value: features.quiz_score    ?? lastWeek.quiz_score     ?? 0 },
    { name: 'Soumissions',  value: features.submissions   ?? lastWeek.submissions    ?? 0 },
    { name: 'Connexions',   value: features.logins        ?? lastWeek.logins         ?? 0 },
  ];

  const recommendations = student?.recommandations ?? student?.recommendations ?? [];

  /* SHAP normalised for bars — API returns { feature_importance: [{feature, importance, label}] } */
  const shapItems = shapData?.feature_importance
    ? shapData.feature_importance
        .slice(0, 8)
        .map(item => [item.label || item.feature, item.importance])
    : shapData?.importances
    ? Object.entries(shapData.importances)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
    : shapData?.features
    ? shapData.features.slice(0, 8).map(f => [f.name || f.feature, f.importance])
    : [];
  const shapMax = shapItems.length > 0 ? Math.max(...shapItems.map(([, v]) => v)) : 1;

  /* Live predict proba bars */
  const probItems = liveResult?.probabilities
    ? Object.entries(liveResult.probabilities)
    : [];

  const pseudoId = displayStudentName(student || { student_id: id, user_id: id });

  return (
    <div style={styles.page}>

      {/* ── Header ── */}
      <div style={styles.header}>
        <button style={styles.backBtn} onClick={() => navigate('/etudiants')}>
          Retour
        </button>
        <h1 style={styles.title}>
          {pseudoId}
        </h1>
        <Badge variant={labelVariant(student?.label)}>{student?.label ?? '—'}</Badge>
      </div>

      {/* ══ Row 1 : Info card + Radar ══ */}
      <div style={styles.twoCol}>
        {/* Info card */}
        <Card>
          <div style={styles.infoCard}>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Score d'engagement</span>
              <span style={styles.scoreBig}>{student?.score_actuel ?? student?.score ?? '—'}</span>
              <span style={{ fontSize: '12px', color: COLORS.muted }}> / 100</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>ID Anonyme</span>
              <span style={{ ...styles.infoValue, fontFamily: 'monospace' }}>{pseudoId}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Filiere</span>
              <span style={styles.infoValue}>{student?.filiere ?? '—'}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Annee</span>
              <span style={styles.infoValue}>{student?.annee ?? '—'}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Label</span>
              <Badge variant={labelVariant(student?.label)}>{student?.label ?? '—'}</Badge>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Anomalie</span>
              <Badge variant={student?.anomaly ? 'danger' : 'success'}>
                {student?.anomaly ? 'Detectée' : 'Aucune'}
              </Badge>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Consentements</span>
              <Badge variant={(consents.analytique || consents.personalisation || consents.partage) ? 'success' : 'danger'}>
                {(consents.analytique || consents.personalisation || consents.partage) ? 'Donnés' : 'Absents'}
              </Badge>
            </div>
          </div>
        </Card>

        {/* RadarChart multi-indicateurs */}
        <Card>
          <h2 style={styles.sectionTitle}>Profil multi-indicateurs (semaine en cours)</h2>
          <ResponsiveContainer width="100%" height={240}>
            <RadarChart data={radarData} margin={{ top: 10, right: 30, left: 30, bottom: 10 }}>
              <PolarGrid stroke="#E2DDD8" />
              <PolarAngleAxis dataKey="feature" tick={{ fontSize: 11, fill: COLORS.muted }} />
              <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} />
              <Radar
                name="Etudiant"
                dataKey="value"
                stroke={COLORS.primary}
                fill={COLORS.primary}
                fillOpacity={0.25}
                dot={{ r: 3, fill: COLORS.primary }}
              />
              <Tooltip formatter={(v) => [`${v} / 100`, 'Score normalisé']} />
            </RadarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* ══ Evolution ComposedChart ══ */}
      <Card style={{ marginBottom: '24px' }}>
        <h2 style={styles.sectionTitle}>Evolution du score et activité hebdomadaire</h2>
        {composedData.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={composedData} margin={{ top: 5, right: 24, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD8" />
              <XAxis dataKey="semaine" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} label={{ value: 'Score', angle: -90, position: 'insideLeft', fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} label={{ value: 'Min', angle: 90, position: 'insideRight', fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {lastHistWeek && (
                <ReferenceLine
                  yAxisId="left"
                  x={`S${lastHistWeek}`}
                  stroke="#CBD5E0"
                  strokeDasharray="4 4"
                  label={{ value: 'Maintenant', fontSize: 10, fill: COLORS.muted }}
                />
              )}
              <Bar
                yAxisId="right"
                dataKey="activite"
                fill={COLORS.primary}
                opacity={0.35}
                radius={[4, 4, 0, 0]}
                name="Temps (min)"
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="score"
                stroke={COLORS.success}
                strokeWidth={2.5}
                dot={{ r: 3 }}
                connectNulls={false}
                name="Score réel"
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="predicted"
                stroke={COLORS.warning}
                strokeWidth={2}
                strokeDasharray="6 3"
                dot={{ r: 3 }}
                connectNulls={false}
                name={selectedTrajModel === 'lstm' ? 'Projection LSTM' : 'Projection Régression'}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <p style={{ color: COLORS.muted, fontSize: '14px', textAlign: 'center', padding: '20px 0' }}>
            Aucune donnée d'évolution disponible.
          </p>
        )}
      </Card>

      {/* ══ Features bar ══ */}
      <Card style={{ marginBottom: '24px' }}>
        <h2 style={styles.sectionTitle}>Features d'engagement (dernieres valeurs)</h2>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={featureData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD8" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Bar dataKey="value" fill={COLORS.primary} radius={[4, 4, 0, 0]} name="Valeur" />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* ══ Recommandations pédagogiques ══ */}
      <Card style={{ marginBottom: '24px' }}>
        <h2 style={styles.sectionTitle}>Recommandations pedagogiques</h2>
        {recommendations.length === 0 ? (
          <p style={{ color: COLORS.muted, fontSize: '14px' }}>Aucune recommandation disponible.</p>
        ) : (
          recommendations.map((reco, idx) => (
            <div key={idx} style={styles.recoCard(reco.niveau || reco.urgency)}>
              <p style={styles.recoTitle}>{reco.titre ?? reco.category ?? 'Recommandation'}</p>
              <p style={styles.recoDesc}>{reco.texte ?? reco.description ?? reco.message ?? '—'}</p>
            </div>
          ))
        )}
      </Card>

      {/* ══ Moteur de Prédiction & Détection IA ══ */}
      <Card style={{ marginBottom: '24px' }}>
        <h2 style={styles.sectionTitle}>Moteur de Prédiction & Détection IA</h2>

        {mlError && <div style={styles.errorBox}>{mlError}</div>}

        <div style={styles.mlPanel}>
          {/* Axe 1 — Détection du risque */}
          <div style={{ borderRight: '1px solid #E8EAF0', paddingRight: '24px' }}>
            <h3 style={styles.mlSectionTitle}>Axe 1 — Détection du Risque de Décrochage</h3>
            <div style={styles.mlFormGroup}>
              <label style={{ fontSize: '13px', color: '#4A5568', width: '130px', flexShrink: 0 }}>Modèle de détection :</label>
              <select
                style={styles.mlSelect}
                value={selectedClassModel}
                onChange={(e) => setSelectedClassModel(e.target.value)}
              >
                <option value="xgb">XGBoost (Optimisé)</option>
                <option value="rf">Random Forest</option>
                <option value="svm">SVM (Support Vector Machine)</option>
              </select>
            </div>
            <button
              style={{ ...styles.mlBtn, backgroundColor: runningClass ? '#CBD5E0' : COLORS.primary }}
              onClick={handleRunDetection}
              disabled={runningClass}
            >
              {runningClass ? 'Calcul en cours...' : 'Exécuter la Détection'}
            </button>

            <div style={styles.mlResultBox}>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Statut d'engagement :</span>
                <Badge variant={labelVariant(classResult?.label || student?.label)}>
                  {classResult?.label || student?.label || '—'}
                </Badge>
              </div>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Score calculé :</span>
                <span style={styles.mlValue}>{classResult?.score ?? student?.score_actuel ?? student?.score ?? '—'} / 100</span>
              </div>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Confiance du modèle :</span>
                <span style={styles.mlValue}>
                  {classResult?.confidence ? `${(classResult.confidence * 100).toFixed(1)}%` : '—'}
                </span>
              </div>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Anomalie détectée :</span>
                <Badge variant={(classResult !== null ? classResult.anomaly : student?.anomaly) ? 'danger' : 'success'}>
                  {(classResult !== null ? classResult.anomaly : student?.anomaly) ? 'Oui' : 'Non'}
                </Badge>
              </div>
              <div style={styles.mlResultRowLast}>
                <span style={styles.mlLabel}>Temps d'inférence :</span>
                <span style={styles.mlValue}>{classResult?.inference_ms ? `${classResult.inference_ms} ms` : '—'}</span>
              </div>
            </div>
          </div>

          {/* Axe 2 — Trajectoire */}
          <div>
            <h3 style={styles.mlSectionTitle}>Axe 2 — Prédiction de Trajectoire Temporelle</h3>
            <div style={styles.mlFormGroup}>
              <label style={{ fontSize: '13px', color: '#4A5568', width: '130px', flexShrink: 0 }}>Modèle de séquence :</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <select
                  style={styles.mlSelect}
                  value={selectedTrajModel}
                  onChange={(e) => setSelectedTrajModel(e.target.value)}
                >
                  <option value="lstm">LSTM (Deep Learning)</option>
                  <option value="linear">Régression Linéaire (LS)</option>
                </select>
                {selectedTrajModel === 'lstm' && trajectory?.lstm?.fallback && (
                  <Badge variant="warning">Régression (LSTM indisponible)</Badge>
                )}
              </div>
            </div>
            <button
              style={{ ...styles.mlBtn, backgroundColor: runningTraj ? '#CBD5E0' : COLORS.primary }}
              onClick={handleRunTrajectory}
              disabled={runningTraj}
            >
              {runningTraj ? 'Calcul en cours...' : 'Estimer la Trajectoire'}
            </button>

            <div style={styles.mlResultBox}>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Tendance estimée :</span>
                <Badge variant={
                  (['croissante', 'stable'].includes(trajectory?.[selectedTrajModel]?.trend)) ? 'success' : 'danger'
                }>
                  {trajectory?.[selectedTrajModel]?.trend || '—'}
                </Badge>
              </div>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Projections S+1, S+2, S+3 :</span>
                <span style={styles.mlValue}>
                  {trajectory?.[selectedTrajModel]?.predicted_scores
                    ? trajectory[selectedTrajModel].predicted_scores.map(s => `${s}/100`).join(' · ')
                    : '—'}
                </span>
              </div>
              <div style={styles.mlResultRowLast}>
                <span style={styles.mlLabel}>Temps de calcul :</span>
                <span style={styles.mlValue}>
                  {trajectory?.[selectedTrajModel]?.inference_ms
                    ? `${trajectory[selectedTrajModel].inference_ms} ms`
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* ══ Prédiction Manuelle Live ══ */}
      <Card style={{ marginBottom: '24px' }}>
        <h2 style={styles.sectionTitle}>Prédiction Manuelle Live</h2>
        <p style={{ fontSize: '13px', color: COLORS.muted, margin: '0 0 16px' }}>
          Saisissez des valeurs personnalisées pour simuler une prédiction d'engagement en temps réel.
        </p>

        {liveError && <div style={styles.errorBox}>{liveError}</div>}

        <div style={styles.liveGrid}>
          {[
            { field: 'time_spent_min', label: 'Temps passé (min)', placeholder: 'ex: 120' },
            { field: 'interactions',   label: 'Interactions',       placeholder: 'ex: 15'  },
            { field: 'quiz_score',     label: 'Score Quiz (0-100)', placeholder: 'ex: 72'  },
            { field: 'submissions',    label: 'Soumissions',        placeholder: 'ex: 3'   },
            { field: 'logins',         label: 'Connexions',         placeholder: 'ex: 5'   },
            { field: 'week',           label: 'Semaine',            placeholder: 'ex: 8'   },
          ].map(({ field, label, placeholder }) => (
            <div key={field}>
              <span style={styles.liveFieldLabel}>{label}</span>
              <input
                type="number"
                min="0"
                style={styles.liveInput}
                placeholder={placeholder}
                value={liveForm[field]}
                onChange={(e) => handleLiveChange(field, e.target.value)}
              />
            </div>
          ))}
        </div>

        <button
          style={{
            ...styles.mlBtn,
            backgroundColor: runningLive ? '#CBD5E0' : COLORS.primary,
            maxWidth: '200px',
          }}
          onClick={handleLivePredict}
          disabled={runningLive}
        >
          {runningLive ? 'Calcul...' : 'Prédire'}
        </button>

        {liveResult && (
          <div style={{ marginTop: '20px' }}>
            <div style={styles.mlResultBox}>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Label prédit :</span>
                <Badge variant={labelVariant(liveResult.label)}>{liveResult.label ?? '—'}</Badge>
              </div>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Score :</span>
                <span style={styles.mlValue}>{liveResult.score ?? '—'} / 100</span>
              </div>
              <div style={styles.mlResultRow}>
                <span style={styles.mlLabel}>Anomalie :</span>
                <Badge variant={liveResult.anomaly ? 'danger' : 'success'}>
                  {liveResult.anomaly ? 'Oui' : 'Non'}
                </Badge>
              </div>
              {probItems.length > 0 && (
                <div style={{ marginTop: '10px' }}>
                  <p style={{ ...styles.mlLabel, marginBottom: '8px', display: 'block' }}>Probabilités :</p>
                  {probItems.map(([cls, pct], i) => (
                    <div key={cls} style={styles.probBar}>
                      <span style={styles.probLabel}>{cls}</span>
                      <div style={styles.probTrack}>
                        <div style={styles.probFill(pct * 100, PROB_COLORS[cls] ?? COLORS.primary)} />
                      </div>
                      <span style={styles.probValue}>{(pct * 100).toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
              )}
              <div style={styles.mlResultRowLast}>
                <span style={styles.mlLabel}>Confiance :</span>
                <span style={styles.mlValue}>
                  {liveResult.confidence ? `${(liveResult.confidence * 100).toFixed(1)}%` : '—'}
                </span>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* ══ Feature Importance (SHAP) ══ */}
      <Card style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ ...styles.sectionTitle, marginBottom: 0 }}>Feature Importance (SHAP)</h2>
          <button
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: `1.5px solid ${COLORS.primary}`,
              backgroundColor: 'white',
              color: COLORS.primary,
              fontWeight: '600',
              fontSize: '13px',
              cursor: 'pointer',
            }}
            onClick={fetchShap}
            disabled={loadingShap}
          >
            {loadingShap ? 'Chargement...' : 'Calculer les importances'}
          </button>
        </div>
        {loadingShap && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '20px' }}>
            <Spinner />
          </div>
        )}
        {!loadingShap && shapItems.length === 0 && (
          <p style={{ color: COLORS.muted, fontSize: '14px' }}>
            Cliquez sur "Calculer les importances" pour afficher les features SHAP.
          </p>
        )}
        {!loadingShap && shapItems.length > 0 && (
          <div>
            {shapItems.map(([name, val], i) => {
              const pct = shapMax > 0 ? (val / shapMax) * 100 : 0;
              return (
                <div key={name} style={styles.shapBar}>
                  <span style={styles.shapLabel}>{name}</span>
                  <div style={styles.shapTrack}>
                    <div style={styles.shapFill(pct, SHAP_COLORS[i % SHAP_COLORS.length])} />
                  </div>
                  <span style={styles.shapValue}>{typeof val === 'number' ? val.toFixed(3) : val}</span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ══ Consentements RGPD ══ */}
      <Card style={{ marginBottom: '24px' }}>
        <h2 style={styles.sectionTitle}>Consentements RGPD (Lecture Seule)</h2>
        <div style={styles.toggleRow}>
          <span style={styles.toggleLabel}>Analytique</span>
          <Badge variant={consents.analytique ? 'success' : 'danger'}>
            {consents.analytique ? 'Accordé' : 'Retiré'}
          </Badge>
        </div>
        <div style={styles.toggleRow}>
          <span style={styles.toggleLabel}>Personnalisation</span>
          <Badge variant={consents.personalisation ? 'success' : 'danger'}>
            {consents.personalisation ? 'Accordé' : 'Retiré'}
          </Badge>
        </div>
        <div style={{ ...styles.toggleRow, borderBottom: 'none' }}>
          <span style={styles.toggleLabel}>Partage des données</span>
          <Badge variant={consents.partage ? 'success' : 'danger'}>
            {consents.partage ? 'Accordé' : 'Retiré'}
          </Badge>
        </div>
      </Card>

      {/* ══ Actions ══ */}
      <div style={styles.actionsBar}>
        <button style={styles.archiveBtn} onClick={() => setShowArchiveModal(true)}>
          Archiver l'etudiant
        </button>
        <button style={styles.exportBtn} onClick={handleExport}>
          Exporter les donnees
        </button>
        <button style={styles.recoBtn} onClick={() => { setShowRecoModal(true); setRecoError(''); setRecoSuccess(''); }}>
          Envoyer une recommandation
        </button>
      </div>

      {/* ══ Modal : Archive ══ */}
      {showArchiveModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h2 style={styles.modalTitle}>Confirmer l'archivage</h2>
            <p style={styles.modalText}>
              Vous etes sur le point d'archiver{' '}
              <strong>{pseudoId}</strong>.
              Conformement au RGPD, les donnees seront anonymisees et archivees.
            </p>
            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setShowArchiveModal(false)}>
                Annuler
              </button>
              <button style={styles.confirmBtn} onClick={handleArchive} disabled={archiving}>
                {archiving ? 'Archivage...' : "Confirmer l'archivage"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Modal : Recommandation ══ */}
      {showRecoModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h2 style={styles.modalTitle}>
              Envoyer une recommandation à {pseudoId}
            </h2>
            {recoError   && <div style={styles.errorBox}>{recoError}</div>}
            {recoSuccess  && <div style={styles.successBox}>{recoSuccess}</div>}
            {!recoSuccess && (
              <>
                <p style={{ fontSize: '13px', color: COLORS.muted, margin: '0 0 12px' }}>
                  Rédigez un message personnalisé qui sera transmis à l'étudiant.
                </p>
                <textarea
                  style={styles.textarea}
                  placeholder="Ex : Je vous encourage à consulter les ressources du module 3..."
                  value={recoText}
                  onChange={(e) => setRecoText(e.target.value)}
                />
                <div style={styles.modalActions}>
                  <button style={styles.cancelBtn} onClick={() => setShowRecoModal(false)}>
                    Annuler
                  </button>
                  <button
                    style={{ ...styles.sendBtn, opacity: sendingReco ? 0.7 : 1 }}
                    onClick={handleSendReco}
                    disabled={sendingReco || !recoText.trim()}
                  >
                    {sendingReco ? 'Envoi...' : 'Envoyer'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

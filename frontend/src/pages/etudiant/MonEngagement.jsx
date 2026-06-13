import React, { useEffect, useState, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, ReferenceLine,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import api from '../../api/client';
import Card from '../../components/Card';
import StatCard from '../../components/StatCard';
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
  lstm:    '#B5A5C7',
  linear:  '#C7B58A',
  avgLine: '#9CA3AF',
};

/* ─── Helpers ─────────────────────────────────────── */
const scoreColor = (score) => {
  if (score === null || score === undefined) return COLOR.muted;
  if (score >= 68) return COLOR.success;
  if (score >= 38) return COLOR.warning;
  return COLOR.danger;
};

const badgeVariant = (label) => {
  if (!label) return 'secondary';
  const l = label.toLowerCase();
  if (l.includes('risque') || l.includes('critique') || l.includes('faible')) return 'danger';
  if (l.includes('moyen') || l.includes('alerte') || l.includes('modere')) return 'warning';
  return 'success';
};

const formatTime = (minutes) => {
  if (!minutes && minutes !== 0) return '—';
  if (typeof minutes === 'string') return minutes;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}min` : `${m}min`;
};

const tendanceLabel = (history) => {
  if (!history || history.length < 2) return 'Insuffisant';
  const last  = history[history.length - 1]?.score ?? 0;
  const first = history[0]?.score ?? 0;
  const diff  = last - first;
  if (diff > 5)  return 'En hausse';
  if (diff < -5) return 'En baisse';
  return 'Stable';
};

const tendanceVariant = (label) => {
  if (label === 'En hausse') return 'success';
  if (label === 'En baisse') return 'danger';
  return 'warning';
};

/* ─── Build radar data from history ──────────────── */
const buildRadarData = (history) => {
  if (!history || history.length === 0) {
    return [
      { axis: 'Temps',         moi: 0, promotion: 0 },
      { axis: 'Interactions',  moi: 0, promotion: 0 },
      { axis: 'Quiz',          moi: 0, promotion: 0 },
      { axis: 'Soumissions',   moi: 0, promotion: 0 },
      { axis: 'Connexions',    moi: 0, promotion: 0 },
    ];
  }

  /* Average the last 4 weeks to build personal indicators */
  const recent = history.slice(-4);
  const avg = (key) => {
    const vals = recent.map(h => h[key]).filter(v => v !== null && v !== undefined);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
  };

  const normalize = (val, max) => Math.round(Math.min(100, (val / max) * 100));

  return [
    {
      axis: 'Temps',
      moi: normalize(avg('temps_passe') || avg('time_spent') || 0, 120),
      promotion: 65,
    },
    {
      axis: 'Interactions',
      moi: normalize(avg('interactions') || 0, 100),
      promotion: 60,
    },
    {
      axis: 'Quiz',
      moi: avg('quiz_score') || avg('quiz') || 0,
      promotion: 68,
    },
    {
      axis: 'Soumissions',
      moi: normalize(avg('submissions') || avg('soumissions') || 0, 10),
      promotion: 65,
    },
    {
      axis: 'Connexions',
      moi: normalize(avg('logins') || avg('connexions') || 0, 7),
      promotion: 70,
    },
  ];
};

/* ─── Custom Tooltip ──────────────────────────────── */
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: '#fff', border: `1px solid ${COLOR.border}`,
      borderRadius: 8, padding: '10px 14px', fontSize: 13,
      boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
    }}>
      <p style={{ fontWeight: 700, margin: '0 0 6px', color: COLOR.text }}>Semaine {label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ margin: '2px 0', color: p.color }}>
          {p.name} : <strong>{p.value !== null && p.value !== undefined ? p.value : '—'}</strong>
        </p>
      ))}
    </div>
  );
};

/* ─── Anomaly section ─────────────────────────────── */
function AnomalySection({ history }) {
  const anomalies = history.filter(h => h.anomaly || h.anomalie);
  if (anomalies.length === 0) return null;

  return (
    <Card style={{ padding: '20px 24px', marginBottom: 24, borderLeft: `4px solid ${COLOR.warning}` }}>
      <h2 style={{ fontSize: 16, fontWeight: 700, color: COLOR.text, margin: '0 0 6px' }}>
        Activite inhabituelle detectee
      </h2>
      <p style={{ fontSize: 13, color: COLOR.muted, margin: '0 0 14px', lineHeight: 1.6 }}>
        Notre systeme a identifie {anomalies.length} semaine{anomalies.length > 1 ? 's' : ''} avec un
        comportement inhabituel dans vos donnees d'activite. Cela ne signifie pas necessairement
        un probleme — il peut s'agir d'une periode chargee, d'absences justifiees ou d'un pic
        d'activite. Ces informations sont strictement confidentielles et ne sont partagees qu'avec
        votre accompagnateur pedagogique si vous y avez consenti.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {anomalies.map((h, i) => (
          <div key={i} style={{
            background: '#FFF7ED',
            border: `1px solid ${COLOR.warning}`,
            borderRadius: 6,
            padding: '6px 12px',
            fontSize: 12,
            color: '#92400E',
          }}>
            Semaine {h.semaine} — score : {h.score ?? '—'}
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ─── Main Component ──────────────────────────────── */
export default function MonEngagement() {
  const [history,    setHistory]    = useState([]);
  const [trajectory, setTrajectory] = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      /* Fetch dashboard history */
      const dashRes = await api.get('/api/dashboard/etudiant');
      const hist    = dashRes.data?.history || dashRes.data?.evolution || [];
      setHistory(hist);

      /* Fetch trajectory prediction */
      const userId = dashRes.data?.user_id || dashRes.data?.etudiant_id || '';
      if (userId) {
        try {
          const trajRes = await api.get(`/api/ml/trajectory/${userId}`);
          setTrajectory(trajRes.data);
        } catch {
          /* Trajectory is optional — silently ignore */
          setTrajectory(null);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors du chargement des donnees d'engagement.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── Loading ── */
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
        <Spinner />
      </div>
    );
  }

  /* ── Error ── */
  if (error) {
    return (
      <div style={styles.errorBox}>
        <strong>Erreur :</strong> {error}
      </div>
    );
  }

  /* ── Stats calculations ── */
  const scores    = history.map(h => h.score).filter(s => s !== null && s !== undefined);
  const scoreMoyen = scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : 0;
  const meilleure = scores.length ? Math.max(...scores) : 0;
  const pire      = scores.length ? Math.min(...scores) : 0;
  const tendance  = tendanceLabel(history);

  /* ── Combine history + predictions for trajectory chart ── */
  const trajData = (() => {
    const base = history.map(h => ({
      semaine:     h.semaine,
      historique:  h.score,
      lstm:        null,
      lineaire:    null,
    }));

    if (!trajectory) return base;

    const predictions  = trajectory.predictions  || [];
    const linear_pred  = trajectory.linear_pred  || [];
    const start_week   = trajectory.start_week
      || (history.length > 0 ? (history[history.length - 1]?.semaine ?? 0) + 1 : 1);

    predictions.forEach((val, i) => {
      base.push({
        semaine:    start_week + i,
        historique: null,
        lstm:       typeof val === 'object' ? val.score : val,
        lineaire:   linear_pred[i] !== undefined
          ? (typeof linear_pred[i] === 'object' ? linear_pred[i].score : linear_pred[i])
          : null,
      });
    });

    return base;
  })();

  /* ── Radar data ── */
  const radarData = buildRadarData(history);

  return (
    <div style={styles.page}>

      {/* ── Page Title ── */}
      <h1 style={styles.pageTitle}>Mon historique d'engagement</h1>
      <p style={styles.pageSubtitle}>
        Consultez l'evolution de votre engagement et anticipez votre trajectoire.
      </p>

      {/* ── Summary Stats ── */}
      <div style={styles.statsRow}>
        <StatCard
          title="Score moyen"
          value={`${scoreMoyen} / 100`}
          style={{ borderLeft: `4px solid ${scoreColor(scoreMoyen)}` }}
        />
        <StatCard
          title="Meilleure semaine"
          value={`${meilleure} / 100`}
          style={{ borderLeft: `4px solid ${COLOR.success}` }}
        />
        <StatCard
          title="Semaine la plus basse"
          value={`${pire} / 100`}
          style={{ borderLeft: `4px solid ${COLOR.danger}` }}
        />
        <StatCard
          title="Tendance generale"
          value={<Badge variant={tendanceVariant(tendance)}>{tendance}</Badge>}
          style={{ borderLeft: `4px solid ${COLOR.primary}` }}
        />
      </div>

      {/* ── Anomaly section ── */}
      <AnomalySection history={history} />

      {/* ── RadarChart — Profil vs Promotion ── */}
      <Card style={styles.chartCard}>
        <h2 style={styles.sectionTitle}>Profil d'engagement — Comparaison promotion</h2>
        <p style={styles.sectionDesc}>
          Votre performance sur les cinq indicateurs cles, comparee a la moyenne anonymisee de la promotion.
          Les donnees de comparaison ne permettent aucune identification individuelle.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginBottom: 12, flexWrap: 'wrap' }}>
          <div style={styles.legendItem}>
            <span style={{ ...styles.legendDot, background: COLOR.primary }} />
            <span style={{ fontSize: 12, color: COLOR.muted }}>Ma performance</span>
          </div>
          <div style={styles.legendItem}>
            <span style={{ ...styles.legendDot, background: COLOR.avgLine, borderStyle: 'dashed' }} />
            <span style={{ fontSize: 12, color: COLOR.muted }}>Moyenne promotion</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <RadarChart data={radarData} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
            <PolarGrid stroke={COLOR.border} />
            <PolarAngleAxis
              dataKey="axis"
              tick={{ fontSize: 12, fill: COLOR.text, fontFamily: "'Inter', sans-serif" }}
            />
            <PolarRadiusAxis
              angle={90}
              domain={[0, 100]}
              tick={{ fontSize: 10, fill: COLOR.muted }}
            />
            <Radar
              name="Ma performance"
              dataKey="moi"
              stroke={COLOR.primary}
              fill={COLOR.primary}
              fillOpacity={0.25}
              strokeWidth={2}
            />
            <Radar
              name="Moyenne promotion"
              dataKey="promotion"
              stroke={COLOR.avgLine}
              fill={COLOR.avgLine}
              fillOpacity={0.12}
              strokeWidth={1.5}
              strokeDasharray="5 3"
            />
            <Legend
              wrapperStyle={{ fontSize: 12, marginTop: 8 }}
              formatter={(value) => (
                <span style={{ color: COLOR.muted }}>{value}</span>
              )}
            />
          </RadarChart>
        </ResponsiveContainer>
      </Card>

      {/* ── Evolution Chart ── */}
      <Card style={styles.chartCard}>
        <h2 style={styles.sectionTitle}>Evolution du score par semaine</h2>
        <p style={styles.sectionDesc}>
          Courbe de votre score d'engagement avec seuils de reference.
        </p>
        {history.length > 0 ? (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={history} margin={{ top: 10, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={COLOR.border} />
              <XAxis
                dataKey="semaine"
                tick={{ fontSize: 12, fill: COLOR.muted }}
                label={{ value: 'Semaine', position: 'insideBottom', offset: -2, fontSize: 12 }}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 12, fill: COLOR.muted }}
                label={{ value: 'Score', angle: -90, position: 'insideLeft', fontSize: 12 }}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine
                y={68} stroke={COLOR.success} strokeDasharray="6 4"
                label={{ value: '68 — Seuil OK', fontSize: 11, fill: COLOR.success, position: 'right' }}
              />
              <ReferenceLine
                y={38} stroke={COLOR.warning} strokeDasharray="6 4"
                label={{ value: '38 — Seuil alerte', fontSize: 11, fill: COLOR.warning, position: 'right' }}
              />
              <Line
                type="monotone"
                dataKey="score"
                name="Score"
                stroke={COLOR.primary}
                strokeWidth={2.5}
                dot={{ r: 4, fill: COLOR.primary }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p style={styles.emptyMsg}>Aucune donnee disponible pour le moment.</p>
        )}
      </Card>

      {/* ── Trajectory Prediction Chart ── */}
      {trajData.length > 0 && (
        <Card style={styles.chartCard}>
          <h2 style={styles.sectionTitle}>Prediction de trajectoire</h2>
          <p style={styles.sectionDesc}>
            Projection de votre score pour les 3 prochaines semaines (LSTM et regression lineaire).
            La partie historique est affichee en trait plein, les predictions en pointilles.
          </p>
          <div style={styles.legendNote}>
            <span style={{ display: 'inline-block', width: 30, height: 2, background: COLOR.primary, marginRight: 6, verticalAlign: 'middle' }} />
            <span style={{ fontSize: 12, color: COLOR.muted, marginRight: 16 }}>Historique reel</span>
            <span style={{ display: 'inline-block', width: 30, height: 2, background: COLOR.lstm, marginRight: 6, verticalAlign: 'middle', borderTop: `2px dashed ${COLOR.lstm}` }} />
            <span style={{ fontSize: 12, color: COLOR.muted, marginRight: 16 }}>Prediction LSTM</span>
            <span style={{ display: 'inline-block', width: 30, height: 2, background: COLOR.linear, marginRight: 6, verticalAlign: 'middle', borderTop: `2px dashed ${COLOR.linear}` }} />
            <span style={{ fontSize: 12, color: COLOR.muted }}>Prediction lineaire</span>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={trajData} margin={{ top: 10, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={COLOR.border} />
              <XAxis
                dataKey="semaine"
                tick={{ fontSize: 12, fill: COLOR.muted }}
                label={{ value: 'Semaine', position: 'insideBottom', offset: -2, fontSize: 12 }}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 12, fill: COLOR.muted }}
                label={{ value: 'Score', angle: -90, position: 'insideLeft', fontSize: 12 }}
              />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine y={68} stroke={COLOR.success} strokeDasharray="5 3" />
              <ReferenceLine y={38} stroke={COLOR.warning} strokeDasharray="5 3" />
              <Line
                type="monotone"
                dataKey="historique"
                name="Historique"
                stroke={COLOR.primary}
                strokeWidth={2.5}
                dot={{ r: 4, fill: COLOR.primary }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="lstm"
                name="LSTM"
                stroke={COLOR.lstm}
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={{ r: 4, fill: COLOR.lstm }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="lineaire"
                name="Lineaire"
                stroke={COLOR.linear}
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 4, fill: COLOR.linear }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>

          {/* Prediction summary boxes */}
          {trajectory && (
            <div style={styles.predictionSummary}>
              <div style={styles.predBox}>
                <p style={styles.predLabel}>Modele LSTM</p>
                <p style={styles.predValue}>
                  {(trajectory.predictions || []).length > 0
                    ? `S+1 : ${Array.isArray(trajectory.predictions)
                        ? (typeof trajectory.predictions[0] === 'object'
                            ? trajectory.predictions[0].score
                            : trajectory.predictions[0]) ?? '—'
                        : '—'}`
                    : 'Indisponible'}
                </p>
              </div>
              <div style={styles.predBox}>
                <p style={styles.predLabel}>Regression lineaire</p>
                <p style={styles.predValue}>
                  {(trajectory.linear_pred || []).length > 0
                    ? `S+1 : ${Array.isArray(trajectory.linear_pred)
                        ? (typeof trajectory.linear_pred[0] === 'object'
                            ? trajectory.linear_pred[0].score
                            : trajectory.linear_pred[0]) ?? '—'
                        : '—'}`
                    : 'Indisponible'}
                </p>
              </div>
              {trajectory.confidence && (
                <div style={styles.predBox}>
                  <p style={styles.predLabel}>Indice de confiance</p>
                  <p style={styles.predValue}>{trajectory.confidence}%</p>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* ── History Table ── */}
      <Card style={{ padding: '24px 28px', marginBottom: 24 }}>
        <h2 style={styles.sectionTitle}>Historique detaille par semaine</h2>
        <p style={styles.sectionDesc}>
          Toutes les semaines enregistrees avec leurs indicateurs d'engagement.
        </p>
        {history.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.theadRow}>
                  <th style={styles.th}>Semaine</th>
                  <th style={styles.th}>Score</th>
                  <th style={styles.th}>Label</th>
                  <th style={styles.th}>Temps passe</th>
                  <th style={styles.th}>Interactions</th>
                  <th style={styles.th}>Quiz</th>
                  <th style={styles.th}>Soumissions</th>
                  <th style={styles.th}>Connexions</th>
                  <th style={styles.th}>Anomalie</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row, idx) => (
                  <tr key={idx} style={idx % 2 === 0 ? styles.trEven : styles.trOdd}>
                    <td style={styles.td}>{row.semaine ?? '—'}</td>
                    <td style={{ ...styles.td, fontWeight: 700, color: scoreColor(row.score) }}>
                      {row.score !== null && row.score !== undefined ? row.score : '—'}
                    </td>
                    <td style={styles.td}>
                      {row.label
                        ? <Badge variant={badgeVariant(row.label)}>{row.label}</Badge>
                        : '—'}
                    </td>
                    <td style={styles.td}>{formatTime(row.temps_passe ?? row.time_spent)}</td>
                    <td style={styles.td}>{row.interactions ?? '—'}</td>
                    <td style={styles.td}>{row.quiz_score ?? row.quiz ?? '—'}</td>
                    <td style={styles.td}>{row.submissions ?? row.soumissions ?? '—'}</td>
                    <td style={styles.td}>{row.logins ?? row.connexions ?? '—'}</td>
                    <td style={styles.td}>
                      {row.anomaly || row.anomalie
                        ? <Badge variant="warning">Inhabituel</Badge>
                        : <Badge variant="success">Normal</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={styles.emptyMsg}>Aucun historique disponible pour le moment.</p>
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
  statsRow: {
    display: 'flex',
    gap: 16,
    flexWrap: 'wrap',
    marginBottom: 24,
    alignItems: 'stretch',
  },
  chartCard: {
    padding: '24px 28px',
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: 700,
    color: COLOR.text,
    margin: '0 0 4px',
  },
  sectionDesc: {
    fontSize: 13,
    color: COLOR.muted,
    margin: '0 0 18px',
    lineHeight: 1.6,
  },
  legendNote: {
    marginBottom: 12,
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    display: 'inline-block',
    width: 12,
    height: 12,
    borderRadius: '50%',
    border: '2px solid transparent',
  },
  predictionSummary: {
    display: 'flex',
    gap: 14,
    marginTop: 18,
    flexWrap: 'wrap',
  },
  predBox: {
    flex: 1,
    minWidth: 160,
    background: '#fff',
    border: `1px solid ${COLOR.border}`,
    borderRadius: 8,
    padding: '12px 16px',
  },
  predLabel: {
    fontSize: 12,
    color: COLOR.muted,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    margin: '0 0 4px',
  },
  predValue: {
    fontSize: 16,
    fontWeight: 700,
    color: COLOR.text,
    margin: 0,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: 13,
  },
  theadRow: {
    background: '#EDEAE5',
  },
  th: {
    padding: '10px 14px',
    textAlign: 'left',
    fontWeight: 600,
    color: COLOR.text,
    borderBottom: `2px solid ${COLOR.border}`,
    whiteSpace: 'nowrap',
  },
  td: {
    padding: '10px 14px',
    color: COLOR.text,
    borderBottom: `1px solid ${COLOR.border}`,
    whiteSpace: 'nowrap',
  },
  trEven: { background: '#fff' },
  trOdd:  { background: '#FAF8F5' },
  errorBox: {
    background: '#FDE8E8',
    border: `1px solid ${COLOR.danger}`,
    borderRadius: 8,
    padding: '14px 20px',
    fontSize: 14,
    color: '#7B2B2B',
    margin: '32px 40px',
  },
  emptyMsg: {
    textAlign: 'center',
    color: COLOR.muted,
    fontSize: 14,
    padding: '20px 0',
  },
};

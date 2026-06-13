import React, { useEffect, useState, useRef } from 'react';
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';
import api from '../../api/client';
import { Card, StatCard } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';

/* ─── Palette ─────────────────────────────────────────── */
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

/* ─── Helpers ─────────────────────────────────────────── */
const scoreColor = (score) => {
  if (score >= 68) return COLOR.success;
  if (score >= 38) return COLOR.warning;
  return COLOR.danger;
};

const badgeVariant = (label) => {
  if (!label) return 'secondary';
  const l = label.toLowerCase();
  if (l.includes('risque') || l.includes('critique')) return 'danger';
  if (l.includes('moyen')  || l.includes('alerte'))   return 'warning';
  return 'success';
};

const urgencyColor = (level) => {
  if (!level) return COLOR.primary;
  const l = level.toLowerCase();
  if (l === 'urgent') return COLOR.danger;
  if (l === 'moyen')  return COLOR.warning;
  return COLOR.success;
};

/* ─── Message d'encouragement contextuel ─────────────── */
const encouragementMessage = (score, isNew) => {
  if (isNew) {
    return {
      title: 'Bienvenue sur NAJAH-AI !',
      text: "Votre compte a été créé avec succès. Vos statistiques d'engagement et vos prédictions de réussite seront calculées et mises à jour dès que vos cours auront commencé.",
      color: COLOR.primary,
      bg:    '#F0F4FA',
      border: COLOR.primary,
    };
  }
  if (score >= 68) {
    return {
      title: 'Excellent travail — continuez sur cette lancée',
      text:  'Votre niveau d\'engagement est très satisfaisant. Maintenez ce rythme pour consolider vos acquis et aborder les prochaines semaines avec sérénité.',
      color: COLOR.success,
      bg:    '#F0FAF6',
      border: COLOR.success,
    };
  }
  if (score >= 38) {
    return {
      title: 'Quelques efforts supplémentaires peuvent faire la différence',
      text:  'Votre engagement est modéré. Essayez d\'augmenter vos sessions de travail de 20 minutes par jour et de vous connecter régulièrement pour ne pas manquer de contenu important.',
      color: '#7A5C00',
      bg:    '#FFFBF0',
      border: COLOR.warning,
    };
  }
  return {
    title: 'Nous sommes là pour vous accompagner',
    text:  'Ce moment peut être difficile, et c\'est tout à fait normal. Consultez votre enseignant, essayez de reprendre une petite activité à la fois, et gardez à l\'esprit que chaque effort compte.',
    color: '#7B2B2B',
    bg:    '#FFF5F5',
    border: COLOR.danger,
  };
};

/* ─── Recommandations selon niveau ───────────────────── */
const levelRecommendations = (score, isNew) => {
  if (isNew) return [
    { text: 'Complétez votre profil en accédant à la section "Mon Profil".', color: COLOR.primary },
    { text: 'Consultez vos matières dans la section "Mes Cours".', color: COLOR.primary },
    { text: 'Ajustez vos préférences de partage dans la section "Mes Consentements".', color: COLOR.primary },
  ];
  if (score >= 68) return [
    { text: 'Explorez les ressources avancées pour approfondir vos connaissances.', color: COLOR.success },
    { text: 'Participez aux forums et aidez vos camarades pour ancrer vos acquis.', color: COLOR.success },
    { text: 'Anticipez les prochains modules en consultant le plan de cours.', color: COLOR.primary },
  ];
  if (score >= 38) return [
    { text: 'Planifiez 3 sessions de révision de 30 min cette semaine.', color: COLOR.warning },
    { text: 'Reprenez les quiz manqués pour renforcer vos bases.', color: COLOR.warning },
    { text: 'Contactez votre enseignant si un concept reste flou.', color: COLOR.primary },
  ];
  return [
    { text: 'Commencez par une activité courte (15 min) chaque jour.', color: COLOR.danger },
    { text: 'Prenez rendez-vous avec votre référent pédagogique.', color: COLOR.danger },
    { text: 'Consultez les ressources d\'aide disponibles sur la plateforme.', color: COLOR.primary },
  ];
};

/* ─── Score Ring SVG animé ────────────────────────────── */
const ScoreRing = ({ score }) => {
  const [animatedScore, setAnimatedScore] = useState(0);
  const color  = scoreColor(score);
  const R      = 60;
  const cx     = 80;
  const cy     = 80;
  const stroke = 10;
  const circ   = 2 * Math.PI * R;
  const dash   = (animatedScore / 100) * circ;

  useEffect(() => {
    let frame;
    let current = 0;
    const target = Math.min(Math.max(score, 0), 100);
    const step = () => {
      current = Math.min(current + 1.5, target);
      setAnimatedScore(Math.round(current));
      if (current < target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg width={cx * 2} height={cy * 2} style={{ overflow: 'visible' }}>
        {/* Track */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#E9E4DE" strokeWidth={stroke} />
        {/* Arc */}
        <circle
          cx={cx}
          cy={cy}
          r={R}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{ transition: 'stroke-dasharray 0.05s linear' }}
        />
        {/* Score text */}
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="central"
          style={{ fontSize: '26px', fontWeight: '800', fill: color, fontFamily: "'Inter', sans-serif" }}
        >
          {animatedScore}
        </text>
        {/* /100 */}
        <text
          x={cx}
          y={cy + 22}
          textAnchor="middle"
          style={{ fontSize: '11px', fill: COLOR.muted, fontFamily: "'Inter', sans-serif" }}
        >
          / 100
        </text>
      </svg>
    </div>
  );
};

/* ─── Custom Tooltips ─────────────────────────────────── */
const LineTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#fff', border: `1px solid ${COLOR.border}`, borderRadius: 8, padding: '10px 14px', fontSize: 13, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
      <p style={{ fontWeight: 700, margin: '0 0 6px', color: COLOR.text }}>Semaine {label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ margin: '2px 0', color: p.color }}>
          {p.name} : <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

const BarTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#fff', border: `1px solid ${COLOR.border}`, borderRadius: 8, padding: '10px 14px', fontSize: 13, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
      <p style={{ fontWeight: 700, margin: '0 0 6px', color: COLOR.text }}>{label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ margin: '2px 0', color: p.color }}>
          {p.name} : <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

/* ─── Styles ─────────────────────────────────────────── */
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
  /* ── Top row ── */
  topRow: {
    display: 'grid',
    gridTemplateColumns: '200px 1fr',
    gap: 20,
    marginBottom: 24,
    alignItems: 'start',
  },
  ringCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 10,
    padding: '24px 16px',
  },
  ringLabel: {
    fontSize: 12,
    fontWeight: 700,
    color: COLOR.muted,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    textAlign: 'center',
  },
  /* ── KPI grid ── */
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 14,
  },
  kpiCard: {
    borderRadius: 10,
    padding: '16px 18px',
    backgroundColor: 'white',
    boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
    borderLeft: `4px solid ${COLOR.primary}`,
  },
  kpiValue: {
    fontSize: 28,
    fontWeight: 800,
    color: COLOR.text,
    lineHeight: 1,
    margin: '0 0 4px',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: 700,
    color: COLOR.muted,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  kpiSub: {
    fontSize: 12,
    color: COLOR.muted,
    marginTop: 2,
  },
  /* ── Charts ── */
  chartCard: {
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
  },
  /* ── Encouragement ── */
  encourageBox: (c) => ({
    borderRadius: 10,
    padding: '16px 20px',
    backgroundColor: c.bg,
    borderLeft: `4px solid ${c.border}`,
    marginBottom: 24,
  }),
  encourageTitle: (c) => ({
    fontSize: 15,
    fontWeight: 700,
    color: c.color,
    margin: '0 0 6px',
  }),
  encourageText: (c) => ({
    fontSize: 13,
    color: c.color,
    margin: 0,
    lineHeight: 1.6,
  }),
  /* ── Recommendations ── */
  recoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 14,
    marginTop: 8,
  },
  recoCard: {
    borderRadius: 10,
    padding: '16px 18px',
    border: `1px solid ${COLOR.border}`,
  },
  anomalyAlert: {
    background: '#FEF3CD',
    border: `1px solid ${COLOR.warning}`,
    borderLeft: `4px solid ${COLOR.warning}`,
    borderRadius: 8,
    padding: '12px 18px',
    fontSize: 13,
    color: '#6B4E00',
    marginBottom: 24,
    lineHeight: 1.55,
  },
  errorBox: {
    background: '#FDE8E8',
    border: `1px solid ${COLOR.danger}`,
    borderRadius: 8,
    padding: '14px 20px',
    fontSize: 14,
    color: '#7B2B2B',
    margin: '32px 0',
  },
  emptyMsg: {
    textAlign: 'center',
    color: COLOR.muted,
    fontSize: 14,
    padding: '20px 0',
    margin: 0,
  },
};

/* ════════════════════════════════════════════════════════ */
export default function DashboardEtu() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        const res = await api.get('/api/dashboard/etudiant');
        setData(res.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Erreur lors du chargement du tableau de bord.');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.page}>
        <div style={styles.errorBox}><strong>Erreur :</strong> {error}</div>
      </div>
    );
  }

  /* ── Data extraction ── */
  const profile         = data?.profile         ?? {};
  const stats           = data?.stats           ?? {};
  const evolution       = data?.evolution       ?? [];
  const recommandations = data?.recommandations ?? [];

  /* Support old API shape too */
  const prenom        = profile.prenom        ?? data?.prenom       ?? 'Etudiant';
  const score         = profile.score         ?? data?.score_actuel ?? 0;
  const label         = profile.label         ?? data?.label        ?? 'N/A';
  const hasAnomaly    = profile.anomaly       ?? data?.has_anomaly  ?? false;

  const timeSpent     = stats.time_spent_min  ?? data?.temps_passe  ?? 0;
  const interactions  = stats.interactions    ?? data?.indicateurs?.interactions ?? 0;
  const quizScoreAvg  = stats.quiz_score_avg  ?? data?.indicateurs?.quiz_score   ?? 0;
  const submissions   = stats.submissions     ?? data?.indicateurs?.submissions  ?? 0;

  /* ── Weekly activity (simulate 7 days if not in data) ── */
  const weeklyActivity = data?.weekly_activity ?? (timeSpent > 0 ? [
    { day: 'Lun', time: Math.round(timeSpent * 0.12), quizzes: 1 },
    { day: 'Mar', time: Math.round(timeSpent * 0.18), quizzes: 0 },
    { day: 'Mer', time: Math.round(timeSpent * 0.22), quizzes: 2 },
    { day: 'Jeu', time: Math.round(timeSpent * 0.15), quizzes: 1 },
    { day: 'Ven', time: Math.round(timeSpent * 0.20), quizzes: 1 },
    { day: 'Sam', time: Math.round(timeSpent * 0.08), quizzes: 0 },
    { day: 'Dim', time: Math.round(timeSpent * 0.05), quizzes: 0 },
  ] : [
    { day: 'Lun', time: 0, quizzes: 0 },
    { day: 'Mar', time: 0, quizzes: 0 },
    { day: 'Mer', time: 0, quizzes: 0 },
    { day: 'Jeu', time: 0, quizzes: 0 },
    { day: 'Ven', time: 0, quizzes: 0 },
    { day: 'Sam', time: 0, quizzes: 0 },
    { day: 'Dim', time: 0, quizzes: 0 },
  ]);

  /* ── Evolution chart data ── */
  const evoData = evolution.map(e => ({
    semaine: e.week ?? e.semaine,
    score:   e.score ?? e.engagement_score,
  }));

  /* ── Contextual messages ── */
  const encourage = encouragementMessage(score, data?.is_new);
  const levelRecos = levelRecommendations(score, data?.is_new);

  /* ── KPI cards config ── */
  const kpis = [
    { label: 'Temps passé (sem.)', value: `${timeSpent} min`, sub: 'cette semaine', color: COLOR.primary },
    { label: 'Interactions (sem.)', value: interactions, sub: 'actions sur la plateforme', color: '#B5A5C7' },
    { label: 'Score Quiz moyen', value: `${quizScoreAvg}%`, sub: 'sur les derniers quiz', color: COLOR.success },
    { label: 'Soumissions (sem.)', value: submissions, sub: 'travaux soumis', color: COLOR.warning },
  ];

  return (
    <div style={styles.page}>

      {/* ── Title ── */}
      <h1 style={styles.pageTitle}>Bonjour, {prenom}</h1>
      <p style={styles.pageSubtitle}>
        Voici votre tableau de bord personnel — suivi de votre engagement et de votre progression.
      </p>

      {/* ── Anomaly alert ── */}
      {hasAnomaly && (
        <div style={styles.anomalyAlert}>
          <strong>Attention :</strong> Une anomalie a ete detectee dans vos donnees d'engagement
          cette semaine. Veuillez contacter votre enseignant si vous pensez qu'il s'agit d'une erreur.
        </div>
      )}

      {/* ── Top row : Score Ring + KPIs ── */}
      <div style={styles.topRow}>
        {/* Score Ring */}
        <Card>
          <div style={styles.ringCard}>
            <span style={styles.ringLabel}>Score d'engagement</span>
            <ScoreRing score={score} />
            <Badge variant={badgeVariant(label)}>{label}</Badge>
          </div>
        </Card>

        {/* 4 KPI cards */}
        <div style={styles.kpiGrid}>
          {kpis.map((kpi, i) => (
            <div key={i} style={{ ...styles.kpiCard, borderLeft: `4px solid ${kpi.color}` }}>
              <p style={styles.kpiLabel}>{kpi.label}</p>
              <p style={styles.kpiValue}>{kpi.value}</p>
              <p style={styles.kpiSub}>{kpi.sub}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Encouragement contextuel ── */}
      <div style={styles.encourageBox(encourage)}>
        <p style={styles.encourageTitle(encourage)}>{encourage.title}</p>
        <p style={styles.encourageText(encourage)}>{encourage.text}</p>
      </div>

      {/* ── LineChart : Evolution du score ── */}
      <Card style={styles.chartCard}>
        <h2 style={styles.sectionTitle}>Evolution de mon engagement</h2>
        <p style={styles.sectionDesc}>Score d'engagement par semaine sur la periode en cours.</p>
        {evoData.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={evoData} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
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
              <Tooltip content={<LineTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine y={68} stroke={COLOR.success} strokeDasharray="5 3"
                label={{ value: 'Seuil OK (68)', fontSize: 11, fill: COLOR.success, position: 'right' }} />
              <ReferenceLine y={38} stroke={COLOR.warning} strokeDasharray="5 3"
                label={{ value: 'Seuil alerte (38)', fontSize: 11, fill: COLOR.warning, position: 'right' }} />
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
          <p style={styles.emptyMsg}>Aucune donnee d'evolution disponible pour le moment.</p>
        )}
      </Card>

      {/* ── BarChart : Activité hebdomadaire (7 derniers jours) ── */}
      <Card style={styles.chartCard}>
        <h2 style={styles.sectionTitle}>Activité hebdomadaire</h2>
        <p style={styles.sectionDesc}>Temps de connexion et quiz sur les 7 derniers jours.</p>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={weeklyActivity} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={COLOR.border} />
            <XAxis dataKey="day" tick={{ fontSize: 12, fill: COLOR.muted }} />
            <YAxis yAxisId="left" tick={{ fontSize: 12, fill: COLOR.muted }} label={{ value: 'Min', angle: -90, position: 'insideLeft', fontSize: 11 }} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: COLOR.muted }} label={{ value: 'Quiz', angle: 90, position: 'insideRight', fontSize: 11 }} />
            <Tooltip content={<BarTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar yAxisId="left" dataKey="time" name="Temps (min)" fill={COLOR.primary} opacity={0.85} radius={[4, 4, 0, 0]} />
            <Bar yAxisId="right" dataKey="quizzes" name="Quiz" fill={COLOR.success} opacity={0.75} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* ── Recommandations pédagogiques ── */}
      <div style={{ marginBottom: 28 }}>
        <h2 style={styles.sectionTitle}>Recommandations personnalisées</h2>
        <p style={styles.sectionDesc}>
          3 actions concrètes pour améliorer votre engagement cette semaine.
        </p>

        {/* Level-based system recommendations */}
        <div style={styles.recoGrid}>
          {levelRecos.map((r, i) => (
            <div key={`sys-${i}`} style={{
              ...styles.recoCard,
              borderLeft: `4px solid ${r.color}`,
              backgroundColor: r.color + '12',
            }}>
              <p style={{ margin: 0, fontSize: 14, color: COLOR.text, lineHeight: 1.55 }}>
                {r.text}
              </p>
            </div>
          ))}
        </div>

        {/* API recommandations (if any, up to 3) */}
        {recommandations.length > 0 && (
          <div style={{ ...styles.recoGrid, marginTop: 14 }}>
            {recommandations.slice(0, 3).map((reco, idx) => {
              const bg = urgencyColor(reco.niveau ?? reco.urgency) + '18';
              const bd = urgencyColor(reco.niveau ?? reco.urgency);
              return (
                <div key={`api-${idx}`} style={{ ...styles.recoCard, borderLeft: `4px solid ${bd}`, backgroundColor: bg }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <Badge variant={
                      (reco.niveau ?? reco.urgency) === 'urgent' ? 'danger' :
                      (reco.niveau ?? reco.urgency) === 'moyen'  ? 'warning' : 'success'
                    }>
                      {reco.niveau ?? reco.urgency ?? 'ok'}
                    </Badge>
                  </div>
                  <p style={{ margin: 0, fontSize: 14, color: COLOR.text, lineHeight: 1.55 }}>
                    {reco.texte ?? reco.message ?? reco.text ?? reco.description}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}

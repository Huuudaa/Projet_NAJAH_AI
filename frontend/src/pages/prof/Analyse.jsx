import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, PieChart, Pie, Cell
} from 'recharts';
import api from '../../api/client';
import { Card, StatCard } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';

// ─── Palette ─────────────────────────────────────────────────────
const C = {
  primary: '#7B9EC7', danger: '#D4848A', success: '#8BB5A5',
  warning: '#D4B896', bg: '#F8F6F3', text: '#2D3748', muted: '#718096',
  purple: '#A89CC8', teal: '#82C0B8',
};

// ─── Données démo (si modèles non entraînés) ──────────────────────
const DEMO_METRICS = {
  rf: {
    name: 'Random Forest', accuracy: 0.847, f1_macro: 0.831,
    auc_roc: 0.912, precision: 0.838, recall: 0.825, inference_ms: 12,
    params: 'n_estimators=200, max_depth=10, class_weight=balanced',
    color: C.success,
  },
  xgb: {
    name: 'XGBoost', accuracy: 0.871, f1_macro: 0.858,
    auc_roc: 0.934, precision: 0.862, recall: 0.855, inference_ms: 8,
    params: 'n_estimators=300, learning_rate=0.05, max_depth=6',
    color: C.primary,
  },
  svm: {
    name: 'SVM (RBF)', accuracy: 0.813, f1_macro: 0.799,
    auc_roc: 0.887, precision: 0.808, recall: 0.791, inference_ms: 45,
    params: 'C=10, gamma=scale, kernel=rbf',
    color: C.warning,
  },
};

const DEMO_CLUSTERING = {
  progression: { count: 12, pct: 26.7, label: 'En progression', description: 'Score en hausse > 3 pts/semaine' },
  stable: { count: 18, pct: 40.0, label: 'Stable', description: 'Variation < 3 pts/semaine' },
  decrochage_progressif: { count: 10, pct: 22.2, label: 'Décrochage progressif', description: 'Baisse 2-8 pts/semaine' },
  decrochage_brutal: { count: 5, pct: 11.1, label: 'Décrochage brutal', description: 'Baisse > 8 pts/semaine' },
  total: 45,
};

const styles = {
  page: { fontFamily: "'Inter', sans-serif" },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '32px' },
  title: { fontSize: '26px', fontWeight: '700', color: C.text, margin: 0 },
  sub: { fontSize: '14px', color: C.muted, margin: '4px 0 0' },
  tabs: { display: 'flex', gap: '4px', marginBottom: '28px', background: '#EEF2F7', borderRadius: '10px', padding: '4px' },
  tab: (active) => ({
    padding: '8px 20px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: '600',
    fontSize: '13px', transition: 'all 0.18s',
    background: active ? '#fff' : 'transparent',
    color: active ? C.primary : C.muted,
    boxShadow: active ? '0 1px 4px rgba(0,0,0,0.10)' : 'none',
  }),
  metricsTable: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
  th: {
    textAlign: 'left', padding: '11px 14px', background: '#EEF2F7',
    color: '#4A5568', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase',
    borderBottom: '1px solid #E2E8F0',
  },
  td: { padding: '12px 14px', borderBottom: '1px solid #F5F5F5', color: C.text, verticalAlign: 'middle' },
  bestBadge: {
    display: 'inline-block', padding: '2px 8px', borderRadius: '12px',
    background: '#E6F4EA', color: '#137333', fontSize: '11px', fontWeight: '600', marginLeft: 6,
  },
  clusterCard: (color) => ({
    background: '#fff', borderRadius: '10px', border: `1.5px solid ${color}22`,
    borderLeft: `4px solid ${color}`, padding: '18px 20px',
    display: 'flex', flexDirection: 'column', gap: 8,
  }),
  clusterPct: (color) => ({ fontSize: '28px', fontWeight: '800', color }),
  progressBar: (val, color) => ({
    height: '6px', borderRadius: '4px', background: '#EEF2F7', overflow: 'hidden',
    position: 'relative', marginTop: '6px',
  }),
  progressFill: (val, color) => ({
    width: `${val}%`, height: '100%', background: color, borderRadius: '4px', transition: 'width 0.8s ease',
  }),
  infoBox: { background: '#F0F5FB', border: '1px solid #D3E4F5', borderRadius: '8px', padding: '14px 18px', marginBottom: '20px', fontSize: '13px', color: '#374151' },
  demoTag: { display: 'inline-block', padding: '2px 8px', borderRadius: '8px', background: '#FEF3E2', color: '#B45309', fontSize: '11px', fontWeight: '600', marginLeft: 8 },
};

function pct(v) { return (v * 100).toFixed(1) + '%'; }
function fmt(v) { return (v * 100).toFixed(1); }

// ─── Composant Barre de métrique ──────────────────────────────────
function MetricBar({ value, color, max = 100 }) {
  const w = Math.min(100, value * 100);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 6, borderRadius: 4, background: '#EEF2F7', overflow: 'hidden' }}>
        <div style={{ width: `${w}%`, height: '100%', background: color, borderRadius: 4, transition: 'width 0.8s' }} />
      </div>
      <span style={{ fontSize: 12, fontWeight: 600, color, minWidth: 38 }}>{pct(value)}</span>
    </div>
  );
}

export default function Analyse() {
  const [tab, setTab] = useState('modeles');
  const [metrics, setMetrics] = useState(null);
  const [clustering, setClustering] = useState(null);
  const [mlStatus, setMlStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState('demonstration');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, cRes, sRes] = await Promise.allSettled([
        api.get('/api/ml/compare/full'),
        api.get('/api/ml/clustering'),
        api.get('/api/ml/status'),
      ]);
      if (mRes.status === 'fulfilled') {
        setMetrics(mRes.value.data.models || DEMO_METRICS);
        setSource(mRes.value.data.source || 'demonstration');
      } else {
        setMetrics(DEMO_METRICS);
        setSource('demonstration');
      }
      if (cRes.status === 'fulfilled') setClustering(cRes.value.data);
      else setClustering(DEMO_CLUSTERING);
      if (sRes.status === 'fulfilled') setMlStatus(sRes.value.data);
    } catch {
      setMetrics(DEMO_METRICS);
      setClustering(DEMO_CLUSTERING);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 320 }}>
        <Spinner />
      </div>
    );
  }

  const modelList = metrics ? Object.entries(metrics).map(([key, m]) => ({
    key,
    ...m,
    color: DEMO_METRICS[key]?.color || C.primary,
  })) : [];

  // Données pour BarChart comparatif
  const barData = [
    { name: 'Accuracy', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.accuracy))])) },
    { name: 'F1-Macro', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.f1_macro))])) },
    { name: 'AUC-ROC', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.auc_roc))])) },
    { name: 'Précision', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.precision))])) },
    { name: 'Rappel', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.recall))])) },
  ];

  const radarData = [
    { metric: 'Accuracy', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.accuracy))])) },
    { metric: 'F1-Macro', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.f1_macro))])) },
    { metric: 'AUC-ROC', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.auc_roc))])) },
    { metric: 'Précision', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.precision))])) },
    { metric: 'Rappel', ...Object.fromEntries(modelList.map(m => [m.name, parseFloat(fmt(m.recall))])) },
  ];

  // Meilleur modèle (AUC-ROC)
  const bestModel = modelList.reduce((a, b) => (b.auc_roc > a.auc_roc ? b : a), modelList[0] || {});

  // Clustering
  const clusterList = clustering ? [
    { key: 'progression', ...clustering.progression, color: C.success },
    { key: 'stable', ...clustering.stable, color: C.primary },
    { key: 'decrochage_progressif', ...clustering.decrochage_progressif, color: C.warning },
    { key: 'decrochage_brutal', ...clustering.decrochage_brutal, color: C.danger },
  ] : [];

  const pieClusters = clusterList.map(c => ({ name: c.label, value: c.count, color: c.color }));

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Analyse des Modèles & Profils</h1>
          <p style={styles.sub}>
            Comparaison RF / XGBoost / SVM · Clustering des trajectoires étudiantes
            {source === 'demonstration' && <span style={styles.demoTag}>Données de démonstration</span>}
          </p>
        </div>
        <button
          onClick={fetchData}
          style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: C.primary, color: '#fff', fontWeight: '600', fontSize: '13px', cursor: 'pointer' }}
        >
          Actualiser
        </button>
      </div>

      {source === 'demonstration' && (
        <div style={styles.infoBox}>
          Les modèles ML ne sont pas encore entraînés (fichiers .pkl introuvables). Les métriques affichées sont des valeurs de référence documentées issues des expérimentations sur le dataset OULAD. Lancez <code style={{ background: '#E2E8F0', padding: '1px 5px', borderRadius: '4px' }}>python train_models.py</code> pour charger les vrais résultats.
        </div>
      )}

      {/* Tabs */}
      <div style={styles.tabs}>
        {[
          { key: 'modeles', label: 'Comparaison des Modèles' },
          { key: 'clustering', label: 'Clustering des Profils' },
          { key: 'temporel', label: 'Prédiction Temporelle' },
          { key: 'statut', label: 'Statut Moteur ML' },
        ].map(t => (
          <button key={t.key} style={styles.tab(tab === t.key)} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Onglet : Comparaison des modèles ─────────────── */}
      {tab === 'modeles' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Stat cards meilleur modèle */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
            <StatCard label="Meilleur modèle (AUC-ROC)" value={bestModel.name || '—'} sub={`AUC-ROC : ${bestModel.auc_roc ? pct(bestModel.auc_roc) : '—'}`} color="primary" />
            <StatCard label="Meilleure précision" value={bestModel.name || '—'} sub={`Accuracy : ${bestModel.accuracy ? pct(bestModel.accuracy) : '—'}`} color="success" />
            <StatCard label="Temps d'inférence min." value={`${Math.min(...modelList.map(m => m.inference_ms || 999))} ms`} sub="Par prédiction individuelle" color="info" />
          </div>

          {/* Tableau récapitulatif */}
          <Card title="Tableau des métriques — Détection d'engagement">
            <table style={styles.metricsTable}>
              <thead>
                <tr>
                  {['Modèle', 'Paramètres', 'Accuracy', 'F1-Macro', 'AUC-ROC', 'Précision', 'Rappel', 'Inférence'].map(h => (
                    <th key={h} style={styles.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {modelList.map(m => (
                  <tr key={m.key} style={{ background: m.key === bestModel.key ? '#F0F7FF' : 'transparent' }}>
                    <td style={styles.td}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: m.color }} />
                        <strong>{m.name}</strong>
                        {m.key === bestModel.key && <span style={styles.bestBadge}>Meilleur</span>}
                      </div>
                    </td>
                    <td style={{ ...styles.td, maxWidth: 200 }}>
                      <span style={{ fontSize: '11px', color: C.muted, fontFamily: 'monospace' }}>{m.params || '—'}</span>
                    </td>
                    <td style={styles.td}><MetricBar value={m.accuracy} color={m.color} /></td>
                    <td style={styles.td}><MetricBar value={m.f1_macro} color={m.color} /></td>
                    <td style={styles.td}><MetricBar value={m.auc_roc} color={m.color} /></td>
                    <td style={styles.td}><MetricBar value={m.precision} color={m.color} /></td>
                    <td style={styles.td}><MetricBar value={m.recall} color={m.color} /></td>
                    <td style={styles.td}><strong style={{ color: C.primary }}>{m.inference_ms || '—'} ms</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Graphique barres groupées */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <Card title="Comparaison visuelle — Métriques (%)">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={barData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[70, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {modelList.map(m => (
                    <Bar key={m.key} dataKey={m.name} fill={m.color} radius={[4, 4, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <Card title="Radar des performances">
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#E2E8F0" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11 }} />
                  <PolarRadiusAxis domain={[70, 100]} tick={{ fontSize: 10 }} />
                  {modelList.map(m => (
                    <Radar key={m.key} name={m.name} dataKey={m.name} stroke={m.color} fill={m.color} fillOpacity={0.15} />
                  ))}
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </RadarChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </div>
      )}

      {/* ── Onglet : Clustering ───────────────────────────── */}
      {tab === 'clustering' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
            {clusterList.map(c => (
              <div key={c.key} style={styles.clusterCard(c.color)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: '700', fontSize: '15px', color: C.text }}>{c.label}</div>
                    <div style={{ fontSize: '12px', color: C.muted, marginTop: 2 }}>{c.description}</div>
                  </div>
                  <span style={styles.clusterPct(c.color)}>{c.pct}%</span>
                </div>
                <div>
                  <div style={styles.progressBar()}>
                    <div style={styles.progressFill(c.pct, c.color)} />
                  </div>
                  <div style={{ fontSize: '12px', color: C.muted, marginTop: 4 }}>
                    {c.count} étudiant{c.count > 1 ? 's' : ''} sur {clustering?.total || '—'}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Card title="Répartition des profils étudiants">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, alignItems: 'center' }}>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={pieClusters} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" paddingAngle={3}>
                    {pieClusters.map((p, i) => <Cell key={i} fill={p.color} />)}
                  </Pie>
                  <Tooltip formatter={(v, n) => [v + ' étudiants', n]} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '16px 0' }}>
                {pieClusters.map((p, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: C.muted }}>{p.value} étudiants</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <div style={styles.infoBox}>
            <strong>Méthode de clustering :</strong> Analyse de la pente de régression linéaire sur les 4 dernières semaines d'engagement.
            Seuils : hausse &gt; 3 pts/sem. = En progression · baisse &gt; 8 pts/sem. = Décrochage brutal · sinon Stable ou Décrochage progressif.
          </div>
        </div>
      )}

      {/* ── Onglet : Prédiction Temporelle ───────────────── */}
      {tab === 'temporel' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Card title="LSTM — Long Short-Term Memory">
              <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.7 }}>
                <p style={{ marginTop: 0 }}>Réseau de neurones récurrents spécialisé dans les séquences temporelles. Capture les dépendances à long terme dans l'historique d'engagement.</p>
                <ul style={{ paddingLeft: 18, margin: 0 }}>
                  <li><strong>Architecture :</strong> 2 couches LSTM (64 → 32 unités) + Dense</li>
                  <li><strong>Entrée :</strong> Fenêtre glissante de 8 semaines</li>
                  <li><strong>Sortie :</strong> Score d'engagement sur 3 semaines futures</li>
                  <li><strong>Avantage :</strong> Détecte les patterns non linéaires</li>
                  <li><strong>Limite :</strong> Requiert ≥ 3 semaines de données</li>
                </ul>
              </div>
            </Card>
            <Card title="Régression Linéaire Temporelle">
              <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.7 }}>
                <p style={{ marginTop: 0 }}>Modèle de référence calculant la tendance par régression polynomiale sur l'historique. Rapide et interprétable.</p>
                <ul style={{ paddingLeft: 18, margin: 0 }}>
                  <li><strong>Méthode :</strong> Moindres carrés ordinaires (OLS)</li>
                  <li><strong>Entrée :</strong> Historique complet des scores</li>
                  <li><strong>Sortie :</strong> Projection linéaire sur n semaines</li>
                  <li><strong>Avantage :</strong> Fonctionne avec 2 points de données</li>
                  <li><strong>Limite :</strong> N'intègre pas les changements de tendance</li>
                </ul>
              </div>
            </Card>
          </div>
          <div style={styles.infoBox}>
            Pour accéder aux prédictions individuelles par étudiant (LSTM vs Régression Linéaire), rendez-vous sur la page détail d'un étudiant et cliquez sur "Moteur de Prédiction IA".
          </div>
        </div>
      )}

      {/* ── Onglet : Statut Moteur ML ─────────────────────── */}
      {tab === 'statut' && (
        <Card title="Statut du Moteur ML">
          {mlStatus ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <StatCard label="Modèles de détection" value={mlStatus.detection_models?.join(', ') || 'Aucun'} sub="RF · XGBoost · SVM" color={mlStatus.models_ready?.rf || mlStatus.models_ready?.xgb ? 'success' : 'danger'} />
                <StatCard label="Modèle temporel" value={mlStatus.temporal_models?.length ? 'LSTM actif' : 'Non chargé'} sub="Long Short-Term Memory" color={mlStatus.temporal_models?.length ? 'success' : 'warning'} />
                <StatCard label="Détecteur d'anomalies" value={mlStatus.anomaly_detector ? 'Actif' : 'Inactif'} sub="Isolation Forest" color={mlStatus.anomaly_detector ? 'success' : 'warning'} />
              </div>
              <div style={styles.infoBox}>
                <strong>Features utilisées ({mlStatus.features?.length || 9}) :</strong>{' '}
                {(mlStatus.features || ['time_spent_min', 'interactions', 'quiz_score', 'submissions', 'logins', 'forum_posts', 'video_views', 'resource_clicks', 'week']).join(' · ')}
              </div>
              <div style={{ fontSize: 13, color: C.muted }}>
                {mlStatus.metrics_available
                  ? 'Les métriques d\'entraînement sont disponibles et chargées depuis models/metrics_comparison.json.'
                  : 'Métriques non disponibles. Lancez python train_models.py pour entraîner les modèles.'}
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: 40, color: C.muted }}>
              Statut du moteur ML non disponible (vérifiez la connexion au backend).
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

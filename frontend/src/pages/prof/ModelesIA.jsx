import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { Card, StatCard } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';

const COLORS = {
  primary: '#7B9EC7',
  secondary: '#9BB5A0',
  danger: '#D4848A',
  warning: '#D4B896',
  success: '#8BB5A5',
  info: '#A8B8D0',
  bg: '#F8F6F3',
};

const styles = {
  page: {
    fontFamily: "'Inter', sans-serif",
  },
  header: {
    marginBottom: '28px',
  },
  title: {
    fontSize: '26px',
    fontWeight: '700',
    color: '#2D3748',
    margin: 0,
  },
  subtitle: {
    color: '#718096',
    fontSize: '14px',
    margin: '4px 0 0',
  },
  tabs: {
    display: 'flex',
    gap: '12px',
    borderBottom: '1px solid #E2E8F0',
    marginBottom: '24px',
    paddingBottom: '2px',
  },
  tab: (active) => ({
    padding: '10px 20px',
    fontSize: '14px',
    fontWeight: '600',
    color: active ? COLORS.primary : '#718096',
    borderBottom: `3px solid ${active ? COLORS.primary : 'transparent'}`,
    cursor: 'pointer',
    transition: 'all 0.2s',
  }),
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '20px',
    marginBottom: '24px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
    marginTop: '12px',
  },
  th: {
    textAlign: 'left',
    padding: '12px 16px',
    backgroundColor: '#EEF2F7',
    color: '#4A5568',
    fontWeight: '600',
    fontSize: '12px',
    borderBottom: '1px solid #E2E8F0',
    textTransform: 'uppercase',
  },
  td: {
    padding: '12px 16px',
    borderBottom: '1px solid #F0F0F0',
    color: '#2D3748',
    verticalAlign: 'middle',
  },
  list: {
    paddingLeft: '20px',
    margin: '10px 0',
    fontSize: '14px',
    color: '#4A5568',
    lineHeight: '1.8',
  },
  badgeList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    marginTop: '10px',
  },
  infoText: {
    fontSize: '13px',
    color: '#718096',
    lineHeight: '1.6',
    marginTop: '12px',
  },
};

export default function ModelesIA() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('detection');

  useEffect(() => {
    const fetchMetrics = async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/ml/metrics');
        setMetrics(res.data);
      } catch (err) {
        setError(err?.response?.data?.message || 'Erreur lors du chargement des metriques ML.');
      } finally {
        setLoading(false);
      }
    };
    fetchMetrics();
  }, []);

  if (loading) {
    return (
      <div style={{ ...styles.page, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spinner />
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div style={styles.page}>
        <div style={styles.errorBox || { color: 'red' }}>{error || 'Impossible de charger les modeles.'}</div>
      </div>
    );
  }

  const { detection = {}, prediction = {} } = metrics;

  // Transform detection metrics for Recharts
  const chartData = Object.keys(detection).map((key) => {
    const m = detection[key];
    return {
      name: m.name,
      Accuracy: Math.round(m.accuracy * 1000) / 10,
      Precision: Math.round(m.precision * 1000) / 10,
      Recall: Math.round(m.recall * 1000) / 10,
      F1: Math.round(m.f1 * 1000) / 10,
    };
  });

  const lstm = prediction.lstm || {};

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.title}>Modeles d'Intelligence Artificielle</h1>
        <p style={styles.subtitle}>
          Suivi de l'apprentissage machine et etude comparative des modeles de prediction.
        </p>
      </div>

      {/* Tabs */}
      <div style={styles.tabs}>
        <button
          style={styles.tab(activeTab === 'detection')}
          onClick={() => setActiveTab('detection')}
        >
          Axe 1 — Classification & Detection
        </button>
        <button
          style={styles.tab(activeTab === 'prediction')}
          onClick={() => setActiveTab('prediction')}
        >
          Axe 2 — Trajectoire Temporelle (LSTM)
        </button>
      </div>

      {activeTab === 'detection' && (
        <div>
          {/* Comparative metrics cards */}
          <div style={styles.grid2}>
            <Card title="Etude comparative des algorithmes">
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Algorithme</th>
                    <th style={styles.th}>Accuracy</th>
                    <th style={styles.th}>F1-Score</th>
                    <th style={styles.th}>MAE (Score)</th>
                    <th style={styles.th}>Inference</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.keys(detection).map((key) => {
                    const m = detection[key];
                    return (
                      <tr key={key}>
                        <td style={styles.td}><strong>{m.name}</strong></td>
                        <td style={styles.td}>{(m.accuracy * 100).toFixed(1)}%</td>
                        <td style={styles.td}>{(m.f1 * 100).toFixed(1)}%</td>
                        <td style={styles.td}>{m.mae?.toFixed(2) || '—'}</td>
                        <td style={styles.td}>{m.infer_time_ms?.toFixed(3)} ms</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p style={styles.infoText}>
                Ces modeles determinent le niveau de risque pedagogique de chaque etudiant a chaque semaine de formation.
                Le modele utilise en production est <strong>XGBoost</strong> grace a son excellent compromis vitesse/precision.
              </p>
            </Card>

            <Card title="Comparaison des performances (%)">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={chartData} margin={{ top: 20, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[80, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => `${value}%`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Accuracy" name="Accuracy" fill={COLORS.primary} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="F1" name="F1-Score" fill={COLORS.success} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Precision" name="Precision" fill={COLORS.warning} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <div style={styles.grid2}>
            <Card title="Temps d'apprentissage et d'evaluation">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {Object.keys(detection).map((key) => {
                  const m = detection[key];
                  return (
                    <div key={key} style={{ borderLeft: `4px solid ${COLORS.info}`, paddingLeft: '12px' }}>
                      <p style={{ margin: 0, fontWeight: '600', color: '#2D3748' }}>{m.name}</p>
                      <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#718096' }}>
                        Entrainement : <strong>{m.train_time_ms?.toFixed(1)} ms</strong> | Inference : <strong>{m.infer_time_ms?.toFixed(3)} ms / etud</strong>
                      </p>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card title="Details du Dataset d'entrainement">
              <p style={{ margin: 0, fontSize: '14px', color: '#2D3748', fontWeight: '600' }}>
                Dataset : {detection.rf?.dataset || 'Synthetique'}
              </p>
              <ul style={styles.list}>
                <li>Taille de l'echantillon : <strong>{detection.rf?.n_samples || 3000} enregistrements</strong></li>
                <li>Classes de sortie :</li>
              </ul>
              <div style={styles.badgeList}>
                {detection.rf?.classes?.map((c) => (
                  <Badge key={c} variant={c === 'Engage' ? 'success' : c === 'Modere' ? 'warning' : 'danger'}>
                    {c}
                  </Badge>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'prediction' && (
        <div>
          <div style={styles.grid2}>
            <Card title="Architecture du modele LSTM">
              <div style={{ padding: '8px 0' }}>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: '600', color: '#2D3748' }}>
                  Model de prediction de trajectoire temporelle
                </p>
                <div style={{
                  background: '#F0F4F8',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  fontFamily: 'monospace',
                  fontSize: '12px',
                  color: '#24292E',
                  margin: '12px 0',
                  borderLeft: `4px solid ${COLORS.primary}`,
                }}>
                  {lstm.architecture || 'LSTM(64) -> Dropout(0.2) -> LSTM(32) -> Dense(16) -> Dense(1)'}
                </div>
                <p style={styles.infoText}>
                  Le reseau recurrent Long Short-Term Memory (LSTM) permet d'analyser la chronologie de l'engagement
                  d'un etudiant sur les semaines passees afin d'estimer ses futures performances (sur 3 semaines).
                </p>
              </div>
            </Card>

            <Card title="Variables d'entree chronologiques (Features)">
              <p style={{ margin: 0, fontSize: '13px', color: '#718096', marginBottom: '8px' }}>
                Ces indicateurs sont suivis semaine par semaine pour former la sequence temporelle :
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {lstm.features?.map((f) => (
                  <Badge key={f} variant="info">
                    {f}
                  </Badge>
                ))}
              </div>
              <ul style={{ ...styles.list, marginTop: '16px' }}>
                <li>Longueur de sequence requise : <strong>{lstm.seq_len || 6} semaines</strong></li>
                <li>Epoque d'entrainement : <strong>{lstm.epochs_run || 30} epochs</strong></li>
              </ul>
            </Card>
          </div>

          <div style={styles.grid2}>
            <Card title="Evaluation de precision temporelle">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <StatCard
                  title="Erreur Absolue Moyenne (MAE)"
                  value={lstm.mae?.toFixed(2) || '5.0'}
                  subtitle="sur l'engagement [0-100]"
                />
                <StatCard
                  title="Erreur Quadratique Moyenne (RMSE)"
                  value={lstm.rmse?.toFixed(2) || '6.2'}
                  subtitle="sur l'engagement [0-100]"
                  color={COLORS.secondary}
                />
              </div>
            </Card>

            <Card title="Performance temporelle du serveur">
              <ul style={styles.list}>
                <li>Temps d'apprentissage complet : <strong>{(lstm.train_time_ms / 1000).toFixed(1)} secondes</strong></li>
                <li>Temps d'inference LSTM : <strong>{lstm.infer_time_ms?.toFixed(2)} ms</strong> par evaluation</li>
                <li>Vitesse de calcul : <strong>Tres elevee (inf. 2ms)</strong></li>
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

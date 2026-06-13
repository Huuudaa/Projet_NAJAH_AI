import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  PieChart, Pie, Cell, ResponsiveContainer,
} from 'recharts';
import api from '../../api/client';
import { Card, StatCard } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';

/* ─── Palette ───────────────────────────────────────────────── */
const C = {
  primary:  '#7B9EC7',
  danger:   '#D4848A',
  success:  '#8BB5A5',
  warning:  '#D4B896',
  bg:       '#F8F6F3',
  text:     '#2D3748',
  muted:    '#718096',
  border:   '#E2E8F0',
};

const PIE_COLORS = [C.success, C.warning, C.danger];

/* ─── Heatmap simulation ─────────────────────────────────────── */
const MODULES   = ['Math', 'Algo', 'BDD', 'Reseau', 'Projet'];
const N_WEEKS   = 12;

/** Returns a seeded-random-looking activity value 0..1 for a module+week cell */
const heatVal = (mod, week) => {
  const seed = (mod * 7 + week * 13) % 31;
  return (Math.sin(seed) * 0.5 + 0.5);
};

/** Interpolate white → primary blue based on 0..1 value */
const heatColor = (v) => {
  const r = Math.round(255 - v * (255 - 123));
  const g = Math.round(255 - v * (255 - 158));
  const b = Math.round(255 - v * (255 - 199));
  return `rgb(${r},${g},${b})`;
};

/* ─── Severity → Badge variant ───────────────────────────────── */
const sevVariant = (sev) => {
  if (!sev) return 'info';
  const s = sev.toLowerCase();
  if (s === 'critique') return 'danger';
  if (s === 'elevee')   return 'warning';
  return 'info';
};

/* ─── Styles ─────────────────────────────────────────────────── */
const styles = {
  page: {
    fontFamily: "'Inter', sans-serif",
  },
  /* ---- page header ---- */
  pageHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '28px',
  },
  pageTitle: {
    fontSize: '26px',
    fontWeight: '700',
    color: C.text,
    margin: 0,
  },
  pageSubtitle: {
    fontSize: '13px',
    color: C.muted,
    margin: '4px 0 0',
  },
  headerActions: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
  },
  refreshBtn: {
    padding: '8px 18px',
    borderRadius: '8px',
    border: `1.5px solid ${C.primary}`,
    backgroundColor: 'white',
    color: C.primary,
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  /* ---- 3×2 stat grid ---- */
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '18px',
    marginBottom: '24px',
  },
  /* ---- charts row ---- */
  chartsRow: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr',
    gap: '20px',
    marginBottom: '24px',
  },
  /* ---- heatmap ---- */
  heatmapWrap: {
    marginBottom: '24px',
  },
  heatGrid: {
    display: 'grid',
    gridTemplateColumns: `90px repeat(${N_WEEKS}, 1fr)`,
    gap: '3px',
  },
  heatLabel: {
    fontSize: '11px',
    color: C.muted,
    display: 'flex',
    alignItems: 'center',
    paddingRight: '6px',
    fontWeight: '600',
  },
  heatCell: (v) => ({
    height: '28px',
    borderRadius: '4px',
    backgroundColor: heatColor(v),
    border: `1px solid ${C.border}`,
    cursor: 'default',
    transition: 'opacity 0.15s',
  }),
  heatWeekLabel: {
    fontSize: '10px',
    color: C.muted,
    textAlign: 'center',
    paddingBottom: '4px',
  },
  /* ---- section titles ---- */
  sectionTitle: {
    fontSize: '15px',
    fontWeight: '700',
    color: C.text,
    margin: '0 0 14px',
  },
  /* ---- ethics progress ---- */
  progressBar: {
    height: '10px',
    borderRadius: '99px',
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    marginTop: '8px',
    marginBottom: '6px',
  },
  progressFill: (pct) => ({
    height: '100%',
    width: `${Math.min(pct, 100)}%`,
    backgroundColor: C.success,
    borderRadius: '99px',
    transition: 'width 0.6s ease',
  }),
  /* ---- alerts table ---- */
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  th: {
    textAlign: 'left',
    padding: '10px 14px',
    backgroundColor: '#EEF2F7',
    color: '#4A5568',
    fontWeight: '600',
    fontSize: '12px',
    borderBottom: `1px solid ${C.border}`,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  td: {
    padding: '10px 14px',
    borderBottom: '1px solid #F0F0F0',
    color: C.text,
    verticalAlign: 'middle',
  },
  /* ---- scan button ---- */
  scanBtn: (loading) => ({
    padding: '8px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: loading ? '#A0AEC0' : C.danger,
    color: 'white',
    fontWeight: '600',
    fontSize: '13px',
    cursor: loading ? 'not-allowed' : 'pointer',
    transition: 'background 0.2s',
  }),
  /* ---- alerts section header ---- */
  alertsHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '14px',
  },
  link: {
    color: C.primary,
    textDecoration: 'none',
    fontWeight: '600',
    fontSize: '13px',
  },
  /* ---- scan result notification ---- */
  scanNotice: (ok) => ({
    padding: '10px 16px',
    borderRadius: '8px',
    backgroundColor: ok ? '#F0FDF4' : '#FFF5F5',
    border: `1px solid ${ok ? '#BBF7D0' : '#FED7D7'}`,
    color: ok ? '#166534' : '#9B1C1C',
    fontSize: '13px',
    marginBottom: '16px',
  }),
  /* ---- error ---- */
  errorBox: {
    padding: '14px 18px',
    borderRadius: '8px',
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    fontSize: '14px',
  },
  /* ---- empty state ---- */
  empty: {
    textAlign: 'center',
    padding: '28px 0',
    color: C.muted,
    fontSize: '14px',
  },
  /* ---- pie legend ---- */
  pieLegend: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginTop: '12px',
  },
  pieLegendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    color: C.text,
  },
  pieDot: (color) => ({
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    backgroundColor: color,
    flexShrink: 0,
  }),
};

/* ═══════════════════════════════════════════════════════════════ */
export default function DashboardProf() {
  const [data,     setData]     = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanMsg,  setScanMsg]  = useState(null);   // { ok, text }

  /* ── fetch ───────────────────────────────────────────────────── */
  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/api/dashboard/prof');
      setData(res.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement du tableau de bord.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  /* ── scan ML ─────────────────────────────────────────────────── */
  const handleScan = async () => {
    setScanning(true);
    setScanMsg(null);
    try {
      const res = await api.post('/api/ml/scan');
      const d   = res.data;
      const alertsCreated  = d.alerts?.alerts_created ?? d.alertes_generees ?? 0;
      const emailsSent     = d.alerts?.emails_sent    ?? d.emails_envoyes   ?? 0;
      const studentsCount  = d.students_scanned ?? 0;
      setScanMsg({
        ok: true,
        text: `Scan ML termine : ${studentsCount} etudiants analyses, ${alertsCreated} alerte(s) generee(s), ${emailsSent} email(s) envoye(s).`,
      });
      fetchDashboard();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || 'Erreur lors du scan ML.';
      setScanMsg({
        ok: false,
        text: msg.includes('non disponibles')
          ? 'Modeles ML non charges. Lancez python train_models.py pour entraîner les modeles.'
          : msg,
      });
    } finally {
      setScanning(false);
    }
  };

  /* ── states ─────────────────────────────────────────────────── */
  if (loading) {
    return (
      <div style={{ ...styles.page, display: 'flex', justifyContent: 'center', padding: '60px 0' }}>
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

  /* ── derived data ────────────────────────────────────────────── */
  const eng       = data?.engagement  || {};
  const alertesD  = data?.alertes     || {};
  const ethique   = data?.ethique     || {};
  const evolution = data?.evolution   || [];

  const total      = eng.total      ?? '—';
  const engages    = eng.engages    ?? '—';
  const moderes    = eng.moderes    ?? '—';
  const aRisque    = eng.a_risque   ?? '—';
  const scoreMoy   = eng.score_moyen != null ? eng.score_moyen.toFixed(1) : '—';
  const anomalies  = eng.anomalies  ?? '—';
  const taux       = ethique.taux   ?? 0;

  const pieData = [
    { name: 'Engages',  value: typeof engages === 'number' ? engages : 0 },
    { name: 'Moderes',  value: typeof moderes === 'number' ? moderes : 0 },
    { name: 'A risque', value: typeof aRisque === 'number' ? aRisque : 0 },
  ];

  const totalPie = pieData.reduce((s, d) => s + d.value, 0);

  /* ── pct helpers ─────────────────────────────────────────────── */
  const pct = (v) =>
    typeof v === 'number' && typeof total === 'number' && total > 0
      ? `${((v / total) * 100).toFixed(0)}%`
      : '';

  /* ── render ──────────────────────────────────────────────────── */
  return (
    <div style={styles.page}>

      {/* PAGE HEADER */}
      <div style={styles.pageHeader}>
        <div>
          <h1 style={styles.pageTitle}>Tableau de bord</h1>
          <p style={styles.pageSubtitle}>
            Semaine {eng.semaine ?? '—'} — Vue globale de l'engagement des etudiants
          </p>
        </div>
        <div style={styles.headerActions}>
          <button style={styles.scanBtn(scanning)} onClick={handleScan} disabled={scanning}>
            {scanning ? 'Analyse en cours...' : 'Lancer un scan ML'}
          </button>
          <button style={styles.refreshBtn} onClick={fetchDashboard}>
            Actualiser
          </button>
        </div>
      </div>

      {/* SCAN RESULT NOTICE */}
      {scanMsg && (
        <div style={styles.scanNotice(scanMsg.ok)}>{scanMsg.text}</div>
      )}

      {/* 6 STAT CARDS — 3×2 grid */}
      <div style={styles.statsGrid}>
        <StatCard
          label="Total Etudiants"
          value={total}
          sub="inscrits cette semaine"
          color="primary"
        />
        <StatCard
          label="Engages"
          value={engages}
          sub={pct(eng.engages)}
          color="success"
        />
        <StatCard
          label="Moderes"
          value={moderes}
          sub={pct(eng.moderes)}
          color="warning"
        />
        <StatCard
          label="A Risque"
          value={aRisque}
          sub={pct(eng.a_risque)}
          color="danger"
        />
        <StatCard
          label="Score Moyen"
          value={scoreMoy !== '—' ? `${scoreMoy}/100` : '—'}
          sub="score d'engagement agrege"
          color="primary"
        />
        <StatCard
          label="Anomalies Cette Semaine"
          value={anomalies}
          sub="ecarts detectes par le moteur ML"
          color="danger"
        />
      </div>

      {/* CHARTS ROW */}
      <div style={styles.chartsRow}>

        {/* Line chart — Evolution hebdomadaire */}
        <Card title="Evolution hebdomadaire de l'engagement">
          {evolution.length === 0 ? (
            <div style={styles.empty}>Aucune donnee d'evolution disponible.</div>
          ) : (
            <ResponsiveContainer width="100%" height={270}>
              <LineChart
                data={evolution}
                margin={{ top: 8, right: 20, left: -10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="week"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `S${v}`}
                />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(v, name) => [`${v}`, name]}
                  labelFormatter={(l) => `Semaine ${l}`}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="engages"
                  name="Engages"
                  stroke={C.success}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="moderes"
                  name="Moderes"
                  stroke={C.warning}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="a_risque"
                  name="A risque"
                  stroke={C.danger}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </Card>

        {/* Donut pie — Distribution */}
        <Card title="Distribution actuelle">
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={82}
                paddingAngle={3}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
              >
                {pieData.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={PIE_COLORS[idx]} />
                ))}
              </Pie>
              <Tooltip formatter={(v) => [`${v} etudiants`]} />
            </PieChart>
          </ResponsiveContainer>
          {/* Legend */}
          <div style={styles.pieLegend}>
            {pieData.map((entry, idx) => (
              <div key={entry.name} style={styles.pieLegendItem}>
                <div style={styles.pieDot(PIE_COLORS[idx])} />
                <span>
                  {entry.name}
                  {totalPie > 0 && (
                    <span style={{ color: C.muted, marginLeft: '4px' }}>
                      ({((entry.value / totalPie) * 100).toFixed(0)}%)
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* HEATMAP — Activite par module */}
      <div style={styles.heatmapWrap}>
        <Card title="Activite par module — 12 dernieres semaines">
          {/* Week labels */}
          <div style={{ ...styles.heatGrid, marginBottom: '4px' }}>
            <div /> {/* spacer for module label column */}
            {Array.from({ length: N_WEEKS }, (_, w) => (
              <div key={w} style={styles.heatWeekLabel}>S{w + 1}</div>
            ))}
          </div>
          {/* Grid rows */}
          {MODULES.map((mod, mi) => (
            <div key={mod} style={{ ...styles.heatGrid, marginBottom: '4px' }}>
              <div style={styles.heatLabel}>{mod}</div>
              {Array.from({ length: N_WEEKS }, (_, wi) => {
                const v = heatVal(mi, wi);
                const pctLabel = Math.round(v * 100);
                return (
                  <div
                    key={wi}
                    style={styles.heatCell(v)}
                    title={`${mod} — Semaine ${wi + 1} : activite ${pctLabel}%`}
                  />
                );
              })}
            </div>
          ))}
          {/* Scale legend */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
            <span style={{ fontSize: '11px', color: C.muted }}>Faible</span>
            <div style={{
              display: 'flex',
              height: '10px',
              width: '120px',
              borderRadius: '4px',
              background: `linear-gradient(to right, white, ${C.primary})`,
              border: `1px solid ${C.border}`,
            }} />
            <span style={{ fontSize: '11px', color: C.muted }}>Forte</span>
          </div>
        </Card>
      </div>

      {/* ETHICS / CONSENT */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ flex: 1, minWidth: '260px' }}>
            <h2 style={styles.sectionTitle}>Ethique et Consentements (RGPD)</h2>
            <p style={{ margin: '0 0 4px', fontSize: '14px', color: '#4A5568' }}>
              Taux de consentement global :{' '}
              <strong style={{ color: C.success }}>{taux.toFixed(1)}%</strong>
              {' '}
              <span style={{ color: C.muted, fontSize: '12px' }}>
                ({ethique.actifs ?? '—'} / {ethique.total ?? '—'} etudiants actifs)
              </span>
            </p>
            <div style={styles.progressBar}>
              <div style={styles.progressFill(taux)} />
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: C.muted }}>
              Seules les donnees des etudiants ayant donne leur consentement sont utilisees (RGPD Art. 6).
            </p>
          </div>
          <div style={{ display: 'flex', gap: '16px', flexShrink: 0 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '24px', fontWeight: '800', color: C.success }}>{ethique.actifs ?? '—'}</div>
              <div style={{ fontSize: '11px', color: C.muted, marginTop: '2px' }}>Consentements actifs</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '24px', fontWeight: '800', color: C.text }}>{ethique.total ?? '—'}</div>
              <div style={{ fontSize: '11px', color: C.muted, marginTop: '2px' }}>Total utilisateurs</div>
            </div>
          </div>
        </div>
      </Card>

      {/* ALERTES RECENTES */}
      <div style={{ marginTop: '24px' }}>
        <Card>
          <div style={styles.alertsHeader}>
            <h2 style={{ ...styles.sectionTitle, margin: 0 }}>Alertes recentes</h2>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <span style={{ fontSize: '13px', color: C.muted }}>
                  Total : <strong style={{ color: C.text }}>{alertesD.total ?? '—'}</strong>
                </span>
                <span style={{ fontSize: '13px', color: C.muted }}>
                  Critiques : <strong style={{ color: C.danger }}>{alertesD.critiques ?? '—'}</strong>
                </span>
                <span style={{ fontSize: '13px', color: C.muted }}>
                  Non resolues : <strong style={{ color: C.warning }}>{alertesD.non_resolues ?? '—'}</strong>
                </span>
              </div>
              <Link to="/alertes" style={styles.link}>Voir toutes les alertes</Link>
            </div>
          </div>

          {/* Alertes summary cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '12px',
            marginBottom: '16px',
          }}>
            {[
              { label: 'Total alertes',     value: alertesD.total        ?? '—', color: C.primary },
              { label: 'Critiques',          value: alertesD.critiques    ?? '—', color: C.danger  },
              { label: 'Non resolues',       value: alertesD.non_resolues ?? '—', color: C.warning },
              { label: 'Emails envoyes',     value: alertesD.emails_envoyes ?? '—', color: C.success },
            ].map((item) => (
              <div key={item.label} style={{
                padding: '14px 16px',
                borderRadius: '8px',
                border: `1px solid ${C.border}`,
                backgroundColor: 'white',
                borderLeft: `4px solid ${item.color}`,
              }}>
                <div style={{ fontSize: '22px', fontWeight: '800', color: item.color }}>{item.value}</div>
                <div style={{ fontSize: '12px', color: C.muted, marginTop: '2px' }}>{item.label}</div>
              </div>
            ))}
          </div>

          <p style={{ margin: '0 0 8px', fontSize: '13px', color: C.muted }}>
            Consultez la page Alertes pour la liste detaillee et les actions de resolution.
          </p>
          <Link to="/alertes">
            <button style={{
              padding: '8px 18px',
              borderRadius: '8px',
              border: `1.5px solid ${C.primary}`,
              backgroundColor: 'white',
              color: C.primary,
              fontWeight: '600',
              fontSize: '13px',
              cursor: 'pointer',
            }}>
              Acceder au centre d'alertes
            </button>
          </Link>
        </Card>
      </div>

    </div>
  );
}

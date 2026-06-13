import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { Card } from '../../components/UI/Card';
import { StatCard } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';
import { displayStudentName } from '../../utils/anonymize';

const COLORS = {
  primary: '#7B9EC7',
  danger: '#D4848A',
  success: '#8BB5A5',
  warning: '#D4B896',
  bg: '#F8F6F3',
};

const PAGE_SIZE = 20;

const severityVariant = (sev) => {
  if (!sev) return 'default';
  const s = sev.toLowerCase();
  if (s === 'critique') return 'danger';
  if (s === 'elevee') return 'warning';
  return 'default';
};

const rowBg = (sev, resolved) => {
  if (resolved) return '#F9FAFB';
  const s = (sev || '').toLowerCase();
  if (s === 'critique') return '#FFF5F5';
  if (s === 'elevee') return '#FFFBF0';
  return 'transparent';
};

const styles = {
  page: {
    fontFamily: "'Inter', sans-serif",
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '28px',
  },
  title: {
    fontSize: '26px',
    fontWeight: '700',
    color: '#2D3748',
    margin: 0,
  },
  statsRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '20px',
    marginBottom: '24px',
  },
  filtersBar: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    marginBottom: '20px',
    flexWrap: 'wrap',
  },
  select: {
    padding: '9px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    color: '#2D3748',
    backgroundColor: 'white',
    cursor: 'pointer',
    outline: 'none',
  },
  scanBtn: {
    marginLeft: 'auto',
    padding: '9px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: COLORS.primary,
    color: 'white',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  autoRefreshLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    color: '#4A5568',
    cursor: 'pointer',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  th: {
    textAlign: 'left',
    padding: '10px 12px',
    backgroundColor: '#EEF2F7',
    color: '#4A5568',
    fontWeight: '600',
    fontSize: '12px',
    borderBottom: '1px solid #E2E8F0',
    whiteSpace: 'nowrap',
  },
  td: (sev, resolved) => ({
    padding: '10px 12px',
    borderBottom: '1px solid #F0F0F0',
    color: resolved ? '#A0AEC0' : '#2D3748',
    verticalAlign: 'middle',
    backgroundColor: rowBg(sev, resolved),
  }),
  resolveBtn: {
    padding: '5px 12px',
    borderRadius: '6px',
    border: `1.5px solid ${COLORS.success}`,
    backgroundColor: 'white',
    color: COLORS.success,
    fontWeight: '600',
    fontSize: '12px',
    cursor: 'pointer',
  },
  chatBtn: {
    padding: '5px 12px',
    borderRadius: '6px',
    border: `1.5px solid ${COLORS.primary}`,
    backgroundColor: 'white',
    color: COLORS.primary,
    fontWeight: '600',
    fontSize: '12px',
    cursor: 'pointer',
    marginRight: '6px',
  },
  resolvedText: {
    fontSize: '12px',
    color: '#A0AEC0',
    fontStyle: 'italic',
  },
  pagination: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    justifyContent: 'center',
    marginTop: '20px',
  },
  pageBtn: (active) => ({
    padding: '6px 12px',
    borderRadius: '6px',
    border: `1.5px solid ${active ? COLORS.primary : '#CBD5E0'}`,
    backgroundColor: active ? COLORS.primary : 'white',
    color: active ? 'white' : '#4A5568',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
  }),
  errorBox: {
    padding: '14px 18px',
    borderRadius: '8px',
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    fontSize: '14px',
    marginBottom: '16px',
  },
  emptyState: {
    textAlign: 'center',
    padding: '40px 20px',
    color: '#718096',
    fontSize: '14px',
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
    maxWidth: '500px',
    width: '100%',
    boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
  },
  modalTitle: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#2D3748',
    marginBottom: '12px',
    marginTop: 0,
  },
  modalClose: {
    padding: '9px 18px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    backgroundColor: 'white',
    color: '#4A5568',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
    marginTop: '16px',
  },
};

export default function Alertes() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const autoRefreshRef = useRef(null);

  const fetchAlerts = useCallback(async () => {
    setError(null);
    try {
      const params = {};
      if (severityFilter) params.severity = severityFilter;
      if (statusFilter === 'resolved') params.resolved = 'true';
      if (statusFilter === 'pending') params.resolved = 'false';
      const res = await api.get('/api/alerts', { params });
      setAlerts(res.data?.alerts ?? res.data ?? []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement des alertes.');
    } finally {
      setLoading(false);
    }
  }, [severityFilter, statusFilter]);

  useEffect(() => {
    setLoading(true);
    fetchAlerts();
  }, [fetchAlerts]);

  useEffect(() => {
    if (autoRefresh) {
      autoRefreshRef.current = setInterval(fetchAlerts, 30000);
    } else {
      clearInterval(autoRefreshRef.current);
    }
    return () => clearInterval(autoRefreshRef.current);
  }, [autoRefresh, fetchAlerts]);

  const handleScan = async () => {
    setScanning(true);
     try {
      const res = await api.post('/api/alerts/scan', {}, {
       headers: { 'Content-Type': 'application/json' }
      });
      setScanResult({
      alertes_generees: res.data?.alertes_generees ?? res.data?.alerts_created ?? 0,
      emails_envoyes: res.data?.emails_envoyes ?? res.data?.emails_sent ?? 0,
      etudiants_analyses: res.data?.etudiants_analyses ?? res.data?.scanned ?? 0,
     });
    fetchAlerts();
     } catch (err) {
      setScanResult({ error: err?.response?.data?.message || 'Erreur lors du scan.' });
     } finally {
      setScanning(false);
    }
  };

  const handleResolve = async (alertId) => {
    try {
      await api.put(`/api/alerts/${alertId}/resolve`).catch(() =>
        api.post(`/api/alerts/${alertId}/resolve`)
      );
      setAlerts((prev) =>
        prev.map((a) => {
          const aid = a.alert_id ?? a.id;
          return aid === alertId ? { ...a, resolved: true } : a;
        })
      );
    } catch {
      // silent
    }
  };

  const handleOpenChat = async (alert) => {
    const alertId = alert.alert_id ?? alert.id;
    const studentId = alert.student_id;
    if (!studentId) return;
    try {
      let roomId = alert.chat_room_id;
      if (!roomId) {
        const res = await api.post('/api/chat/rooms', {
          student_id: studentId,
          alert_id: alertId,
          subject: `Alerte — ${alert.matiere || alert.course_title || 'Matiere'}`,
          message: `Bonjour, je vous contacte concernant l'alerte pedagogique sur ${alert.matiere || alert.course_title || 'votre matiere'}. N'hesitez pas a me repondre pour que nous puissions avancer ensemble.`,
        });
        roomId = res.data?.room_id;
      }
      navigate(roomId ? `/messagerie?room=${roomId}` : '/messagerie');
    } catch {
      navigate('/messagerie');
    }
  };

  const totalPages = Math.max(1, Math.ceil(alerts.length / PAGE_SIZE));
  const paginated = alerts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const stats = {
    total: alerts.length,
    critiques: alerts.filter((a) => (a.severity || a.severite || '').toLowerCase() === 'critique').length,
    non_resolues: alerts.filter((a) => !a.resolved).length,
    emails: alerts.filter((a) => a.email_sent || a.email_envoye).length,
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.title}>Alertes de decrochage</h1>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {/* Stats */}
      <div style={styles.statsRow}>
        <StatCard title="Total alertes" value={stats.total} />
        <StatCard title="Critiques" value={stats.critiques} color={COLORS.danger} />
        <StatCard title="Non resolues" value={stats.non_resolues} color={COLORS.warning} />
        <StatCard title="Emails envoyes" value={stats.emails} color={COLORS.success} />
      </div>

      {/* Filters */}
      <div style={styles.filtersBar}>
        <select
          style={styles.select}
          value={severityFilter}
          onChange={(e) => { setSeverityFilter(e.target.value); setPage(1); }}
        >
          <option value="">Toutes les severites</option>
          <option value="critique">Critique</option>
          <option value="elevee">Elevee</option>
          <option value="normale">Normale</option>
        </select>
        <select
          style={styles.select}
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
        >
          <option value="">Tous les statuts</option>
          <option value="pending">Non resolu</option>
          <option value="resolved">Resolu</option>
        </select>
        <label style={styles.autoRefreshLabel}>
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
            style={{ accentColor: COLORS.primary }}
          />
          Actualisation auto (30s)
        </label>
        <button style={styles.scanBtn} onClick={handleScan} disabled={scanning}>
          {scanning ? 'Analyse en cours...' : 'Lancer un scan d\'analyse'}
        </button>
      </div>

      <Card>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
            <Spinner />
          </div>
        ) : paginated.length === 0 ? (
          <div style={styles.emptyState}>Aucune alerte correspondant aux filtres selectionnes.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
          <table style={{ ...styles.table, minWidth: '900px' }}>
            <thead>
              <tr>
                <th style={styles.th}>Etudiant</th>
                <th style={styles.th}>Matiere</th>
                <th style={styles.th}>Semaine</th>
                <th style={styles.th}>Score</th>
                <th style={styles.th}>Severite</th>
                <th style={styles.th}>Message</th>
                <th style={styles.th}>Email envoye</th>
                <th style={styles.th}>Date</th>
                <th style={styles.th}>Statut</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((alert) => {
                const alertId = alert.alert_id ?? alert.id;
                const studentId = alert.student_id;
                const studentLabel = displayStudentName(alert);
                const sev  = alert.severity  ?? alert.severite  ?? 'normale';
                const date = alert.created_at ?? alert.date_creation;
                const emailSent = alert.email_sent ?? alert.email_envoye;
                const course = alert.matiere ?? alert.course_title ?? 'Non specifie';

                return (
                <tr key={alertId}>
                  <td style={styles.td(sev, alert.resolved)}>
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: 13,
                        fontFamily: 'monospace',
                        cursor: studentId ? 'pointer' : 'default',
                        textDecoration: studentId ? 'underline' : 'none',
                        color: studentId ? '#7B9EC7' : '#2D3748',
                      }}
                      onClick={() => studentId && navigate(`/etudiants/${studentId}`)}
                      title={studentId ? 'Voir le profil anonyme' : ''}
                    >
                      {studentLabel}
                    </span>
                  </td>
                  <td style={styles.td(sev, alert.resolved)}>
                    <strong>{course}</strong>
                  </td>
                  <td style={styles.td(sev, alert.resolved)}>
                    {alert.week ?? alert.semaine ?? '—'}
                  </td>
                  <td style={styles.td(sev, alert.resolved)}>
                    <strong>{alert.score ?? '—'}</strong>
                  </td>
                  <td style={styles.td(sev, alert.resolved)}>
                    <Badge variant={severityVariant(sev)}>
                      {sev.charAt(0).toUpperCase() + sev.slice(1)}
                    </Badge>
                  </td>
                  <td style={{ ...styles.td(sev, alert.resolved), maxWidth: '200px' }}>
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                      {alert.message ?? '—'}
                    </span>
                  </td>
                  <td style={styles.td(sev, alert.resolved)}>
                    {emailSent ? (
                      <Badge variant="success">Oui</Badge>
                    ) : (
                      <span style={{ color: '#718096' }}>Non</span>
                    )}
                  </td>
                  <td style={styles.td(sev, alert.resolved)}>
                    {date ? new Date(date).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td style={styles.td(sev, alert.resolved)}>
                    {alert.resolved ? (
                      <Badge variant="success">Resolu</Badge>
                    ) : (
                      <Badge variant="warning">En attente</Badge>
                    )}
                  </td>
                  <td style={styles.td(sev, alert.resolved)}>
                    {!alert.resolved && (
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button style={styles.chatBtn} onClick={() => handleOpenChat(alert)}>
                          Contacter
                        </button>
                        <button style={styles.resolveBtn} onClick={() => handleResolve(alertId)}>
                          Resoudre
                        </button>
                      </div>
                    )}
                    {alert.resolved && (
                      <div>
                        <span style={styles.resolvedText}>Resolu</span>
                        {alert.chat_room_id && (
                          <button
                            style={{ ...styles.chatBtn, marginTop: '6px' }}
                            onClick={() => navigate(`/messagerie?room=${alert.chat_room_id}`)}
                          >
                            Voir discussion
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div style={styles.pagination}>
            <button
              style={styles.pageBtn(false)}
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Precedent
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => i + 1).map((p) => (
              <button key={p} style={styles.pageBtn(p === page)} onClick={() => setPage(p)}>
                {p}
              </button>
            ))}
            <button
              style={styles.pageBtn(false)}
              disabled={page === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Suivant
            </button>
          </div>
        )}
      </Card>

      {/* Scan result modal */}
      {scanResult && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h2 style={styles.modalTitle}>Resultat du scan d'analyse</h2>
            {scanResult.error ? (
              <p style={{ color: COLORS.danger, fontSize: '14px' }}>{scanResult.error}</p>
            ) : (
              <div>
                <p style={{ fontSize: '14px', color: '#4A5568', margin: '0 0 8px' }}>
                  <strong>Alertes generees :</strong> {scanResult.alertes_generees ?? 0}
                </p>
                <p style={{ fontSize: '14px', color: '#4A5568', margin: '0 0 8px' }}>
                  <strong>Emails envoyes :</strong> {scanResult.emails_envoyes ?? 0}
                </p>
                <p style={{ fontSize: '14px', color: '#4A5568', margin: 0 }}>
                  <strong>Etudiants analyses :</strong> {scanResult.etudiants_analyses ?? 0}
                </p>
              </div>
            )}
            <button style={styles.modalClose} onClick={() => setScanResult(null)}>
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

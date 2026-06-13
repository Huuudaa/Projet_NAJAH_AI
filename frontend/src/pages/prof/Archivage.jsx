import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { Card } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';

const COLORS = {
  primary: '#7B9EC7',
  danger: '#D4848A',
  success: '#8BB5A5',
  warning: '#D4B896',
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
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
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
  btnSuccess: {
    backgroundColor: COLORS.success,
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    padding: '6px 12px',
    fontWeight: '600',
    fontSize: '12px',
    cursor: 'pointer',
    marginRight: '8px',
    transition: 'background 0.2s',
  },
  btnDanger: {
    backgroundColor: COLORS.danger,
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    padding: '6px 12px',
    fontWeight: '600',
    fontSize: '12px',
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  btnSecondary: {
    backgroundColor: '#E2E8F0',
    color: '#4A5568',
    border: 'none',
    borderRadius: '6px',
    padding: '6px 12px',
    fontWeight: '600',
    fontSize: '12px',
    cursor: 'pointer',
    marginLeft: '8px',
  },
  input: {
    padding: '6px 10px',
    borderRadius: '6px',
    border: '1px solid #CBD5E0',
    fontSize: '12px',
    width: '180px',
  },
  successBox: {
    padding: '14px 18px',
    borderRadius: '8px',
    backgroundColor: '#DEF7EC',
    color: '#03543F',
    fontSize: '14px',
    marginBottom: '16px',
  },
};

export default function Archivage() {
  const [archives, setArchives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [requests, setRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionSuccess, setActionSuccess] = useState(null);

  const fetchArchives = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/archives');
      setArchives(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement de l\'historique d\'archivage.');
    } finally {
      setLoading(false);
    }
  };

  const fetchRequests = async () => {
    setRequestsLoading(true);
    try {
      const res = await api.get('/api/admin/erasure-requests?status=pending');
      setRequests(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement des demandes d\'effacement.');
    } finally {
      setRequestsLoading(false);
    }
  };

  useEffect(() => {
    fetchArchives();
    fetchRequests();
  }, []);

  const handleApprove = async (id) => {
    if (!window.confirm("Êtes-vous sûr de vouloir approuver cette demande ? L'archivage et l'anonymisation de l'étudiant sont irréversibles.")) {
      return;
    }
    setActionLoading(true);
    setError(null);
    setActionSuccess(null);
    try {
      const res = await api.post(`/api/admin/erasure-requests/${id}/approve`);
      setActionSuccess(res.data?.message || "La demande d'effacement a été approuvée. Les données de l'étudiant ont été anonymisées.");
      fetchRequests();
      fetchArchives();
    } catch (err) {
      setError(err.response?.data?.error || 'Erreur lors de l\'approbation de la demande.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (id) => {
    if (!rejectionReason.trim()) return;
    setActionLoading(true);
    setError(null);
    setActionSuccess(null);
    try {
      const res = await api.post(`/api/admin/erasure-requests/${id}/reject`, {
        rejection_reason: rejectionReason
      });
      setActionSuccess(res.data?.message || "La demande d'effacement a été rejetée.");
      setRejectingId(null);
      setRejectionReason('');
      fetchRequests();
    } catch (err) {
      setError(err.response?.data?.error || 'Erreur lors du rejet de la demande.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.title}>Gestion de l'Archivage & Droit à l'Oubli (RGPD)</h1>
        <p style={styles.subtitle}>
          Traitez les demandes d'effacement des étudiants et consultez l'historique d'anonymisation irréversible.
        </p>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}
      {actionSuccess && <div style={styles.successBox}>{actionSuccess}</div>}

      {/* ── SECTION 1: DEMANDES EN ATTENTE ── */}
      <div style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#2D3748', marginBottom: '16px' }}>
          Demandes d'effacement en attente (Art. 17 RGPD)
        </h2>
        <Card>
          {requestsLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '30px' }}>
              <Spinner />
            </div>
          ) : requests.length === 0 ? (
            <div style={styles.emptyState}>Aucune demande d'effacement en attente.</div>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Étudiant</th>
                  <th style={styles.th}>Filière</th>
                  <th style={styles.th}>Motif de la demande</th>
                  <th style={styles.th}>Date de la demande</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.request_id}>
                    <td style={styles.td}>
                      <strong>{r.prenom} {r.nom}</strong>
                      <div style={{ fontSize: '11px', color: '#718096' }}>{r.email}</div>
                    </td>
                    <td style={styles.td}>{r.filiere || '—'}</td>
                    <td style={styles.td}>{r.reason || '—'}</td>
                    <td style={styles.td}>
                      {r.created_at ? new Date(r.created_at).toLocaleString('fr-FR') : '—'}
                    </td>
                    <td style={styles.td}>
                      {rejectingId === r.request_id ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input
                            type="text"
                            placeholder="Motif du rejet..."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            style={styles.input}
                          />
                          <button
                            onClick={() => handleReject(r.request_id)}
                            disabled={actionLoading || !rejectionReason.trim()}
                            style={styles.btnDanger}
                          >
                            Confirmer
                          </button>
                          <button
                            onClick={() => {
                              setRejectingId(null);
                              setRejectionReason('');
                            }}
                            disabled={actionLoading}
                            style={styles.btnSecondary}
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex' }}>
                          <button
                            onClick={() => handleApprove(r.request_id)}
                            disabled={actionLoading}
                            style={styles.btnSuccess}
                          >
                            Approuver l'archivage
                          </button>
                          <button
                            onClick={() => setRejectingId(r.request_id)}
                            disabled={actionLoading}
                            style={styles.btnDanger}
                          >
                            Rejeter
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {/* ── SECTION 2: HISTORIQUE D'ARCHIVAGE ── */}
      <div>
        <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#2D3748', marginBottom: '16px' }}>
          Registre des données anonymisées (Historique)
        </h2>
        <Card>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
              <Spinner />
            </div>
          ) : archives.length === 0 ? (
            <div style={styles.emptyState}>Aucun étudiant archivé pour le moment.</div>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>ID Original</th>
                  <th style={styles.th}>Filière</th>
                  <th style={styles.th}>Date Archivage</th>
                  <th style={styles.th}>Motif</th>
                  <th style={styles.th}>Archiveur</th>
                  <th style={styles.th}>Données Anonymisées (RGPD)</th>
                </tr>
              </thead>
              <tbody>
                {archives.map((a, idx) => {
                  const anonymized = typeof a.anonymized_data === 'string'
                    ? JSON.parse(a.anonymized_data)
                    : a.anonymized_data || {};

                  return (
                    <tr key={a.user_id || idx}>
                      <td style={styles.td}>
                        <code>{a.user_id?.substring(0, 8)}...</code>
                      </td>
                      <td style={styles.td}>{a.filiere || '—'}</td>
                      <td style={styles.td}>
                        {a.archived_at
                          ? new Date(a.archived_at).toLocaleString('fr-FR')
                          : '—'}
                      </td>
                      <td style={styles.td}>{a.archived_reason || '—'}</td>
                      <td style={styles.td}>
                        <span style={{ fontSize: '12px', color: '#718096' }}>
                          {a.archived_by || 'système'}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <div style={{ fontSize: '11px', color: '#4A5568', lineHeight: '1.4' }}>
                          <div>Nom: {anonymized.prenom} {anonymized.nom}</div>
                          <div>Email: {anonymized.original_email}</div>
                          <div>Rôle: {anonymized.role}</div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}

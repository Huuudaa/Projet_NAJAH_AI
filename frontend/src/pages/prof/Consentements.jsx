import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/client';
import { Card, StatCard } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';
import { useNavigate } from 'react-router-dom';
import { displayStudentName } from '../../utils/anonymize';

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
  subtitle: {
    color: '#718096',
    fontSize: '14px',
    margin: '4px 0 0',
  },
  statsRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '20px',
    marginBottom: '24px',
  },
  filtersBar: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    marginBottom: '20px',
  },
  input: {
    padding: '9px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    color: '#2D3748',
    backgroundColor: 'white',
    outline: 'none',
    width: '280px',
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
  toggleBtn: (active) => ({
    padding: '4px 10px',
    borderRadius: '6px',
    border: `1px solid ${active ? COLORS.success : '#CBD5E0'}`,
    backgroundColor: active ? COLORS.success : 'white',
    color: active ? 'white' : '#4A5568',
    fontSize: '11px',
    fontWeight: '600',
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
  successBox: {
    padding: '14px 18px',
    borderRadius: '8px',
    backgroundColor: '#E6F4EA',
    color: '#137333',
    fontSize: '14px',
    marginBottom: '16px',
  },
  emptyState: {
    textAlign: 'center',
    padding: '40px 20px',
    color: '#718096',
    fontSize: '14px',
  },
};

export default function Consentements() {
  const navigate = useNavigate();
  const [consents, setConsents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [search, setSearch] = useState('');

  const fetchConsents = useCallback(async () => {
    try {
      const res = await api.get('/api/consents');
      setConsents(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement des consentements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConsents();
  }, [fetchConsents]);

  const handleContact = async (studentId) => {
    try {
      const res = await api.post('/api/chat/rooms', {
        student_id: studentId,
        subject: 'Consentement RGPD — echange pedagogique',
        message: "Bonjour, je souhaite echanger avec vous concernant vos consentements RGPD sur la plateforme NAJAH-AI.",
      });
      const roomId = res.data?.room_id;
      navigate(roomId ? `/messagerie?room=${roomId}` : '/messagerie');
    } catch {
      navigate('/messagerie');
    }
  };

  const filtered = consents.filter((c) =>
    `${displayStudentName(c)} ${c.filiere || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: consents.length,
    allConsented: consents.filter((c) => c.all_given).length,
    noConsent: consents.filter((c) => !c.any_given).length,
  };

  const rate = stats.total > 0 ? ((stats.allConsented / stats.total) * 100).toFixed(1) : '0';

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Gestion des Consentements (RGPD)</h1>
          <p style={styles.subtitle}>
            Assurez la conformite de la collecte de donnees conforme aux exigences ethiques et reglementaires.
          </p>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}
      {success && <div style={styles.successBox}>{success}</div>}

      <div style={styles.statsRow}>
        <StatCard title="Total Etudiants" value={stats.total} />
        <StatCard title="Consentement complet" value={stats.allConsented} subtitle={`${rate}%`} color={COLORS.success} />
        <StatCard title="Aucun consentement" value={stats.noConsent} color={COLORS.danger} />
      </div>

      <div style={styles.filtersBar}>
        <input
          style={styles.input}
          placeholder="Rechercher par ID anonyme ou filiere..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
            <Spinner />
          </div>
        ) : filtered.length === 0 ? (
          <div style={styles.emptyState}>Aucun etudiant trouve.</div>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>ID Anonyme</th>
                <th style={styles.th}>Filiere</th>
                <th style={styles.th}>Analytique</th>
                <th style={styles.th}>Personnalisation</th>
                <th style={styles.th}>Partage</th>
                <th style={styles.th}>Statut Global</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const analytique = s.consents?.['analytique']?.given ?? false;
                const personalisation = s.consents?.['personalisation']?.given ?? false;
                const partage = s.consents?.['partage']?.given ?? false;
                return (
                  <tr key={s.student_id}>
                    <td style={styles.td}>
                      <strong style={{ fontFamily: 'monospace' }}>{displayStudentName(s)}</strong>
                    </td>
                    <td style={styles.td}>{s.filiere ?? '—'}</td>
                    <td style={styles.td}>
                      <Badge variant={analytique ? 'success' : 'danger'}>
                        {analytique ? 'Accordé' : 'Retiré'}
                      </Badge>
                    </td>
                    <td style={styles.td}>
                      <Badge variant={personalisation ? 'success' : 'danger'}>
                        {personalisation ? 'Accordé' : 'Retiré'}
                      </Badge>
                    </td>
                    <td style={styles.td}>
                      <Badge variant={partage ? 'success' : 'danger'}>
                        {partage ? 'Accordé' : 'Retiré'}
                      </Badge>
                    </td>
                    <td style={styles.td}>
                      {s.all_given ? (
                        <Badge variant="success">Complet</Badge>
                      ) : s.any_given ? (
                        <Badge variant="warning">Partiel</Badge>
                      ) : (
                        <Badge variant="danger">Refuse</Badge>
                      )}
                    </td>
                    <td style={styles.td}>
                      <button
                        type="button"
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          border: `1.5px solid ${COLORS.primary}`,
                          backgroundColor: 'white',
                          color: COLORS.primary,
                          fontWeight: '600',
                          fontSize: '12px',
                          cursor: 'pointer',
                        }}
                        onClick={() => handleContact(s.student_id)}
                      >
                        Contacter
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

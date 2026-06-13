import React, { useState, useEffect, useCallback } from 'react';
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

const PAGE_SIZE = 25;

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
};

export default function Audit() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const fetchLogs = useCallback(async () => {
    try {
      const res = await api.get('/api/audit');
      setLogs(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement des journaux d\'audit.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const filtered = logs.filter((log) =>
    `${log.actor} ${log.action} ${log.resource} ${log.status}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.title}>Journal d'Audit DevSecOps</h1>
        <p style={styles.subtitle}>
          Visualisez l'historique complet des actions sensibles realisees sur la plateforme (RGPD & Securite).
        </p>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      <div style={styles.filtersBar}>
        <input
          style={styles.input}
          placeholder="Rechercher par acteur, action..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>

      <Card>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
            <Spinner />
          </div>
        ) : paginated.length === 0 ? (
          <div style={styles.emptyState}>Aucun journal d'audit ne correspond a votre recherche.</div>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Date & Heure</th>
                <th style={styles.th}>Acteur</th>
                <th style={styles.th}>Action</th>
                <th style={styles.th}>Ressource</th>
                <th style={styles.th}>Statut</th>
                <th style={styles.th}>Details</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((log) => {
                const detailStr = log.detail
                  ? typeof log.detail === 'string'
                    ? log.detail
                    : JSON.stringify(log.detail)
                  : '';

                return (
                  <tr key={log.id}>
                    <td style={styles.td}>
                      {log.ts
                        ? new Date(log.ts).toLocaleString('fr-FR')
                        : '—'}
                    </td>
                    <td style={styles.td}>
                      <strong>{log.actor}</strong>
                    </td>
                    <td style={styles.td}>
                      <Badge variant="info">{log.action}</Badge>
                    </td>
                    <td style={styles.td}><code>{log.resource}</code></td>
                    <td style={styles.td}>
                      {log.status === 'success' || log.status === 'resolved' ? (
                        <Badge variant="success">Succes</Badge>
                      ) : (
                        <Badge variant="danger">Refuse</Badge>
                      )}
                    </td>
                    <td style={{ ...styles.td, maxWidth: '280px' }}>
                      <span
                        title={detailStr}
                        style={{
                          fontFamily: 'monospace',
                          fontSize: '11px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          display: 'block',
                        }}
                      >
                        {detailStr}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
              <button
                key={p}
                style={styles.pageBtn(p === page)}
                onClick={() => setPage(p)}
              >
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
    </div>
  );
}

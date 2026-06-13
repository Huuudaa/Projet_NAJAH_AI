import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { Card } from '../../components/UI/Card';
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

const labelVariant = (label) => {
  if (!label) return 'default';
  const l = label.toLowerCase();
  if (l === 'engage') return 'success';
  if (l === 'modere') return 'warning';
  if (l === 'a risque' || l === 'a_risque') return 'danger';
  return 'default';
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
  filtersBar: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    marginBottom: '20px',
    flexWrap: 'wrap',
  },
  input: {
    padding: '9px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    outline: 'none',
    minWidth: '220px',
    color: '#2D3748',
    backgroundColor: 'white',
  },
  select: {
    padding: '9px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    outline: 'none',
    color: '#2D3748',
    backgroundColor: 'white',
    cursor: 'pointer',
  },
  exportBtn: {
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
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '14px',
  },
  th: {
    textAlign: 'left',
    padding: '11px 14px',
    backgroundColor: '#EEF2F7',
    color: '#4A5568',
    fontWeight: '600',
    fontSize: '13px',
    borderBottom: '1px solid #E2E8F0',
    whiteSpace: 'nowrap',
  },
  td: {
    padding: '10px 14px',
    borderBottom: '1px solid #F0F0F0',
    color: '#2D3748',
    verticalAlign: 'middle',
  },
  trHover: {
    cursor: 'pointer',
    transition: 'background 0.15s',
  },
  scoreBarWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  scoreBar: {
    height: '8px',
    width: '80px',
    borderRadius: '99px',
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  scoreBarFill: (score) => ({
    height: '100%',
    width: `${Math.min(score, 100)}%`,
    borderRadius: '99px',
    backgroundColor:
      score >= 68 ? COLORS.success : score >= 38 ? COLORS.warning : COLORS.danger,
  }),
  viewBtn: {
    padding: '6px 14px',
    borderRadius: '6px',
    border: `1.5px solid ${COLORS.primary}`,
    backgroundColor: 'white',
    color: COLORS.primary,
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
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
  emptyState: {
    textAlign: 'center',
    padding: '40px 20px',
    color: '#718096',
    fontSize: '14px',
  },
  errorBox: {
    padding: '14px 18px',
    borderRadius: '8px',
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    fontSize: '14px',
    marginBottom: '16px',
  },
};

export default function Etudiants() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [filiere, setFiliere] = useState('');
  const [label, setLabel] = useState('');
  const [page, setPage] = useState(1);
  const [hoveredRow, setHoveredRow] = useState(null);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (search) params.q = search;
      if (filiere) params.filiere = filiere;
      if (label) params.label = label;
      const res = await api.get('/api/students', { params });
      setStudents(res.data?.students ?? res.data ?? []);
      setPage(1);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement des etudiants.');
    } finally {
      setLoading(false);
    }
  }, [search, filiere, label]);

  useEffect(() => {
    const timer = setTimeout(fetchStudents, 300);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const handleExport = async () => {
    try {
      const res = await api.get('/api/engagement/export', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'etudiants_export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      // silent
    }
  };

  const totalPages = Math.max(1, Math.ceil(students.length / PAGE_SIZE));
  const paginated = students.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const filieres = [...new Set(students.map((s) => s.filiere).filter(Boolean))];

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.title}>Gestion des etudiants</h1>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {/* Filters */}
      <div style={styles.filtersBar}>
        <input
          style={styles.input}
          placeholder="Rechercher par ID anonyme ou filiere..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          style={styles.select}
          value={filiere}
          onChange={(e) => setFiliere(e.target.value)}
        >
          <option value="">Toutes les filieres</option>
          {filieres.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select
          style={styles.select}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        >
          <option value="">Tous les labels</option>
          <option value="engage">Engage</option>
          <option value="modere">Modere</option>
          <option value="a_risque">A risque</option>
        </select>
        <button style={styles.exportBtn} onClick={handleExport}>
          Exporter CSV
        </button>
      </div>

      <Card>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
            <Spinner />
          </div>
        ) : paginated.length === 0 ? (
          <div style={styles.emptyState}>Aucun etudiant ne correspond aux filtres selectionnes.</div>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>ID Anonyme</th>
                <th style={styles.th}>Filiere</th>
                <th style={styles.th}>Annee</th>
                <th style={styles.th}>Score</th>
                <th style={styles.th}>Label</th>
                <th style={styles.th}>Anomalie</th>
                <th style={styles.th}>Consentement</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((student) => {
                const sid = student.user_id || student.student_id || student.id;
                const anonId = displayStudentName(student);
                return (
                <tr
                  key={sid}
                  style={{
                    ...styles.trHover,
                    backgroundColor: hoveredRow === sid ? '#F7F8FA' : 'transparent',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={() => setHoveredRow(sid)}
                  onMouseLeave={() => setHoveredRow(null)}
                  onClick={() => navigate(`/etudiants/${sid}`)}
                >
                  <td style={styles.td}>
                    <span style={{ fontWeight: 600, fontSize: 13, fontFamily: 'monospace' }}>{anonId}</span>
                  </td>
                  <td style={styles.td}>{student.filiere ?? '—'}</td>
                  <td style={styles.td}>{student.annee ?? '—'}</td>
                  <td style={styles.td}>
                    <div style={styles.scoreBarWrapper}>
                      <div style={styles.scoreBar}>
                        <div style={styles.scoreBarFill(student.score ?? 0)} />
                      </div>
                      <span style={{ fontWeight: '600', fontSize: '13px' }}>
                        {student.score ?? 0}
                      </span>
                    </div>
                  </td>
                  <td style={styles.td}>
                    <Badge variant={labelVariant(student.label)}>
                      {student.label ?? '—'}
                    </Badge>
                  </td>
                  <td style={styles.td}>
                    {(student.anomaly ?? student.anomalie) ? (
                      <Badge variant="danger">Oui</Badge>
                    ) : (
                      <span style={{ color: '#718096' }}>Non</span>
                    )}
                  </td>
                  <td style={styles.td}>
                    {(student.consent ?? student.consentement) ? (
                      <Badge variant="success">Donne</Badge>
                    ) : (
                      <Badge variant="danger">Absent</Badge>
                    )}
                  </td>
                  <td style={styles.td} onClick={(e) => e.stopPropagation()}>
                    <button
                      style={styles.viewBtn}
                      onClick={() => navigate(`/etudiants/${sid}`)}
                    >
                      Voir
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div style={styles.pagination}>
            <button
              style={styles.pageBtn(false)}
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Precedent
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
              .reduce((acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
                acc.push(p);
                return acc;
              }, [])
              .map((p, idx) =>
                p === '...' ? (
                  <span key={`dots-${idx}`} style={{ color: '#718096', padding: '0 4px' }}>...</span>
                ) : (
                  <button key={p} style={styles.pageBtn(p === page)} onClick={() => setPage(p)}>
                    {p}
                  </button>
                )
              )}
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

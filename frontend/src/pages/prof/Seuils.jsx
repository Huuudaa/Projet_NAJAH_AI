import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/client';
import { Card, StatCard } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';
import Modal from '../../components/UI/Modal';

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
  addBtn: {
    padding: '10px 20px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: COLORS.primary,
    color: 'white',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
    transition: 'background-color 0.2s',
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
  actionBtn: {
    padding: '5px 12px',
    borderRadius: '6px',
    border: '1.5px solid #CBD5E0',
    backgroundColor: 'white',
    color: '#4A5568',
    fontWeight: '600',
    fontSize: '12px',
    cursor: 'pointer',
    marginRight: '8px',
  },
  deleteBtn: {
    padding: '5px 12px',
    borderRadius: '6px',
    border: `1.5px solid ${COLORS.danger}`,
    backgroundColor: 'white',
    color: COLORS.danger,
    fontWeight: '600',
    fontSize: '12px',
    cursor: 'pointer',
  },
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
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    marginBottom: '16px',
  },
  label: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#2D3748',
  },
  input: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    outline: 'none',
  },
  select: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1.5px solid #CBD5E0',
    fontSize: '14px',
    backgroundColor: 'white',
    outline: 'none',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    color: '#4A5568',
    cursor: 'pointer',
    marginTop: '8px',
  },
};

export default function Seuils() {
  const [thresholds, setThresholds] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Modal form states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formCourse, setFormCourse] = useState('');
  const [formEngage, setFormEngage] = useState(68.0);
  const [formRisk, setFormRisk] = useState(38.0);
  const [formEmail, setFormEmail] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  const fetchThresholds = useCallback(async () => {
    try {
      const res = await api.get('/api/thresholds');
      setThresholds(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement des seuils.');
    }
  }, []);

  const fetchCourses = useCallback(async () => {
    try {
      const res = await api.get('/api/courses');
      setCourses(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement des cours.');
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchThresholds(), fetchCourses()]);
      setLoading(false);
    };
    init();
  }, [fetchThresholds, fetchCourses]);

  const openAddModal = () => {
    setEditingId(null);
    setFormCourse(courses[0]?.course_id || '');
    setFormEngage(68.0);
    setFormRisk(38.0);
    setFormEmail(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (t) => {
    setEditingId(t.id);
    setFormCourse(t.course_id);
    setFormEngage(t.threshold_engage);
    setFormRisk(t.threshold_risk);
    setFormEmail(t.alert_email_enabled);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);

    const engage = parseFloat(formEngage);
    const risk = parseFloat(formRisk);

    if (isNaN(engage) || isNaN(risk)) {
      setFormError('Les seuils doivent etre des nombres valides.');
      return;
    }
    if (engage <= risk) {
      setFormError('Le seuil engage doit etre strictement superieur au seuil de risque.');
      return;
    }
    if (engage < 0 || engage > 100 || risk < 0 || risk > 100) {
      setFormError('Les seuils doivent etre compris entre 0 et 100.');
      return;
    }

    setFormLoading(true);
    try {
      await api.post('/api/thresholds', {
        course_id: formCourse,
        threshold_engage: engage,
        threshold_risk: risk,
        alert_email_enabled: formEmail,
      });

      setSuccess('Configuration enregistree avec succes.');
      setModalOpen(false);
      await fetchThresholds();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setFormError(err?.response?.data?.message || err?.response?.data?.error || 'Erreur lors de l\'enregistrement.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Voulez-vous vraiment supprimer ce seuil et restaurer le seuil par defaut ?')) {
      return;
    }
    try {
      await api.delete(`/api/thresholds/${id}`);
      setSuccess('Seuil supprime avec succes.');
      await fetchThresholds();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError('Erreur lors de la suppression.');
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Configuration des seuils</h1>
          <p style={{ color: '#718096', fontSize: '14px', margin: '4px 0 0' }}>
            Configurez les seuils d'engagement personnalises pour chaque matiere.
          </p>
        </div>
        <button style={styles.addBtn} onClick={openAddModal} disabled={courses.length === 0}>
          Nouveau seuil
        </button>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}
      {success && <div style={styles.successBox}>{success}</div>}

      <Card>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
            <Spinner />
          </div>
        ) : thresholds.length === 0 ? (
          <div style={styles.emptyState}>
            Aucun seuil personnalise configure. Les seuils generaux (68/38) s'appliqueront par defaut.
          </div>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Code Cours</th>
                <th style={styles.th}>Matiere</th>
                <th style={styles.th}>Filiere</th>
                <th style={styles.th}>Seuil Engage</th>
                <th style={styles.th}>Seuil Risque</th>
                <th style={styles.th}>Alertes Mail</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {thresholds.map((t) => (
                <tr key={t.id}>
                  <td style={styles.td}><strong>{t.course_id}</strong></td>
                  <td style={styles.td}>{t.course_title || '—'}</td>
                  <td style={styles.td}>{t.filiere || '—'}</td>
                  <td style={styles.td}>
                    <Badge variant="success">{t.threshold_engage} / 100</Badge>
                  </td>
                  <td style={styles.td}>
                    <Badge variant="danger">{t.threshold_risk} / 100</Badge>
                  </td>
                  <td style={styles.td}>
                    {t.alert_email_enabled ? (
                      <Badge variant="primary">Actives</Badge>
                    ) : (
                      <Badge variant="secondary">Desactives</Badge>
                    )}
                  </td>
                  <td style={styles.td}>
                    <button style={styles.actionBtn} onClick={() => openEditModal(t)}>
                      Modifier
                    </button>
                    <button style={styles.deleteBtn} onClick={() => handleDelete(t.id)}>
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {/* Threshold Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Modifier le seuil' : 'Nouveau seuil'}
        footer={
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', width: '100%' }}>
            <button
              style={{ ...styles.actionBtn, margin: 0 }}
              onClick={() => setModalOpen(false)}
              disabled={formLoading}
            >
              Annuler
            </button>
            <button
              style={{ ...styles.addBtn, padding: '8px 16px' }}
              onClick={handleSave}
              disabled={formLoading}
            >
              {formLoading ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        }
      >
        <form onSubmit={handleSave}>
          {formError && <div style={styles.errorBox}>{formError}</div>}

          <div style={styles.formGroup}>
            <label style={styles.label}>Matiere</label>
            <select
              style={styles.select}
              value={formCourse}
              onChange={(e) => setFormCourse(e.target.value)}
              disabled={!!editingId}
            >
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_id} - {c.title} ({c.filiere})
                </option>
              ))}
            </select>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Seuil d'engagement (Engage)</label>
            <input
              style={styles.input}
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={formEngage}
              onChange={(e) => setFormEngage(e.target.value)}
            />
            <span style={{ fontSize: '11px', color: '#718096' }}>
              En dessous de ce score, l'etudiant passe en niveau 'Modere' ou 'A risque'.
            </span>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Seuil d'alerte (A risque)</label>
            <input
              style={styles.input}
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={formRisk}
              onChange={(e) => setFormRisk(e.target.value)}
            />
            <span style={{ fontSize: '11px', color: '#718096' }}>
              En dessous de ce score, le decrochage est juge preoccupe et une alerte est declenchee.
            </span>
          </div>

          <label style={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={formEmail}
              onChange={(e) => setFormEmail(e.target.checked)}
              style={{ accentColor: COLORS.primary }}
            />
            Envoyer des alertes par mail aux enseignants concernes
          </label>
        </form>
      </Modal>
    </div>
  );
}

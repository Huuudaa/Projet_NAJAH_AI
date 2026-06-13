import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/client';
import { Card, StatCard } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import Spinner from '../../components/UI/Spinner';

/* ─── Palette ─────────────────────────────────────── */
const C = {
  primary: '#7B9EC7', danger: '#D4848A', success: '#8BB5A5',
  warning: '#D4B896', bg: '#F8F6F3', text: '#2D3748', muted: '#718096', border: '#E2DDD8',
};

/* ─── Données démo ─────────────────────────────────── */
const DEMO_COURSES = [
  { course_id: 'CS101', title: 'Algorithmes et Structures de Données', credits: 6, semester: 'S1', engagement_score: 78, label: 'Engage', trend: 'hausse', delta: 4.2 },
  { course_id: 'ML201', title: 'Machine Learning Fondamental', credits: 5, semester: 'S1', engagement_score: 62, label: 'Modere', trend: 'stable', delta: -0.5 },
  { course_id: 'DB301', title: 'Bases de Données Avancées', credits: 4, semester: 'S2', engagement_score: 41, label: 'Modere', trend: 'baisse', delta: -5.3 },
  { course_id: 'SEC401', title: 'Sécurité des Systèmes Informatiques', credits: 5, semester: 'S2', engagement_score: 85, label: 'Engage', trend: 'hausse', delta: 7.1 },
];

/* ─── Helpers ──────────────────────────────────────── */
const labelVariant = (label) => {
  if (!label) return 'info';
  const l = label.toLowerCase();
  if (l.includes('risque')) return 'danger';
  if (l.includes('modere') || l.includes('moyen')) return 'warning';
  return 'success';
};

const trendIcon = (trend) => {
  if (trend === 'hausse') return '▲';
  if (trend === 'baisse') return '▼';
  return '—';
};

const trendColor = (trend) => {
  if (trend === 'hausse') return C.success;
  if (trend === 'baisse') return C.danger;
  return C.muted;
};

const scoreColor = (score) => {
  if (score >= 68) return C.success;
  if (score >= 38) return C.warning;
  return C.danger;
};

/* ─── Barre de progression ─────────────────────────── */
function EngagementBar({ score }) {
  const color = scoreColor(score);
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: C.muted }}>Score d'engagement</span>
        <span style={{ fontSize: 13, fontWeight: 700, color }}>{score} / 100</span>
      </div>
      <div style={{ height: 8, borderRadius: 99, background: '#E2E8F0', overflow: 'hidden' }}>
        <div style={{
          width: `${Math.min(score, 100)}%`, height: '100%',
          background: color, borderRadius: 99, transition: 'width 0.7s ease',
        }} />
      </div>
    </div>
  );
}

/* ─── Card de cours ─────────────────────────────────── */
function CourseCard({ course }) {
  const color = scoreColor(course.engagement_score);
  return (
    <div style={{
      background: '#fff', borderRadius: 12, border: `1.5px solid ${C.border}`,
      borderTop: `4px solid ${color}`, padding: '20px 22px',
      display: 'flex', flexDirection: 'column', gap: 14,
      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
    }}>
      {/* Header cours */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: '0.4px', textTransform: 'uppercase', marginBottom: 4 }}>
            {course.course_id} · Semestre {course.semester}
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.text, lineHeight: 1.4 }}>
            {course.title}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0, marginLeft: 12 }}>
          <Badge variant={labelVariant(course.label)}>{course.label}</Badge>
          <span style={{ fontSize: 11, color: C.muted }}>{course.credits} ECTS</span>
        </div>
      </div>

      {/* Barre de score */}
      <EngagementBar score={course.engagement_score} />

      {/* Tendance */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
        <span style={{ color: trendColor(course.trend), fontWeight: 700, fontSize: 14 }}>
          {trendIcon(course.trend)}
        </span>
        <span style={{ color: C.muted }}>
          {course.trend === 'hausse' && `En progression (+${course.delta.toFixed(1)} pts)`}
          {course.trend === 'baisse' && `En baisse (${course.delta.toFixed(1)} pts)`}
          {course.trend === 'stable' && 'Stable cette semaine'}
        </span>
      </div>

      {/* Recommandation contextuelle si score faible */}
      {course.engagement_score < 50 && (
        <div style={{
          background: '#FFF8F0', border: '1px solid #F6D5A0', borderRadius: 8,
          padding: '10px 14px', fontSize: 12, color: '#7C5A0A', lineHeight: 1.6,
        }}>
          Votre engagement dans ce cours mérite attention. Essayez de vous connecter plus régulièrement et de participer aux forums.
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════ */
export default function MesCours() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [isDemo, setIsDemo]   = useState(false);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Récupérer le profil pour obtenir l'ID
      const profileRes = await api.get('/api/profile');
      const uid = profileRes.data?.user_id;

      if (!uid) throw new Error('Profil introuvable');

      const res = await api.get(`/api/student/${uid}/courses`);
      if (!res.data || res.data.length === 0) {
        setCourses(DEMO_COURSES);
        setIsDemo(true);
      } else {
        setCourses(res.data);
        setIsDemo(false);
      }
    } catch {
      // Afficher les données de démo si l'API est indisponible
      setCourses(DEMO_COURSES);
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCourses(); }, [fetchCourses]);

  /* ── Stats ──────────────────────────────────────── */
  const avgScore = courses.length > 0
    ? Math.round(courses.reduce((s, c) => s + c.engagement_score, 0) / courses.length)
    : 0;
  const engages   = courses.filter(c => c.engagement_score >= 68).length;
  const enHausse  = courses.filter(c => c.trend === 'hausse').length;
  const totalCredits = courses.reduce((s, c) => s + (c.credits || 3), 0);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300, fontFamily: "'Inter', sans-serif" }}>
        <Spinner />
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", color: C.text }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: C.text, margin: 0 }}>Mes Cours</h1>
          <p style={{ fontSize: 13, color: C.muted, margin: '4px 0 0' }}>
            Votre engagement par matière ce semestre
            {isDemo && (
              <span style={{ marginLeft: 8, padding: '2px 8px', borderRadius: 8, background: '#FEF3E2', color: '#B45309', fontSize: 11, fontWeight: 600 }}>
                Données de démonstration
              </span>
            )}
          </p>
        </div>
        <button
          onClick={fetchCourses}
          style={{ padding: '8px 18px', borderRadius: 8, border: `1.5px solid ${C.primary}`, background: 'white', color: C.primary, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
        >
          Actualiser
        </button>
      </div>

      {error && (
        <div style={{ padding: '14px 18px', borderRadius: 8, background: '#FEE2E2', color: '#B91C1C', fontSize: 14, marginBottom: 20 }}>
          {error}
        </div>
      )}

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 28 }}>
        <StatCard label="Score moyen" value={`${avgScore} / 100`} sub="Tous les cours" color="primary" />
        <StatCard label="Cours engagés" value={`${engages} / ${courses.length}`} sub="Score ≥ 68" color="success" />
        <StatCard label="En progression" value={enHausse} sub="Hausse cette semaine" color="info" />
        <StatCard label="Crédits ECTS" value={totalCredits} sub="Total semestre" color="secondary" />
      </div>

      {/* Grille de cours */}
      {courses.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: 48, color: C.muted }}>
            Aucun cours trouvé pour votre filière.
          </div>
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20 }}>
          {courses.map(course => (
            <CourseCard key={course.course_id} course={course} />
          ))}
        </div>
      )}

      {/* Conseil global si score moyen faible */}
      {avgScore < 55 && (
        <Card style={{ marginTop: 24 }}>
          <div style={{ padding: '4px 0' }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 8 }}>
              Conseil global pour ce semestre
            </div>
            <p style={{ fontSize: 13, color: C.muted, lineHeight: 1.7, margin: 0 }}>
              Votre score d'engagement moyen ({avgScore}/100) indique que vous bénéficieriez d'un suivi personnalisé.
              N'hésitez pas à consulter vos ressources disponibles, à vous connecter régulièrement à la plateforme,
              et à contacter votre référent pédagogique si vous rencontrez des difficultés.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}

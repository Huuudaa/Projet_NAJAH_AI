import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../UI/Badge';

// ─── Inline SVG Icons ────────────────────────────────────────────────────────

function IconDashboard() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="1" width="6" height="6" rx="1" />
      <rect x="9" y="1" width="6" height="6" rx="1" />
      <rect x="1" y="9" width="6" height="6" rx="1" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
    </svg>
  );
}

function IconStudents() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="4" r="2.5" />
      <path d="M1 13c0-2.5 2.2-4 5-4s5 1.5 5 4" />
      <path d="M12 7a2 2 0 0 1 0 4M15 13c0-1.8-1.3-3-3-3" />
    </svg>
  );
}

function IconAlerts() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 1L1.5 13h13L8 1z" />
      <line x1="8" y1="6" x2="8" y2="9" />
      <circle cx="8" cy="11.5" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconThreshold() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="1" y1="8" x2="15" y2="8" strokeDasharray="3 2" />
      <path d="M4 12L8 4l4 8" />
    </svg>
  );
}

function IconModel() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="2.5" />
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.2 3.2l1.4 1.4M11.4 11.4l1.4 1.4M3.2 12.8l1.4-1.4M11.4 4.6l1.4-1.4" />
    </svg>
  );
}

function IconConsent() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 1H3a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V5l-4-4z" />
      <polyline points="10 1 10 5 14 5" />
      <line x1="5" y1="9" x2="11" y2="9" />
      <polyline points="5 12 7 12 9 10" />
    </svg>
  );
}

function IconArchive() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="4" width="14" height="11" rx="1" />
      <path d="M1 4l2-3h10l2 3" />
      <line x1="6" y1="8" x2="10" y2="8" />
    </svg>
  );
}

function IconAudit() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h12v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3z" />
      <line x1="5" y1="7" x2="11" y2="7" />
      <line x1="5" y1="10" x2="9" y2="10" />
      <line x1="5" y1="4" x2="11" y2="4" />
    </svg>
  );
}

function IconEngagement() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="2 12 6 7 9 10 13 5" />
      <line x1="13" y1="5" x2="15" y2="5" />
      <line x1="13" y1="5" x2="13" y2="7" />
    </svg>
  );
}

function IconProfile() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="5" r="3" />
      <path d="M2 14c0-3 2.7-5 6-5s6 2 6 5" />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 14H2a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h4" />
      <polyline points="11 11 15 8 11 5" />
      <line x1="15" y1="8" x2="6" y2="8" />
    </svg>
  );
}

function IconCourse() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h12v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3z" />
      <line x1="5" y1="7" x2="11" y2="7" />
      <line x1="5" y1="10" x2="9" y2="10" />
      <path d="M5 1v4M11 1v4" />
    </svg>
  );
}

// ─── Nav sections per role ────────────────────────────────────────────────────

function IconChat() {
  return (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h12v8H5l-3 3V3z" />
      <line x1="5" y1="6" x2="11" y2="6" />
      <line x1="5" y1="9" x2="9" y2="9" />
    </svg>
  );
}

const PROF_NAV = [
  { to: '/dashboard',        label: 'Tableau de bord',     Icon: IconDashboard },
  { to: '/etudiants',        label: 'Etudiants',            Icon: IconStudents },
  { to: '/alertes',          label: 'Alertes',              Icon: IconAlerts },
  { to: '/messagerie',       label: 'Messagerie',           Icon: IconChat },
  { to: '/consentements',    label: 'Consentements',        Icon: IconConsent },
  { to: '/seuils',           label: 'Seuils',               Icon: IconThreshold },
  { to: '/analyse',          label: 'Analyse',              Icon: IconModel },
  { to: '/modeles-ia',       label: 'Modeles IA',           Icon: IconModel },
  { to: '/archivage',        label: 'Archivage',            Icon: IconArchive },
  { to: '/audit',            label: 'Audit',                Icon: IconAudit },
];

const ETUDIANT_NAV = [
  { to: '/dashboard',        label: 'Tableau de bord',     Icon: IconDashboard },
  { to: '/mes-cours',        label: 'Mes Cours',            Icon: IconCourse },
  { to: '/mon-engagement',   label: 'Mon Engagement',       Icon: IconEngagement },
  { to: '/messagerie',       label: 'Messagerie',           Icon: IconChat },
  { to: '/mes-consentements',label: 'Mes Consentements',    Icon: IconConsent },
  { to: '/profil',           label: 'Mon Profil',           Icon: IconProfile },
];

// ─── Sidebar Component ────────────────────────────────────────────────────────

export default function Sidebar({ mobileOpen = false }) {
  const { user, logout } = useAuth();
  const role = user?.role || 'etudiant';
  const navItems = role === 'professeur' ? PROF_NAV : ETUDIANT_NAV;

  const getNavClass = ({ isActive }) =>
    isActive ? 'nav-item active' : 'nav-item';

  const displayName = user
    ? `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || 'Utilisateur'
    : 'Utilisateur';

  return (
    <aside className={`sidebar${mobileOpen ? ' open' : ''}`}>
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="sidebar-brand-title">NAJAH-AI</div>
        <div className="sidebar-brand-sub">Plateforme pedagogique intelligente</div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="sidebar-section-label">Navigation</div>
        {navItems.map(({ to, label, Icon }, idx) => (
          <NavLink
            key={to}
            to={to}
            className={getNavClass}
            style={{ animationDelay: `${idx * 40}ms` }}
          >
            <Icon />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="sidebar-user-name truncate">{displayName}</div>
        <div className="sidebar-user-role">
          <Badge variant={role === 'professeur' ? 'primary' : 'info'}>
            {role === 'professeur' ? 'Professeur' : 'Etudiant'}
          </Badge>
        </div>
        <button className="btn-logout" onClick={logout}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconLogout />
            Deconnexion
          </span>
        </button>
      </div>
    </aside>
  );
}

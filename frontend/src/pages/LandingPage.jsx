import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart2,
  BellRing,
  ShieldCheck,
  Users,
  MailCheck,
  Brain,
  MapPin,
  Phone,
  Mail,
  Globe,
} from 'lucide-react';

const FEATURES = [
  {
    Icon: BarChart2,
    title: "Analyse d'engagement",
    desc: "Visualisez en temps réel les connexions, quiz et soumissions de chaque étudiant avec des graphes radar et des courbes d'évolution.",
  },
  {
    Icon: BellRing,
    title: 'Alertes intelligentes',
    desc: "Le système détecte automatiquement les patterns de décrochage et notifie les professeurs concernés avant qu'il ne soit trop tard.",
  },
  {
    Icon: ShieldCheck,
    title: 'Données anonymisées',
    desc: 'Les comparaisons entre étudiants respectent la vie privée — aucune identification individuelle possible pour la moyenne promotion.',
  },
  {
    Icon: Users,
    title: 'Deux rôles distincts',
    desc: "Étudiant et Professeur ont chacun une interface adaptée à leurs besoins et niveaux d'accès spécifiques.",
  },
  {
    Icon: MailCheck,
    title: 'Vérification par email',
    desc: "Chaque inscription est confirmée par email pour garantir l'authenticité des comptes — seules les adresses UCA sont acceptées.",
  },
  {
    Icon: Brain,
    title: 'Modèles IA intégrés',
    desc: 'Des modèles de machine learning entraînés sur les données historiques prédisent le risque de décrochage avec précision.',
  },
];

const CONTACT_ITEMS = [
  {
    Icon: MapPin,
    title: 'Adresse',
    lines: ['ENSA Marrakech', 'Avenue Abdelkrim Khattabi', 'BP 575, Guéliz — 40000 Marrakech'],
  },
  {
    Icon: Phone,
    title: 'Téléphone',
    lines: ['+212 (0) 524 43 34 84', '+212 (0) 524 43 31 70'],
  },
  {
    Icon: Mail,
    title: 'Email',
    lines: ['contact@uca.ac.ma', 'ensa@uca.ac.ma'],
  },
  {
    Icon: Globe,
    title: 'Site web',
    lines: ['www.uca.ac.ma', 'ensa.uca.ac.ma'],
  },
];

const iconWrapStyle = {
  width: '48px',
  height: '48px',
  borderRadius: '12px',
  background: '#EEF2FF',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: '16px',
  flexShrink: 0,
};

export default function LandingPage() {
  const navigate = useNavigate();

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div style={{ fontFamily: "'Outfit', 'Segoe UI', system-ui, sans-serif", color: '#0F172A', background: '#F8FAFC' }}>

      {/* ── NAVBAR ── */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 2.5rem', height: '64px',
        background: '#fff', borderBottom: '1px solid #E2E8F0',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '34px', height: '34px', borderRadius: '10px',
            background: 'linear-gradient(135deg, #4F46E5, #4338CA)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: '15px' }}>N</span>
          </div>
          <span style={{ fontSize: '17px', fontWeight: 700, color: '#4338CA', letterSpacing: '-0.3px' }}>
            NAJAH<span style={{ color: '#F59E0B' }}>-AI</span>
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {[
            { label: 'Accueil',         action: () => window.scrollTo({ top: 0, behavior: 'smooth' }) },
            { label: 'Fonctionnalités', action: () => scrollTo('features') },
            { label: 'Contact',         action: () => scrollTo('contact') },
          ].map(({ label, action }) => (
            <button key={label} onClick={action} style={{
              padding: '6px 14px', borderRadius: '8px', fontSize: '14px',
              color: '#475569', border: 'none', background: 'none', cursor: 'pointer',
              fontFamily: 'inherit',
            }}
              onMouseEnter={e => { e.currentTarget.style.background = '#EEF2FF'; e.currentTarget.style.color = '#4F46E5'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none';   e.currentTarget.style.color = '#475569'; }}
            >{label}</button>
          ))}
          <button onClick={() => navigate('/login')} style={{
            padding: '7px 18px', borderRadius: '8px', fontSize: '14px',
            border: '1.5px solid #4F46E5', color: '#4F46E5', background: 'none',
            cursor: 'pointer', marginLeft: '8px', fontFamily: 'inherit', fontWeight: 600,
          }}>Connexion</button>
          <button onClick={() => navigate('/register')} style={{
            padding: '7px 18px', borderRadius: '8px', fontSize: '14px',
            border: 'none', color: '#fff',
            background: 'linear-gradient(135deg, #4F46E5, #4338CA)',
            cursor: 'pointer', marginLeft: '4px', fontFamily: 'inherit', fontWeight: 600,
            boxShadow: '0 2px 8px rgba(79,70,229,0.3)',
          }}>Inscription</button>
        </div>
      </nav>

      {/* ── HERO ── image locale dans public/hero-bg.jpg */}
      <section style={{
        minHeight: 'calc(100vh - 64px)',
        position: 'relative',
        display: 'flex', alignItems: 'center',
        padding: '5rem 2.5rem',
        overflow: 'hidden',
      }}>
        {/* ▼▼▼ PHOTO DE FOND — fichier local public/hero-bg.jpg ▼▼▼ */}
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: "url('/hero-bg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center top',
          backgroundRepeat: 'no-repeat',
        }} />
        {/* Overlay violet foncé semi-transparent pour garder le texte lisible */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(160deg, rgba(10,10,30,0.82) 0%, rgba(30,27,75,0.75) 50%, rgba(49,46,129,0.65) 100%)',
        }} />

        {/* Cercles décoratifs */}
        <div style={{ position: 'absolute', top: '-120px', right: '-80px', width: '500px', height: '500px', borderRadius: '50%', background: 'rgba(79,70,229,0.12)', filter: 'blur(80px)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: '-100px', left: '30%', width: '400px', height: '400px', borderRadius: '50%', background: 'rgba(245,158,11,0.07)', filter: 'blur(80px)', pointerEvents: 'none' }} />

        <div style={{ position: 'relative', zIndex: 1, maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
          <span style={{
            display: 'inline-block', marginBottom: '1.5rem',
            background: 'rgba(245,158,11,0.15)', color: '#FCD34D',
            fontSize: '12px', fontWeight: 600, letterSpacing: '1px',
            padding: '5px 12px', borderRadius: '6px', textTransform: 'uppercase',
            border: '1px solid rgba(245,158,11,0.3)',
          }}>Plateforme éducative · UCA / ENSA</span>

          <h1 style={{
            fontSize: '52px', fontWeight: 700, lineHeight: 1.1,
            color: '#fff', letterSpacing: '-1.5px', marginBottom: '1.5rem',
            maxWidth: '600px',
          }}>
            Suivez chaque étudiant.{' '}
            <span style={{ color: '#A5B4FC' }}>Améliorez</span>{' '}
            chaque parcours.
          </h1>

          <p style={{ fontSize: '17px', lineHeight: 1.75, color: '#CBD5E1', marginBottom: '2.5rem', maxWidth: '460px' }}>
            NajahAI analyse l'engagement, détecte les décrochages et guide les professeurs avec des alertes précises.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/register')} style={{
              padding: '13px 28px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #4F46E5, #4338CA)',
              color: '#fff', fontSize: '15px', border: 'none', cursor: 'pointer', fontWeight: 600,
              boxShadow: '0 4px 16px rgba(79,70,229,0.5)', fontFamily: 'inherit',
            }}>Créer un compte</button>
            <button onClick={() => navigate('/login')} style={{
              padding: '13px 28px', borderRadius: '12px', background: 'rgba(255,255,255,0.08)',
              color: '#CBD5E1', fontSize: '15px',
              border: '1.5px solid rgba(203,213,225,0.35)',
              cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit',
            }}>Se connecter</button>
          </div>

          <div style={{ display: 'flex', gap: '3rem', marginTop: '3.5rem' }}>
            {[
              ['94%',    'Taux de détection'],
              ['2 min',  "Pour s'inscrire"],
              ['2 rôles','Étudiant · Professeur'],
            ].map(([num, label]) => (
              <div key={label}>
                <div style={{ fontSize: '28px', fontWeight: 700, color: '#fff' }}>{num}</div>
                <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '3px' }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FONCTIONNALITÉS ── */}
      <section id="features" style={{ padding: '5rem 2.5rem', background: '#fff' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
            <span style={{ fontSize: '12px', letterSpacing: '1px', textTransform: 'uppercase', color: '#4F46E5', fontWeight: 600 }}>Ce que fait NajahAI</span>
            <h2 style={{ fontSize: '36px', fontWeight: 700, color: '#0F172A', letterSpacing: '-0.5px', marginTop: '12px', lineHeight: 1.2 }}>
              Tout ce dont une équipe pédagogique<br />a besoin, au même endroit.
            </h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem' }}>
            {FEATURES.map(({ Icon, title, desc }) => (
              <div key={title}
                style={{
                  padding: '28px 24px', border: '1px solid #E2E8F0',
                  borderRadius: '16px', background: '#FAFAFA',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = '#C7D2FE'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(79,70,229,0.08)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.boxShadow = 'none'; }}
              >
                <div style={iconWrapStyle}>
                  <Icon size={22} color="#4F46E5" strokeWidth={2} />
                </div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A', marginBottom: '8px' }}>{title}</div>
                <div style={{ fontSize: '14px', color: '#64748B', lineHeight: 1.65 }}>{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── image locale dans public/cta-bg.jpg */}
      <section style={{
        position: 'relative',
        padding: '4.5rem 2.5rem',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: '2rem',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: "url('/cta-bg.jpg')",
          backgroundSize: 'cover', backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }} />
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(135deg, rgba(49,46,129,0.93) 0%, rgba(30,27,75,0.95) 100%)',
        }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h2 style={{ fontSize: '28px', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>Prêt à rejoindre la plateforme ?</h2>
          <p style={{ fontSize: '15px', color: '#A5B4FC' }}>Créez votre compte étudiant ou professeur en moins de 2 minutes.</p>
        </div>
        <button onClick={() => navigate('/register')} style={{
          position: 'relative', zIndex: 1,
          padding: '13px 30px', borderRadius: '12px', background: '#fff',
          color: '#4338CA', fontSize: '15px', border: 'none', cursor: 'pointer',
          fontWeight: 700, fontFamily: 'inherit', whiteSpace: 'nowrap',
          boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
        }}>Commencer maintenant</button>
      </section>

      {/* ── CONTACT ── */}
      <section id="contact" style={{ padding: '5rem 2.5rem', background: '#F8FAFC' }}>
        <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
          <span style={{ fontSize: '12px', letterSpacing: '1px', textTransform: 'uppercase', color: '#4F46E5', fontWeight: 600 }}>Nous contacter</span>
          <h2 style={{ fontSize: '34px', fontWeight: 700, color: '#0F172A', letterSpacing: '-0.5px', margin: '12px 0 2.5rem', lineHeight: 1.2 }}>
            Université Cadi Ayyad — ENSA Marrakech
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
            {CONTACT_ITEMS.map(({ Icon, title, lines }) => (
              <div key={title} style={{ background: '#fff', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '20px' }}>
                <div style={iconWrapStyle}>
                  <Icon size={20} color="#4F46E5" strokeWidth={2} />
                </div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#4F46E5', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{title}</div>
                {lines.map(line => <div key={line} style={{ fontSize: '13px', color: '#475569', lineHeight: 1.8 }}>{line}</div>)}
              </div>
            ))}
          </div>
          <div style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid #E2E8F0', height: '280px' }}>
            <iframe
              title="Localisation ENSA Marrakech"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3397.7!2d-8.0137!3d31.6295!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xdafee8d96179e51%3A0x5950b6534f87adb8!2sENSA%20Marrakech!5e0!3m2!1sfr!2sma!4v1"
              width="100%" height="280" style={{ border: 0, display: 'block' }} allowFullScreen loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ padding: '1.5rem 2.5rem', background: '#0F172A', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <span style={{ fontSize: '13px', color: '#475569' }}>© 2026 NajahAI · UCA / ENSA Marrakech</span>
        <div style={{ display: 'flex', gap: '1.5rem' }}>
          {['Confidentialité', 'Conditions', 'Contact'].map(l => (
            <button key={l} onClick={() => scrollTo('contact')} style={{ fontSize: '13px', color: '#475569', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>{l}</button>
          ))}
        </div>
      </footer>

    </div>
  );
}
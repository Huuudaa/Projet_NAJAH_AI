import React from 'react';

const TERMS_SECTIONS = [
  { id: 'objet', title: '1. Objet de la plateforme', content: `NAJAH-AI est une plateforme pédagogique intelligente déployée au sein de l'Université Cadi Ayyad (UCA) et de l'École Nationale des Sciences Appliquées (ENSA). Son objectif principal est d'accompagner les équipes pédagogiques dans le suivi de l'engagement des étudiants, d'identifier les situations de décrochage potentiel et de faciliter la mise en place d'interventions pédagogiques adaptées et personnalisées.` },
  { id: 'donnees', title: '2. Données collectées', content: `Dans le cadre de son fonctionnement, NAJAH-AI collecte et traite les catégories de données suivantes :\n\n- Données d'identification : nom, prénom, adresse email institutionnelle, filière, année d'étude.\n- Données d'interactions : historique de connexion, temps passé sur chaque module, fréquence des consultations.\n- Données de performance : résultats aux évaluations, scores aux quiz, progression dans les parcours.\n- Données comportementales : patterns d'engagement, régularité de participation.` },
  { id: 'finalites', title: '3. Finalités du traitement', content: `Les données collectées sont traitées exclusivement pour :\n\n- La détection précoce du décrochage scolaire.\n- La génération d'alertes pédagogiques.\n- La personnalisation des parcours d'apprentissage.\n- Le reporting institutionnel agrégé.\n\nAucune décision automatisée à portée juridique n'est prise sans intervention humaine qualifiée.` },
  { id: 'rgpd', title: '4. Droits des personnes (RGPD)', content: `Conformément au RGPD (UE 2016/679) et à la loi marocaine n° 09-08, vous disposez des droits suivants :\n\n- Droit d'accès, rectification, effacement.\n- Droit à la portabilité des données.\n- Droit d'opposition et de limitation du traitement.\n\nContact : dpo@uca.ma (délai de réponse : 30 jours).` },
  { id: 'confidentialite', title: '5. Confidentialité', content: `NAJAH-AI s'engage à ne pas partager vos données à des tiers. L'accès est limité aux professeurs, administrateurs et direction (agrégé/anonymisé). Toutes les communications sont chiffrées via TLS 1.2+.` },
  { id: 'conservation', title: '6. Durée de conservation', content: `- Données actives : pendant toute la durée de la formation.\n- Données archivées (anonymisées) : 2 ans après la fin de la formation.\n- Logs techniques : 12 mois maximum.` },
];

export default function TermsReadOnly() {
  return (
    <div style={{ minHeight: '100vh', background: '#F8F6F3', padding: '32px 16px', fontFamily: "'Inter', sans-serif" }}>
      <div style={{ maxWidth: 800, margin: '0 auto', background: 'white', borderRadius: 12, boxShadow: '0 2px 16px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
        <div style={{ background: '#7B9EC7', padding: '32px 40px', color: 'white' }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>NAJAH-AI</h1>
          <p style={{ margin: '6px 0 0', opacity: 0.85, fontSize: 14 }}>Termes d'utilisation de la plateforme · UCA / ENSA</p>
        </div>
        <div style={{ padding: '32px 40px' }}>
          {TERMS_SECTIONS.map((s) => (
            <section key={s.id} style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#2D3748', borderLeft: '4px solid #7B9EC7', paddingLeft: 12, margin: '0 0 10px' }}>
                {s.title}
              </h2>
              <p style={{ fontSize: 14, color: '#4A5568', lineHeight: 1.7, margin: 0, whiteSpace: 'pre-line' }}>
                {s.content}
              </p>
            </section>
          ))}
          <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 20, marginTop: 20, fontSize: 12, color: '#9CA3AF' }}>
            <p><strong>Responsable de traitement :</strong> Université Cadi Ayyad (UCA), Marrakech.</p>
            <p><strong>DPO :</strong> dpo@uca.ma | <strong>Dernière mise à jour :</strong> Mai 2026</p>
          </div>
        </div>
      </div>
    </div>
  );
}

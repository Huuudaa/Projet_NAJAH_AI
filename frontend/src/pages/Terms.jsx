import React, { useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const TERMS_SECTIONS = [
  {
    id: 'objet',
    title: '1. Objet de la plateforme',
    content: `NAJAH-AI est une plateforme pedagogique intelligente deployee au sein de l'Universite Cadi Ayyad (UCA) et de l'Ecole Nationale des Sciences Appliquees (ENSA). Son objectif principal est d'accompagner les equipes pedagogiques dans le suivi de l'engagement des etudiants, d'identifier les situations de decrochage potentiel et de faciliter la mise en place d'interventions pedagogiques adaptees et personnalisees. La plateforme utilise des algorithmes d'apprentissage automatique pour analyser les comportements et les trajectoires d'apprentissage de chaque etudiant inscrit.`,
  },
  {
    id: 'donnees',
    title: '2. Donnees collectees',
    content: `Dans le cadre de son fonctionnement, NAJAH-AI collecte et traite les categories de donnees suivantes :
    
- Donnees d'identification : nom, prenom, adresse email institutionnelle, filiere, annee d'etude et identifiant unique de l'etudiant.
- Donnees d'interactions : historique de connexion a la plateforme, temps passe sur chaque module, nombre de sessions d'apprentissage, frequence des consultations de ressources pedagogiques.
- Donnees de performance : resultats aux evaluations, scores aux quiz et exercices, progression dans les parcours d'apprentissage, taux d'achevement des modules.
- Donnees comportementales : patterns d'engagement, regularite de participation, reponses aux activites collaboratives et aux evaluations formatives.

Ces donnees sont collectees automatiquement lors de chaque interaction avec la plateforme et peuvent egalement etre saisies manuellement par les professeurs responsables.`,
  },
  {
    id: 'finalites',
    title: '3. Finalites du traitement',
    content: `Les donnees collectees sont traitees dans les finalites exclusives suivantes :

- Detection precoce du decrochage scolaire : les algorithmes d'intelligence artificielle analysent les signaux comportementaux pour identifier les etudiants presentant un risque eleve de decrochage, afin de permettre une intervention pedagogique rapide et ciblee.
- Generation d'alertes pedagogiques : les professeurs et coordinateurs pedagogiques recoivent des notifications automatisees lorsque le profil d'un etudiant indique un ecart significatif par rapport aux normes d'engagement attendues.
- Personnalisation des parcours d'apprentissage : les recommandations de contenus et d'activites sont adaptees au profil individuel de chaque etudiant sur la base de son historique d'interaction et de performance.
- Reporting et tableaux de bord institutionnels : production de rapports agreges a destination de la direction pedagogique pour l'evaluation de la qualite de l'enseignement et l'efficacite des dispositifs mis en place.

Aucune decision automatisee a portee juridique ou ayant un effet significatif sur l'etudiant n'est prise exclusivement sur la base d'un traitement algorithmique, sans intervention humaine qualifiee.`,
  },
  {
    id: 'rgpd',
    title: '4. Droits des personnes concernees (RGPD)',
    content: `Conformement au Reglement General sur la Protection des Donnees (RGPD - UE 2016/679) et a la loi marocaine n° 09-08 relative a la protection des personnes physiques a l'egard du traitement des donnees a caractere personnel, vous disposez des droits suivants :

- Droit d'acces : vous pouvez demander a tout moment l'acces a l'ensemble des donnees vous concernant qui sont traitees par la plateforme.
- Droit de rectification : vous avez le droit de faire corriger les donnees inexactes ou incompletes vous concernant.
- Droit a l'effacement : dans les conditions prevues par la reglementation applicable, vous pouvez demander la suppression de vos donnees personnelles.
- Droit a la portabilite : vous pouvez obtenir vos donnees dans un format structure, couramment utilise et lisible par machine.
- Droit d'opposition : vous pouvez vous opposer au traitement de vos donnees pour des raisons tenant a votre situation particuliere.
- Droit a la limitation du traitement : vous pouvez demander la suspension temporaire du traitement de vos donnees dans les cas prevus par la reglementation.

Pour exercer l'un de ces droits, veuillez contacter le Delegue a la Protection des Donnees (DPD) de l'etablissement a l'adresse : dpo@uca.ma. Votre demande sera traitee dans un delai maximum de trente (30) jours a compter de sa reception.`,
  },
  {
    id: 'anonymisation',
    title: '5. Anonymisation et archivage des donnees',
    content: `Il est important de noter que les donnees traitees par NAJAH-AI ne font pas l'objet d'une suppression definitive au sens strict du terme. A l'issue de la periode de conservation active, les donnees sont anonymisees de maniere irreversible et transferees vers des archives institutionnelles a des fins de recherche pedagogique et d'evaluation longitudinale des politiques d'enseignement.

L'anonymisation garantit qu'il n'est plus possible d'identifier directement ou indirectement un individu a partir des donnees archivees. Ces archives contribuent a l'amelioration continue des modeles predictifs de la plateforme et aux travaux de recherche conduits au sein de l'etablissement.

Aucune donnee nominative n'est conservee dans les archives au-dela de la periode reglementaire de conservation definie a l'article 7 des presentes.`,
  },
  {
    id: 'confidentialite',
    title: '6. Confidentialite et partage des donnees',
    content: `NAJAH-AI s'engage formellement a ne pas partager, ceder, louer ou vendre les donnees personnelles des utilisateurs a des tiers a des fins commerciales ou autres.

L'acces aux donnees est strictement limite :
- Aux professeurs et coordinateurs pedagogiques pour les etudiants dont ils ont la charge directe.
- Aux administrateurs de la plateforme pour les besoins de maintenance et de support technique.
- A la direction de l'etablissement pour les rapports agreges et anonymises.

Toutes les personnes ayant acces aux donnees sont soumises a une obligation de confidentialite. Les donnees sont hebergees sur des serveurs securises situes sur le territoire marocain, conformement aux exigences de localisation des donnees personnelles prevues par la legislation nationale.

Les echanges de donnees entre les utilisateurs et la plateforme sont systematiquement chiffres via le protocole TLS (Transport Layer Security) version 1.2 ou superieure.`,
  },
  {
    id: 'conservation',
    title: '7. Duree de conservation des donnees',
    content: `Les donnees personnelles collectees dans le cadre de l'utilisation de la plateforme NAJAH-AI sont conservees selon les durees suivantes :

- Donnees actives : pendant toute la duree de la formation de l'etudiant au sein de l'etablissement, soit jusqu'a l'obtention du diplome ou la cessation definitive de la relation avec l'etablissement.
- Donnees archivees : a l'issue de la periode active, les donnees sont conservees sous forme anonymisee pendant une duree de deux (2) ans supplementaires a des fins d'evaluation et de recherche pedagogique.
- Donnees de connexion et logs techniques : conserves pendant une duree maximale de douze (12) mois conformement aux obligations legales en matiere de securite des systemes d'information.

A l'expiration de ces delais, les donnees font l'objet d'une anonymisation irreversible ou d'une suppression securisee selon les procedures definies par le responsable de traitement.

En cas de question relative a la conservation de vos donnees, vous pouvez contacter le Delegue a la Protection des Donnees a l'adresse dpo@uca.ma.`,
  },
];

export default function Terms() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { updateUser } = useAuth();

  // readOnly mode: when accessed from profile page to re-read terms
  const readOnly = searchParams.get('mode') === 'read';

  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);

  const handleAccept = async () => {
    if (!accepted) return;
    setError('');
    setLoading(true);

    try {
      const { data } = await api.post('/api/auth/accept-terms');
      updateUser({ terms_accepted: data?.terms_accepted ?? true });
      navigate('/dashboard');
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Une erreur est survenue. Veuillez reessayer.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/profil');
    }
  };

  return (
    <div className="terms-page">
      <div className="terms-container">
        {/* Header */}
        <div className="terms-header">
          <div className="terms-brand">
            <span className="terms-brand-name">NAJAH-AI</span>
            <span className="terms-brand-sep">&middot;</span>
            <span className="terms-brand-sub">UCA / ENSA</span>
          </div>
          <h1 className="terms-title">
            Termes d'utilisation de la plateforme NAJAH-AI
          </h1>
          <p className="terms-intro">
            Avant d'acceder a la plateforme, veuillez lire attentivement les conditions d'utilisation
            et la politique de traitement des donnees personnelles ci-dessous. En acceptant ces termes,
            vous confirmez avoir pris connaissance de vos droits et obligations en tant qu'utilisateur
            de NAJAH-AI.
          </p>
        </div>

        {/* Terms content */}
        <div className="terms-content" ref={scrollRef}>
          {TERMS_SECTIONS.map((section) => (
            <section key={section.id} className="terms-section">
              <h2 className="terms-section-title">{section.title}</h2>
              <p className="terms-section-body">{section.content}</p>
            </section>
          ))}

          {/* Last updated notice */}
          <div className="terms-meta">
            <p>
              <strong>Responsable de traitement :</strong> Universite Cadi Ayyad (UCA),
              Avenue Prince My Abdallah, BP 511, Marrakech 40000, Maroc.
            </p>
            <p>
              <strong>Delegue a la Protection des Donnees :</strong> dpo@uca.ma
            </p>
            <p>
              <strong>Derniere mise a jour :</strong> Mai 2026
            </p>
          </div>
        </div>

        {/* Accept panel */}
        <div className="terms-accept-panel">
          {readOnly ? (
            <div style={{ textAlign: 'center' }}>
              <p style={{ color: '#718096', marginBottom: '16px', fontSize: '14px' }}>
                Vous avez déjà accepté ces termes. Cette page est consultée en mode lecture seule.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-full terms-accept-btn"
                onClick={handleBack}
              >
                Retour au profil
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div className="alert alert--danger" role="alert" style={{ marginBottom: '1rem' }}>
                  {error}
                </div>
              )}

              <label className="terms-checkbox-label">
                <input
                  type="checkbox"
                  className="terms-checkbox"
                  checked={accepted}
                  onChange={(e) => {
                    setAccepted(e.target.checked);
                    setError('');
                  }}
                  disabled={loading}
                />
                <span className="terms-checkbox-text">
                  J'ai lu et j'accepte les termes d'utilisation de la plateforme NAJAH-AI
                </span>
              </label>

              <button
                type="button"
                className="btn btn-primary btn-full terms-accept-btn"
                onClick={handleAccept}
                disabled={!accepted || loading}
              >
                {loading ? (
                  <span className="btn-loader">
                    <span className="spinner spinner--sm"></span>
                    Enregistrement...
                  </span>
                ) : (
                  'Acceder a la plateforme'
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

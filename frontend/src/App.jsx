import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Terms from './pages/Terms.jsx';
import TermsReadOnly from './pages/TermsReadOnly.jsx';
import ConfirmEmail from './pages/ConfirmEmail.jsx';

import Sidebar from './components/Layout/Sidebar.jsx';
import Header from './components/Layout/Header.jsx';

import DashboardProf from './pages/prof/DashboardProf.jsx';
import Etudiants from './pages/prof/Etudiants.jsx';
import EtudiantDetail from './pages/prof/EtudiantDetail.jsx';
import Alertes from './pages/prof/Alertes.jsx';
import Seuils from './pages/prof/Seuils.jsx';
import Archivage from './pages/prof/Archivage.jsx';
import Audit from './pages/prof/Audit.jsx';
import Analyse from './pages/prof/Analyse.jsx';
import ModelesIA from './pages/prof/ModelesIA.jsx';

import DashboardEtu from './pages/etudiant/DashboardEtu.jsx';
import MonEngagement from './pages/etudiant/MonEngagement.jsx';
import MesCours from './pages/etudiant/MesCours.jsx';
import MesConsentements from './pages/etudiant/MesConsentements.jsx';
import Profil from './pages/etudiant/Profil.jsx';
import Consentements from './pages/prof/Consentements.jsx';
import Messagerie from './pages/Messagerie.jsx';
import Spinner from './components/UI/Spinner.jsx';
import LandingPage from './pages/LandingPage.jsx';

function PrivateRoute({ children, role, requireTerms = true }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <Spinner />
      </div>
    );
  }
  if (!user) return <Navigate to="/" />;
  if (role && user.role !== role) return <Navigate to="/" />;
  if (requireTerms && !user.terms_accepted) return <Navigate to="/terms" />;
  return children;
}

function DashboardLayout() {
  return (
    <div className="page-wrapper">
      <Sidebar />
      <div className="content-area">
        <Header />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function DashboardRedirect() {
  const { user } = useAuth();
  if (user?.role === 'professeur') {
    return <DashboardProf />;
  }
  return <DashboardEtu />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/terms" element={<PrivateRoute requireTerms={false}><Terms /></PrivateRoute>} />
      <Route path="/terms-read" element={<TermsReadOnly />} />
      <Route path="/confirm-email" element={<ConfirmEmail />} />

      <Route element={<PrivateRoute><DashboardLayout /></PrivateRoute>}>
        <Route path="/dashboard" element={<DashboardRedirect />} />
        
        {/* Professor routes */}
        <Route path="/etudiants" element={<PrivateRoute role="professeur"><Etudiants /></PrivateRoute>} />
        <Route path="/etudiants/:id" element={<PrivateRoute role="professeur"><EtudiantDetail /></PrivateRoute>} />
        <Route path="/alertes" element={<PrivateRoute role="professeur"><Alertes /></PrivateRoute>} />
        <Route path="/seuils" element={<PrivateRoute role="professeur"><Seuils /></PrivateRoute>} />
        <Route path="/archivage" element={<PrivateRoute role="professeur"><Archivage /></PrivateRoute>} />
        <Route path="/audit" element={<PrivateRoute role="professeur"><Audit /></PrivateRoute>} />
        <Route path="/analyse" element={<PrivateRoute role="professeur"><Analyse /></PrivateRoute>} />
        <Route path="/consentements" element={<PrivateRoute role="professeur"><Consentements /></PrivateRoute>} />
        <Route path="/modeles-ia" element={<PrivateRoute role="professeur"><ModelesIA /></PrivateRoute>} />
        <Route path="/messagerie" element={<PrivateRoute><Messagerie /></PrivateRoute>} />

        {/* Student routes */}
        <Route path="/mon-engagement" element={<PrivateRoute role="etudiant"><MonEngagement /></PrivateRoute>} />
        <Route path="/mes-cours" element={<PrivateRoute role="etudiant"><MesCours /></PrivateRoute>} />
        <Route path="/mes-consentements" element={<PrivateRoute role="etudiant"><MesConsentements /></PrivateRoute>} />
        <Route path="/profil" element={<PrivateRoute role="etudiant"><Profil /></PrivateRoute>} />
      </Route>
      
      {/* Fallback */}
      <Route path="*" element={<Navigate to="/login" />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

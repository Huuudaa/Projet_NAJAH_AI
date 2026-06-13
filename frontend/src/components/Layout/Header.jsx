import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../UI/Badge';

export default function Header({ title = '' }) {
  const { user } = useAuth();

  const displayName = user
    ? `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || 'Utilisateur'
    : 'Utilisateur';

  const role = user?.role || 'etudiant';

  return (
    <header className="header">
      <div className="header-title">{title}</div>
      <div className="header-right">
        <span className="header-user">{displayName}</span>
        <Badge variant={role === 'professeur' ? 'primary' : 'info'}>
          {role === 'professeur' ? 'Professeur' : 'Etudiant'}
        </Badge>
      </div>
    </header>
  );
}

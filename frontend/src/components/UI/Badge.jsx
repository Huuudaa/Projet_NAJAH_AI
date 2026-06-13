import React from 'react';

/**
 * Maps well-known display strings and semantic keys to CSS variant names.
 * Falls back to 'info' for unknown values.
 */
const variantMap = {
  // Engagement levels
  'Engage':    'success',
  'Modere':    'warning',
  'A risque':  'danger',
  // Alert severity
  critique:    'danger',
  elevee:      'warning',
  normale:     'info',
  // Roles
  professeur:  'primary',
  etudiant:    'info',
  // Extra convenience mappings
  actif:       'success',
  inactif:     'secondary',
  archive:     'secondary',
  accepte:     'success',
  refuse:      'danger',
  en_attente:  'warning',
};

/**
 * Badge — inline pill chip for statuses, roles, and labels.
 *
 * Props:
 *   children  {string}  text displayed inside the badge
 *   variant   {string}  explicit CSS variant; if omitted, derived from children text
 */
export function Badge({ children, variant }) {
  const v = variant || variantMap[children] || 'info';
  return <span className={`badge badge-${v}`}>{children}</span>;
}

export default Badge;

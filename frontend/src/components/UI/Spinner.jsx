import React from 'react';

/**
 * Spinner — animated circular loading indicator.
 *
 * Props:
 *   fullPage {boolean}  when true, renders a full-screen overlay with a label
 */
export function Spinner({ fullPage = false }) {
  if (fullPage) {
    return (
      <div className="loading-overlay">
        <div className="spinner" />
        <p className="loading-text">Chargement...</p>
      </div>
    );
  }
  return <div className="spinner spinner--sm" />;
}

export default Spinner;

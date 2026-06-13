import React, { useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';

/**
 * Modal — accessible dialog overlay.
 *
 * Props:
 *   open      {boolean}   controls visibility
 *   onClose   {function}  called when user closes the modal
 *   title     {string}    modal heading
 *   children  {node}      body content
 *   footer    {node}      optional custom footer (buttons, etc.)
 *   size      {string}    '' (default 520px) | 'lg' (720px)
 */
export function Modal({ open, onClose, title, children, footer, size = '' }) {
  // Close on Escape key
  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Escape' && open) onClose();
    },
    [open, onClose]
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Prevent body scroll while modal is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open) return null;

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  const boxClass = ['modal-box', size === 'lg' ? 'modal-box--lg' : '']
    .filter(Boolean)
    .join(' ');

  return ReactDOM.createPortal(
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={handleOverlayClick}>
      <div className={boxClass}>
        {/* Header */}
        <div className="modal-header">
          <h3 className="modal-title" id="modal-title">{title}</h3>
          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Fermer"
            type="button"
          >
            &#x2715;
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">{children}</div>

        {/* Footer — rendered only when provided */}
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export default Modal;

'use client';

import { useEffect } from 'react';

export default function Snackbar({ message, onClose, duration = 4000 }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => {
      if (onClose) onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '24px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 50,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '12px',
        borderRadius: '12px',
        backgroundColor: '#161d1d',
        color: '#f4fbf9',
        padding: '12px 16px',
        boxShadow: '0 6px 20px rgba(0, 32, 32, 0.22)',
        fontSize: '14px',
        lineHeight: '20px',
        fontWeight: 500,
      }}
    >
      <span>{message}</span>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          style={{
            border: 0,
            background: 'transparent',
            color: '#9cf1f0',
            fontWeight: 600,
            cursor: 'pointer',
            fontSize: '13px',
          }}
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}

'use client';

import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import styles from './ShortcutsModal.module.css';

const SHORTCUT_GROUPS = [
  {
    title: 'Global Navigation',
    items: [
      { label: 'Go to Booking', keys: ['Alt', '1'] },
      { label: 'Go to Queue Board', keys: ['Alt', '2'] },
      { label: 'Go to Patients Directory', keys: ['Alt', '3'] },
      { label: 'Go to AI Assistant', keys: ['Alt', '4'] },
      { label: 'Go to Pharmacy Billing & Rx', keys: ['Alt', '5'] },
      { label: 'Go to Staff Login / Session', keys: ['Alt', 'L'] },
      { label: 'Toggle Shortcuts Help', keys: ['?'] },
    ],
  },
  {
    title: 'Booking (/booking)',
    items: [
      { label: 'Focus Mobile Number Search', keys: ['Ctrl', 'K'] },
      { label: 'Add Family Member (after OTP)', keys: ['Alt', 'A'] },
      { label: 'Confirm Booking & Issue Token', keys: ['Ctrl', 'Enter'] },
      { label: 'Close Pane / Dropdown', keys: ['Esc'] },
    ],
  },
  {
    title: 'Queue & Patients (/queue, /patients)',
    items: [
      { label: 'Switch Filter Tabs (1–4)', keys: ['1', '–', '4'] },
      { label: 'Focus Patients Search', keys: ['Ctrl', 'K'] },
      { label: 'Close Billing Side Sheet', keys: ['Esc'] },
    ],
  },
];

export default function ShortcutsModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.dialog}>
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            <span className={styles.iconBox} aria-hidden="true">
              <Keyboard size={20} />
            </span>
            <div>
              <h2 id="shortcuts-title" className={styles.title}>
                Keyboard Shortcuts
              </h2>
              <p className={styles.subtitle}>
                Fast clinic desk navigation &amp; actions
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className={styles.closeBtn}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.sectionList}>
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className={styles.group}>
              <h3 className={styles.groupTitle}>{group.title}</h3>
              {group.items.map((item) => (
                <div key={item.label} className={styles.row}>
                  <span>{item.label}</span>
                  <span className={styles.keys}>
                    {item.keys.map((k, idx) =>
                      k === '–' ? (
                        <span key={idx} style={{ fontSize: '12px', color: '#6f7979' }}>
                          –
                        </span>
                      ) : (
                        <kbd key={idx} className={styles.kbd}>
                          {k}
                        </kbd>
                      )
                    )}
                  </span>
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { loginStaff } from '@/lib/api';
import styles from './login.module.css';

const ROLE_CHIPS = [
  { label: 'Admin', icon: 'admin_panel_settings' },
  { label: 'Doctor', icon: 'stethoscope' },
  { label: 'Receptionist', icon: 'support_agent' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Invalid staff email or password. Please verify your shift credentials.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await loginStaff({ email: trimmedEmail, password });
      const role = data?.staff?.role;

      if (role === 'DOCTOR') {
        router.push('/queue');
      } else {
        router.push('/booking');
      }
      router.refresh();
    } catch (err) {
      setError(
        err.message ||
          'Invalid staff email or password. Please verify your shift credentials.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      {/* 1. LEFT PANE (5 of 11 cols): Clinical Brand & Info Surface */}
      <aside
        aria-label="Clinic portal overview"
        className={styles.brandPane}
      >
        <header className={styles.brandHeader}>
          <div className={styles.brandMark}>
            <span
              className={`${styles.icon} ${styles.brandMarkIcon}`}
              aria-hidden="true"
            >
              dentistry
            </span>
          </div>
          <div>
            <p className={styles.brandTitle}>CarePlus Clinic Desk</p>
            <p className={styles.brandSubtitle}>
              Internal Reception &amp; Clinical Portal
            </p>
          </div>
        </header>

        <div className={styles.infoStack}>
          <article className={styles.infoCard}>
            <div className={styles.infoIconPrimary}>
              <span
                className={`${styles.icon} ${styles.infoIcon}`}
                aria-hidden="true"
              >
                badge
              </span>
            </div>
            <div className={styles.infoContent}>
              <h2 className={styles.infoTitle}>Role-Based Access</h2>
              <p className={styles.infoBody}>
                Dedicated workspaces for Reception Desk coordinators, Consulting
                Doctors, and Clinic Admin staff.
              </p>
            </div>
          </article>

          <article className={styles.infoCard}>
            <div className={styles.infoIconSecondary}>
              <span
                className={`${styles.icon} ${styles.infoIcon}`}
                aria-hidden="true"
              >
                sync
              </span>
            </div>
            <div className={styles.infoContent}>
              <h2 className={styles.infoTitle}>
                Live Queue &amp; Family Records
              </h2>
              <p className={styles.infoBody}>
                Synced reception tokens, OTP-verified family profiles, and
                instant billing.
              </p>
            </div>
          </article>
        </div>

        <div className={styles.brandSpacer} aria-hidden="true" />
      </aside>

      {/* 2. RIGHT PANE (6 of 11 cols): Centered M3 Login Card */}
      <main className={styles.mainPane}>
        <section
          aria-labelledby="login-heading"
          className={styles.loginCard}
        >
          <header className={styles.cardHeader}>
            <h1 id="login-heading" className={styles.cardTitle}>
              Staff Sign In
            </h1>
            <p className={styles.cardSubtitle}>
              Enter your clinic staff credentials to start your shift.
            </p>

            <div
              className={styles.roleChips}
              aria-label="Supported staff roles"
            >
              {ROLE_CHIPS.map((chip) => (
                <span key={chip.label} className={styles.roleChip}>
                  <span
                    className={`${styles.icon} ${styles.roleChipIcon}`}
                    aria-hidden="true"
                  >
                    {chip.icon}
                  </span>
                  <span>{chip.label}</span>
                </span>
              ))}
            </div>
          </header>

          <form
            id="staff-login-form"
            className={styles.form}
            onSubmit={handleSubmit}
            noValidate
          >
            {/* Staff Email ID */}
            <div className={styles.fieldWrapper}>
              <label htmlFor="staff-email" className={styles.floatingLabel}>
                Staff Email ID
              </label>
              <div className={styles.inputBox}>
                <span
                  className={`${styles.icon} ${styles.inputIcon}`}
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  id="staff-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@careplus.in"
                  autoComplete="username"
                  className={styles.input}
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className={styles.fieldWrapper}>
              <label htmlFor="staff-password" className={styles.floatingLabel}>
                Password
              </label>
              <div className={styles.inputBox}>
                <span
                  className={`${styles.icon} ${styles.inputIcon}`}
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className={styles.input}
                  required
                />
                <button
                  id="toggle-pw-btn"
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  aria-pressed={showPassword}
                  className={styles.togglePwBtn}
                >
                  <span
                    className={`${styles.icon} ${styles.togglePwIcon}`}
                    aria-hidden="true"
                  >
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Error Alert Slot */}
            {error ? (
              <div
                id="login-error-banner"
                role="alert"
                className={styles.errorBanner}
              >
                <span
                  className={`${styles.icon} ${styles.errorIcon}`}
                  aria-hidden="true"
                >
                  error
                </span>
                <span className={styles.errorText}>{error}</span>
              </div>
            ) : null}

            {/* Primary Action */}
            <div className={styles.submitWrapper}>
              <button
                type="submit"
                disabled={isSubmitting}
                className={styles.submitBtn}
              >
                <span>
                  {isSubmitting ? 'Signing In...' : 'Sign In to Workspace'}
                </span>
                <span
                  className={`${styles.icon} ${styles.submitIcon}`}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </button>
            </div>
          </form>

          <footer className={styles.cardFooter}>
            <p className={styles.footerNote}>
              Forgot password or locked out? Contact your Clinic Admin (STF-01)
              to reset access.
            </p>
          </footer>
        </section>
      </main>
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Headset,
  HeartPulse,
  IdCard,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { getMe, loginStaff } from '@/lib/api';
import styles from './login.module.css';

const ROLE_CHIPS = [
  { label: 'Admin', Icon: ShieldCheck },
  { label: 'Doctor', Icon: Stethoscope },
  { label: 'Receptionist', Icon: Headset },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getMe();
        const staff = res?.staff;
        if (!cancelled && staff) {
          setSuccessMsg(
            `Logged in as ${staff.name} (${staff.role}).`
          );
        }
      } catch {
        // User is not authenticated yet
      }
    })();

    return () => {
      cancelled = true;
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError(
        'Invalid staff email or password. Please verify your shift credentials.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await loginStaff({ email: trimmedEmail, password });
      const staff = data?.staff;
      const role = staff?.role;

      setSuccessMsg(
        `Login successful! Authenticated as ${staff?.name || 'Staff'} (${role || 'STAFF'}). Redirecting...`
      );

      redirectTimerRef.current = setTimeout(() => {
        if (role === 'DOCTOR') {
          router.push('/queue');
        } else {
          router.push('/booking');
        }
        router.refresh();
      }, 1000);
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
      <aside aria-label="Clinic portal overview" className={styles.brandPane}>
        <header className={styles.brandHeader}>
          <div className={styles.brandMark}>
            <HeartPulse size={24} aria-hidden="true" />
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
              <IdCard size={20} aria-hidden="true" />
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
              <RefreshCw size={20} aria-hidden="true" />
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
        <section aria-labelledby="login-heading" className={styles.loginCard}>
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
              {ROLE_CHIPS.map(({ label, Icon }) => (
                <span key={label} className={styles.roleChip}>
                  <Icon
                    size={14}
                    className={styles.roleChipIcon}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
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
                <Mail
                  size={20}
                  className={styles.inputIcon}
                  aria-hidden="true"
                />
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
                <Lock
                  size={20}
                  className={styles.inputIcon}
                  aria-hidden="true"
                />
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
                  {showPassword ? (
                    <EyeOff size={20} aria-hidden="true" />
                  ) : (
                    <Eye size={20} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Success Status Slot */}
            {successMsg ? (
              <div
                id="login-success-banner"
                role="status"
                aria-live="polite"
                className={styles.successBanner}
              >
                <CheckCircle2
                  size={18}
                  className={styles.successIcon}
                  aria-hidden="true"
                />
                <span className={styles.successText}>{successMsg}</span>
              </div>
            ) : null}

            {/* Error Alert Slot */}
            {error ? (
              <div
                id="login-error-banner"
                role="alert"
                className={styles.errorBanner}
              >
                <AlertCircle
                  size={18}
                  className={styles.errorIcon}
                  aria-hidden="true"
                />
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
                <ArrowRight size={18} aria-hidden="true" />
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

'use client';

import { useEffect, useState } from 'react';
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
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { getMe, loginStaff, logoutStaff } from '@/lib/api';
import M3LoadingView from '@/components/M3LoadingView';
import styles from './login.module.css';

const ROLE_CHIPS = [
  { label: 'Admin', Icon: ShieldCheck },
  { label: 'Doctor', Icon: Stethoscope },
  { label: 'Receptionist', Icon: Headset },
];

export default function LoginPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticatedStaff, setAuthenticatedStaff] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getMe();
        if (!cancelled && res?.staff) {
          setAuthenticatedStaff(res.staff);
        }
      } catch {
        // Not signed in
      } finally {
        if (!cancelled) {
          setCheckingSession(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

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
      if (data?.staff) {
        setAuthenticatedStaff(data.staff);
        setPassword('');
      }
    } catch (err) {
      setError(
        err.message ||
          'Invalid staff email or password. Please verify your shift credentials.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoToWorkspace = () => {
    const role = authenticatedStaff?.role;
    if (role === 'DOCTOR') {
      router.push('/queue');
    } else {
      router.push('/booking');
    }
    router.refresh();
  };

  const handleLogout = async () => {
    setError('');
    setIsLoggingOut(true);
    try {
      await logoutStaff();
      setAuthenticatedStaff(null);
      setEmail('');
      setPassword('');
      router.refresh();
    } catch (err) {
      setError(err.message || 'Failed to log out. Please try again.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (checkingSession) {
    return <M3LoadingView message="Checking your session..." />;
  }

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

      {/* 2. RIGHT PANE (6 of 11 cols): Either Dedicated Authenticated View OR Sign In Form */}
      <main className={styles.mainPane}>
        {authenticatedStaff ? (
          <section
            aria-labelledby="authenticated-heading"
            className={styles.authCard}
            role="status"
            aria-live="polite"
          >
            <div className={styles.authIconCircle} aria-hidden="true">
              <CheckCircle2 size={36} strokeWidth={2} />
            </div>

            <div className={styles.authHeadingGroup}>
              <h1 id="authenticated-heading" className={styles.cardTitle}>
                You&apos;re Logged In
              </h1>
              <p className={styles.cardSubtitle}>
                Your account is authenticated and authorized to access the
                CarePlus Clinic Desk.
              </p>
            </div>

            <div className={styles.authProfileBox}>
              <div className={styles.authProfileRow}>
                <span className={styles.authProfileLabel}>Staff Name</span>
                <span className={styles.authProfileValue}>
                  {authenticatedStaff.name}
                </span>
              </div>
              {authenticatedStaff.email ? (
                <div className={styles.authProfileRow}>
                  <span className={styles.authProfileLabel}>Email</span>
                  <span className={styles.authProfileValue}>
                    {authenticatedStaff.email}
                  </span>
                </div>
              ) : null}
              <div className={styles.authProfileRow}>
                <span className={styles.authProfileLabel}>Role</span>
                <span className={styles.authRolePill}>
                  {authenticatedStaff.role}
                </span>
              </div>
            </div>

            {error ? (
              <div
                id="login-error-banner"
                role="alert"
                className={styles.errorBanner}
                style={{ width: '100%' }}
              >
                <AlertCircle
                  size={18}
                  className={styles.errorIcon}
                  aria-hidden="true"
                />
                <span className={styles.errorText}>{error}</span>
              </div>
            ) : null}

            <div className={styles.authActions}>
              <button
                type="button"
                onClick={handleGoToWorkspace}
                className={styles.submitBtn}
              >
                <span>Go to Workspace</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className={styles.logoutBtn}
              >
                <LogOut size={18} aria-hidden="true" />
                <span>{isLoggingOut ? 'Logging Out...' : 'Log Out'}</span>
              </button>
            </div>
          </section>
        ) : (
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
                <label
                  htmlFor="staff-password"
                  className={styles.floatingLabel}
                >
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
                Forgot password or locked out? Contact your Clinic Admin
                (STF-01) to reset access.
              </p>
            </footer>
          </section>
        )}
      </main>
    </div>
  );
}

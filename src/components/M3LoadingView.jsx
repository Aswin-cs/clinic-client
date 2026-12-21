import { HeartPulse } from 'lucide-react';
import styles from '@/app/loading.module.css';

export default function M3LoadingView({
  compact = false,
  message = 'Preparing your workspace...',
}) {
  return (
    <div
      className={compact ? styles.deskPage : styles.page}
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className={styles.card}>
        <div className={styles.spinnerWrap}>
          <svg
            className={styles.circularSvg}
            viewBox="0 0 64 64"
            aria-hidden="true"
          >
            <circle className={styles.trackCircle} cx="32" cy="32" r="26" />
            <circle
              className={styles.indicatorCircle}
              cx="32"
              cy="32"
              r="26"
            />
          </svg>
          <div className={styles.centerBadge} aria-hidden="true">
            <HeartPulse size={20} strokeWidth={2.25} />
          </div>
        </div>

        <div className={styles.textGroup}>
          <h2 className={styles.title}>CarePlus Clinic Desk</h2>
          <p className={styles.subtitle}>{message}</p>
        </div>

        <div className={styles.linearTrack} aria-hidden="true">
          <div className={styles.linearBarPrimary} />
          <div className={styles.linearBarSecondary} />
        </div>
      </div>
    </div>
  );
}

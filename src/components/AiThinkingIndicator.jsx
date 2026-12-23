'use client';

import { useEffect, useState } from 'react';
import styles from './AiThinkingIndicator.module.css';

const SCOPED_STAGES = [
  'Scoping attached patient records…',
  'Reading appointments, bills & doctors…',
  'Drafting read-only summary…',
];

const GENERAL_STAGES = [
  'Preparing your request…',
  'Checking fallback Gemini model…',
  'Drafting response…',
];

export default function AiThinkingIndicator({
  hasScope = false,
  patientCount = 0,
}) {
  const stages = hasScope ? SCOPED_STAGES : GENERAL_STAGES;
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % stages.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [stages.length]);

  const hintText = hasScope
    ? `Read-only scope • ${patientCount} patient${
        patientCount === 1 ? '' : 's'
      } attached`
    : 'Read-only mode • No database records attached';

  return (
    <div
      className={styles.card}
      role="status"
      aria-live="polite"
      aria-label={stages[stageIdx]}
    >
      <div className={styles.headerRow}>
        <div className={styles.orbitalWrap} aria-hidden="true">
          <svg
            className={styles.orbitalSvg}
            viewBox="0 0 28 28"
            fill="none"
          >
            <circle
              className={styles.orbitalTrack}
              cx="14"
              cy="14"
              r="11"
              strokeWidth="2.5"
            />
            <circle
              className={styles.orbitalArc}
              cx="14"
              cy="14"
              r="11"
              strokeWidth="2.5"
            />
          </svg>
          <span className={styles.orbitalCore} />
        </div>

        <div className={styles.statusTextWrap}>
          <span key={stageIdx} className={styles.statusStage}>
            {stages[stageIdx]}
          </span>
          <span className={styles.statusHint}>{hintText}</span>
        </div>
      </div>

      <div className={styles.skeletonGroup} aria-hidden="true">
        <div className={`${styles.skeletonLine} ${styles.lineFull}`} />
        <div className={`${styles.skeletonLine} ${styles.lineMid}`} />
        <div className={`${styles.skeletonLine} ${styles.lineShort}`} />
      </div>

      <div className={styles.progressTrack} aria-hidden="true">
        <div className={styles.progressBar} />
      </div>
    </div>
  );
}

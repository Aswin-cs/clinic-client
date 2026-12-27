'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './HoldButton.module.css';

export default function HoldButton({
  onComplete,
  duration = 2000,
  disabled = false,
  loading = false,
  compact = false,
  icon = null,
  label = 'Hold to Save',
  holdingLabel = 'Keep holding…',
  loadingLabel = 'Saving…',
}) {
  const [holding, setHolding] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [remainingMs, setRemainingMs] = useState(duration);

  const timerRef = useRef(null);
  const rafRef = useRef(null);
  const startTimeRef = useRef(0);
  const completedRef = useRef(false);

  const clearTimers = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const stopHold = () => {
    clearTimers();
    setHolding(false);
    setRemainingMs(duration);
  };

  const startHold = () => {
    if (disabled || loading || holding) return;
    clearTimers();
    completedRef.current = false;
    setCompleted(false);
    setHolding(true);
    startTimeRef.current = performance.now();
    setRemainingMs(duration);

    const tick = () => {
      const elapsed = performance.now() - startTimeRef.current;
      const left = Math.max(0, duration - elapsed);
      setRemainingMs(left);
      if (left > 0) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);

    timerRef.current = setTimeout(() => {
      clearTimers();
      completedRef.current = true;
      setHolding(false);
      setCompleted(true);
      setRemainingMs(duration);
      setTimeout(() => setCompleted(false), 380);
      if (onComplete) onComplete();
    }, duration);
  };

  const handleKeyDown = (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      startHold();
    }
  };

  const handleKeyUp = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!completedRef.current) stopHold();
    }
  };

  const fillTransition = holding
    ? `transform ${duration}ms linear`
    : 'transform 180ms cubic-bezier(0.2, 0, 0, 1)';

  const badgeText = holding
    ? `${(remainingMs / 1000).toFixed(1)}s`
    : `${Math.round(duration / 1000)}s`;

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onPointerDown={(e) => {
        if (e.button === 0 || e.pointerType !== 'mouse') {
          startHold();
        }
      }}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={stopHold}
      aria-label={`${label} (press and hold for ${Math.round(
        duration / 1000
      )} seconds)`}
      className={`${styles.holdBtn} ${
        compact ? styles.holdBtnCompact : ''
      } ${holding ? styles.holdBtnHolding : ''} ${
        completed ? styles.holdBtnComplete : ''
      }`}
    >
      <span
        className={styles.fillBar}
        style={{
          transform: holding ? 'scaleX(1)' : 'scaleX(0)',
          transition: fillTransition,
        }}
        aria-hidden="true"
      />
      <span className={styles.edgeTrack} aria-hidden="true">
        <span
          className={styles.edgeProgress}
          style={{
            display: 'block',
            transform: holding ? 'scaleX(1)' : 'scaleX(0)',
            transition: fillTransition,
          }}
        />
      </span>

      <span className={styles.content}>
        {icon}
        <span>
          {loading ? loadingLabel : holding ? holdingLabel : label}
        </span>
        {!loading && (
          <span className={styles.durationHint}>{badgeText}</span>
        )}
      </span>
    </button>
  );
}

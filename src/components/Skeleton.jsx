import styles from './Skeleton.module.css';

export function Skeleton({
  width = '100%',
  height = 14,
  variant = 'rect',
  className = '',
  style,
}) {
  const variantClass =
    variant === 'circle'
      ? styles.circle
      : variant === 'pill'
        ? styles.pill
        : '';

  return (
    <span
      aria-hidden="true"
      className={`${styles.skeleton} ${variantClass} ${className}`.trim()}
      style={{ width, height, ...style }}
    />
  );
}

export function QueueItemSkeleton({ count = 4 }) {
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
      role="status"
      aria-label="Loading queue"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className={styles.queueRow}>
          <div className={styles.rowLeft}>
            <Skeleton variant="circle" width={40} height={40} />
            <div className={styles.colText}>
              <Skeleton width="52%" height={14} />
              <Skeleton width="76%" height={12} />
            </div>
          </div>
          <Skeleton variant="pill" width={78} height={24} />
        </div>
      ))}
    </div>
  );
}

export function FamilyCardSkeleton({ count = 2 }) {
  return Array.from({ length: count }).map((_, idx) => (
    <div key={idx} className={styles.card} aria-hidden="true">
      <div className={styles.rowBetween}>
        <div className={styles.colText}>
          <Skeleton width="55%" height={16} />
          <Skeleton width="75%" height={12} />
        </div>
        <Skeleton variant="circle" width={20} height={20} />
      </div>
      <Skeleton variant="pill" width={112} height={22} />
    </div>
  ));
}

export function HistoryStripSkeleton() {
  return (
    <div className={styles.pillRow} role="status" aria-label="Loading history">
      <Skeleton variant="pill" width={132} height={26} />
      <Skeleton variant="pill" width={108} height={26} />
      <Skeleton variant="pill" width={120} height={26} style={{ marginLeft: 'auto' }} />
    </div>
  );
}

export function PatientCardSkeleton({ count = 6 }) {
  return Array.from({ length: count }).map((_, idx) => (
    <div key={idx} className={styles.card} style={{ padding: '20px', gap: '14px' }} aria-hidden="true">
      <div className={styles.rowLeft}>
        <Skeleton variant="circle" width={44} height={44} />
        <div className={styles.colText}>
          <Skeleton width="62%" height={16} />
          <Skeleton width="80%" height={12} />
        </div>
      </div>
      <div className={styles.pillRow}>
        <Skeleton variant="pill" width={118} height={24} />
        <Skeleton variant="pill" width={92} height={24} />
      </div>
      <div style={{ paddingTop: '10px', borderTop: '1px solid rgba(190,201,200,0.4)' }}>
        <Skeleton width="60%" height={14} />
      </div>
    </div>
  ));
}

export function QueueTableRowSkeleton({ count = 5 }) {
  return Array.from({ length: count }).map((_, idx) => (
    <tr
      key={idx}
      style={{ borderBottom: '1px solid rgba(190, 201, 200, 0.4)' }}
      aria-hidden="true"
    >
      <td style={{ padding: '12px 20px' }}>
        <Skeleton variant="circle" width={44} height={44} />
      </td>
      <td style={{ padding: '12px 20px' }}>
        <div className={styles.colText}>
          <Skeleton width={120} height={14} />
          <Skeleton width={88} height={12} />
        </div>
      </td>
      <td style={{ padding: '12px 20px' }}>
        <Skeleton width={56} height={14} />
      </td>
      <td style={{ padding: '12px 20px' }}>
        <Skeleton width={150} height={14} />
      </td>
      <td style={{ padding: '12px 20px' }}>
        <Skeleton width={92} height={14} />
      </td>
      <td style={{ padding: '12px 20px' }}>
        <Skeleton variant="pill" width={90} height={24} />
      </td>
      <td style={{ padding: '12px 20px', textAlign: 'right' }}>
        <div style={{ display: 'inline-flex', gap: '8px' }}>
          <Skeleton variant="pill" width={96} height={28} />
          <Skeleton variant="pill" width={92} height={28} />
        </div>
      </td>
    </tr>
  ));
}

'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import NavRail from '@/components/NavRail';
import styles from './desk.module.css';

const PAGE_LABELS = [
  { prefix: '/booking', label: 'Reception Desk Booking' },
  { prefix: '/queue', label: "Today's Queue Board" },
  { prefix: '/patients', label: 'Patient Clinical History & Billing' },
  { prefix: '/staff', label: 'Staff Directory' },
];

export default function DeskLayout({ children }) {
  const pathname = usePathname();

  const sectionTitle = useMemo(() => {
    const match = PAGE_LABELS.find((item) => pathname.startsWith(item.prefix));
    return match ? match.label : 'Reception Desk';
  }, [pathname]);

  const todayFormatted = useMemo(() => {
    return new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());
  }, []);

  return (
    <div className={styles.shell}>
      <NavRail />

      <div className={styles.mainColumn}>
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <h1 className={styles.clinicName}>
              Arogya Dental &amp; Medical Clinic
            </h1>
            <span className={styles.divider} aria-hidden="true" />
            <span className={styles.pageTitle}>{sectionTitle}</span>
          </div>

          <div className={styles.topBarRight}>
            <div className={styles.dateChip}>
              <span
                className={`${styles.icon} ${styles.dateChipIcon}`}
                aria-hidden="true"
              >
                calendar_today
              </span>
              <span>{todayFormatted}</span>
            </div>

            <div className={styles.deskChip}>
              <span
                className={`${styles.icon} ${styles.deskChipIcon}`}
                aria-hidden="true"
              >
                support_agent
              </span>
              <span>Desk 01</span>
            </div>
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}

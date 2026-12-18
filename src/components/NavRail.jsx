'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from '@/app/(desk)/desk.module.css';

const NAV_ITEMS = [
  { href: '/booking', label: 'Booking', icon: 'event_available' },
  { href: '/queue', label: 'Queue', icon: 'format_list_numbered' },
  { href: '/patients', label: 'Patients', icon: 'clinical_notes' },
];

export default function NavRail() {
  const pathname = usePathname();

  return (
    <aside aria-label="Primary navigation" className={styles.navRail}>
      <div className={styles.railLogo} title="Arogya Clinical Desk">
        <span
          className={`${styles.icon} ${styles.railLogoIcon}`}
          aria-hidden="true"
        >
          local_hospital
        </span>
      </div>

      <nav className={styles.railNav}>
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={styles.railItem}
            >
              <span
                className={`${styles.railPill} ${
                  isActive ? styles.railPillActive : styles.railPillIdle
                }`}
              >
                <span
                  className={`${styles.icon} ${styles.railItemIcon} ${
                    isActive ? styles.iconFilled : ''
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
              </span>
              <span
                className={`${styles.railLabel} ${
                  isActive ? styles.railLabelActive : styles.railLabelIdle
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarCheck,
  ClipboardList,
  Hospital,
  ListOrdered,
  MessageSquareText,
  ReceiptIndianRupee,
} from 'lucide-react';
import styles from '@/app/(desk)/desk.module.css';

const NAV_ITEMS = [
  { href: '/booking', label: 'Booking', Icon: CalendarCheck },
  { href: '/queue', label: 'Queue', Icon: ListOrdered },
  { href: '/patients', label: 'Patients', Icon: ClipboardList },
  { href: '/billing', label: 'Billing', Icon: ReceiptIndianRupee },
  { href: '/assistant', label: 'Assistant', Icon: MessageSquareText },
];

export default function NavRail() {
  const pathname = usePathname();

  return (
    <aside aria-label="Primary navigation" className={styles.navRail}>
      <div className={styles.railLogo} title="Arogya Clinical Desk">
        <Hospital size={24} strokeWidth={2} aria-hidden="true" />
      </div>

      <nav className={styles.railNav}>
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={styles.railItem}
            >
              <span
                className={`${styles.railPill} ${
                  isActive ? styles.railPillActive : styles.railPillIdle
                }`}
              >
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2.25 : 1.75}
                  aria-hidden="true"
                />
              </span>
              <span
                className={`${styles.railLabel} ${
                  isActive ? styles.railLabelActive : styles.railLabelIdle
                }`}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

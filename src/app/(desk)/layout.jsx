'use client';

import {
  Suspense,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Calendar, Headset, Keyboard } from 'lucide-react';
import { getMe } from '@/lib/api';
import NavRail from '@/components/NavRail';
import ShortcutsModal from '@/components/ShortcutsModal';
import styles from './desk.module.css';

const PAGE_LABELS = [
  { prefix: '/booking', label: 'Reception Desk Booking' },
  { prefix: '/queue', label: "Today's Queue Board" },
  { prefix: '/patients', label: 'Patient Clinical History & Billing' },
  { prefix: '/billing', label: 'Pharmacy Billing & Prescriptions' },
  { prefix: '/bill/', label: 'Pharmacy Bill & e-Rx' },
  { prefix: '/assistant', label: 'Clinic AI Assistant (Read-Only)' },
  { prefix: '/staff', label: 'Staff Directory' },
];

const emptySubscribe = () => () => {};
const getTodayLabel = () =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

function SectionTitle() {
  const pathname = usePathname();
  const sectionTitle = useMemo(() => {
    const match = PAGE_LABELS.find((item) => pathname.startsWith(item.prefix));
    return match ? match.label : 'Reception Desk';
  }, [pathname]);

  return <span className={styles.pageTitle}>{sectionTitle}</span>;
}

export default function DeskLayout({ children }) {
  const router = useRouter();
  const [staffLabel, setStaffLabel] = useState('Desk 01');
  const [showShortcuts, setShowShortcuts] = useState(false);

  useEffect(() => {
    const isTypingTarget = (target) => {
      if (!target) return false;
      const tag = target.tagName?.toLowerCase();
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target.isContentEditable
      );
    };

    const handleGlobalKey = (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === '1') {
          e.preventDefault();
          router.push('/booking');
          return;
        }
        if (key === '2') {
          e.preventDefault();
          router.push('/queue');
          return;
        }
        if (key === '3') {
          e.preventDefault();
          router.push('/patients');
          return;
        }
        if (key === '4') {
          e.preventDefault();
          router.push('/assistant');
          return;
        }
        if (key === '5') {
          e.preventDefault();
          router.push('/billing');
          return;
        }
        if (key === 'l') {
          e.preventDefault();
          router.push('/login');
          return;
        }
      }

      if (
        e.key === '?' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isTypingTarget(e.target)
      ) {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getMe();
        if (!cancelled && res?.staff?.name) {
          setStaffLabel(res.staff.name);
        }
      } catch {
        // Keep default Desk 01 label if not logged in yet
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const todayFormatted = useSyncExternalStore(
    emptySubscribe,
    getTodayLabel,
    () => ''
  );

  return (
    <div className={styles.shell}>
      <Suspense fallback={<aside className={styles.navRail} aria-hidden="true" />}>
        <NavRail />
      </Suspense>

      <div className={styles.mainColumn}>
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <h1 className={styles.clinicName}>
              Arogya Dental &amp; Medical Clinic
            </h1>
            <span className={styles.divider} aria-hidden="true" />
            <Suspense
              fallback={<span className={styles.pageTitle}>Reception Desk</span>}
            >
              <SectionTitle />
            </Suspense>
          </div>

          <div className={styles.topBarRight}>
            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              title="Keyboard shortcuts (?)"
              aria-label="Open keyboard shortcuts"
              className={styles.shortcutBtn}
            >
              <Keyboard size={16} aria-hidden="true" />
              <kbd className={styles.shortcutKbd}>?</kbd>
            </button>

            <div className={styles.dateChip}>
              <Calendar
                size={16}
                className={styles.dateChipIcon}
                aria-hidden="true"
              />
              <span>{todayFormatted}</span>
            </div>

            <div className={styles.deskChip}>
              <Headset
                size={16}
                className={styles.deskChipIcon}
                aria-hidden="true"
              />
              <span>{staffLabel}</span>
            </div>
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>

      <ShortcutsModal
        open={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
    </div>
  );
}

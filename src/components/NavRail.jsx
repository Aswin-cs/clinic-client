'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CalendarCheck,
  ClipboardList,
  Hospital,
  ListOrdered,
  LogIn,
  LogOut,
  MessageSquareText,
  ReceiptIndianRupee,
} from 'lucide-react';
import { getMe, logoutStaff } from '@/lib/api';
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
  const router = useRouter();
  const [authState, setAuthState] = useState({
    checked: false,
    staff: null,
  });
  const [loggingOut, setLoggingOut] = useState(false);

  const isLoginActive = pathname === '/login';

  // Fetch session once on mount rather than on every desk tab navigation
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getMe();
        if (!cancelled) {
          setAuthState({ checked: true, staff: res?.staff || null });
        }
      } catch {
        if (!cancelled) {
          setAuthState({ checked: true, staff: null });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutStaff();
    } catch {
      // Redirect even if session is already expired/cleared
    } finally {
      setAuthState({ checked: true, staff: null });
      setLoggingOut(false);
      router.push('/login');
      router.refresh();
    }
  }

  return (
    <aside aria-label="Primary navigation" className={styles.navRail}>
      <Link href="/" className={styles.railLogo} title="Arogya Clinical Desk">
        <Hospital size={24} strokeWidth={2} aria-hidden="true" />
      </Link>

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

      {authState.checked && (
        <div className={styles.railAuthGroup}>
          {authState.staff ? (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className={`${styles.railItem} ${styles.railAuthBtn}`}
              title={`Log out (${authState.staff.name})`}
            >
              <span className={`${styles.railPill} ${styles.railLogoutPill}`}>
                <LogOut size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className={`${styles.railLabel} ${styles.railLogoutLabel}`}>
                {loggingOut ? 'Exiting…' : 'Logout'}
              </span>
            </button>
          ) : (
            <Link
              href="/login"
              aria-current={isLoginActive ? 'page' : undefined}
              className={styles.railItem}
              title="Sign in"
            >
              <span
                className={`${styles.railPill} ${
                  isLoginActive ? styles.railPillActive : styles.railPillIdle
                }`}
              >
                <LogIn
                  size={20}
                  strokeWidth={isLoginActive ? 2.25 : 1.75}
                  aria-hidden="true"
                />
              </span>
              <span
                className={`${styles.railLabel} ${
                  isLoginActive ? styles.railLabelActive : styles.railLabelIdle
                }`}
              >
                Sign In
              </span>
            </Link>
          )}
        </div>
      )}
    </aside>
  );
}

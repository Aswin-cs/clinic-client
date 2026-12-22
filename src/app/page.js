'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Headset,
  HeartPulse,
  ListOrdered,
  LogIn,
  Printer,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { getMe } from '@/lib/api';
import styles from './page.module.css';

const PORTAL_PAGES = [
  {
    href: '/login',
    route: '/login',
    title: 'Staff Sign In',
    description:
      'Authenticate your shift session with role-based access control and instant session status awareness.',
    features: [
      'JWT httpOnly cookie authentication',
      'Dedicated signed-in status view & logout',
      'Routes Doctors to Queue, Desk to Booking',
    ],
    cta: 'Open Sign In',
    Icon: LogIn,
    iconClass: styles.iconTeal,
  },
  {
    href: '/booking',
    route: '/booking',
    title: 'Reception Desk Booking',
    description:
      'Look up families by phone as you type, verify OTP, add up to 4 family profiles, and issue daily queue tokens.',
    features: [
      'Google-style paginated phone search (4–10 digits)',
      'New Family Profile M3 supporting pane',
      'Custom animated doctor selector & live queue',
    ],
    cta: 'Open Booking',
    Icon: CalendarCheck,
    iconClass: styles.iconSecondary,
  },
  {
    href: '/queue',
    route: '/queue',
    title: "Today's Queue Board",
    description:
      'Track every patient token in real time, transition consultations, and settle itemized INR (₹) bills.',
    features: [
      'Status filter chips (All / Waiting / Consult / Done)',
      'One-click Start Consult & Mark Completed',
      'Settle Bill M3 side sheet with live receipt preview',
    ],
    cta: 'Open Queue Board',
    Icon: ListOrdered,
    iconClass: styles.iconBlue,
  },
  {
    href: '/patients',
    route: '/patients',
    title: 'Patients & Clinical History',
    description:
      'Search all registered patients by name, UHID, or mobile number to inspect visit timelines and billing ledgers.',
    features: [
      'Hero profile banner with medical alert chips',
      'KPI strip & vertical visit timeline (/patients/[id])',
      'Direct links to printable invoices & PDF export',
    ],
    cta: 'Open Patients',
    Icon: ClipboardList,
    iconClass: styles.iconGreen,
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Start Shift',
    text: 'Sign in on /login to unlock protected booking, billing, and visit endpoints.',
    href: '/login',
  },
  {
    num: '02',
    title: 'Verify & Book',
    text: 'Type 4–10 digits on /booking, pick or OTP-add a family member, and issue a token.',
    href: '/booking',
  },
  {
    num: '03',
    title: 'Consult & Settle',
    text: 'Advance patient status on /queue and record charges inside the Settle Bill side sheet.',
    href: '/queue',
  },
  {
    num: '04',
    title: 'History & PDF',
    text: 'Open /patients/[id] for full records or export A4 PDF receipts from /print/[id].',
    href: '/patients',
  },
];

const ROLE_GUIDE = [
  {
    role: 'Clinic Admin',
    desc: 'Full access to booking, queue, billing, patient records, and staff account management.',
    Icon: ShieldCheck,
  },
  {
    role: 'Consulting Doctor',
    desc: 'Directed to /queue after sign-in to progress consultations and review patient history.',
    Icon: Stethoscope,
  },
  {
    role: 'Receptionist',
    desc: 'Directed to /booking for fast walk-in registration, OTP verification, and INR billing.',
    Icon: Headset,
  },
];

export default function Home() {
  const [staff, setStaff] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getMe();
        if (!cancelled && res?.staff) {
          setStaff(res.staff);
        }
      } catch {
        // Signed out
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const workspaceHref = staff?.role === 'DOCTOR' ? '/queue' : '/booking';

  return (
    <div className={styles.page}>
      <div className={styles.ambientGlowTop} aria-hidden="true" />
      <div className={styles.ambientGlowBottom} aria-hidden="true" />

      {/* Sticky Frosted M3 Top Bar */}
      <header className={styles.topBar}>
        <div className={styles.topBarInner}>
          <Link href="/" className={styles.brandGroup}>
            <span className={styles.brandMark} aria-hidden="true">
              <HeartPulse size={22} strokeWidth={2.2} />
            </span>
            <span>
              <span className={styles.brandTitle} style={{ display: 'block' }}>
                CarePlus Clinic Desk
              </span>
              <span className={styles.brandSub} style={{ display: 'block' }}>
                Portal Guide &amp; Navigation Hub
              </span>
            </span>
          </Link>

          <nav className={styles.topActions} aria-label="Quick navigation">
            {staff ? (
              <Link href="/login" className={styles.sessionPill}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>
                  {staff.name} ({staff.role})
                </span>
              </Link>
            ) : (
              <Link href="/login" className={styles.navOutlineBtn}>
                <LogIn size={15} aria-hidden="true" />
                <span>Staff Sign In</span>
              </Link>
            )}
            <Link href={workspaceHref} className={styles.navPrimaryBtn}>
              <span>Open Workspace</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main className={styles.main}>
        {/* Hero Section */}
        <section className={styles.hero} aria-labelledby="hero-heading">
          <span className={styles.heroEyebrow}>
            <Sparkles size={14} aria-hidden="true" />
            <span>Material Design 3 • Internal Clinic Portal</span>
          </span>

          <h1 id="hero-heading" className={styles.heroTitle}>
            Your complete guide to{' '}
            <span className={styles.heroHighlight}>CarePlus Clinic Desk</span>
          </h1>

          <p className={styles.heroSubtitle}>
            Jump straight into any workflow below—from staff authentication and
            OTP-verified family bookings to live queue management, clinical
            history timelines, and downloadable PDF receipts.
          </p>

          <div className={styles.heroActions}>
            <Link href={workspaceHref} className={styles.heroPrimaryBtn}>
              <span>
                {staff?.role === 'DOCTOR'
                  ? "Open Today's Queue"
                  : 'Start Reception Booking'}
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/login" className={styles.heroSecondaryBtn}>
              <LogIn size={18} aria-hidden="true" />
              <span>{staff ? 'Manage Session' : 'Staff Sign In'}</span>
            </Link>
          </div>
        </section>

        {/* Page Directory Cards */}
        <section className={styles.section} aria-labelledby="directory-heading">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Directory</span>
            <h2 id="directory-heading" className={styles.sectionTitle}>
              Explore Portal Pages
            </h2>
            <p className={styles.sectionDesc}>
              Choose a workspace card to navigate directly to that page.
            </p>
          </div>

          <div className={styles.cardsGrid}>
            {PORTAL_PAGES.map(
              ({ href, route, title, description, features, cta, Icon, iconClass }) => (
                <Link key={href} href={href} className={styles.guideCard}>
                  <div className={styles.cardTopRow}>
                    <span
                      className={`${styles.cardIconBox} ${iconClass}`}
                      aria-hidden="true"
                    >
                      <Icon size={24} strokeWidth={2} />
                    </span>
                    <span className={styles.routeBadge}>{route}</span>
                  </div>

                  <div className={styles.cardBody}>
                    <h3 className={styles.cardTitle}>{title}</h3>
                    <p className={styles.cardDesc}>{description}</p>
                    <ul className={styles.featureList}>
                      {features.map((feat) => (
                        <li key={feat} className={styles.featureItem}>
                          <span
                            className={styles.featureDot}
                            aria-hidden="true"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className={styles.cardFooter}>
                    <span>{cta}</span>
                    <ArrowRight
                      size={18}
                      className={styles.cardArrow}
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              )
            )}
          </div>
        </section>

        {/* 4-Step Workflow Guide */}
        <section className={styles.section} aria-labelledby="workflow-heading">
          <div className={styles.workflowCard}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionEyebrow}>Quick-Start Guide</span>
              <h2 id="workflow-heading" className={styles.sectionTitle}>
                How a typical visit flows
              </h2>
              <p className={styles.sectionDesc}>
                Follow these four connected steps from check-in to final PDF
                receipt. Click any step to jump there.
              </p>
            </div>

            <div className={styles.stepsGrid}>
              {WORKFLOW_STEPS.map((step) => (
                <Link key={step.num} href={step.href} className={styles.stepItem}>
                  <div className={styles.stepTop}>
                    <span className={styles.stepNumber}>{step.num}</span>
                    <ArrowRight size={15} color="#006a6a" aria-hidden="true" />
                  </div>
                  <h3 className={styles.stepTitle}>{step.title}</h3>
                  <p className={styles.stepText}>{step.text}</p>
                </Link>
              ))}
            </div>

            <div className={styles.receiptTip}>
              <div className={styles.receiptTipLeft}>
                <span className={styles.receiptTipIcon} aria-hidden="true">
                  <Printer size={18} />
                </span>
                <div>
                  <p className={styles.receiptTipTitle}>
                    Digital Bill Receipts (/print/[id])
                  </p>
                  <p className={styles.receiptTipText}>
                    Open any patient&apos;s printable tax invoice and download
                    it as an A4 PDF directly from the <strong>Print</strong>{' '}
                    button in <strong>Queue → Open Billing</strong> or inside a
                    patient&apos;s <strong>Bills &amp; Dues</strong> tab.
                  </p>
                </div>
              </div>
              <Link href="/queue" className={styles.navOutlineBtn}>
                <span>Go to Queue</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Role Guide */}
        <section className={styles.section} aria-labelledby="roles-heading">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Access Levels</span>
            <h2 id="roles-heading" className={styles.sectionTitle}>
              Supported Staff Roles
            </h2>
          </div>

          <div className={styles.rolesGrid}>
            {ROLE_GUIDE.map(({ role, desc, Icon }) => (
              <article key={role} className={styles.roleCard}>
                <span className={styles.roleIconWrap} aria-hidden="true">
                  <Icon size={20} />
                </span>
                <div>
                  <h3 className={styles.roleTitle}>{role}</h3>
                  <p className={styles.roleDesc}>{desc}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>CarePlus Dental &amp; Medical Clinic • Internal Portal</span>
          <div className={styles.footerLinks}>
            <Link href="/login" className={styles.footerChip}>
              /login
            </Link>
            <Link href="/booking" className={styles.footerChip}>
              /booking
            </Link>
            <Link href="/queue" className={styles.footerChip}>
              /queue
            </Link>
            <Link href="/patients" className={styles.footerChip}>
              /patients
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

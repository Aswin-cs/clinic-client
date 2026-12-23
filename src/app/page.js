'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Headset,
  HeartPulse,
  History,
  ListOrdered,
  LogIn,
  Play,
  Printer,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  getAppointments,
  getDoctors,
  getMe,
  updateAppointment,
} from '@/lib/api';
import styles from './page.module.css';

const LAUNCHPAD_ITEMS = [
  {
    href: '/booking',
    title: 'Walk-In Booking',
    desc: 'OTP phone lookup, family profiles & token issue.',
    cta: 'Open Booking',
    shortcut: 'Alt+1',
    Icon: CalendarCheck,
    iconClass: styles.kpiTeal,
  },
  {
    href: '/queue',
    title: 'Queue & Billing',
    desc: 'Live board, consultations & INR bill settlement.',
    cta: 'Open Queue',
    shortcut: 'Alt+2',
    Icon: ListOrdered,
    iconClass: styles.kpiBlue,
  },
  {
    href: '/patients',
    title: 'Patients Directory',
    desc: 'Family groups, partial dues & full visit history.',
    cta: 'Open Patients',
    shortcut: 'Alt+3',
    Icon: ClipboardList,
    iconClass: styles.kpiGreen,
  },
  {
    href: '/login',
    title: 'Staff Session',
    desc: 'Role-based sign in, status check & logout.',
    cta: 'Manage Access',
    shortcut: 'Alt+L',
    Icon: LogIn,
    iconClass: styles.kpiAmber,
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Start Shift',
    desc: 'Sign in on /login to unlock protected desk APIs.',
    href: '/login',
  },
  {
    num: '02',
    title: 'Verify & Book',
    desc: 'Search phone digits, verify OTP & issue a token.',
    href: '/booking',
  },
  {
    num: '03',
    title: 'Consult & Settle',
    desc: 'Move to In-Consultation and settle itemized bills.',
    href: '/queue',
  },
  {
    num: '04',
    title: 'History & PDF',
    desc: 'Inspect visit logs or export A4 tax invoices.',
    href: '/patients',
  },
];

const ROLE_GUIDE = [
  {
    role: 'Clinic Admin',
    desc: 'Full access to booking, queue, billing, patient records, and staff settings.',
    Icon: ShieldCheck,
  },
  {
    role: 'Consulting Doctor',
    desc: 'Directed to /queue after sign-in to progress consultations and review history.',
    Icon: Stethoscope,
  },
  {
    role: 'Receptionist',
    desc: 'Directed to /booking for fast walk-in registration, OTP checks, and receipts.',
    Icon: Headset,
  },
];

function getInitials(name = '') {
  return name
    .replace(/^Dr\.?\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'DR';
}

function getStatusClass(status) {
  if (status === 'In-Consultation') return styles.statusConsult;
  if (status === 'Completed') return styles.statusDone;
  return styles.statusWaiting;
}

function getTokenClass(status) {
  if (status === 'In-Consultation') return styles.tokenConsult;
  if (status === 'Completed') return styles.tokenDone;
  return styles.tokenWaiting;
}

export default function Home() {
  const [staff, setStaff] = useState(null);
  const [greeting, setGreeting] = useState('Welcome back');
  const [dateLabel, setDateLabel] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [queueFilter, setQueueFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const now = new Date();
      const hour = now.getHours();
      const nextGreeting =
        hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
      const nextDateLabel = new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(now);
      const isoDate = now.toISOString().slice(0, 10);

      try {
        const [meRes, docRes, apptRes] = await Promise.allSettled([
          getMe(),
          getDoctors({ availableToday: true }),
          getAppointments({ date: isoDate }),
        ]);

        if (cancelled) return;

        setGreeting(nextGreeting);
        setDateLabel(nextDateLabel);
        if (meRes.status === 'fulfilled' && meRes.value?.staff) {
          setStaff(meRes.value.staff);
        }
        if (docRes.status === 'fulfilled' && Array.isArray(docRes.value?.doctors)) {
          setDoctors(docRes.value.doctors);
        }
        if (
          apptRes.status === 'fulfilled' &&
          Array.isArray(apptRes.value?.appointments)
        ) {
          setAppointments(apptRes.value.appointments);
        }
      } finally {
        if (!cancelled) {
          setLoadingData(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    let waiting = 0;
    let consulting = 0;
    let completed = 0;
    for (const appt of appointments) {
      if (appt.status === 'Waiting') waiting += 1;
      else if (appt.status === 'In-Consultation') consulting += 1;
      else if (appt.status === 'Completed') completed += 1;
    }
    return {
      total: appointments.length,
      waiting,
      consulting,
      completed,
    };
  }, [appointments]);

  const filteredQueue = useMemo(() => {
    if (queueFilter === 'waiting') {
      return appointments.filter((a) => a.status === 'Waiting');
    }
    if (queueFilter === 'consulting') {
      return appointments.filter((a) => a.status === 'In-Consultation');
    }
    if (queueFilter === 'completed') {
      return appointments.filter((a) => a.status === 'Completed');
    }
    return appointments;
  }, [appointments, queueFilter]);

  async function handleStartConsultation(appointmentId) {
    setUpdatingId(appointmentId);
    try {
      const res = await updateAppointment(appointmentId, {
        status: 'In-Consultation',
      });
      if (res?.appointment) {
        setAppointments((prev) =>
          prev.map((item) =>
            item._id === appointmentId ? { ...item, ...res.appointment } : item
          )
        );
      } else {
        setAppointments((prev) =>
          prev.map((item) =>
            item._id === appointmentId
              ? { ...item, status: 'In-Consultation' }
              : item
          )
        );
      }
    } catch {
      // Errors surface silently here; users can manage full details in /queue
    } finally {
      setUpdatingId(null);
    }
  }

  const workspaceHref = staff?.role === 'DOCTOR' ? '/queue' : '/booking';

  return (
    <div className={styles.page}>
      {/* Sticky Frosted Top Bar */}
      <header className={styles.topBar}>
        <div className={styles.topBarInner}>
          <Link href="/" className={styles.brandGroup}>
            <span className={styles.brandMark} aria-hidden="true">
              <HeartPulse size={20} strokeWidth={2.3} />
            </span>
            <span className={styles.brandMeta}>
              <span className={styles.brandTitle}>CarePlus Clinic Desk</span>
              <span className={styles.brandSub}>Clinic Command Hub</span>
            </span>
          </Link>

          <nav className={styles.centerNav} aria-label="Workspace shortcuts">
            <Link href="/booking" className={styles.centerNavLink}>
              <CalendarCheck size={14} aria-hidden="true" />
              <span>Booking</span>
            </Link>
            <Link href="/queue" className={styles.centerNavLink}>
              <ListOrdered size={14} aria-hidden="true" />
              <span>Queue</span>
            </Link>
            <Link href="/patients" className={styles.centerNavLink}>
              <Users size={14} aria-hidden="true" />
              <span>Patients</span>
            </Link>
          </nav>

          <div className={styles.topActions}>
            {staff ? (
              <Link href="/login" className={styles.sessionPill}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>
                  {staff.name} ({staff.role})
                </span>
              </Link>
            ) : (
              <Link href="/login" className={styles.navOutlineBtn}>
                <LogIn size={14} aria-hidden="true" />
                <span>Sign In</span>
              </Link>
            )}
            <Link href={workspaceHref} className={styles.navPrimaryBtn}>
              <span>Open Workspace</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        {/* Top Command Deck: Hero Banner + 2x2 Live KPIs */}
        <section className={styles.commandDeck} aria-label="Clinic overview">
          <div className={styles.heroBanner}>
            <div className={styles.heroTopRow}>
              <span className={styles.heroBadge}>
                {greeting}
                {staff?.name ? `, ${staff.name.split(' ')[0]}` : ''}
              </span>
              {dateLabel && (
                <span className={styles.dateChip}>
                  <CalendarDays size={13} aria-hidden="true" />
                  <span>{dateLabel}</span>
                </span>
              )}
            </div>

            <div className={styles.heroContent}>
              <h1 className={styles.heroTitle}>
                Streamlined reception, live queue &amp; billing in one hub.
              </h1>
              <p className={styles.heroSubtitle}>
                Register walk-ins with OTP family profiles, start patient
                consultations right from today&apos;s board, and export clean A4
                PDF receipts in seconds.
              </p>
            </div>

            <div className={styles.heroActions}>
              <Link href="/booking" className={styles.heroPrimaryBtn}>
                <CalendarCheck size={17} aria-hidden="true" />
                <span>New Walk-In Booking</span>
              </Link>
              <Link href="/queue" className={styles.heroGlassBtn}>
                <ListOrdered size={17} aria-hidden="true" />
                <span>Today&apos;s Queue</span>
              </Link>
              <Link href="/patients" className={styles.heroGlassBtn}>
                <Users size={17} aria-hidden="true" />
                <span>Patients</span>
              </Link>
            </div>
          </div>

          <div className={styles.kpiGrid} aria-label="Today's queue metrics">
            <Link href="/queue" className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={`${styles.kpiIcon} ${styles.kpiTeal}`}>
                  <Users size={19} aria-hidden="true" />
                </span>
                <span className={styles.kpiTrend}>Today</span>
              </div>
              <div>
                <div className={styles.kpiValue}>
                  {loadingData ? '—' : counts.total}
                </div>
                <div className={styles.kpiLabel}>Total Tokens</div>
              </div>
            </Link>

            <Link href="/queue" className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={`${styles.kpiIcon} ${styles.kpiAmber}`}>
                  <Clock size={19} aria-hidden="true" />
                </span>
                <span className={styles.kpiTrend}>Lobby</span>
              </div>
              <div>
                <div className={styles.kpiValue}>
                  {loadingData ? '—' : counts.waiting}
                </div>
                <div className={styles.kpiLabel}>Waiting</div>
              </div>
            </Link>

            <Link href="/queue" className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={`${styles.kpiIcon} ${styles.kpiBlue}`}>
                  <Activity size={19} aria-hidden="true" />
                </span>
                <span className={styles.kpiTrend}>Active</span>
              </div>
              <div>
                <div className={styles.kpiValue}>
                  {loadingData ? '—' : counts.consulting}
                </div>
                <div className={styles.kpiLabel}>In Consultation</div>
              </div>
            </Link>

            <Link href="/queue" className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={`${styles.kpiIcon} ${styles.kpiGreen}`}>
                  <CheckCircle2 size={19} aria-hidden="true" />
                </span>
                <span className={styles.kpiTrend}>Done</span>
              </div>
              <div>
                <div className={styles.kpiValue}>
                  {loadingData ? '—' : counts.completed}
                </div>
                <div className={styles.kpiLabel}>Completed</div>
              </div>
            </Link>
          </div>
        </section>

        {/* Row 1: Live Patient Queue + Quick Launchpad */}
        <section className={styles.bentoGrid}>
          <div className={styles.bentoCard}>
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderText}>
                <h2 className={styles.cardTitle}>Today&apos;s Live Queue</h2>
                <p className={styles.cardSub}>
                  Click a Waiting row&apos;s button to start consultation directly
                  or open patient history.
                </p>
              </div>
              <Link href="/queue" className={styles.cardLinkBtn}>
                <span>Full Board</span>
                <ExternalLink size={13} aria-hidden="true" />
              </Link>
            </div>

            <div className={styles.filterChips} role="tablist" aria-label="Queue filters">
              {[
                { key: 'all', label: 'All', count: counts.total },
                { key: 'waiting', label: 'Waiting', count: counts.waiting },
                { key: 'consulting', label: 'In Consult', count: counts.consulting },
                { key: 'completed', label: 'Completed', count: counts.completed },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={queueFilter === tab.key}
                  onClick={() => setQueueFilter(tab.key)}
                  className={`${styles.filterChip} ${
                    queueFilter === tab.key ? styles.filterChipActive : ''
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={styles.chipCount}>{tab.count}</span>
                </button>
              ))}
            </div>

            {loadingData ? (
              <div className={styles.queueList}>
                <div className={styles.skeletonRow} />
                <div className={styles.skeletonRow} />
                <div className={styles.skeletonRow} />
              </div>
            ) : filteredQueue.length === 0 ? (
              <div className={styles.emptyState}>
                <span className={styles.emptyIcon} aria-hidden="true">
                  <ListOrdered size={20} />
                </span>
                <p className={styles.emptyTitle}>
                  {staff ? 'No tokens in this view yet' : 'Sign in to view live tokens'}
                </p>
                <p className={styles.emptyText}>
                  {staff
                    ? 'Book a walk-in patient or switch the filter chip to inspect other statuses.'
                    : 'Authenticate on /login to unlock today’s live patient queue and shortcuts.'}
                </p>
                <Link
                  href={staff ? '/booking' : '/login'}
                  className={styles.navPrimaryBtn}
                >
                  <span>{staff ? 'Book Walk-In' : 'Staff Sign In'}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className={styles.queueList}>
                {filteredQueue.map((appt) => {
                  const patientId =
                    appt.patientId?._id ||
                    (typeof appt.patientId === 'string' ? appt.patientId : '');
                  const patientName =
                    appt.patientId?.name || appt.patientName || 'Patient';
                  const doctorName =
                    appt.doctorId?.name || appt.doctorName || 'Consulting Doctor';
                  const reason = appt.reasonForVisit || appt.chiefComplaint || 'General visit';
                  const isWaiting = appt.status === 'Waiting';

                  return (
                    <div key={appt._id} className={styles.queueRow}>
                      <div className={styles.queueRowLeft}>
                        <span
                          className={`${styles.tokenBadge} ${getTokenClass(
                            appt.status
                          )}`}
                        >
                          #{appt.tokenNumber ?? '—'}
                        </span>
                        <div className={styles.patientInfo}>
                          {patientId ? (
                            <Link
                              href={`/patients/${patientId}`}
                              className={styles.patientNameLink}
                            >
                              <span>{patientName}</span>
                              <History size={13} aria-hidden="true" />
                            </Link>
                          ) : (
                            <span className={styles.patientNameLink}>
                              {patientName}
                            </span>
                          )}
                          <span className={styles.patientMeta}>
                            {reason} • {doctorName}
                          </span>
                        </div>
                      </div>

                      <div className={styles.queueRowRight}>
                        {isWaiting ? (
                          <button
                            type="button"
                            onClick={() => handleStartConsultation(appt._id)}
                            disabled={updatingId === appt._id}
                            className={styles.startConsultBtn}
                            title="Mark as In-Consultation"
                          >
                            <Play size={12} aria-hidden="true" />
                            <span>
                              {updatingId === appt._id
                                ? 'Starting...'
                                : 'Start Consult'}
                            </span>
                          </button>
                        ) : (
                          <span
                            className={`${styles.statusPill} ${getStatusClass(
                              appt.status
                            )}`}
                          >
                            {appt.status}
                          </span>
                        )}

                        {patientId && (
                          <Link
                            href={`/patients/${patientId}`}
                            className={styles.historyIconBtn}
                            title="Open patient clinical history"
                            aria-label={`View history for ${patientName}`}
                          >
                            <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={styles.bentoCard}>
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderText}>
                <h2 className={styles.cardTitle}>Quick Access</h2>
                <p className={styles.cardSub}>
                  Jump straight into any clinic desk module.
                </p>
              </div>
            </div>

            <div className={styles.launchpadGrid}>
              {LAUNCHPAD_ITEMS.map(
                ({ href, title, desc, cta, shortcut, Icon, iconClass }) => (
                  <Link key={href} href={href} className={styles.launchTile}>
                    <div>
                      <div className={styles.tileTop}>
                        <span className={`${styles.tileIcon} ${iconClass}`}>
                          <Icon size={20} aria-hidden="true" />
                        </span>
                        <span className={styles.kbdBadge}>{shortcut}</span>
                      </div>
                      <h3 className={styles.tileTitle} style={{ marginTop: 12 }}>
                        {title}
                      </h3>
                      <p className={styles.tileDesc}>{desc}</p>
                    </div>
                    <div className={styles.tileFooter}>
                      <span>{cta}</span>
                      <ArrowRight
                        size={14}
                        className={styles.tileArrow}
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                )
              )}
            </div>
          </div>
        </section>

        {/* Row 2: 4-Step Visit Workflow + On-Duty Doctors */}
        <section className={styles.bentoGrid}>
          <div className={styles.bentoCard}>
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderText}>
                <h2 className={styles.cardTitle}>How a Visit Flows</h2>
                <p className={styles.cardSub}>
                  Four connected steps from check-in to downloadable A4 receipt.
                </p>
              </div>
            </div>

            <div className={styles.stepsGrid}>
              {WORKFLOW_STEPS.map((step) => (
                <Link key={step.num} href={step.href} className={styles.stepCard}>
                  <div className={styles.stepHeader}>
                    <span className={styles.stepNum}>{step.num}</span>
                    <ArrowRight size={14} color="#006a6a" aria-hidden="true" />
                  </div>
                  <h3 className={styles.stepTitle}>{step.title}</h3>
                  <p className={styles.stepDesc}>{step.desc}</p>
                </Link>
              ))}
            </div>

            <div className={styles.receiptBanner}>
              <div className={styles.receiptLeft}>
                <span className={styles.receiptIconBox} aria-hidden="true">
                  <Printer size={18} />
                </span>
                <div>
                  <p className={styles.receiptTitle}>
                    Instant A4 Tax Invoice PDFs (/print/[id])
                  </p>
                  <p className={styles.receiptText}>
                    Open any patient&apos;s receipt from{' '}
                    <strong>Queue → Open Billing</strong> or{' '}
                    <strong>Patients → Bills &amp; Dues</strong> to download a
                    print-ready PDF.
                  </p>
                </div>
              </div>
              <Link href="/queue" className={styles.navOutlineBtn}>
                <span>Go to Queue</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className={styles.bentoCard}>
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderText}>
                <h2 className={styles.cardTitle}>Doctors On Duty</h2>
                <p className={styles.cardSub}>
                  {loadingData
                    ? 'Checking availability...'
                    : `${doctors.length} available today`}
                </p>
              </div>
              <Link href="/booking" className={styles.cardLinkBtn}>
                <span>Book</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>

            {loadingData ? (
              <div className={styles.doctorsList}>
                <div className={styles.skeletonRow} />
                <div className={styles.skeletonRow} />
              </div>
            ) : doctors.length === 0 ? (
              <div className={styles.emptyState}>
                <span className={styles.emptyIcon} aria-hidden="true">
                  <Stethoscope size={20} />
                </span>
                <p className={styles.emptyTitle}>No doctors listed</p>
                <p className={styles.emptyText}>
                  Sign in or ensure the backend API is running to see available
                  doctors and consultation fees.
                </p>
              </div>
            ) : (
              <div className={styles.doctorsList}>
                {doctors.map((doc) => (
                  <div key={doc._id} className={styles.doctorRow}>
                    <div className={styles.doctorLeft}>
                      <span className={styles.doctorAvatar} aria-hidden="true">
                        {getInitials(doc.name)}
                      </span>
                      <div>
                        <p className={styles.doctorName}>{doc.name}</p>
                        <p className={styles.doctorSpec}>
                          {doc.specialization || 'General Practice'}
                        </p>
                      </div>
                    </div>
                    <div className={styles.doctorRight}>
                      <span className={styles.feeBadge}>
                        ₹{doc.consultationFee ?? 0}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Bottom Row: Staff Role Cards */}
        <section className={styles.bottomRow} aria-label="Supported staff roles">
          {ROLE_GUIDE.map(({ role, desc, Icon }) => (
            <article key={role} className={styles.roleCard}>
              <span className={styles.roleIconBox} aria-hidden="true">
                <Icon size={19} />
              </span>
              <div>
                <h3 className={styles.roleTitle}>{role}</h3>
                <p className={styles.roleDesc}>{desc}</p>
              </div>
            </article>
          ))}
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>CarePlus Dental &amp; Medical Clinic • Internal Portal Hub</span>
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

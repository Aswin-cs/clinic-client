'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Bot,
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
  ReceiptIndianRupee,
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
import { getInitials, getTodayIsoDate } from '@/lib/formatters';
import styles from './page.module.css';

const WORKSPACE_MODULES = [
  {
    href: '/booking',
    title: 'Walk-In Booking',
    desc: 'OTP phone lookup, family profiles & instant token issuance.',
    cta: 'Open Booking',
    shortcut: 'Alt+1',
    Icon: CalendarCheck,
    toneClass: styles.toneTeal,
  },
  {
    href: '/queue',
    title: 'Live Queue Board',
    desc: 'Track waiting tokens, start consults & mark completions.',
    cta: 'Open Queue',
    shortcut: 'Alt+2',
    Icon: ListOrdered,
    toneClass: styles.toneBlue,
  },
  {
    href: '/patients',
    title: 'Patients Directory',
    desc: 'Family grouping, pending dues filter & full clinical history.',
    cta: 'Open Patients',
    shortcut: 'Alt+3',
    Icon: ClipboardList,
    toneClass: styles.toneGreen,
  },
  {
    href: '/billing',
    title: 'Billing & e-Rx',
    desc: 'Itemized invoices, medicine prescriptions & INR settlement.',
    cta: 'Open Billing',
    shortcut: 'Alt+4',
    Icon: ReceiptIndianRupee,
    toneClass: styles.toneAmber,
  },
  {
    href: '/assistant',
    title: 'AI Clinic Assistant',
    desc: 'Read-only Gemini lookup for patients, bills, visits & stock.',
    cta: 'Open Assistant',
    shortcut: 'Alt+5',
    Icon: Bot,
    toneClass: styles.toneTeal,
  },
  {
    href: '/login',
    title: 'Staff Session',
    desc: 'Role-based authentication, session status & shift logout.',
    cta: 'Manage Access',
    shortcut: 'Alt+L',
    Icon: LogIn,
    toneClass: styles.toneSlate,
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Start Shift',
    desc: 'Sign in on /login to unlock protected desk routes.',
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
    title: 'Consult & Bill',
    desc: 'Move to In-Consultation, prescribe & settle dues.',
    href: '/billing',
  },
  {
    num: '04',
    title: 'History & PDF',
    desc: 'Review longitudinal records or export A4 invoices.',
    href: '/patients',
  },
];

const ROLE_GUIDE = [
  {
    role: 'Clinic Admin',
    desc: 'Full access to booking, queue, billing, directory, and AI tools.',
    Icon: ShieldCheck,
  },
  {
    role: 'Consulting Doctor',
    desc: 'Starts at /queue to manage consultations, e-Rx, and visit notes.',
    Icon: Stethoscope,
  },
  {
    role: 'Receptionist',
    desc: 'Starts at /booking for OTP check-in, billing settlement, and PDFs.',
    Icon: Headset,
  },
];

function isPendingStatus(status) {
  return status === 'Waiting' || status === 'Scheduled';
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
      const isoDate = getTodayIsoDate();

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
      if (isPendingStatus(appt.status)) waiting += 1;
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
      return appointments.filter((a) => isPendingStatus(a.status));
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
      setAppointments((prev) =>
        prev.map((item) =>
          item._id === appointmentId
            ? res?.appointment
              ? { ...item, ...res.appointment }
              : { ...item, status: 'In-Consultation' }
            : item
        )
      );
    } catch {
      // Users can inspect detailed status errors on /queue
    } finally {
      setUpdatingId(null);
    }
  }

  const pct = (part) =>
    counts.total > 0 ? Math.min(100, Math.round((part / counts.total) * 100)) : 0;

  const workspaceHref = staff?.role === 'DOCTOR' ? '/queue' : '/booking';

  return (
    <div className={styles.page}>
      {/* Sticky Frosted Top Bar */}
      <header className={styles.topBar}>
        <div className={styles.topBarInner}>
          <Link href="/" className={styles.brandGroup}>
            <span className={styles.brandMark} aria-hidden="true">
              <HeartPulse size={19} strokeWidth={2.25} />
            </span>
            <span className={styles.brandMeta}>
              <span className={styles.brandTitle}>CarePlus Clinic Desk</span>
              <span className={styles.brandSub}>Command Hub</span>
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
            <Link href="/billing" className={styles.centerNavLink}>
              <ReceiptIndianRupee size={14} aria-hidden="true" />
              <span>Billing</span>
            </Link>
            <Link href="/assistant" className={styles.centerNavLink}>
              <Bot size={14} aria-hidden="true" />
              <span>Assistant</span>
            </Link>
          </nav>

          <div className={styles.topActions}>
            {staff ? (
              <Link href="/login" className={styles.sessionPill}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>
                  {staff.name} · {staff.role}
                </span>
              </Link>
            ) : (
              <Link href="/login" className={styles.navOutlineBtn}>
                <LogIn size={14} aria-hidden="true" />
                <span>Sign In</span>
              </Link>
            )}
            <Link href={workspaceHref} className={styles.navPrimaryBtn}>
              <span>Open Desk</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        {/* Editorial Command Header */}
        <section className={styles.commandHeader} aria-label="Clinic overview">
          <div className={styles.headerCopy}>
            <span className={styles.headerMeta}>
              <CalendarDays size={13} aria-hidden="true" />
              <span>{dateLabel || 'Today'}</span>
              {staff?.role ? <span>· {staff.role} View</span> : null}
            </span>
            <h1 className={styles.headerTitle}>
              {greeting}
              {staff?.name ? `, ${staff.name.split(' ')[0]}` : ''}
            </h1>
            <p className={styles.headerSubtitle}>
              Front-desk operations, live patient tokens, itemized e-Rx billing,
              and read-only AI record lookup in one workspace.
            </p>
          </div>

          <div className={styles.headerActions}>
            <Link href="/booking" className={styles.primaryActionBtn}>
              <CalendarCheck size={16} aria-hidden="true" />
              <span>New Walk-In</span>
            </Link>
            <Link href="/billing" className={styles.secondaryActionBtn}>
              <ReceiptIndianRupee size={16} aria-hidden="true" />
              <span>Billing &amp; e-Rx</span>
            </Link>
            <Link href="/queue" className={styles.secondaryActionBtn}>
              <ListOrdered size={16} aria-hidden="true" />
              <span>Queue Board</span>
            </Link>
          </div>
        </section>

        {/* 4-Column Metric Strip */}
        <section className={styles.metricsRow} aria-label="Today's queue metrics">
          <Link href="/queue" className={styles.metricCard}>
            <div className={styles.metricTop}>
              <span className={styles.metricLabel}>Total Tokens</span>
              <span className={`${styles.metricIconBox} ${styles.toneTeal}`}>
                <Users size={17} aria-hidden="true" />
              </span>
            </div>
            <div className={styles.metricBottom}>
              <span className={styles.metricValue}>
                {loadingData ? '—' : counts.total}
              </span>
              <span className={styles.metricHint}>Today</span>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFillTeal}
                style={{ width: counts.total > 0 ? '100%' : '0%' }}
              />
            </div>
          </Link>

          <Link href="/queue" className={styles.metricCard}>
            <div className={styles.metricTop}>
              <span className={styles.metricLabel}>Waiting</span>
              <span className={`${styles.metricIconBox} ${styles.toneAmber}`}>
                <Clock size={17} aria-hidden="true" />
              </span>
            </div>
            <div className={styles.metricBottom}>
              <span className={styles.metricValue}>
                {loadingData ? '—' : counts.waiting}
              </span>
              <span className={styles.metricHint}>{pct(counts.waiting)}%</span>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFillAmber}
                style={{ width: `${pct(counts.waiting)}%` }}
              />
            </div>
          </Link>

          <Link href="/queue" className={styles.metricCard}>
            <div className={styles.metricTop}>
              <span className={styles.metricLabel}>In Consultation</span>
              <span className={`${styles.metricIconBox} ${styles.toneBlue}`}>
                <Activity size={17} aria-hidden="true" />
              </span>
            </div>
            <div className={styles.metricBottom}>
              <span className={styles.metricValue}>
                {loadingData ? '—' : counts.consulting}
              </span>
              <span className={styles.metricHint}>{pct(counts.consulting)}%</span>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFillBlue}
                style={{ width: `${pct(counts.consulting)}%` }}
              />
            </div>
          </Link>

          <Link href="/queue" className={styles.metricCard}>
            <div className={styles.metricTop}>
              <span className={styles.metricLabel}>Completed</span>
              <span className={`${styles.metricIconBox} ${styles.toneGreen}`}>
                <CheckCircle2 size={17} aria-hidden="true" />
              </span>
            </div>
            <div className={styles.metricBottom}>
              <span className={styles.metricValue}>
                {loadingData ? '—' : counts.completed}
              </span>
              <span className={styles.metricHint}>{pct(counts.completed)}%</span>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFillGreen}
                style={{ width: `${pct(counts.completed)}%` }}
              />
            </div>
          </Link>
        </section>

        {/* Primary Asymmetric Bento Grid: Live Queue (2/3) + Side Rail (1/3) */}
        <section className={styles.primaryGrid}>
          <div className={`${styles.panelCard} ${styles.queuePanel}`}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>Today&apos;s Live Queue</h2>
                <p className={styles.panelSub}>
                  Start waiting consultations, open Billing &amp; e-Rx, or jump to
                  patient history.
                </p>
              </div>
              <Link href="/queue" className={styles.panelLinkBtn}>
                <span>Full Board</span>
                <ExternalLink size={13} aria-hidden="true" />
              </Link>
            </div>

            <div className={styles.filterBar} role="tablist" aria-label="Queue filters">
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
                  className={`${styles.filterTab} ${
                    queueFilter === tab.key ? styles.filterTabActive : ''
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={styles.tabCount}>{tab.count}</span>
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
                  {staff ? 'No tokens in this view' : 'Sign in to view live tokens'}
                </p>
                <p className={styles.emptyText}>
                  {staff
                    ? 'Register a walk-in patient or switch tabs to see other appointment statuses.'
                    : 'Authenticate on /login to unlock today’s queue and consultation shortcuts.'}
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
                    appt.patientId?.fullName ||
                    appt.patientId?.name ||
                    appt.patientName ||
                    'Patient';
                  const doctorName =
                    appt.doctorId?.name || appt.doctorName || 'Consulting Doctor';
                  const reason =
                    appt.chiefComplaint || appt.reasonForVisit || 'General visit';
                  const canStart = isPendingStatus(appt.status);

                  return (
                    <div key={appt._id} className={styles.queueRow}>
                      <div className={styles.queueRowLeft}>
                        <span
                          className={`${styles.tokenChip} ${getTokenClass(
                            appt.status
                          )}`}
                        >
                          #{appt.tokenNumber ?? '—'}
                        </span>
                        <div className={styles.patientMetaWrap}>
                          {patientId ? (
                            <Link
                              href={`/patients/${patientId}`}
                              className={styles.patientLink}
                            >
                              <span>{patientName}</span>
                              <History size={13} aria-hidden="true" />
                            </Link>
                          ) : (
                            <span className={styles.patientLink}>{patientName}</span>
                          )}
                          <span className={styles.patientSub}>
                            {reason} · {doctorName}
                          </span>
                        </div>
                      </div>

                      <div className={styles.queueRowRight}>
                        {canStart ? (
                          <button
                            type="button"
                            onClick={() => handleStartConsultation(appt._id)}
                            disabled={updatingId === appt._id}
                            className={styles.startBtn}
                            title="Mark as In-Consultation"
                          >
                            <Play size={12} aria-hidden="true" />
                            <span>
                              {updatingId === appt._id ? 'Starting…' : 'Start Consult'}
                            </span>
                          </button>
                        ) : (
                          <span
                            className={`${styles.statusBadge} ${getStatusClass(
                              appt.status
                            )}`}
                          >
                            {appt.status}
                          </span>
                        )}

                        <Link
                          href={`/bill/${appt._id}`}
                          className={styles.rowIconBtn}
                          title="Open billing & e-Rx"
                          aria-label={`Open billing for ${patientName}`}
                        >
                          <ReceiptIndianRupee size={14} aria-hidden="true" />
                        </Link>

                        {patientId && (
                          <Link
                            href={`/patients/${patientId}`}
                            className={styles.rowIconBtn}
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

            <div className={styles.queueFooter}>
              <span>
                Showing {filteredQueue.length} of {counts.total} token
                {counts.total === 1 ? '' : 's'} today
              </span>
              <Link href="/booking" className={styles.queueFooterLink}>
                <span>Add walk-in token</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <aside className={styles.sideRail}>
            <div className={`${styles.panelCard} ${styles.doctorsPanel}`}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>Doctors On Duty</h2>
                  <p className={styles.panelSub}>
                    {loadingData
                      ? 'Checking availability…'
                      : `${doctors.length} available today`}
                  </p>
                </div>
                <Link href="/booking" className={styles.panelLinkBtn}>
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
                    <Stethoscope size={19} />
                  </span>
                  <p className={styles.emptyTitle}>No doctors listed</p>
                  <p className={styles.emptyText}>
                    Ensure the backend API is running to display consultation fees.
                  </p>
                </div>
              ) : (
                <div className={styles.doctorsList}>
                  {doctors.map((doc) => (
                    <div key={doc._id} className={styles.doctorRow}>
                      <div className={styles.doctorLeft}>
                        <span className={styles.doctorAvatar} aria-hidden="true">
                          {getInitials(doc.name, 'DR', { stripDoctorPrefix: true })}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <p className={styles.doctorName}>{doc.name}</p>
                          <p className={styles.doctorSpec}>
                            {doc.specialization || 'General Practice'}
                          </p>
                        </div>
                      </div>
                      <span className={styles.feeBadge}>
                        ₹{doc.consultationFee ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.assistantCard}>
              <div className={styles.assistantTop}>
                <span className={styles.assistantIcon} aria-hidden="true">
                  <Bot size={19} />
                </span>
                <span className={styles.assistantKbd}>Alt+5</span>
              </div>
              <div>
                <h3 className={styles.assistantTitle}>AI Clinic Assistant</h3>
                <p className={styles.assistantText}>
                  Mention patients with <code>@</code> to query read-only bills,
                  appointments, prescriptions, and medicine inventory.
                </p>
              </div>
              <Link href="/assistant" className={styles.assistantCta}>
                <span>Open Assistant</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </section>

        {/* Workspace Modules Grid (3x2) */}
        <section className={styles.sectionWrap} aria-label="Workspace modules">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Workspace Modules</h2>
            <span className={styles.sectionSub}>
              Keyboard shortcuts work across the desk
            </span>
          </div>

          <div className={styles.launchpadGrid}>
            {WORKSPACE_MODULES.map(
              ({ href, title, desc, cta, shortcut, Icon, toneClass }) => (
                <Link key={href} href={href} className={styles.moduleCard}>
                  <div>
                    <div className={styles.moduleTop}>
                      <span className={`${styles.moduleIcon} ${toneClass}`}>
                        <Icon size={20} aria-hidden="true" />
                      </span>
                      <span className={styles.kbdBadge}>{shortcut}</span>
                    </div>
                    <h3 className={styles.moduleTitle}>{title}</h3>
                    <p className={styles.moduleDesc}>{desc}</p>
                  </div>
                  <div className={styles.moduleFooter}>
                    <span>{cta}</span>
                    <ArrowRight
                      size={14}
                      className={styles.moduleArrow}
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              )
            )}
          </div>
        </section>

        {/* Bottom Bento: Workflow + Role Access */}
        <section className={styles.bottomBento}>
          <div className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>Clinic Visit Flow</h2>
                <p className={styles.panelSub}>
                  Four connected steps from check-in to printable A4 tax invoice.
                </p>
              </div>
            </div>

            <div className={styles.stepsGrid}>
              {WORKFLOW_STEPS.map((step) => (
                <Link key={step.num} href={step.href} className={styles.stepCard}>
                  <span className={styles.stepNum}>{step.num}</span>
                  <div>
                    <h3 className={styles.stepTitle}>{step.title}</h3>
                    <p className={styles.stepDesc}>{step.desc}</p>
                  </div>
                </Link>
              ))}
            </div>

            <div className={styles.receiptNote}>
              <div className={styles.receiptNoteLeft}>
                <Printer size={16} color="#006a6a" aria-hidden="true" />
                <span>
                  Download instant A4 PDF receipts from any bill via{' '}
                  <strong>/print/[id]</strong>.
                </span>
              </div>
              <Link href="/billing" className={styles.panelLinkBtn}>
                <span>Billing</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>Role-Based Access</h2>
                <p className={styles.panelSub}>
                  Automatic landing routes after sign-in.
                </p>
              </div>
            </div>

            <div className={styles.rolesList}>
              {ROLE_GUIDE.map(({ role, desc, Icon }) => (
                <div key={role} className={styles.roleRow}>
                  <span className={styles.roleIconBox} aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <div>
                    <h3 className={styles.roleTitle}>{role}</h3>
                    <p className={styles.roleDesc}>{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>CarePlus Dental &amp; Medical Clinic · Internal Portal Hub</span>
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
            <Link href="/billing" className={styles.footerChip}>
              /billing
            </Link>
            <Link href="/assistant" className={styles.footerChip}>
              /assistant
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

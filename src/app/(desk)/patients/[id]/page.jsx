'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Banknote,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Droplets,
  FileText,
  Pill,
  Printer,
  Receipt,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import {
  getAppointments,
  getBills,
  getVisitByAppointment,
  searchPatients,
} from '@/lib/api';
import BillingSideSheet from '@/components/BillingSideSheet';
import { Skeleton } from '@/components/Skeleton';
import Snackbar from '@/components/Snackbar';
import styles from './history.module.css';

function formatVisitDate(isoDate) {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function formatIndianPhone(digits) {
  if (!digits || digits.length !== 10) return digits || '—';
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

function getBillAmounts(bill) {
  const grandTotal = Number(bill?.grandTotal ?? 0);
  const paidAmt =
    bill?.amountPaid !== undefined && bill?.amountPaid !== null
      ? Number(bill.amountPaid)
      : bill?.paymentStatus === 'Paid'
        ? grandTotal
        : 0;
  const dueAmt =
    bill?.dueAmount !== undefined && bill?.dueAmount !== null
      ? Math.max(0, Number(bill.dueAmount))
      : Math.max(0, grandTotal - paidAmt);
  return { grandTotal, paidAmt, dueAmt };
}

function PatientHistoryContent() {
  const { id: patientId } = useParams();

  const [patient, setPatient] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [visitMap, setVisitMap] = useState({});
  const [bills, setBills] = useState([]);
  const [activeTab, setActiveTab] = useState('history');
  const [isLoading, setIsLoading] = useState(true);
  const [billingAppointment, setBillingAppointment] = useState(null);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  useEffect(() => {
    if (!patientId) return undefined;
    let cancelled = false;

    (async () => {
      try {
        const [patientsRes, apptsRes, billsRes] = await Promise.all([
          searchPatients(''),
          getAppointments({ patientId }),
          getBills({ patientId }),
        ]);

        if (cancelled) return;

        const foundPatient =
          (patientsRes?.patients || []).find((p) => p._id === patientId) ||
          apptsRes?.appointments?.[0]?.patientId ||
          null;
        setPatient(foundPatient);

        const apptList = apptsRes?.appointments || [];
        setAppointments(apptList);
        setBills(billsRes?.bills || []);

        const visitEntries = await Promise.all(
          apptList.slice(0, 8).map(async (appt) => {
            try {
              const vRes = await getVisitByAppointment(appt._id);
              return [appt._id, vRes?.visit || null];
            } catch {
              return [appt._id, null];
            }
          })
        );

        if (!cancelled) {
          setVisitMap(Object.fromEntries(visitEntries));
        }
      } catch {
        // Keep graceful empty state if server is unreachable
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [patientId]);

  const billingSummary = useMemo(() => {
    let totalBilled = 0;
    let totalPaid = 0;
    let totalDue = 0;

    for (const bill of bills) {
      const { grandTotal, paidAmt, dueAmt } = getBillAmounts(bill);
      totalBilled += grandTotal;
      totalPaid += paidAmt;
      if (bill.paymentStatus !== 'Refunded') {
        totalDue += dueAmt;
      }
    }

    return { totalBilled, totalPaid, totalDue };
  }, [bills]);

  const primaryDoctor = useMemo(() => {
    return appointments[0]?.doctorId?.name || 'Assigned at visit';
  }, [appointments]);

  const handleCollectDue = () => {
    const pendingBill = bills.find((b) => getBillAmounts(b).dueAmt > 0);
    const targetAppt =
      appointments.find((a) => a._id === pendingBill?.appointmentId?._id) ||
      appointments.find((a) => a._id === pendingBill?.appointmentId) ||
      appointments[0];

    if (targetAppt) {
      setBillingAppointment({
        ...targetAppt,
        patientId: patient || targetAppt.patientId,
      });
    } else {
      setSnackbarMessage('No linked appointment found to settle.');
    }
  };

  if (isLoading) {
    return (
      <div
        className={styles.container}
        role="status"
        aria-label="Loading patient clinical history"
      >
        <div className={styles.profileCard}>
          <div className={styles.profileLeft} style={{ flex: 1 }}>
            <Skeleton variant="circle" width={72} height={72} />
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                flex: 1,
                maxWidth: '420px',
              }}
            >
              <Skeleton width="55%" height={26} />
              <Skeleton width="85%" height={14} />
            </div>
          </div>
          <div className={styles.alertsRow}>
            <Skeleton variant="pill" width={120} height={28} />
            <Skeleton variant="pill" width={132} height={28} />
          </div>
        </div>
        <div className={styles.kpiGrid}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={styles.kpiCard}>
              <Skeleton variant="rect" width={44} height={44} />
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  flex: 1,
                }}
              >
                <Skeleton width="60%" height={12} />
                <Skeleton width="75%" height={20} />
              </div>
            </div>
          ))}
        </div>
        <div className={styles.timelineTrack}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.timelineEntry}>
              <span className={styles.timelineDot} aria-hidden="true" />
              <div className={styles.visitCard}>
                <Skeleton width={140} height={14} />
                <Skeleton width="55%" height={20} />
                <Skeleton width="100%" height={48} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className={styles.container}>
        <Link href="/patients" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Patients Directory</span>
        </Link>
        <div className={styles.emptyCard}>
          Patient profile not found or unavailable.
        </div>
      </div>
    );
  }

  const initial = (patient.fullName || 'P')[0].toUpperCase();
  const allergies = patient.allergies || [];
  const chronicConditions = patient.chronicConditions || [];

  return (
    <>
      <div className={styles.container}>
        {/* Top Breadcrumb & Action Row */}
        <div className={styles.topBarRow}>
          <Link href="/patients" className={styles.backLink}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>All Patients</span>
          </Link>

          <div className={styles.topActions}>
            <Link href="/booking" className={styles.secondaryLinkBtn}>
              <CalendarPlus size={16} aria-hidden="true" />
              <span>New Walk-In Booking</span>
            </Link>
          </div>
        </div>

        {/* Hero Profile Banner Card */}
        <section aria-label="Patient profile">
          <article className={styles.profileCard}>
            <div className={styles.profileLeft}>
              <div className={styles.avatar}>{initial}</div>
              <div className={styles.profileInfo}>
                <div className={styles.profileTitleRow}>
                  <h2 className={styles.patientName}>{patient.fullName}</h2>
                  <span className={styles.uhidPill}>{patient.uhid}</span>
                  <span className={styles.phonePill}>
                    <BadgeCheck size={14} aria-hidden="true" />
                    <span>+91 {formatIndianPhone(patient.phone)}</span>
                  </span>
                  {patient.bloodGroup ? (
                    <span className={styles.bloodPill}>
                      <Droplets size={13} aria-hidden="true" />
                      <span>{patient.bloodGroup}</span>
                    </span>
                  ) : null}
                </div>
                <p className={styles.profileSubtitle}>
                  {patient.age} yrs • {patient.gender} • {patient.relation} •
                  Primary Doctor: {primaryDoctor}
                </p>
              </div>
            </div>

            {/* Medical Alerts */}
            <div className={styles.alertsBox}>
              <span className={styles.alertsLabel}>Medical Alerts</span>
              <div className={styles.alertsRow}>
                {chronicConditions.map((cond) => (
                  <span key={cond} className={styles.alertPill}>
                    <FileText size={15} aria-hidden="true" />
                    <span>{cond}</span>
                  </span>
                ))}
                {allergies.map((allergy) => (
                  <span key={allergy} className={styles.alertPill}>
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span>{allergy}</span>
                  </span>
                ))}
                {chronicConditions.length === 0 && allergies.length === 0 ? (
                  <span className={styles.noAlertsPill}>
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>No known medical alerts</span>
                  </span>
                ) : null}
              </div>
            </div>
          </article>
        </section>

        {/* 4-Card KPI Summary Strip */}
        <section aria-label="Patient summary" className={styles.kpiGrid}>
          <div className={styles.kpiCard}>
            <div className={`${styles.kpiIconBox} ${styles.kpiIconTeal}`}>
              <CalendarCheck size={20} aria-hidden="true" />
            </div>
            <div className={styles.kpiContent}>
              <span className={styles.kpiLabel}>Total Visits</span>
              <span className={styles.kpiValue}>{appointments.length}</span>
            </div>
          </div>

          <div className={styles.kpiCard}>
            <div className={`${styles.kpiIconBox} ${styles.kpiIconNeutral}`}>
              <Receipt size={20} aria-hidden="true" />
            </div>
            <div className={styles.kpiContent}>
              <span className={styles.kpiLabel}>Total Billed</span>
              <span className={styles.kpiValue}>
                ₹{billingSummary.totalBilled.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className={styles.kpiCard}>
            <div className={`${styles.kpiIconBox} ${styles.kpiIconGreen}`}>
              <CheckCircle2 size={20} aria-hidden="true" />
            </div>
            <div className={styles.kpiContent}>
              <span className={styles.kpiLabel}>Total Paid</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueGreen}`}>
                ₹{billingSummary.totalPaid.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className={styles.kpiCard}>
            <div
              className={`${styles.kpiIconBox} ${
                billingSummary.totalDue > 0
                  ? styles.kpiIconDue
                  : styles.kpiIconGreen
              }`}
            >
              {billingSummary.totalDue > 0 ? (
                <AlertCircle size={20} aria-hidden="true" />
              ) : (
                <ShieldCheck size={20} aria-hidden="true" />
              )}
            </div>
            <div className={styles.kpiContent}>
              <span className={styles.kpiLabel}>Balance Due</span>
              <span
                className={`${styles.kpiValue} ${
                  billingSummary.totalDue > 0
                    ? styles.kpiValueDue
                    : styles.kpiValueGreen
                }`}
              >
                ₹{billingSummary.totalDue.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </section>

        {/* M3 Tabs + Active Content */}
        <section
          aria-label="Clinical records and billing"
          className={styles.recordsSection}
        >
          <div className={styles.tabBarWrap}>
            <div
              role="tablist"
              aria-label="Patient history and billing"
              className={styles.tabList}
            >
              <button
                type="button"
                role="tab"
                id="tab-history"
                aria-selected={activeTab === 'history'}
                aria-controls="panel-history"
                onClick={() => setActiveTab('history')}
                className={`${styles.tabBtn} ${
                  activeTab === 'history' ? styles.tabBtnActive : ''
                }`}
              >
                <span>Disease &amp; Visit History</span>
                <span
                  className={`${styles.tabCount} ${
                    activeTab === 'history' ? styles.tabCountActive : ''
                  }`}
                >
                  {appointments.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-billing"
                aria-selected={activeTab === 'billing'}
                aria-controls="panel-billing"
                onClick={() => setActiveTab('billing')}
                className={`${styles.tabBtn} ${
                  activeTab === 'billing' ? styles.tabBtnActive : ''
                }`}
              >
                <span>Bills &amp; Dues</span>
                {billingSummary.totalDue > 0 ? (
                  <span className={styles.tabDueBadge}>
                    ₹{billingSummary.totalDue.toLocaleString('en-IN')} Due
                  </span>
                ) : (
                  <span
                    className={`${styles.tabCount} ${
                      activeTab === 'billing' ? styles.tabCountActive : ''
                    }`}
                  >
                    {bills.length}
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'billing' && billingSummary.totalDue > 0 ? (
              <button
                type="button"
                onClick={handleCollectDue}
                className={styles.collectBtn}
                style={{ marginBottom: '8px' }}
              >
                <Banknote size={18} aria-hidden="true" />
                <span>
                  Collect ₹{billingSummary.totalDue.toLocaleString('en-IN')} Due
                </span>
              </button>
            ) : null}
          </div>

          {/* Visit Timeline Tab Panel */}
          {activeTab === 'history' ? (
            <div
              id="panel-history"
              role="tabpanel"
              aria-labelledby="tab-history"
              className={styles.panel}
            >
              <div className={styles.panelHeader}>
                <h3 className={styles.sectionHeading}>Visit Timeline</h3>
                <span className={styles.sectionCount}>
                  Showing {appointments.length} clinical visit
                  {appointments.length === 1 ? '' : 's'}
                </span>
              </div>

              {appointments.length === 0 ? (
                <div className={styles.emptyCard}>
                  No clinical visits recorded for this patient yet.
                </div>
              ) : (
                <div className={styles.timelineTrack}>
                  {appointments.map((appt) => {
                    const visit = visitMap[appt._id];
                    const tokenPadded = String(appt.tokenNumber ?? 0).padStart(
                      2,
                      '0'
                    );
                    const doctorName = appt.doctorId?.name || 'Doctor';
                    const statusClass =
                      appt.status === 'Completed'
                        ? styles.visitStatusCompleted
                        : appt.status === 'In-Consultation'
                          ? styles.visitStatusActive
                          : styles.visitStatusWaiting;

                    const vitals = visit?.vitals;
                    const hasVitals =
                      vitals &&
                      (vitals.bloodPressure ||
                        vitals.temperatureF ||
                        vitals.pulseBpm ||
                        vitals.spo2Percent ||
                        vitals.weightKg ||
                        vitals.bmi);
                    const rxList = Array.isArray(visit?.prescriptions)
                      ? visit.prescriptions
                      : [];
                    const cardAccentClass =
                      appt.status === 'Completed'
                        ? styles.visitCardCompleted
                        : appt.status === 'In-Consultation'
                          ? styles.visitCardActive
                          : styles.visitCardWaiting;

                    return (
                      <div key={appt._id} className={styles.timelineEntry}>
                        <span
                          className={styles.timelineDot}
                          aria-hidden="true"
                        />
                        <article className={`${styles.visitCard} ${cardAccentClass}`}>
                          <div className={styles.visitHeader}>
                            <div className={styles.visitDateGroup}>
                              <span className={styles.visitDate}>
                                {formatVisitDate(appt.appointmentDate)}
                              </span>
                              <span className={styles.tokenBadge}>
                                Token #{tokenPadded}
                              </span>
                              {visit?.encounterType ? (
                                <span className={styles.encounterBadge}>
                                  {visit.encounterType}
                                </span>
                              ) : null}
                            </div>
                            <span
                              className={`${styles.visitStatusPill} ${statusClass}`}
                            >
                              {appt.status}
                            </span>
                          </div>

                          <h4 className={styles.visitTitle}>
                            {appt.chiefComplaint || 'General Consultation'}
                          </h4>

                          <div className={styles.visitMetaLine}>
                            <span className={styles.visitMetaItem}>
                              <Stethoscope size={14} aria-hidden="true" />
                              <span>{doctorName}</span>
                            </span>
                            {visit?.diagnosis ? (
                              <span className={styles.visitMetaItem}>
                                <FileText size={14} aria-hidden="true" />
                                <span>Diagnosis: {visit.diagnosis}</span>
                              </span>
                            ) : null}
                            {visit?.followUpDate ? (
                              <span className={styles.visitMetaItem}>
                                <CalendarCheck size={14} aria-hidden="true" />
                                <span>
                                  Follow-up: {formatVisitDate(visit.followUpDate)}
                                </span>
                              </span>
                            ) : null}
                          </div>

                          {hasVitals ? (
                            <div className={styles.vitalsRow}>
                              {vitals.bloodPressure ? (
                                <span className={styles.vitalChip}>
                                  BP: {vitals.bloodPressure}
                                </span>
                              ) : null}
                              {vitals.temperatureF ? (
                                <span className={styles.vitalChip}>
                                  Temp: {vitals.temperatureF}°F
                                </span>
                              ) : null}
                              {vitals.pulseBpm ? (
                                <span className={styles.vitalChip}>
                                  Pulse: {vitals.pulseBpm} bpm
                                </span>
                              ) : null}
                              {vitals.spo2Percent ? (
                                <span className={styles.vitalChip}>
                                  SpO₂: {vitals.spo2Percent}%
                                </span>
                              ) : null}
                              {vitals.weightKg ? (
                                <span className={styles.vitalChip}>
                                  Weight: {vitals.weightKg} kg
                                </span>
                              ) : null}
                              {vitals.bmi ? (
                                <span className={styles.vitalChip}>
                                  BMI: {vitals.bmi}
                                </span>
                              ) : null}
                            </div>
                          ) : null}

                          {rxList.length > 0 ? (
                            <div className={styles.rxBox}>
                              <div className={styles.rxBoxTitle}>
                                <Pill size={13} aria-hidden="true" />
                                <span>
                                  Prescribed Medicines ({rxList.length})
                                </span>
                              </div>
                              <div className={styles.rxChipsWrap}>
                                {rxList.map((rx, idx) => (
                                  <span
                                    key={`${rx.medicineName}-${idx}`}
                                    className={styles.rxPill}
                                  >
                                    <strong>{rx.medicineName}</strong>
                                    {rx.dosage ? ` (${rx.dosage})` : ''}
                                    {rx.frequency ? ` • ${rx.frequency}` : ''}
                                    {rx.duration ? ` • ${rx.duration}` : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : null}

                          <div className={styles.visitNotesBox}>
                            {visit?.clinicalNotes ||
                              `Attended by ${doctorName}. Appointment status: ${appt.status}.`}
                          </div>

                          <div className={styles.visitCardFooter}>
                            <Link
                              href={`/bill/${appt._id}`}
                              className={styles.visitActionPrimary}
                            >
                              <Receipt size={14} aria-hidden="true" />
                              <span>Open Bill &amp; Rx</span>
                            </Link>
                            <Link
                              href={`/print/${appt._id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.visitActionGhost}
                            >
                              <Printer size={14} aria-hidden="true" />
                              <span>Print Receipt</span>
                            </Link>
                          </div>
                        </article>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Billing & Invoice Ledger Tab Panel */
            <div
              id="panel-billing"
              role="tabpanel"
              aria-labelledby="tab-billing"
              className={styles.panel}
            >
              <div className={styles.panelHeader}>
                <div>
                  <h3 className={styles.sectionHeading}>
                    Billing &amp; Invoice Ledger
                  </h3>
                  <p className={styles.sectionCount}>
                    Total billed ₹
                    {billingSummary.totalBilled.toLocaleString('en-IN')} • Paid
                    ₹{billingSummary.totalPaid.toLocaleString('en-IN')} •
                    Outstanding balance ₹
                    {billingSummary.totalDue.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead className={styles.thead}>
                    <tr>
                      <th scope="col" className={styles.th}>
                        Invoice ID
                      </th>
                      <th scope="col" className={styles.th}>
                        Treatment Items
                      </th>
                      <th
                        scope="col"
                        className={`${styles.th} ${styles.thRight}`}
                      >
                        Total (₹)
                      </th>
                      <th
                        scope="col"
                        className={`${styles.th} ${styles.thRight}`}
                      >
                        Paid (₹)
                      </th>
                      <th
                        scope="col"
                        className={`${styles.th} ${styles.thRight}`}
                      >
                        Balance (₹)
                      </th>
                      <th scope="col" className={styles.th}>
                        Mode
                      </th>
                      <th scope="col" className={styles.th}>
                        Status
                      </th>
                      <th
                        scope="col"
                        className={`${styles.th} ${styles.thRight}`}
                      >
                        Receipt
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.length === 0 ? (
                      <tr>
                        <td colSpan={8} className={styles.emptyCard}>
                          No invoices generated for this patient yet.
                        </td>
                      </tr>
                    ) : (
                      bills.map((bill) => {
                        const { grandTotal, paidAmt, dueAmt } =
                          getBillAmounts(bill);
                        const isPaid = bill.paymentStatus === 'Paid';
                        const isPartial =
                          bill.paymentStatus === 'Partially Paid';
                        const itemSummary =
                          bill.items?.map((i) => i.description).join(', ') ||
                          'Clinical Consultation';

                        return (
                          <tr key={bill._id} className={styles.tr}>
                            <td className={`${styles.td} ${styles.tdInvoice}`}>
                              {bill.invoiceNumber}
                            </td>
                            <td className={styles.td}>{itemSummary}</td>
                            <td className={`${styles.td} ${styles.tdRight}`}>
                              ₹{grandTotal.toLocaleString('en-IN')}
                            </td>
                            <td className={`${styles.td} ${styles.tdRight}`}>
                              ₹{paidAmt.toLocaleString('en-IN')}
                            </td>
                            <td
                              className={`${styles.td} ${
                                dueAmt > 0 ? styles.tdDue : styles.tdRight
                              }`}
                            >
                              ₹{dueAmt.toLocaleString('en-IN')}
                            </td>
                            <td className={`${styles.td} ${styles.tdMuted}`}>
                              {bill.paymentMethod &&
                              bill.paymentMethod !== 'None'
                                ? bill.paymentMethod
                                : '—'}
                            </td>
                            <td className={styles.td}>
                              <span
                                className={
                                  isPaid
                                    ? styles.badgePaid
                                    : isPartial
                                      ? styles.badgePartial
                                      : styles.badgeUnpaid
                                }
                              >
                                {isPaid
                                  ? 'PAID'
                                  : isPartial
                                    ? 'PARTIAL'
                                    : 'UNPAID'}
                              </span>
                            </td>
                            <td className={`${styles.td} ${styles.tdRight}`}>
                              <div className={styles.rowActionsRight}>
                                {(bill.appointmentId?._id ||
                                  bill.appointmentId) && (
                                  <Link
                                    href={`/bill/${
                                      bill.appointmentId?._id ||
                                      bill.appointmentId
                                    }`}
                                    className={styles.editBillBtn}
                                  >
                                    <Receipt size={13} aria-hidden="true" />
                                    <span>Bill</span>
                                  </Link>
                                )}
                                <Link
                                  href={`/print/${
                                    bill.appointmentId?._id ||
                                    bill.appointmentId ||
                                    bill._id
                                  }`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={styles.printLinkBtn}
                                >
                                  <Printer size={14} aria-hidden="true" />
                                  <span>Print</span>
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      {billingAppointment ? (
        <BillingSideSheet
          appointment={billingAppointment}
          onClose={() => setBillingAppointment(null)}
          onSettled={(_apptId, savedBill) => {
            if (savedBill?._id) {
              setBills((prev) => {
                const exists = prev.some((b) => b._id === savedBill._id);
                return exists
                  ? prev.map((b) => (b._id === savedBill._id ? savedBill : b))
                  : [savedBill, ...prev];
              });
            }
            setBillingAppointment(null);
            setSnackbarMessage('Payment recorded.');
          }}
        />
      ) : null}

      <Snackbar
        message={snackbarMessage}
        onClose={() => setSnackbarMessage('')}
      />
    </>
  );
}

export default function PatientHistoryPage() {
  return (
    <Suspense
      fallback={
        <div className={styles.container}>
          <div className={styles.emptyCard}>
            Loading patient clinical history and billing...
          </div>
        </div>
      }
    >
      <PatientHistoryContent />
    </Suspense>
  );
}

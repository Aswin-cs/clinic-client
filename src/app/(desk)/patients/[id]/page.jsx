'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Banknote,
  FileText,
} from 'lucide-react';
import {
  getAppointments,
  getBills,
  getVisitByAppointment,
  searchPatients,
} from '@/lib/api';
import BillingSideSheet from '@/components/BillingSideSheet';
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
          apptList.slice(0, 6).map(async (appt) => {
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

    for (const bill of bills) {
      const grandTotal = Number(bill.grandTotal ?? 0);
      totalBilled += grandTotal;
      if (bill.paymentStatus === 'Paid') {
        totalPaid += grandTotal;
      }
    }

    const totalDue = Math.max(0, totalBilled - totalPaid);
    return { totalBilled, totalPaid, totalDue };
  }, [bills]);

  const primaryDoctor = useMemo(() => {
    return appointments[0]?.doctorId?.name || 'Assigned at visit';
  }, [appointments]);

  const handleCollectDue = () => {
    const pendingBill = bills.find((b) => b.paymentStatus !== 'Paid');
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
      <div className={styles.container}>
        <div className={styles.emptyCard}>
          Loading patient clinical history and billing...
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
        <Link href="/patients" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>All Patients</span>
        </Link>

        {/* Top Profile Banner Card */}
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
                    <FileText size={16} aria-hidden="true" />
                    <span>{cond}</span>
                  </span>
                ))}
                {allergies.map((allergy) => (
                  <span key={allergy} className={styles.alertPill}>
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>{allergy}</span>
                  </span>
                ))}
                {chronicConditions.length === 0 && allergies.length === 0 ? (
                  <span className={styles.noAlertsPill}>
                    No known medical alerts
                  </span>
                ) : null}
              </div>
            </div>
          </article>
        </section>

        {/* M3 Primary Tabs + Content */}
        <section
          aria-label="Clinical records and billing"
          className={styles.recordsSection}
        >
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
              Disease &amp; Visit History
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
              Bills &amp; Dues (
              {billingSummary.totalDue > 0
                ? `₹${billingSummary.totalDue.toLocaleString('en-IN')} Due`
                : 'Cleared'}
              )
            </button>
          </div>

          {/* Visit Timeline Cards */}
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
                <div className={styles.timelineGrid}>
                  {appointments.map((appt) => {
                    const visit = visitMap[appt._id];
                    const tokenPadded = String(appt.tokenNumber ?? 0).padStart(
                      2,
                      '0'
                    );
                    const doctorName = appt.doctorId?.name || 'Doctor';

                    return (
                      <article key={appt._id} className={styles.visitCard}>
                        <div className={styles.visitTop}>
                          <div className={styles.visitMetaRow}>
                            <span className={styles.visitDate}>
                              {formatVisitDate(appt.appointmentDate)}
                            </span>
                            <span className={styles.tokenBadge}>
                              Token #{tokenPadded}
                            </span>
                          </div>
                          <h4 className={styles.visitTitle}>
                            {appt.chiefComplaint || 'General Consultation'}
                          </h4>
                          <p className={styles.visitDiagnosis}>
                            Diagnosis:{' '}
                            {visit?.diagnosis ||
                              `${appt.status} • ${doctorName}`}
                          </p>
                        </div>

                        <div className={styles.visitNotesBox}>
                          {visit?.clinicalNotes ||
                            `Attended by ${doctorName}. Status: ${appt.status}.`}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* Billing & Invoice Ledger */}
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
                  {billingSummary.totalBilled.toLocaleString('en-IN')} • Paid ₹
                  {billingSummary.totalPaid.toLocaleString('en-IN')} •
                  Outstanding balance ₹
                  {billingSummary.totalDue.toLocaleString('en-IN')}
                </p>
              </div>

              {billingSummary.totalDue > 0 ? (
                <button
                  type="button"
                  onClick={handleCollectDue}
                  className={styles.collectBtn}
                >
                  <Banknote size={18} aria-hidden="true" />
                  <span>
                    Collect ₹{billingSummary.totalDue.toLocaleString('en-IN')}{' '}
                    Due
                  </span>
                </button>
              ) : null}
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
                    <th scope="col" className={`${styles.th} ${styles.thRight}`}>
                      Total (₹)
                    </th>
                    <th scope="col" className={`${styles.th} ${styles.thRight}`}>
                      Paid (₹)
                    </th>
                    <th scope="col" className={`${styles.th} ${styles.thRight}`}>
                      Balance Due (₹)
                    </th>
                    <th scope="col" className={styles.th}>
                      Payment Mode
                    </th>
                    <th scope="col" className={styles.th}>
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bills.length === 0 ? (
                    <tr>
                      <td colSpan={7} className={styles.emptyCard}>
                        No invoices generated for this patient yet.
                      </td>
                    </tr>
                  ) : (
                    bills.map((bill) => {
                      const grandTotal = Number(bill.grandTotal ?? 0);
                      const isPaid = bill.paymentStatus === 'Paid';
                      const isPartial = bill.paymentStatus === 'Partially Paid';
                      const paidAmt = isPaid ? grandTotal : 0;
                      const dueAmt = Math.max(0, grandTotal - paidAmt);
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
                            {bill.paymentMethod && bill.paymentMethod !== 'None'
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
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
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

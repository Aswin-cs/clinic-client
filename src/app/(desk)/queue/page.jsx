'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getAppointments, updateAppointment } from '@/lib/api';
import BillingSideSheet from '@/components/BillingSideSheet';
import HoldButton from '@/components/HoldButton';
import { QueueTableRowSkeleton } from '@/components/Skeleton';
import Snackbar from '@/components/Snackbar';
import styles from './queue.module.css';

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getBucket(status) {
  if (status === 'Completed') return 'completed';
  if (status === 'In-Consultation') return 'consultation';
  return 'waiting';
}

export default function QueuePage() {
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [billingAppointment, setBillingAppointment] = useState(null);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Queue shortcuts: 1-4 filter tabs (when not typing & sheet closed), Esc closes BillingSideSheet
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && billingAppointment) {
        e.preventDefault();
        setBillingAppointment(null);
        return;
      }
      if (billingAppointment || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === '1') setFilter('all');
      else if (e.key === '2') setFilter('waiting');
      else if (e.key === '3') setFilter('consultation');
      else if (e.key === '4') setFilter('completed');
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [billingAppointment]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getAppointments({ date: getTodayIsoDate() });
        if (!cancelled) {
          setAppointments(res?.appointments || []);
        }
      } catch {
        // Keep empty list if server is unavailable
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    let waiting = 0;
    let consultation = 0;
    let completed = 0;

    for (const appt of appointments) {
      const bucket = getBucket(appt.status);
      if (bucket === 'completed') completed += 1;
      else if (bucket === 'consultation') consultation += 1;
      else waiting += 1;
    }

    return {
      all: appointments.length,
      waiting,
      consultation,
      completed,
    };
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    if (filter === 'all') return appointments;
    return appointments.filter((appt) => getBucket(appt.status) === filter);
  }, [appointments, filter]);

  const handleStatusChange = async (appointmentId, nextStatus) => {
    setUpdatingId(appointmentId);
    try {
      const res = await updateAppointment(appointmentId, {
        status: nextStatus,
      });
      const updated = res?.appointment;
      setAppointments((prev) =>
        prev.map((item) =>
          item._id === appointmentId
            ? updated || { ...item, status: nextStatus }
            : item
        )
      );
      setSnackbarMessage(
        nextStatus === 'In-Consultation'
          ? res?.bill
            ? `Consultation started. Bill created (₹${Number(res.bill.dueAmount ?? res.bill.grandTotal ?? 0).toLocaleString('en-IN')} due).`
            : 'Consultation started.'
          : 'Visit marked as completed.'
      );
    } catch (err) {
      setSnackbarMessage(err.message || 'Failed to update status.');
    } finally {
      setUpdatingId('');
    }
  };

  const handleBillSettled = (appointmentId) => {
    setAppointments((prev) =>
      prev.map((item) =>
        item._id === appointmentId ? { ...item, status: 'Completed' } : item
      )
    );
    setBillingAppointment(null);
    setSnackbarMessage('Bill settled and visit completed.');
  };

  const filterChips = [
    { key: 'all', label: `All (${counts.all})` },
    { key: 'waiting', label: `Waiting (${counts.waiting})` },
    { key: 'consultation', label: `In Consultation (${counts.consultation})` },
    { key: 'completed', label: `Completed (${counts.completed})` },
  ];

  return (
    <>
      <div className={styles.container}>
        {/* Top Filter Chips Row */}
        <div className={styles.toolbar}>
          <div
            className={styles.filterGroup}
            role="group"
            aria-label="Filter queue by status"
          >
            {filterChips.map((chip) => {
              const active = filter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(chip.key)}
                  className={`${styles.filterChip} ${
                    active ? styles.filterChipActive : styles.filterChipIdle
                  }`}
                >
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          <Link href="/booking" className={styles.newBookingBtn}>
            <Plus size={18} aria-hidden="true" />
            <span>New Walk-In Booking</span>
          </Link>
        </div>

        {/* Queue Table */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead className={styles.thead}>
              <tr>
                <th scope="col" className={styles.th}>
                  Token
                </th>
                <th scope="col" className={styles.th}>
                  Patient
                </th>
                <th scope="col" className={styles.th}>
                  Relation
                </th>
                <th scope="col" className={styles.th}>
                  Chief Problem
                </th>
                <th scope="col" className={styles.th}>
                  Assigned Doctor
                </th>
                <th scope="col" className={styles.th}>
                  Status
                </th>
                <th scope="col" className={`${styles.th} ${styles.thRight}`}>
                  Quick Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <QueueTableRowSkeleton count={5} />
              ) : filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.emptyBox}>
                    No patients in this queue filter for today.
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((appt) => {
                  const bucket = getBucket(appt.status);
                  const isBillingOpen = billingAppointment?._id === appt._id;
                  const tokenText = `#${String(appt.tokenNumber ?? 0).padStart(2, '0')}`;
                  const patientName = appt.patientId?.fullName || 'Patient';
                  const patientUhid = appt.patientId?.uhid || '—';
                  const relation = appt.patientId?.relation || 'Self';
                  const problem =
                    appt.chiefComplaint || 'General Consultation';
                  const doctorName = appt.doctorId?.name || 'Doctor';

                  return (
                    <tr
                      key={appt._id}
                      className={
                        isBillingOpen
                          ? styles.trBilling
                          : bucket === 'consultation'
                            ? styles.trActive
                            : styles.tr
                      }
                    >
                      <td className={styles.td}>
                        <span
                          className={`${styles.tokenCircle} ${
                            bucket === 'completed'
                              ? styles.tokenCompleted
                              : bucket === 'consultation'
                                ? styles.tokenConsultation
                                : styles.tokenWaiting
                          }`}
                        >
                          {tokenText}
                        </span>
                      </td>

                      <td className={styles.td}>
                        <p className={styles.patientName}>{patientName}</p>
                        <p className={styles.patientUhid}>{patientUhid}</p>
                      </td>

                      <td className={`${styles.td} ${styles.cellMuted}`}>
                        {relation}
                      </td>

                      <td className={`${styles.td} ${styles.cellText}`}>
                        {problem}
                      </td>

                      <td className={`${styles.td} ${styles.cellText}`}>
                        {doctorName}
                      </td>

                      <td className={styles.td}>
                        <span
                          className={`${styles.statusPill} ${
                            bucket === 'completed'
                              ? styles.statusCompleted
                              : bucket === 'consultation'
                                ? styles.statusConsultation
                                : styles.statusWaiting
                          }`}
                        >
                          {bucket === 'completed'
                            ? 'Completed'
                            : bucket === 'consultation'
                              ? 'In Consultation'
                              : 'Waiting'}
                        </span>
                      </td>

                      <td className={styles.tdRight}>
                        <div className={styles.actionGroup}>
                          {bucket === 'waiting' ? (
                            <button
                              type="button"
                              disabled={updatingId === appt._id}
                              onClick={() =>
                                handleStatusChange(appt._id, 'In-Consultation')
                              }
                              className={styles.startConsultBtn}
                            >
                              Start Consult
                            </button>
                          ) : bucket === 'consultation' ? (
                            <HoldButton
                              compact
                              duration={2000}
                              loading={updatingId === appt._id}
                              onComplete={() =>
                                handleStatusChange(appt._id, 'Completed')
                              }
                              label="Mark Completed"
                              holdingLabel="Hold…"
                              loadingLabel="Completing…"
                            />
                          ) : null}

                          <button
                            type="button"
                            onClick={() => setBillingAppointment(appt)}
                            className={styles.openBillingBtn}
                          >
                            Open Billing
                          </button>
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

      {billingAppointment ? (
        <BillingSideSheet
          appointment={billingAppointment}
          onClose={() => setBillingAppointment(null)}
          onSettled={handleBillSettled}
        />
      ) : null}

      <Snackbar
        message={snackbarMessage}
        onClose={() => setSnackbarMessage('')}
      />
    </>
  );
}

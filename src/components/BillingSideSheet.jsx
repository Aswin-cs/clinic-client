'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Plus,
  Printer,
  User,
  X,
} from 'lucide-react';
import { getBills, saveBill, updateAppointment } from '@/lib/api';
import styles from './BillingSideSheet.module.css';

const PAYMENT_MODES = ['Cash', 'UPI', 'Card'];
const QUICK_ADD_PROCEDURES = [
  { description: 'Routine Scaling', unitPrice: 800 },
  { description: 'Composite Filling', unitPrice: 1200 },
];

const emptySubscribe = () => () => {};
const getReceiptDateLabel = () =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

export default function BillingSideSheet({
  appointment,
  onClose,
  onSettled,
}) {
  const defaultFee = Number(appointment?.doctorId?.consultationFee ?? 500);
  const [items, setItems] = useState([
    {
      description: appointment?.chiefComplaint
        ? `Consultation (${appointment.chiefComplaint})`
        : 'Consultation',
      unitPrice: defaultFee,
    },
  ]);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [amountPaid, setAmountPaid] = useState(String(defaultFee));
  const [invoiceNumber, setInvoiceNumber] = useState(
    `INV-${String(appointment?.tokenNumber ?? 1).padStart(3, '0')}`
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!appointment?._id) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await getBills({ appointmentId: appointment._id });
        if (cancelled) return;
        const existing = res?.bills?.[0];
        if (existing) {
          if (existing.invoiceNumber) {
            setInvoiceNumber(existing.invoiceNumber);
          }
          if (existing.items?.length > 0) {
            setItems(
              existing.items.map((item) => ({
                description: item.description,
                unitPrice: Number(item.unitPrice ?? item.amount ?? 0),
              }))
            );
          }
          if (existing.paymentMethod && existing.paymentMethod !== 'None') {
            setPaymentMode(existing.paymentMethod);
          }
          const totalAmt = Number(existing.grandTotal ?? 0);
          const storedPaid =
            existing.amountPaid !== undefined
              ? Number(existing.amountPaid)
              : existing.paymentStatus === 'Paid'
                ? totalAmt
                : 0;
          setAmountPaid(String(storedPaid));
        }
      } catch {
        // Ignore if bill hasn't been created yet
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [appointment?._id]);

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Math.max(0, Number(item.unitPrice) || 0),
        0
      ),
    [items]
  );

  const paidAmount = Math.max(0, Number(amountPaid) || 0);
  const balanceDue = Math.max(0, totalAmount - paidAmount);

  const patient = appointment?.patientId;
  const doctor = appointment?.doctorId;
  const genderInitial = patient?.gender ? patient.gender[0].toUpperCase() : '';
  const dateLabel = useSyncExternalStore(
    emptySubscribe,
    getReceiptDateLabel,
    () => ''
  );

  const handleItemChange = (index, field, value) => {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              [field]:
                field === 'unitPrice' ? Math.max(0, Number(value) || 0) : value,
            }
          : item
      )
    );
  };

  const handleAddBlankProcedure = () => {
    setItems((prev) => [...prev, { description: '', unitPrice: 0 }]);
  };

  const handleQuickAdd = (proc) => {
    setItems((prev) => [
      ...prev,
      { description: proc.description, unitPrice: proc.unitPrice },
    ]);
  };

  const handleSaveAndComplete = async () => {
    if (!appointment?._id) return;
    setError('');
    setIsSaving(true);

    try {
      const cleanedItems = items
        .filter((item) => item.description.trim())
        .map((item) => ({
          description: item.description.trim(),
          quantity: 1,
          unitPrice: Math.max(0, Number(item.unitPrice) || 0),
        }));

      if (appointment.status !== 'Completed') {
        await updateAppointment(appointment._id, { status: 'Completed' });
      }

      const billRes = await saveBill({
        appointmentId: appointment._id,
        patientId: patient?._id,
        items: cleanedItems,
        amountPaid: paidAmount,
        dueAmount: balanceDue,
        paymentMethod: paymentMode,
        paymentStatus:
          balanceDue === 0
            ? 'Paid'
            : paidAmount > 0
              ? 'Partially Paid'
              : 'Pending',
      });

      if (onSettled) {
        onSettled(appointment._id, billRes?.bill || null);
      }
    } catch (err) {
      setError(err.message || 'Unable to complete visit.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!appointment) return null;

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Settle Bill Side Sheet"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <aside className={styles.sheet}>
        <div className={styles.sheetBody}>
          {/* 1. Top M3 Sheet Header */}
          <header className={styles.sheetHeader}>
            <div className={styles.headerTopRow}>
              <div className={styles.headerLeft}>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close side sheet"
                  className={styles.closeBtn}
                >
                  <X size={20} aria-hidden="true" />
                </button>
                <h1 className={styles.sheetTitle}>
                  Settle Bill • {invoiceNumber}
                </h1>
              </div>

              <span
                className={
                  balanceDue === 0
                    ? styles.statusBadgeSettled
                    : styles.statusBadgePending
                }
              >
                {balanceDue === 0 ? (
                  <CheckCircle2 size={16} aria-hidden="true" />
                ) : (
                  <Clock size={16} aria-hidden="true" />
                )}
                <span>
                  {balanceDue === 0 ? 'Settled' : 'Unpaid Balance'}
                </span>
              </span>
            </div>

            <div className={styles.patientBar}>
              <User
                size={18}
                className={styles.patientBarIcon}
                aria-hidden="true"
              />
              <p className={styles.patientBarText}>
                {patient?.fullName || 'Patient'} ({patient?.age ?? '—'}
                {genderInitial} • {patient?.uhid || '—'}) • Token #
                {appointment.tokenNumber} • {doctor?.name || 'Doctor'} •{' '}
                {appointment.chiefComplaint || 'General Consultation'}
              </p>
              <Link
                href={`/bill/${appointment._id}`}
                style={{
                  marginLeft: 'auto',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--primary)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>Open Bill &amp; Rx</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </header>

          {/* 2. Internal Columns: Charge Editor + Live Receipt */}
          <div className={styles.columns}>
            {/* Left Column: Charge Editor */}
            <section
              aria-labelledby="editor-heading"
              className={styles.editorCol}
            >
              <h2 id="editor-heading" className={styles.sectionTitle}>
                Procedure Charges
              </h2>

              <div className={styles.chargeRows}>
                {items.map((item, idx) => (
                  <div key={idx} className={styles.chargeRow}>
                    <div className={styles.descCol}>
                      <label
                        htmlFor={`proc-${idx}`}
                        className={styles.floatingLabelSurface}
                      >
                        Procedure / Service
                      </label>
                      <input
                        id={`proc-${idx}`}
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          handleItemChange(idx, 'description', e.target.value)
                        }
                        placeholder="Procedure description"
                        className={styles.descInput}
                      />
                    </div>

                    <div className={styles.amtCol}>
                      <label
                        htmlFor={`amt-${idx}`}
                        className={styles.floatingLabelSurface}
                      >
                        Amount (₹)
                      </label>
                      <div className={styles.amtBox}>
                        <span className={styles.rupeePrefix}>₹</span>
                        <input
                          id={`amt-${idx}`}
                          type="number"
                          min="0"
                          value={item.unitPrice}
                          onChange={(e) =>
                            handleItemChange(idx, 'unitPrice', e.target.value)
                          }
                          className={styles.amtInput}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.quickAddGroup}>
                <button
                  type="button"
                  onClick={handleAddBlankProcedure}
                  className={styles.addProcBtn}
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>Add Procedure</span>
                </button>

                <div className={styles.quickAddRow}>
                  <span className={styles.quickAddLabel}>Quick add:</span>
                  {QUICK_ADD_PROCEDURES.map((proc) => (
                    <button
                      key={proc.description}
                      type="button"
                      onClick={() => handleQuickAdd(proc)}
                      className={styles.quickAddChip}
                    >
                      + {proc.description.split(' ').slice(-1)[0]} ₹
                      {proc.unitPrice.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment & Settlement Tonal Card */}
              <div className={styles.paymentCard}>
                <div>
                  <span className={styles.fieldLabel}>Payment Mode</span>
                  <div
                    role="group"
                    aria-label="Payment mode"
                    className={styles.segmentedPay}
                  >
                    {PAYMENT_MODES.map((mode, idx) => {
                      const active = paymentMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setPaymentMode(mode)}
                          className={`${styles.segPayBtn} ${
                            active ? styles.segPayActive : styles.segPayIdle
                          } ${
                            idx < PAYMENT_MODES.length - 1
                              ? styles.segPayDivider
                              : ''
                          }`}
                        >
                          {active ? (
                            <Check size={16} aria-hidden="true" />
                          ) : null}
                          <span>{mode}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ position: 'relative', marginTop: '4px' }}>
                  <label
                    htmlFor="sheet-paid-input"
                    className={styles.floatingLabelLow}
                  >
                    Amount Paid Now
                  </label>
                  <div className={styles.amtBox}>
                    <span className={styles.rupeePrefix}>₹</span>
                    <input
                      id="sheet-paid-input"
                      type="number"
                      min="0"
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      className={styles.paidInput}
                    />
                  </div>
                </div>

                <div className={styles.settlementRow}>
                  <span className={styles.fieldLabel}>Settlement Status</span>
                  <span
                    className={
                      balanceDue === 0
                        ? styles.statusBadgeSettled
                        : styles.statusBadgePending
                    }
                  >
                    {balanceDue === 0 ? (
                      <CheckCircle2 size={16} aria-hidden="true" />
                    ) : (
                      <AlertTriangle size={16} aria-hidden="true" />
                    )}
                    <span className={styles.tabular}>
                      Balance Due: ₹{balanceDue.toLocaleString('en-IN')}
                    </span>
                  </span>
                </div>
              </div>
            </section>

            {/* Right Column: Live Receipt */}
            <section
              aria-labelledby="receipt-heading"
              className={styles.receiptCol}
            >
              <span className={styles.sectionTitle}>Live Receipt</span>
              <article className={styles.receiptCard}>
                <header className={styles.receiptHeader}>
                  <div className={styles.receiptTitleRow}>
                    <h2 id="receipt-heading" className={styles.receiptClinic}>
                      Arogya Dental Clinic
                    </h2>
                    <span className={styles.receiptInvoice}>
                      {invoiceNumber}
                    </span>
                  </div>
                  <p className={styles.receiptMeta}>
                    {dateLabel} • Token #{appointment.tokenNumber}
                  </p>
                  <p className={styles.receiptPatient}>
                    Patient: {patient?.fullName || 'Patient'} (
                    {patient?.uhid || '—'})
                  </p>
                </header>

                <table className={styles.receiptTable}>
                  <thead>
                    <tr>
                      <th scope="col" className={styles.receiptTh}>
                        Item
                      </th>
                      <th
                        scope="col"
                        className={`${styles.receiptTh} ${styles.receiptThRight}`}
                      >
                        Amt
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={idx}>
                        <td className={styles.receiptTd}>
                          {item.description || 'Procedure'}
                        </td>
                        <td className={styles.receiptTdAmt}>
                          ₹
                          {Math.max(
                            0,
                            Number(item.unitPrice) || 0
                          ).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className={styles.receiptTotals}>
                  <div className={styles.totalLine}>
                    <span>GST (Exempt / Clinical)</span>
                    <span>₹0</span>
                  </div>
                  <div className={`${styles.totalLine} ${styles.totalBold}`}>
                    <span>Total</span>
                    <span>₹{totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                  <div className={styles.totalLine}>
                    <span>Paid ({paymentMode})</span>
                    <span className={styles.paidText}>
                      ₹{paidAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className={styles.balanceRow}>
                    <span>Balance Due</span>
                    <span
                      className={
                        balanceDue > 0 ? styles.balanceError : styles.balanceOk
                      }
                    >
                      ₹{balanceDue.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </article>
            </section>
          </div>

          {error ? (
            <p
              role="alert"
              style={{ color: 'var(--error)', fontSize: '13px', fontWeight: 500 }}
            >
              {error}
            </p>
          ) : null}
        </div>

        {/* Sticky Bottom Action Bar */}
        <footer className={styles.sheetFooter}>
          <Link
            href={`/bill/${appointment._id}`}
            className={styles.outlineBtn}
            style={{ textDecoration: 'none' }}
          >
            <ArrowUpRight size={17} aria-hidden="true" />
            <span>Full Bill &amp; Rx</span>
          </Link>

          <button
            type="button"
            onClick={() =>
              window.open(`/print/${appointment._id}`, '_blank', 'noopener,noreferrer')
            }
            className={styles.outlineBtn}
          >
            <Printer size={18} aria-hidden="true" />
            <span>Print Receipt</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveAndComplete}
            className={styles.primaryBtn}
          >
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>
              {isSaving ? 'Saving...' : 'Save & Complete Visit'}
            </span>
          </button>
        </footer>
      </aside>
    </div>
  );
}

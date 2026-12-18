'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Download,
  HeartPulse,
  Printer,
} from 'lucide-react';
import {
  getAppointments,
  getBills,
  getVisitByAppointment,
} from '@/lib/api';
import styles from './print.module.css';

function formatReceiptDate(isoDate) {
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
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

function formatInr(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function PrintInvoiceContent() {
  const { id } = useParams();
  const router = useRouter();

  const [bill, setBill] = useState(null);
  const [appointment, setAppointment] = useState(null);
  const [visit, setVisit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return undefined;
    let cancelled = false;

    (async () => {
      try {
        const [billsRes, apptsRes] = await Promise.all([
          getBills(),
          getAppointments(),
        ]);
        if (cancelled) return;

        const allBills = billsRes?.bills || [];
        const allAppts = apptsRes?.appointments || [];

        const matchedBill = allBills.find(
          (b) =>
            b._id === id ||
            b.invoiceNumber === id ||
            b.appointmentId?._id === id ||
            b.appointmentId === id
        );

        const matchedAppt =
          allAppts.find(
            (a) =>
              a._id === id ||
              a._id === matchedBill?.appointmentId?._id ||
              a._id === matchedBill?.appointmentId
          ) || null;

        setBill(matchedBill || null);
        setAppointment(matchedAppt);

        if (matchedAppt?._id) {
          try {
            const vRes = await getVisitByAppointment(matchedAppt._id);
            if (!cancelled) {
              setVisit(vRes?.visit || null);
            }
          } catch {
            // Optional visit record
          }
        }
      } catch {
        // Keep graceful fallback
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const invoiceNumber =
    bill?.invoiceNumber ||
    (appointment?.tokenNumber
      ? `INV-${String(appointment.tokenNumber).padStart(3, '0')}`
      : id || 'INV-001');

  const patient = bill?.patientId || appointment?.patientId;
  const doctor = appointment?.doctorId || visit?.doctorId;
  const genderInitial = patient?.gender ? patient.gender[0].toUpperCase() : '';

  const items =
    bill?.items?.length > 0
      ? bill.items
      : [
          {
            description:
              appointment?.chiefComplaint || 'Specialist Consultation',
            quantity: 1,
            unitPrice: Number(doctor?.consultationFee ?? 500),
            amount: Number(doctor?.consultationFee ?? 500),
          },
        ];

  const subTotal =
    bill?.subTotal ??
    items.reduce(
      (sum, item) =>
        sum + Number(item.amount ?? Number(item.quantity || 1) * Number(item.unitPrice || 0)),
      0
    );
  const discount = Number(bill?.discount ?? 0);
  const netPayable =
    bill?.grandTotal ?? Math.max(0, subTotal - discount);
  const paymentStatus = bill?.paymentStatus || 'Pending';
  const amountPaid = paymentStatus === 'Paid' ? netPayable : 0;
  const balanceDue = Math.max(0, netPayable - amountPaid);
  const paymentMethod =
    bill?.paymentMethod && bill.paymentMethod !== 'None'
      ? bill.paymentMethod
      : 'UPI';

  return (
    <div className={styles.page}>
      {/* Top M3 Action Bar */}
      <header className={styles.actionBar}>
        <div className={styles.actionBarLeft}>
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Back to billing"
            className={styles.backBtn}
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <h1 className={styles.actionBarTitle}>
            Invoice Preview • {invoiceNumber}
          </h1>
        </div>

        <div className={styles.actionBarRight}>
          <button
            type="button"
            onClick={() => window.print()}
            className={styles.outlineBtn}
          >
            <Download size={18} aria-hidden="true" />
            <span>Download PDF</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className={styles.primaryBtn}
          >
            <Printer size={18} aria-hidden="true" />
            <span>Print Receipt</span>
          </button>
        </div>
      </header>

      {/* Center Stage: A5-Proportioned White Paper Receipt Sheet */}
      <main className={styles.mainStage}>
        {isLoading ? (
          <div className={styles.receiptSheet}>Loading invoice receipt...</div>
        ) : (
          <article
            aria-label={`Digital Bill Receipt ${invoiceNumber}`}
            className={styles.receiptSheet}
          >
            {/* 1. Clinic Letterhead Header */}
            <header className={styles.letterhead}>
              <div className={styles.clinicBrand}>
                <div className={styles.brandIconBox}>
                  <HeartPulse size={24} aria-hidden="true" />
                </div>
                <div className={styles.clinicDetails}>
                  <h2 className={styles.clinicName}>
                    CarePlus Dental &amp; Polyclinic
                  </h2>
                  <p className={styles.clinicAddress}>
                    2nd Floor, MG Road, Kochi, Kerala • Ph: +91 484 235 8890
                  </p>
                  <p className={styles.clinicReg}>Reg No: KL/CLI/2026/084</p>
                </div>
              </div>

              <div className={styles.letterheadRight}>
                <span className={styles.taxTitle}>TAX INVOICE / RECEIPT</span>
                <span
                  className={
                    paymentStatus === 'Paid'
                      ? styles.statusPaid
                      : paymentStatus === 'Partially Paid'
                        ? styles.statusPartial
                        : styles.statusUnpaid
                  }
                >
                  {paymentStatus === 'Paid'
                    ? 'PAID IN FULL'
                    : paymentStatus === 'Partially Paid'
                      ? 'PARTIAL PAYMENT'
                      : 'PAYMENT PENDING'}
                </span>
              </div>
            </header>

            {/* 2. Patient & Visit Metadata Grid */}
            <section
              aria-label="Patient and visit details"
              className={styles.metaBox}
            >
              <div className={styles.metaGrid}>
                <dl className={styles.metaList}>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Patient Name</dt>
                    <dd className={styles.metaValStrong}>
                      {patient?.fullName || 'Patient'}
                      {patient?.age
                        ? ` (${patient.age}${genderInitial} • ${patient.relation || 'Self'})`
                        : ''}
                    </dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Patient ID</dt>
                    <dd className={styles.metaValMono}>
                      {patient?.uhid || '—'}
                    </dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Mobile</dt>
                    <dd className={styles.metaValMono}>
                      {formatIndianPhone(patient?.phone)}
                    </dd>
                  </div>
                </dl>

                <dl className={`${styles.metaList} ${styles.metaListRight}`}>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Invoice No</dt>
                    <dd className={styles.metaValPrimary}>{invoiceNumber}</dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Date &amp; Token</dt>
                    <dd className={styles.metaVal}>
                      {formatReceiptDate(
                        bill?.createdAt || appointment?.appointmentDate
                      )}{' '}
                      {appointment?.tokenNumber
                        ? `• Token #${appointment.tokenNumber}`
                        : ''}
                    </dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Consulting Doctor</dt>
                    <dd className={styles.metaValStrong}>
                      {doctor?.name || 'Consulting Doctor'}
                      {doctor?.specialization
                        ? ` (${doctor.specialization})`
                        : ''}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className={styles.diagnosisStrip}>
                <span className={styles.diagLabel}>
                  Diagnosis / Procedure:
                </span>
                <span className={styles.diagText}>
                  {visit?.diagnosis ||
                    appointment?.chiefComplaint ||
                    'Clinical Consultation'}
                </span>
              </div>
            </section>

            {/* 3. Itemized Charges Table */}
            <section aria-label="Itemized charges">
              <div className={styles.tableBox}>
                <table className={styles.table}>
                  <thead className={styles.thead}>
                    <tr>
                      <th scope="col" className={styles.th} style={{ width: 56 }}>
                        #
                      </th>
                      <th scope="col" className={styles.th}>
                        Treatment / Service Description
                      </th>
                      <th
                        scope="col"
                        className={`${styles.th} ${styles.thCenter}`}
                      >
                        Qty
                      </th>
                      <th
                        scope="col"
                        className={`${styles.th} ${styles.thRight}`}
                      >
                        Amount (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const lineAmt = Number(
                        item.amount ??
                          Number(item.quantity || 1) * Number(item.unitPrice || 0)
                      );
                      return (
                        <tr key={idx} className={styles.tr}>
                          <td className={styles.tdIndex}>
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className={styles.tdDesc}>{item.description}</td>
                          <td className={styles.tdQty}>{item.quantity || 1}</td>
                          <td className={styles.tdAmt}>{formatInr(lineAmt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 4. Payment Breakdown & Transaction Summary */}
            <section
              aria-label="Payment breakdown and summary"
              className={styles.summaryGrid}
            >
              <div className={styles.summaryLeft}>
                <div className={styles.payBadgeRow}>
                  <span className={styles.paidMethodChip}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>
                      {paymentStatus === 'Paid'
                        ? `Paid via ${paymentMethod}`
                        : `Mode: ${paymentMethod}`}
                    </span>
                  </span>
                </div>

                {visit?.followUpDate ? (
                  <div className={styles.followUpBox}>
                    <CalendarClock
                      size={18}
                      className={styles.followUpIcon}
                      aria-hidden="true"
                    />
                    <div>
                      <p className={styles.followUpLabel}>
                        Next Follow-Up Sitting
                      </p>
                      <p className={styles.followUpDate}>
                        {formatReceiptDate(visit.followUpDate)}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className={styles.summaryRight}>
                <div className={styles.totalRow}>
                  <span>Subtotal</span>
                  <span className={styles.monoAmt}>{formatInr(subTotal)}</span>
                </div>

                <div className={styles.totalRow}>
                  <span>Discount</span>
                  <span className={styles.monoAmt}>
                    - {formatInr(discount)}
                  </span>
                </div>

                <div className={styles.netPayableRow}>
                  <span>Net Payable</span>
                  <span className={styles.monoAmt}>{formatInr(netPayable)}</span>
                </div>

                <div className={styles.paidTodayRow}>
                  <span>Amount Paid Today</span>
                  <span className={styles.paidTodayAmt}>
                    {formatInr(amountPaid)}
                  </span>
                </div>

                <div
                  className={
                    balanceDue > 0
                      ? styles.balanceDueBanner
                      : styles.balanceClearedBanner
                  }
                >
                  <span>Balance Due</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                    {formatInr(balanceDue)}
                  </span>
                </div>
              </div>
            </section>

            {/* 5. Receipt Footer */}
            <footer className={styles.receiptFooter}>
              <p className={styles.footerNote}>
                This is a computer-generated receipt. Please bring this slip on
                your next sitting.
              </p>
              <span className={styles.signatory}>
                Authorized Signatory • Reception Desk
              </span>
            </footer>
          </article>
        )}
      </main>
    </div>
  );
}

export default function PrintInvoicePage() {
  return (
    <Suspense
      fallback={
        <div className={styles.page}>
          <main className={styles.mainStage}>
            <div className={styles.receiptSheet}>Loading invoice receipt...</div>
          </main>
        </div>
      }
    >
      <PrintInvoiceContent />
    </Suspense>
  );
}

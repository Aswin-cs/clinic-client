'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Download,
  HeartPulse,
  Loader2,
  Printer,
  Stethoscope,
} from 'lucide-react';
import {
  getAppointments,
  getBills,
  getVisitByAppointment,
} from '@/lib/api';
import { Skeleton } from '@/components/Skeleton';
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

function ReceiptLoadingSkeleton() {
  return (
    <div
      className={styles.receiptSheet}
      role="status"
      aria-live="polite"
      aria-label="Generating invoice preview"
    >
      <div className={styles.loadingLinearTrack} aria-hidden="true">
        <div className={styles.loadingLinearBar} />
      </div>

      <div className={styles.loadingStatusRow}>
        <span className={styles.loadingBrand}>
          <svg
            className={styles.loadingSpinner}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle className={styles.loadingSpinnerTrack} cx="12" cy="12" r="9" />
            <circle className={styles.loadingSpinnerArc} cx="12" cy="12" r="9" />
          </svg>
          <span>Preparing digital invoice receipt...</span>
        </span>
        <Skeleton variant="pill" width={98} height={24} />
      </div>

      <div className={styles.letterhead} style={{ borderBottom: 0, paddingBottom: 0 }}>
        <div className={styles.clinicBrand} style={{ flex: 1 }}>
          <Skeleton variant="rect" width={52} height={52} style={{ borderRadius: 14 }} />
          <div className={styles.loadingBlock} style={{ flex: 1, maxWidth: 280 }}>
            <Skeleton width="78%" height={24} />
            <Skeleton width="95%" height={12} />
            <Skeleton width="45%" height={18} />
          </div>
        </div>
        <div className={styles.loadingBlock} style={{ width: 150, alignItems: 'flex-end' }}>
          <Skeleton width="90%" height={14} />
          <Skeleton variant="pill" width={120} height={26} />
        </div>
      </div>

      <div className={styles.metaBox}>
        <div className={styles.loadingGrid}>
          <div className={styles.loadingBlock}>
            <Skeleton width="88%" height={14} />
            <Skeleton width="70%" height={14} />
            <Skeleton width="76%" height={14} />
          </div>
          <div className={styles.loadingBlock}>
            <Skeleton width="82%" height={14} />
            <Skeleton width="86%" height={14} />
            <Skeleton width="72%" height={14} />
          </div>
        </div>
      </div>

      <div className={styles.tableBox} style={{ padding: '16px' }}>
        <div className={styles.loadingBlock}>
          <Skeleton width="100%" height={22} />
          <Skeleton width="100%" height={18} />
          <Skeleton width="100%" height={18} />
          <Skeleton width="100%" height={18} />
        </div>
      </div>

      <div className={styles.summaryGrid}>
        <div className={styles.summaryLeft}>
          <Skeleton variant="pill" width={132} height={28} />
          <Skeleton width="85%" height={56} style={{ borderRadius: 12 }} />
        </div>
        <div className={styles.summaryCard}>
          <Skeleton width="100%" height={16} />
          <Skeleton width="100%" height={16} />
          <Skeleton width="100%" height={20} />
          <Skeleton width="100%" height={36} style={{ borderRadius: 10 }} />
        </div>
      </div>
    </div>
  );
}

function PrintInvoiceContent() {
  const { id } = useParams();
  const router = useRouter();

  const [bill, setBill] = useState(null);
  const [appointment, setAppointment] = useState(null);
  const [visit, setVisit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const receiptRef = useRef(null);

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
        sum +
        Number(
          item.amount ??
            Number(item.quantity || 1) * Number(item.unitPrice || 0)
        ),
      0
    );
  const discount = Number(bill?.discount ?? 0);
  const netPayable = bill?.grandTotal ?? Math.max(0, subTotal - discount);
  const paymentStatus = bill?.paymentStatus || 'Pending';
  const amountPaid =
    bill?.amountPaid !== undefined && bill?.amountPaid !== null
      ? Number(bill.amountPaid)
      : paymentStatus === 'Paid'
        ? netPayable
        : 0;
  const balanceDue =
    bill?.dueAmount !== undefined && bill?.dueAmount !== null
      ? Math.max(0, Number(bill.dueAmount))
      : Math.max(0, netPayable - amountPaid);
  const paymentMethod =
    bill?.paymentMethod && bill.paymentMethod !== 'None'
      ? bill.paymentMethod
      : 'UPI';

  const handleDownloadPdf = async () => {
    if (!receiptRef.current || isLoading || isDownloading) return;
    setIsDownloading(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
          const fixStyle = clonedDoc.createElement('style');
          fixStyle.textContent = `
            [data-receipt-sheet],
            [data-receipt-sheet] *,
            [data-receipt-sheet]::before,
            [data-receipt-sheet]::after {
              animation: none !important;
              transition: none !important;
              opacity: 1 !important;
              transform: none !important;
            }
          `;
          clonedDoc.head.appendChild(fixStyle);

          const clonedSheet = clonedDoc.querySelector('[data-receipt-sheet]');
          if (clonedSheet) {
            clonedSheet.style.boxShadow = 'none';
            clonedSheet.style.borderRadius = '12px';
          }
        },
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 12;
      const maxWidth = pageWidth - margin * 2;
      const maxHeight = pageHeight - margin * 2;

      let renderWidth = maxWidth;
      let renderHeight = (canvas.height * renderWidth) / canvas.width;

      if (renderHeight > maxHeight) {
        const ratio = maxHeight / renderHeight;
        renderWidth *= ratio;
        renderHeight = maxHeight;
      }

      const xOffset = (pageWidth - renderWidth) / 2;
      pdf.addImage(imgData, 'PNG', xOffset, margin, renderWidth, renderHeight);

      const safeName = String(invoiceNumber || 'invoice').replace(
        /[^a-zA-Z0-9_-]/g,
        '-'
      );
      pdf.save(`${safeName}.pdf`);
    } catch {
      window.print();
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className={styles.page}>
      {/* Sticky Frosted M3 Action Bar */}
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
          <div className={styles.actionBarTitleGroup}>
            <h1 className={styles.actionBarTitle}>
              Invoice Preview • {invoiceNumber}
            </h1>
            <span className={styles.actionBarSub}>
              A5 Print-Ready Digital Receipt
            </span>
          </div>
        </div>

        <div className={styles.actionBarRight}>
          <button
            type="button"
            disabled={isLoading || isDownloading}
            onClick={handleDownloadPdf}
            className={styles.outlineBtn}
          >
            {isDownloading ? (
              <Loader2
                size={18}
                className={styles.loadingSpinner}
                aria-hidden="true"
              />
            ) : (
              <Download size={18} aria-hidden="true" />
            )}
            <span>{isDownloading ? 'Generating PDF...' : 'Download PDF'}</span>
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
          <ReceiptLoadingSkeleton />
        ) : (
          <article
            ref={receiptRef}
            data-receipt-sheet
            aria-label={`Digital Bill Receipt ${invoiceNumber}`}
            className={styles.receiptSheet}
          >
            <div className={styles.receiptRibbon} aria-hidden="true" />

            {/* 1. Clinic Letterhead Header */}
            <header className={styles.letterhead}>
              <div className={styles.clinicBrand}>
                <div className={styles.brandIconBox}>
                  <HeartPulse size={26} aria-hidden="true" />
                </div>
                <div className={styles.clinicDetails}>
                  <h2 className={styles.clinicName}>
                    CarePlus Dental &amp; Polyclinic
                  </h2>
                  <p className={styles.clinicAddress}>
                    2nd Floor, MG Road, Kochi, Kerala • Ph: +91 484 235 8890
                  </p>
                  <span className={styles.clinicReg}>
                    Reg No: KL/CLI/2026/084
                  </span>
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
                <Stethoscope
                  size={16}
                  className={styles.diagIcon}
                  aria-hidden="true"
                />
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
            <section
              aria-label="Itemized charges"
              className={styles.tableSection}
            >
              <div className={styles.tableBox}>
                <table className={styles.table}>
                  <thead className={styles.thead}>
                    <tr>
                      <th
                        scope="col"
                        className={styles.th}
                        style={{ width: 56 }}
                      >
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
                          Number(item.quantity || 1) *
                            Number(item.unitPrice || 0)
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
                <div className={styles.summaryLeftTop}>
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

                <div className={styles.signatoryBox}>
                  <span className={styles.signLine} aria-hidden="true" />
                  <span className={styles.signatory}>
                    Authorized Signatory • Reception Desk
                  </span>
                </div>
              </div>

              <div className={styles.summaryCard}>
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
                  <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                    {formatInr(balanceDue)}
                  </span>
                </div>
              </div>
            </section>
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
            <ReceiptLoadingSkeleton />
          </main>
        </div>
      }
    >
      <PrintInvoiceContent />
    </Suspense>
  );
}

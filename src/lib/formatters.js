export function getInitials(name = '', fallback = 'PT', { stripDoctorPrefix = false } = {}) {
  const cleaned = stripDoctorPrefix ? String(name).replace(/^Dr\.?\s*/i, '') : String(name);
  return (
    cleaned
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || fallback
  );
}

export function formatIndianPhone(digits, { withCountryCode = false, fallback = '—' } = {}) {
  if (!digits || digits.length !== 10) return digits || fallback;
  const spaced = `${digits.slice(0, 5)} ${digits.slice(5)}`;
  return withCountryCode ? `+91 ${spaced}` : spaced;
}

export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(isoDate) {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function getBillAmounts(bill) {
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

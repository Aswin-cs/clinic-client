import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDisplayDate,
  formatIndianPhone,
  getBillAmounts,
  getInitials,
  getTodayIsoDate,
} from '../src/lib/formatters.js';

describe('getInitials', () => {
  it('returns first two uppercase initials', () => {
    assert.equal(getInitials('Ananya Sharma'), 'AS');
    assert.equal(getInitials('Rahul Kumar Nair'), 'RK');
  });

  it('handles single-word and empty names with fallback', () => {
    assert.equal(getInitials('Meera'), 'M');
    assert.equal(getInitials(''), 'PT');
    assert.equal(getInitials('   ', 'DR'), 'DR');
  });

  it('strips doctor prefix when stripDoctorPrefix is enabled', () => {
    assert.equal(
      getInitials('Dr. Priya Iyer', 'DR', { stripDoctorPrefix: true }),
      'PI'
    );
    assert.equal(
      getInitials('Dr Kapoor', 'DR', { stripDoctorPrefix: true }),
      'K'
    );
  });
});

describe('formatIndianPhone', () => {
  it('formats 10-digit Indian numbers with spacing', () => {
    assert.equal(formatIndianPhone('9876543210'), '98765 43210');
    assert.equal(
      formatIndianPhone('9876543210', { withCountryCode: true }),
      '+91 98765 43210'
    );
  });

  it('returns raw non-10-digit input or fallback for empty values', () => {
    assert.equal(formatIndianPhone('12345'), '12345');
    assert.equal(formatIndianPhone(''), '—');
    assert.equal(formatIndianPhone(null, { fallback: 'N/A' }), 'N/A');
  });
});

describe('getTodayIsoDate', () => {
  it('returns a valid local YYYY-MM-DD date string', () => {
    const iso = getTodayIsoDate();
    assert.match(iso, /^\d{4}-\d{2}-\d{2}$/);
    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    assert.equal(iso, expected);
  });
});

describe('formatDisplayDate', () => {
  it('formats valid ISO dates in en-GB style', () => {
    assert.equal(formatDisplayDate('2026-12-28T00:00:00.000Z'), '28 Dec 2026');
  });

  it('returns em dash for missing or invalid dates', () => {
    assert.equal(formatDisplayDate(''), '—');
    assert.equal(formatDisplayDate('not-a-date'), '—');
  });
});

describe('getBillAmounts', () => {
  it('uses explicit amountPaid and dueAmount when present', () => {
    assert.deepEqual(
      getBillAmounts({ grandTotal: 1000, amountPaid: 400, dueAmount: 600 }),
      { grandTotal: 1000, paidAmt: 400, dueAmt: 600 }
    );
  });

  it('clamps negative dueAmount to 0', () => {
    assert.deepEqual(
      getBillAmounts({ grandTotal: 500, amountPaid: 500, dueAmount: -50 }),
      { grandTotal: 500, paidAmt: 500, dueAmt: 0 }
    );
  });

  it('infers paid and due values from paymentStatus when fields are omitted', () => {
    assert.deepEqual(
      getBillAmounts({ grandTotal: 750, paymentStatus: 'Paid' }),
      { grandTotal: 750, paidAmt: 750, dueAmt: 0 }
    );
    assert.deepEqual(
      getBillAmounts({ grandTotal: 750, paymentStatus: 'Pending' }),
      { grandTotal: 750, paidAmt: 0, dueAmt: 750 }
    );
  });
});

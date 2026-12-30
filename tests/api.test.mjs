import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  apiFetch,
  askAssistant,
  exportPatientsExcel,
  getAppointments,
  getBills,
  getDoctors,
  getMedicines,
  loginStaff,
  logoutStaff,
  searchPatients,
  sendOtp,
  verifyOtp,
} from '../src/lib/api.js';

const originalFetch = globalThis.fetch;
let calls = [];

function mockJsonResponse(data, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    json: async () => data,
  };
}

beforeEach(() => {
  calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    return mockJsonResponse({ ok: true });
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('apiFetch', () => {
  it('sends credentials and serializes JSON body', async () => {
    await apiFetch('/test', { method: 'POST', body: { a: 1 } });
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/api\/test$/);
    assert.equal(calls[0].options.credentials, 'include');
    assert.equal(calls[0].options.method, 'POST');
    assert.equal(calls[0].options.body, '{"a":1}');
    assert.equal(calls[0].options.headers['Content-Type'], 'application/json');
  });

  it('throws an Error with status and data on non-ok response', async () => {
    globalThis.fetch = async () =>
      mockJsonResponse({ message: 'Unauthorized' }, { ok: false, status: 401 });

    await assert.rejects(
      () => apiFetch('/protected'),
      (err) => {
        assert.equal(err.message, 'Unauthorized');
        assert.equal(err.status, 401);
        assert.deepEqual(err.data, { message: 'Unauthorized' });
        return true;
      }
    );
  });
});

describe('auth & OTP helpers', () => {
  it('calls login, logout, sendOtp, and verifyOtp with expected payloads', async () => {
    await loginStaff({ email: 'a@b.com', password: 'secret' });
    await logoutStaff();
    await sendOtp('9876543210');
    await verifyOtp({ phone: '9876543210', otp: '123456' });

    assert.match(calls[0].url, /\/auth\/login$/);
    assert.equal(calls[0].options.method, 'POST');
    assert.match(calls[1].url, /\/auth\/logout$/);
    assert.match(calls[2].url, /\/auth\/send-otp$/);
    assert.match(calls[3].url, /\/auth\/verify-otp$/);
  });
});

describe('clinic query builders', () => {
  it('builds URL query parameters cleanly', async () => {
    await getDoctors({ availableToday: true });
    await searchPatients('  raju  ', { page: 2, limit: 10 });
    await getMedicines({ search: 'dolo', category: 'Analgesic', inStockOnly: true, page: 3, limit: 5 });
    await getAppointments({ date: '2026-12-30', status: 'Waiting', search: 'fever', page: 2, limit: 5 });
    await getBills({ patientId: 'p1', paymentStatus: 'Partially Paid' });
    await askAssistant({ message: 'Check dues', patientIds: ['p1'] });

    assert.match(calls[0].url, /\/clinic\/doctors\?availableToday=true$/);
    assert.match(calls[1].url, /\/clinic\/patients\?search=raju&page=2&limit=10$/);
    assert.match(
      calls[2].url,
      /\/clinic\/medicines\?search=dolo&category=Analgesic&inStockOnly=true&page=3&limit=5$/
    );
    assert.match(
      calls[3].url,
      /\/clinic\/appointments\?date=2026-12-30&status=Waiting&search=fever&page=2&limit=5$/
    );
    assert.match(calls[4].url, /\/clinic\/bills\?patientId=p1&paymentStatus=Partially\+Paid$/);
    assert.match(calls[5].url, /\/ai\/chat$/);
  });
});

describe('exportPatientsExcel', () => {
  it('passes filters and extracts filename from Content-Disposition', async () => {
    const fakeBlob = new Blob(['xlsx-bytes'], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    globalThis.fetch = async (url, options = {}) => {
      calls.push({ url: String(url), options });
      return {
        ok: true,
        status: 200,
        headers: {
          get: (name) =>
            name === 'Content-Disposition'
              ? 'attachment; filename="patients-dues-partial-2026-12-30.xlsx"'
              : null,
        },
        blob: async () => fakeBlob,
      };
    };

    const result = await exportPatientsExcel({
      search: 't555',
      filter: 'dues',
      partialOnly: true,
    });

    assert.match(
      calls[0].url,
      /\/clinic\/patients\/export\?search=t555&filter=dues&partialOnly=true$/
    );
    assert.equal(result.filename, 'patients-dues-partial-2026-12-30.xlsx');
    assert.equal(result.blob, fakeBlob);
  });

  it('throws status-tagged error when export fails', async () => {
    globalThis.fetch = async () =>
      mockJsonResponse({ message: 'Not authorized' }, { ok: false, status: 401 });

    await assert.rejects(
      () => exportPatientsExcel(),
      (err) => err.status === 401 && err.message === 'Not authorized'
    );
  });
});

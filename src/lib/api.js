const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export async function apiFetch(path, options = {}) {
  const { headers, body, ...rest } = options;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body !== undefined && typeof body !== 'string' ? JSON.stringify(body) : body,
    ...rest,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export function loginStaff({ email, password }) {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function logoutStaff() {
  return apiFetch('/auth/logout', { method: 'POST' });
}

export function getMe() {
  return apiFetch('/auth/me');
}

export function sendOtp(phone) {
  return apiFetch('/auth/send-otp', {
    method: 'POST',
    body: { phone },
  });
}

export function verifyOtp({ phone, otp }) {
  return apiFetch('/auth/verify-otp', {
    method: 'POST',
    body: { phone, otp },
  });
}

export function getDoctors({ availableToday = false } = {}) {
  const qs = availableToday ? '?availableToday=true' : '';
  return apiFetch(`/clinic/doctors${qs}`);
}

export function getPatientsByPhone(phone) {
  return apiFetch(`/clinic/patients?phone=${encodeURIComponent(phone)}`);
}

export function searchPatients(search = '', { page = 1, limit } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (page && page > 1) params.set('page', String(page));
  if (limit) params.set('limit', String(limit));
  const qs = params.toString();
  return apiFetch(`/clinic/patients${qs ? `?${qs}` : ''}`);
}

export async function exportPatientsExcel({
  search = '',
  filter = 'all',
  partialOnly = false,
} = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (filter) params.set('filter', filter);
  if (partialOnly) params.set('partialOnly', 'true');
  const qs = params.toString();

  const response = await fetch(
    `${API_BASE_URL}/clinic/patients/export${qs ? `?${qs}` : ''}`,
    { credentials: 'include' }
  );

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const error = new Error(
      errData.message || `Export failed (${response.status})`
    );
    error.status = response.status;
    throw error;
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename =
    match?.[1] || `patients-export-${new Date().toISOString().slice(0, 10)}.xlsx`;

  return { blob, filename };
}

export function getVisitByAppointment(appointmentId) {
  return apiFetch(`/clinic/visits/${appointmentId}`);
}

export function getMedicines({ search = '', category = '', inStockOnly = false, page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (category.trim()) params.set('category', category.trim());
  if (inStockOnly) params.set('inStockOnly', 'true');
  if (page && page > 1) params.set('page', String(page));
  if (limit) params.set('limit', String(limit));
  const qs = params.toString();
  return apiFetch(`/clinic/medicines${qs ? `?${qs}` : ''}`);
}

export function saveVisitRecord(payload) {
  return apiFetch('/clinic/visits', {
    method: 'POST',
    body: payload,
  });
}

export function createPatient(payload) {
  return apiFetch('/patients', {
    method: 'POST',
    body: payload,
  });
}

export function getAppointments({
  date,
  doctorId,
  patientId,
  status,
  search,
  page,
  limit,
} = {}) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (doctorId) params.set('doctorId', doctorId);
  if (patientId) params.set('patientId', patientId);
  if (status) params.set('status', status);
  if (search && search.trim()) params.set('search', search.trim());
  if (page && page > 1) params.set('page', String(page));
  if (limit) params.set('limit', String(limit));
  const qs = params.toString();
  return apiFetch(`/clinic/appointments${qs ? `?${qs}` : ''}`);
}

export function createAppointment(payload) {
  return apiFetch('/clinic/appointments', {
    method: 'POST',
    body: payload,
  });
}

export function getBills({ patientId, appointmentId, paymentStatus } = {}) {
  const params = new URLSearchParams();
  if (patientId) params.set('patientId', patientId);
  if (appointmentId) params.set('appointmentId', appointmentId);
  if (paymentStatus) params.set('paymentStatus', paymentStatus);
  const qs = params.toString();
  return apiFetch(`/clinic/bills${qs ? `?${qs}` : ''}`);
}

export function updateAppointment(appointmentId, payload) {
  return apiFetch(`/clinic/appointments/${appointmentId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function saveBill(payload) {
  return apiFetch('/clinic/bills', {
    method: 'POST',
    body: payload,
  });
}

export function getAssistantStatus() {
  return apiFetch('/ai/status');
}

export function askAssistant({ message, patientIds = [], history = [] }) {
  return apiFetch('/ai/chat', {
    method: 'POST',
    body: { message, patientIds, history },
  });
}

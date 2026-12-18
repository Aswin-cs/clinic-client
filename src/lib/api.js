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

export function searchPatients(search = '') {
  const qs = search.trim()
    ? `?search=${encodeURIComponent(search.trim())}`
    : '';
  return apiFetch(`/clinic/patients${qs}`);
}

export function getVisitByAppointment(appointmentId) {
  return apiFetch(`/clinic/visits/${appointmentId}`);
}

export function createPatient(payload) {
  return apiFetch('/patients', {
    method: 'POST',
    body: payload,
  });
}

export function getAppointments({ date, doctorId, patientId, status } = {}) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (doctorId) params.set('doctorId', doctorId);
  if (patientId) params.set('patientId', patientId);
  if (status) params.set('status', status);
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

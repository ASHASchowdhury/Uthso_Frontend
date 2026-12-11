import { cupGet, cupPost, get, post, put, del } from './client';

// One function per Spring Boot endpoint (Uthso_Backend controllers).

export const auth = {
  login: (email, password) => post('/auth/login', { email, password }),
};

export const patients = {
  list: () => get('/patients'),
  byId: (id) => get(`/patients/${id}`),
  byPhone: (phone) => get(`/patients/phone/${encodeURIComponent(phone)}`),
  search: (name) => get('/patients/search', { params: { name } }),
  count: () => get('/patients/count'),
  register: (body) => post('/patients/register', body),
  activate: (id) => post(`/patients/${id}/activate`),
  deactivate: (id) => post(`/patients/${id}/deactivate`),
};

export const doctors = {
  list: () => get('/doctors'),
  byId: (id) => get(`/doctors/${id}`),
  byEmail: (email) => get(`/doctors/email/${encodeURIComponent(email)}`),
  count: () => get('/doctors/count'),
  register: (body) => post('/doctors/register', body),
  update: (id, body) => put(`/doctors/${id}`, body),
  remove: (id) => del(`/doctors/${id}`),
  activate: (id) => post(`/doctors/${id}/activate`),
  deactivate: (id) => post(`/doctors/${id}/deactivate`),
};

export const appointments = {
  list: () => get('/appointments'),
  byId: (id) => get(`/appointments/${id}`),
  byDate: (date) => get('/appointments/date', { params: { date } }),
  byPatient: (id) => get(`/appointments/patient/${id}`),
  byDoctor: (id) => get(`/appointments/doctor/${id}`),
  byDoctorAndDate: (id, date) => get(`/appointments/doctor/${id}/date`, { params: { date } }),
  book: (body) => post('/appointments/book', body),
  cancel: (id) => post(`/appointments/${id}/cancel`),
  complete: (id) => post(`/appointments/${id}/complete`),
  reschedule: (id, date, time) => put(`/appointments/${id}/reschedule`, null, { params: { date, time } }),
};

export const notes = {
  byPatient: (id) => get(`/prescriptions/patient/${id}`),
  create: (body) => post('/prescriptions', body),
};

export const board = {
  list: () => get('/tumour-board'),
  byPatient: (id) => get(`/tumour-board/patient/${id}`),
  refer: (body) => post('/tumour-board', body),
  decide: (id, body) => put(`/tumour-board/${id}/decision`, body),
};

export const cup = {
  model: () => cupGet('/model'),
  cases: (patientId) => cupGet('/cases', { params: { patient_id: String(patientId) } }),
  stage1: (body) => cupPost('/predict/stage1', body),
  stage2: (body) => cupPost('/predict/stage2', body),
};

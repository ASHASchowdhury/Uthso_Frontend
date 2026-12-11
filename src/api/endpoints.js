import { get, patch, post, put } from './client';

// One function per endpoint of the Spring backend (D:\ss\thesis\uthso, /api, JWT bearer).

export const auth = {
  login: (email, password) => post('/auth/login', { email, password }),
  me: () => get('/auth/me'),
};

export const reference = { all: () => get('/reference') };

export const me = {
  today: () => get('/me/today'),
  tasks: () => get('/me/tasks'),
  taskDone: (id) => post(`/me/tasks/${id}/done`),
  notifications: () => get('/me/notifications', { params: { limit: 20 } }),
  read: (id) => post(`/me/notifications/${id}/read`),
};

export const patients = {
  /** tab: mine | treatment | cup | followup | all */
  list: (params) => get('/patients', { params }),
  search: (q) => get('/patients/search', { params: { q } }),
  byId: (id) => get(`/patients/${id}`),
  nextMrn: () => get('/patients/next-mrn'),
  duplicates: (params) => get('/patients/duplicates', { params }),
  register: (body) => post('/patients', body),
  update: (id, body) => put(`/patients/${id}`, body),
};

export const record = {
  summary: (id) => get(`/patients/${id}/summary`),
  results: (id) => get(`/patients/${id}/results`),
  trend: (id, test) => get(`/patients/${id}/results/trend`, { params: { test } }),
  treatment: (id) => get(`/patients/${id}/treatment`),
  history: (id) => get(`/patients/${id}/history`),
  ngs: (id) => get(`/patients/${id}/ngs`),
  appointments: (id) => get(`/patients/${id}/appointments`),
  acknowledge: (resultId) => post(`/results/${resultId}/acknowledge`),
};

export const notes = {
  byPatient: (id) => get(`/patients/${id}/notes`),
  /** type: CLINIC_NOTE | PROGRESS_NOTE | ...; sign: true signs it now */
  create: (id, body) => post(`/patients/${id}/notes`, body),
  sign: (noteId) => post(`/notes/${noteId}/sign`),
  addMedication: (id, body) => post(`/patients/${id}/medications`, body),
  stopMedication: (medId) => post(`/medications/${medId}/stop`),
};

export const doctors = {
  list: () => get('/doctors'),
  byId: (id) => get(`/doctors/${id}`),
  register: (body) => post('/admin/doctors', body),
  activate: (id) => post(`/admin/doctors/${id}/activate`),
  deactivate: (id) => post(`/admin/doctors/${id}/deactivate`),
};

export const schedule = {
  week: (doctorId, weekStart) => get('/schedule', { params: { doctorId, weekStart } }),
  clinic: (doctorId, date) => get('/schedule/clinic', { params: { doctorId, date } }),
  freeSlots: (doctorId, visitType, from, limit = 12) =>
    get('/schedule/free-slots', { params: { doctorId, visitType, from, limit } }),
  book: (body) => post('/appointments', body),
  /** body: { status?, start?, version, sms? } */
  change: (id, body) => patch(`/appointments/${id}`, body),
};

export const cup = {
  caseView: (id) => get(`/patients/${id}/cup`),
  extract: (id) => post(`/patients/${id}/cup/extract`),
  inputs: (id) => get(`/patients/${id}/cup/inputs`),
  saveInputs: (id, body) => put(`/patients/${id}/cup/inputs`, body),
  confirm: (id, version) => post(`/patients/${id}/cup/confirm`, { version }),
  run: (id, body) => post(`/patients/${id}/cup/run`, body),
  decide: (id, body) => post(`/patients/${id}/cup/decision`, body),
  explain: (id, predictionId) => get(`/patients/${id}/cup/explain`, { params: { predictionId } }),
  boardSummary: (id) => get(`/patients/${id}/cup/board-summary`),
};

export const board = {
  meetings: () => get('/board/meetings'),
  meeting: (id) => get(`/board/meetings/${id}`),
  next: () => get('/board/next'),
  addCase: (meetingId, body) => post(`/board/meetings/${meetingId}/cases`, body),
  outcome: (caseId, body) => post(`/board/cases/${caseId}/outcome`, body),
  start: (id) => post(`/board/meetings/${id}/start`),
  close: (id) => post(`/board/meetings/${id}/close`),
};

export const assistant = {
  brief: (id) => get(`/patients/${id}/assistant/brief`),
  ask: (id, question) => post(`/patients/${id}/assistant/ask`, { question }),
};

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { assistant, board, cup, doctors, me, notes, patients, record, reference, schedule } from './endpoints';

const CLINICAL = 30_000;
const sid = (id) => String(id);

/* ---------- shared ---------- */
export const useReference = () => useQuery({ queryKey: ['reference'], queryFn: reference.all, staleTime: Infinity });

/** Mutation that invalidates queries and toasts the result; listed statuses stay inline on the screen. */
function useClinicalMutation(fn, { success, invalidate = [], inlineStatuses = [] } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      invalidate.forEach((key) => qc.invalidateQueries({ queryKey: typeof key === 'function' ? key(vars) : key }));
      if (success) toast.success(typeof success === 'function' ? success(data, vars) : success);
    },
    onError: (err) => !inlineStatuses.includes(err.status) && toast.error(err.message),
  });
}

/* ---------- my day ---------- */
export const useToday = () =>
  useQuery({ queryKey: ['today'], queryFn: me.today, refetchInterval: 60_000, staleTime: CLINICAL });
export const useTaskDone = () => useClinicalMutation(me.taskDone, { invalidate: [['today']], success: 'Task done' });
export const useAcknowledge = () =>
  useClinicalMutation(record.acknowledge, { invalidate: [['today'], ['results'], ['summary']], success: 'Result acknowledged' });

/* ---------- patients ---------- */
export const usePatients = (params = { tab: 'all', size: 100 }) =>
  useQuery({ queryKey: ['patients', params], queryFn: () => patients.list(params), staleTime: CLINICAL, placeholderData: (p) => p });
export const usePatientSearch = (q) =>
  useQuery({ queryKey: ['patients', 'search', q], queryFn: () => patients.search(q), enabled: q.length >= 2, staleTime: 10_000 });
export const usePatient = (id) =>
  useQuery({ queryKey: ['patient', sid(id)], queryFn: () => patients.byId(id), enabled: !!id, staleTime: CLINICAL });
export const useNextMrn = () => useQuery({ queryKey: ['next-mrn'], queryFn: patients.nextMrn, staleTime: 0 });
export const useRegisterPatient = () =>
  useClinicalMutation(patients.register, { invalidate: [['patients'], ['next-mrn']], inlineStatuses: [400, 409, 422] });

/* ---------- record ---------- */
export const useSummary = (id) =>
  useQuery({ queryKey: ['summary', sid(id)], queryFn: () => record.summary(id), enabled: !!id, staleTime: CLINICAL });
export const useResults = (id) =>
  useQuery({ queryKey: ['results', sid(id)], queryFn: () => record.results(id), enabled: !!id });
export const useTreatment = (id) =>
  useQuery({ queryKey: ['treatment', sid(id)], queryFn: () => record.treatment(id), enabled: !!id });
export const useHistory = (id) =>
  useQuery({ queryKey: ['history', sid(id)], queryFn: () => record.history(id), enabled: !!id });
export const usePatientAppointments = (id) =>
  useQuery({ queryKey: ['appointments', 'patient', sid(id)], queryFn: () => record.appointments(id), enabled: !!id });

/* ---------- notes & prescriptions ---------- */
export const usePatientNotes = (id) =>
  useQuery({ queryKey: ['notes', sid(id)], queryFn: () => notes.byPatient(id), enabled: !!id });
const NOTE_KEYS = (v) => [['notes', sid(v.patientId)], ['summary', sid(v.patientId)], ['treatment', sid(v.patientId)], ['history', sid(v.patientId)]];
/**
 * Saves a visit note and, after it, each new medicine on the medication list.
 * vars: { patientId, note: NoteRequest, medicines: MedicationRequest[] }
 */
export const useSaveNote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ patientId, note, medicines = [] }) => {
      const saved = await notes.create(patientId, note);
      for (const m of medicines) await notes.addMedication(patientId, m);
      return saved;
    },
    onSuccess: (n, v) => {
      NOTE_KEYS(v).forEach((k) => qc.invalidateQueries({ queryKey: k }));
      toast.success(n.status === 'SIGNED' ? 'Note signed and saved' : 'Draft saved');
    },
    onError: (err) => err.status !== 400 && toast.error(err.message),
  });
};
export const useStopMedication = () =>
  useClinicalMutation(({ id }) => notes.stopMedication(id), {
    invalidate: [(v) => ['treatment', sid(v.patientId)], (v) => ['summary', sid(v.patientId)]],
    success: 'Medicine stopped',
  });

/* ---------- doctors ---------- */
export const useDoctors = () => useQuery({ queryKey: ['doctors'], queryFn: doctors.list, staleTime: 5 * 60_000 });
export const useDoctor = (id) => useQuery({ queryKey: ['doctor', sid(id)], queryFn: () => doctors.byId(id), enabled: !!id });
export const useRegisterDoctor = () =>
  useClinicalMutation(doctors.register, { invalidate: [['doctors']], inlineStatuses: [400, 409] });
export const useDoctorStatus = () =>
  useClinicalMutation(({ id, active }) => (active ? doctors.activate(id) : doctors.deactivate(id)), {
    invalidate: [['doctors'], ['doctor']],
    success: (_, v) => (v.active ? 'Doctor activated' : 'Doctor deactivated'),
  });

/* ---------- schedule ---------- */
export const useWeek = (doctorId, weekStart) =>
  useQuery({ queryKey: ['schedule', 'week', doctorId, weekStart], queryFn: () => schedule.week(doctorId, weekStart), enabled: !!doctorId, placeholderData: (p) => p });
export const useClinicList = (doctorId, date) =>
  useQuery({ queryKey: ['schedule', 'clinic', doctorId, date], queryFn: () => schedule.clinic(doctorId, date), enabled: !!doctorId, refetchInterval: 60_000 });
export const useFreeSlots = (doctorId, visitType, from) =>
  useQuery({
    queryKey: ['schedule', 'slots', doctorId, visitType, from],
    queryFn: () => schedule.freeSlots(doctorId, visitType, from),
    enabled: !!doctorId && !!visitType,
    staleTime: 0,
  });
const SCHEDULE_KEYS = [['schedule'], ['today'], ['appointments'], ['patients']];
export const useBook = () =>
  useClinicalMutation(schedule.book, {
    invalidate: SCHEDULE_KEYS,
    success: (a) => `Booked ${a.patientName} with ${a.doctorName}`,
    inlineStatuses: [400, 409],
  });
export const useChangeAppointment = () =>
  useClinicalMutation(({ id, ...body }) => schedule.change(id, body), {
    invalidate: SCHEDULE_KEYS,
    success: (r) => `${r.appointment.patientName}: ${r.appointment.statusLabel.toLowerCase()}`,
  });

/* ---------- CUP origin ---------- */
const CUP_KEYS = [(v) => ['cup', sid(v.patientId)], (v) => ['summary', sid(v.patientId)]];
export const useCupCase = (id) =>
  useQuery({ queryKey: ['cup', sid(id), 'case'], queryFn: () => cup.caseView(id), enabled: !!id });
export const useCupInputs = (id, enabled = true) =>
  useQuery({ queryKey: ['cup', sid(id), 'inputs'], queryFn: () => cup.inputs(id), enabled: !!id && enabled, retry: 0 });
export const useCupExtract = () =>
  useClinicalMutation(({ patientId }) => cup.extract(patientId), { invalidate: CUP_KEYS, inlineStatuses: [409, 422] });
export const useCupSaveInputs = () =>
  useClinicalMutation(({ patientId, ...body }) => cup.saveInputs(patientId, body), {
    invalidate: [(v) => ['cup', sid(v.patientId)]],
    success: 'Inputs saved',
    inlineStatuses: [400, 409, 422],
  });
export const useCupConfirm = () =>
  useClinicalMutation(({ patientId, version }) => cup.confirm(patientId, version), { invalidate: [(v) => ['cup', sid(v.patientId)]], inlineStatuses: [409, 422] });
export const useCupRun = () =>
  useClinicalMutation(({ patientId, ...body }) => cup.run(patientId, body), {
    invalidate: [(v) => ['cup', sid(v.patientId)], (v) => ['summary', sid(v.patientId)]],
    inlineStatuses: [409, 422, 503],
  });
export const useCupDecide = () =>
  useClinicalMutation(({ patientId, ...body }) => cup.decide(patientId, body), {
    invalidate: [(v) => ['cup', sid(v.patientId)], (v) => ['summary', sid(v.patientId)], ['board'], (v) => ['notes', sid(v.patientId)]],
    success: 'Decision signed',
    inlineStatuses: [400, 409, 422],
  });

/* ---------- tumour board ---------- */
export const useMeetings = () => useQuery({ queryKey: ['board', 'meetings'], queryFn: board.meetings, staleTime: CLINICAL });
export const useMeeting = (id) =>
  useQuery({ queryKey: ['board', 'meeting', sid(id)], queryFn: () => board.meeting(id), enabled: !!id });
export const useNextBoard = () => useQuery({ queryKey: ['board', 'next'], queryFn: board.next, retry: 0 });
export const useAddBoardCase = () =>
  useClinicalMutation(({ meetingId, ...body }) => board.addCase(meetingId, body), {
    invalidate: [['board'], ['today']],
    success: (c) => `${c.patientName} added to the board agenda`,
    inlineStatuses: [400, 409, 422],
  });
export const useBoardOutcome = () =>
  useClinicalMutation(({ caseId, ...body }) => board.outcome(caseId, body), {
    invalidate: [['board'], ['notes'], ['today']],
    success: 'Board outcome recorded',
    inlineStatuses: [400, 409, 422],
  });

export const useMeetingState = () =>
  useClinicalMutation(({ id, action }) => (action === 'start' ? board.start(id) : board.close(id)), {
    invalidate: [['board']],
    success: (_, v) => (v.action === 'start' ? 'Meeting started' : 'Meeting closed'),
  });

/* ---------- Ask Utsho ---------- */
export const useBrief = (id) =>
  useQuery({ queryKey: ['brief', sid(id)], queryFn: () => assistant.brief(id), enabled: !!id, staleTime: CLINICAL });
export const useAsk = () =>
  useMutation({ mutationFn: ({ patientId, question }) => assistant.ask(patientId, question) });

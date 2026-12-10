import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { appointments, doctors, patients } from './endpoints';
import { isoDate } from '../lib/format';

const CLINICAL = 30_000;

export const usePatients = () => useQuery({ queryKey: ['patients'], queryFn: patients.list, staleTime: CLINICAL });
export const usePatient = (id) =>
  useQuery({ queryKey: ['patient', String(id)], queryFn: () => patients.byId(id), enabled: !!id, staleTime: CLINICAL });
export const usePatientAppointments = (id) =>
  useQuery({ queryKey: ['appointments', 'patient', String(id)], queryFn: () => appointments.byPatient(id), enabled: !!id });

export const useDoctors = () => useQuery({ queryKey: ['doctors'], queryFn: doctors.list, staleTime: 5 * 60_000 });
export const useDoctor = (id) =>
  useQuery({ queryKey: ['doctor', String(id)], queryFn: () => doctors.byId(id), enabled: !!id });
export const useDoctorAppointments = (id) =>
  useQuery({ queryKey: ['appointments', 'doctor', String(id)], queryFn: () => appointments.byDoctor(id), enabled: !!id });

export const useAppointments = () =>
  useQuery({ queryKey: ['appointments', 'all'], queryFn: appointments.list, staleTime: CLINICAL });

/** Today's clinic refetches every 60 s and on window focus (Part E). */
export const useToday = () =>
  useQuery({
    queryKey: ['appointments', 'date', isoDate(new Date())],
    queryFn: () => appointments.byDate(isoDate(new Date())),
    refetchInterval: 60_000,
    staleTime: CLINICAL,
  });

/** Mutation that invalidates appointment + patient queries and toasts the result. */
function useClinicalMutation(fn, { success, invalidate = [['appointments'], ['patients'], ['patient']], inlineStatuses = [] } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      invalidate.forEach((key) => qc.invalidateQueries({ queryKey: key }));
      if (success) toast.success(typeof success === 'function' ? success(data, vars) : success);
    },
    // statuses the screen shows inline (e.g. 409 slot taken) skip the toast
    onError: (err) => !inlineStatuses.includes(err.status) && toast.error(err.message),
  });
}

export const useBook = () =>
  useClinicalMutation(appointments.book, {
    success: (a) => `Booked ${a.patientName} with ${a.doctorName} at ${a.appointmentTime?.slice(0, 5)}`,
    inlineStatuses: [409],
  });
export const useCompleteAppointment = () =>
  useClinicalMutation(appointments.complete, { success: (a) => `${a.patientName} marked as seen` });
export const useCancelAppointment = () =>
  useClinicalMutation(appointments.cancel, { success: (a) => `Visit for ${a.patientName} cancelled` });
export const useReschedule = () =>
  useClinicalMutation(({ id, date, time }) => appointments.reschedule(id, date, time), {
    success: (a) => `Moved to ${a.appointmentDate} · ${a.appointmentTime?.slice(0, 5)}`,
  });

export const useRegisterPatient = () => useClinicalMutation(patients.register);
export const usePatientStatus = () =>
  useClinicalMutation(({ id, active }) => (active ? patients.activate(id) : patients.deactivate(id)), {
    success: (_, v) => (v.active ? 'Record re-activated' : 'Record marked inactive'),
  });

export const useRegisterDoctor = () => useClinicalMutation(doctors.register, { invalidate: [['doctors']] });
export const useDoctorStatus = () =>
  useClinicalMutation(({ id, active }) => (active ? doctors.activate(id) : doctors.deactivate(id)), {
    invalidate: [['doctors'], ['doctor']],
    success: (_, v) => (v.active ? 'Doctor activated' : 'Doctor deactivated'),
  });

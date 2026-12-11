import { z } from 'zod';

const BD_MOBILE = /^01[3-9]\d{8}$/;
const today = () => new Date().toISOString().slice(0, 10);

/** Accepts +880 / 880 prefixes and spaces, stores the local 11-digit form. */
export const normalisePhone = (v = '') => {
  const d = v.replace(/[^\d]/g, '');
  if (d.startsWith('880')) return '0' + d.slice(3);
  if (d.startsWith('88')) return d.slice(2);
  return d;
};

const phone = z
  .string()
  .trim()
  .transform(normalisePhone)
  .refine((v) => BD_MOBILE.test(v), 'Enter a Bangladesh mobile number like 01712345678');

/** Mirrors PatientRegistrationRequest in the backend. */
export const patientSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  nameBn: z.string().trim().optional(),
  dateOfBirth: z
    .string()
    .min(1, 'Date of birth is required')
    .refine((v) => v < today(), 'Date of birth must be in the past')
    .refine((v) => new Date().getFullYear() - Number(v.slice(0, 4)) <= 120, 'Check the year: age over 120'),
  sex: z.enum(['FEMALE', 'MALE', 'OTHER'], { errorMap: () => ({ message: 'Choose one' }) }),
  nid: z
    .string()
    .trim()
    .refine((v) => !v || /^(\d{10}|\d{13}|\d{17})$/.test(v), 'NID is 10, 13 or 17 digits')
    .optional(),
  bloodGroup: z.string().optional(),
  mobile: phone,
  district: z.string().min(1, 'District is required'),
  address: z.string().trim().optional(),
  emergencyContactName: z.string().trim().min(1, 'Emergency contact is required'),
  emergencyContactPhone: phone,
  messageLanguage: z.enum(['BN', 'EN']),
  referralReason: z.enum(['CUP_WORKUP', 'SUSPECTED_CANCER', 'CONFIRMED_CANCER_TREATMENT', 'SECOND_OPINION'], {
    errorMap: () => ({ message: 'Why were they referred?' }),
  }),
  referredBy: z.string().trim().optional(),
  leadDoctorId: z.coerce.number({ invalid_type_error: 'Choose the lead consultant' }).int().positive('Choose the lead consultant'),
  consentCare: z.literal(true, { errorMap: () => ({ message: 'Consent to treatment and record is required' }) }),
  consentResearch: z.boolean(),
  consentSms: z.boolean(),
});

export const REQUIRED = [
  'fullName',
  'dateOfBirth',
  'sex',
  'mobile',
  'district',
  'emergencyContactName',
  'emergencyContactPhone',
  'referralReason',
  'leadDoctorId',
  'consentCare',
];

export const REFERRAL = [
  { value: 'CUP_WORKUP', label: 'Cancer of unknown primary work-up' },
  { value: 'SUSPECTED_CANCER', label: 'Suspected cancer' },
  { value: 'CONFIRMED_CANCER_TREATMENT', label: 'Confirmed cancer, for treatment' },
  { value: 'SECOND_OPINION', label: 'Second opinion' },
];

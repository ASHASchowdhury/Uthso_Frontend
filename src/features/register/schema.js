import { z } from 'zod';

const BD_MOBILE = /^01[3-9]\d{8}$/;
const today = () => new Date().toISOString().slice(0, 10);

/** Accepts +880 / 880 prefixes and spaces, stores the local 11-digit form the backend validates. */
export const normalisePhone = (v = '') => {
  const d = v.replace(/[^\d]/g, '');
  if (d.startsWith('880')) return '0' + d.slice(3);
  return d;
};

const phone = z
  .string()
  .trim()
  .transform(normalisePhone)
  .refine((v) => BD_MOBILE.test(v), 'Enter a Bangladesh mobile number like 01712345678');
const optionalPhone = z
  .string()
  .trim()
  .transform(normalisePhone)
  .refine((v) => !v || BD_MOBILE.test(v), 'Enter a Bangladesh mobile number like 01712345678');

export const patientSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  dateOfBirth: z
    .string()
    .min(1, 'Date of birth is required')
    .refine((v) => v < today(), 'Date of birth must be in the past')
    .refine((v) => new Date().getFullYear() - Number(v.slice(0, 4)) <= 120, 'Check the year: age over 120'),
  gender: z.string().min(1, 'Choose one'),
  bloodGroup: z.string().optional(),
  phoneNumber: phone,
  alternatePhone: optionalPhone,
  email: z.union([z.literal(''), z.string().trim().email('Check the email address')]),
  addressLine1: z.string().trim().min(1, 'Address is required'),
  addressLine2: z.string().optional(),
  city: z.string().trim().min(1, 'City / district is required'),
  state: z.string().trim().min(1, 'Division is required'),
  pincode: z.string().trim().regex(/^\d{4,6}$/, 'Postcode is 4 digits, e.g. 1205'),
  country: z.string().trim().min(1),
  emergencyContactName: z.string().optional(),
  emergencyContactNumber: optionalPhone,
  emergencyContactRelation: z.string().optional(),
  medicalHistory: z.string().optional(),
  allergies: z.string().optional(),
  currentMedications: z.string().optional(),
  loginEmail: z.string().trim().email('A login email is required for the patient portal'),
  loginPassword: z.string().min(6, 'At least 6 characters'),
});

export const REQUIRED = ['firstName', 'lastName', 'dateOfBirth', 'gender', 'phoneNumber', 'addressLine1', 'city', 'state', 'pincode', 'loginEmail', 'loginPassword'];

export const DIVISIONS = ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Barishal', 'Sylhet', 'Rangpur', 'Mymensingh'];
export const BLOOD = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

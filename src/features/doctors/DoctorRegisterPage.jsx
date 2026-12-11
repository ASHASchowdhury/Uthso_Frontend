import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronLeft, UserPlus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useRegisterDoctor } from '../../api/hooks';
import { Page } from '../../components/motion';
import { Button, Card, Field, PageHeader } from '../../components/ui';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';

const schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  specialization: z.string().trim().min(1, 'Specialty is required'),
  department: z.string().optional(),
  qualification: z.string().optional(),
  experience: z.string().regex(/^\d{0,2}$/, 'Years, as a number').optional(),
  licenseNumber: z.string().trim().min(1, 'BMDC registration number is required'),
  phoneNumber: z.string().trim().refine((v) => !v || /^(?:\+?88)?01[3-9]\d{8}$/.test(v), 'Enter a Bangladesh mobile number like 01712345678').optional(),
  room: z.string().optional(),
  unit: z.string().optional(),
  email: z.union([z.literal(''), z.string().email('Check the email')]),
  consultationFee: z.string().regex(/^\d*$/, 'Amount in taka').optional(),
  availability: z.string().optional(),
  chamberAddress: z.string().optional(),
  loginEmail: z.string().trim().email('Login email is required'),
  loginPassword: z.string().min(10, 'At least 10 characters'),
});

const SPECIALTIES = ['Medical Oncology', 'Radiation Oncology', 'Surgical Oncology', 'Histopathology', 'Haematology', 'Radiology', 'Palliative Care', 'Nuclear Medicine'];

export default function DoctorRegisterPage() {
  const navigate = useNavigate();
  const reg = useRegisterDoctor();
  const { register, handleSubmit, setError, formState: { errors, isDirty, isSubmitting, isSubmitSuccessful } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: { email: '', availability: 'Sun–Thu 09:00–16:00' },
  });
  const release = useUnsavedGuard(isDirty && !isSubmitSuccessful);
  const f = (name) => ({ id: name, className: 'input', 'aria-invalid': errors[name] ? 'true' : undefined, ...register(name) });

  const submit = handleSubmit(async (data) => {
    try {
      // empty optional fields go as null so the backend's format checks skip them
      const d = await reg.mutateAsync(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === '' ? null : v])));
      toast.success(`${d.fullName} added`);
      release();
      navigate(`/doctors/${d.id}`);
    } catch (e) {
      Object.entries(e.errors || {}).forEach(([k, m]) => setError(k, { message: m }));
      if (/licen/i.test(e.message)) setError('licenseNumber', { message: e.message });
      if (/email/i.test(e.message)) setError('loginEmail', { message: e.message });
    }
  });

  return (
    <Page>
      <Link to="/doctors" className="mb-3 inline-flex items-center gap-1 text-md text-ink-muted hover:text-ink"><ChevronLeft className="h-4 w-4" /> Doctors</Link>
      <PageHeader title="Add a doctor" sub="Creates their profile and a sign-in account." />
      <form noValidate onSubmit={submit} className="max-w-3xl space-y-5">
        <Card title="Profile">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="First name" required id="firstName" error={errors.firstName?.message}><input {...f('firstName')} /></Field>
            <Field label="Last name" required id="lastName" error={errors.lastName?.message}><input {...f('lastName')} /></Field>
            <Field label="Specialty" required id="specialization" error={errors.specialization?.message}>
              <input list="specs" {...f('specialization')} />
              <datalist id="specs">{SPECIALTIES.map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
            <Field label="Department" id="department"><input {...f('department')} placeholder="Oncology" /></Field>
            <Field label="Qualifications" id="qualification" className="sm:col-span-2"><input {...f('qualification')} placeholder="MBBS, FCPS" /></Field>
            <Field label="Years of experience" id="experience" error={errors.experience?.message}><input inputMode="numeric" {...f('experience')} /></Field>
            <Field label="BMDC registration no." required id="licenseNumber" error={errors.licenseNumber?.message}><input className="input font-mono" {...register('licenseNumber')} id="licenseNumber" /></Field>
          </div>
        </Card>
        <Card title="Practice">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Mobile" id="phoneNumber" error={errors.phoneNumber?.message}><input inputMode="tel" {...f('phoneNumber')} /></Field>
            <Field label="Contact email" id="email" error={errors.email?.message}><input type="email" {...f('email')} /></Field>
            <Field label="Consultation fee (৳)" id="consultationFee" error={errors.consultationFee?.message}><input inputMode="numeric" {...f('consultationFee')} /></Field>
            <Field label="Availability" id="availability"><input {...f('availability')} /></Field>
            <Field label="Room" id="room"><input {...f('room')} placeholder="Room 304" /></Field>
            <Field label="Unit" id="unit"><input {...f('unit')} placeholder="Medical Oncology" /></Field>
            <Field label="Chamber address" id="chamberAddress" className="sm:col-span-2"><input {...f('chamberAddress')} /></Field>
          </div>
        </Card>
        <Card title="Sign-in account">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Login email" required id="loginEmail" error={errors.loginEmail?.message}><input type="email" autoComplete="off" {...f('loginEmail')} /></Field>
            <Field label="Temporary password" required id="loginPassword" error={errors.loginPassword?.message}><input type="password" autoComplete="new-password" {...f('loginPassword')} /></Field>
          </div>
        </Card>
        <div className="flex gap-2">
          <Button type="submit" size="lg" icon={UserPlus} loading={isSubmitting}>Add doctor</Button>
          <Button type="button" variant="quiet" size="lg" onClick={() => navigate('/doctors')}>Cancel</Button>
        </div>
      </form>
    </Page>
  );
}

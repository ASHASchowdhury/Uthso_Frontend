import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CalendarPlus, Check, ChevronLeft, ExternalLink, KeyRound, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { patients as api } from '../../api/endpoints';
import { useRegisterPatient } from '../../api/hooks';
import { Page } from '../../components/motion';
import { Button, Card, Field, PageHeader } from '../../components/ui';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import { BLOOD, DIVISIONS, REQUIRED, normalisePhone, patientSchema } from './schema';
import toast from 'react-hot-toast';

const LABELS = {
  firstName: 'First name', lastName: 'Last name', dateOfBirth: 'Date of birth', gender: 'Sex', phoneNumber: 'Mobile',
  addressLine1: 'Address', city: 'City / district', state: 'Division', pincode: 'Postcode', loginEmail: 'Portal email', loginPassword: 'Portal password',
};

function Ring({ value }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className="-rotate-90">
      <circle cx="28" cy="28" r={r} fill="none" stroke="#E5DCCD" strokeWidth="5" />
      <motion.circle
        cx="28" cy="28" r={r} fill="none" stroke={value >= 1 ? '#47642A' : '#2F5E5B'} strokeWidth="5" strokeLinecap="round"
        strokeDasharray={c}
        animate={{ strokeDashoffset: c * (1 - value) }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      />
    </svg>
  );
}

function Fieldset({ title, children, n }) {
  return (
    <motion.fieldset initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.06 }}>
      <Card title={<legend className="text-lg font-semibold">{title}</legend>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
      </Card>
    </motion.fieldset>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const register$ = useRegisterPatient();
  const [dupe, setDupe] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const {
    register, handleSubmit, watch, setError, formState: { errors, isDirty, isSubmitting, isSubmitSuccessful },
  } = useForm({
    resolver: zodResolver(patientSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { country: 'Bangladesh', gender: '', bloodGroup: '', email: '', alternatePhone: '', emergencyContactNumber: '' },
  });
  const releaseGuard = useUnsavedGuard(isDirty && !isSubmitSuccessful);

  const values = watch();
  const filled = REQUIRED.filter((k) => String(values[k] ?? '').trim()).length;
  const progress = filled / REQUIRED.length;

  // Duplicate check on the mobile number (debounced).
  const phone = normalisePhone(values.phoneNumber || '');
  useEffect(() => {
    setDupe(null);
    if (!/^01[3-9]\d{8}$/.test(phone)) return;
    const t = setTimeout(() => api.byPhone(phone).then(setDupe).catch(() => setDupe(null)), 350);
    return () => clearTimeout(t);
  }, [phone]);

  const f = (name, extra = {}) => ({
    id: name,
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
    className: 'input',
    ...register(name),
    ...extra,
  });

  const onSubmit = (andBook) =>
    handleSubmit(async (data) => {
      try {
        const p = await register$.mutateAsync(data);
        toast.success(`${p.fullName} registered · ${p.registrationNumber}`);
        releaseGuard();
        navigate(andBook ? `/schedule?book=1&patient=${p.id}` : `/patients/${p.id}`);
      } catch (err) {
        Object.entries(err.errors || {}).forEach(([k, m]) => setError(k, { message: m }));
        if (/email/i.test(err.message)) setError('loginEmail', { message: err.message });
        if (/phone/i.test(err.message)) setError('phoneNumber', { message: err.message });
      }
    }, () => setSubmitted(true));

  const errorList = Object.entries(errors);

  return (
    <Page>
      <Link to="/patients" className="mb-3 inline-flex items-center gap-1 text-md text-ink-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Patients
      </Link>
      <PageHeader title="Register a patient" sub="Takes about two minutes. Fields marked * are needed to create the record." />

      <AnimatePresence>
        {submitted && errorList.length > 0 && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-5 overflow-hidden rounded border border-brick/30 bg-brick-tint" role="alert">
            <div className="p-4">
              <p className="font-semibold text-brick">{errorList.length} field{errorList.length > 1 ? 's need' : ' needs'} attention</p>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-md">
                {errorList.map(([k]) => (
                  <li key={k}>
                    <a href={`#${k}`} className="text-brick underline underline-offset-2">{LABELS[k] || k}</a>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <form noValidate onSubmit={onSubmit(false)} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Fieldset title="Identity" n={0}>
            <Field label="First name" required id="firstName" error={errors.firstName?.message}><input {...f('firstName')} autoComplete="off" /></Field>
            <Field label="Last name" required id="lastName" error={errors.lastName?.message}><input {...f('lastName')} autoComplete="off" /></Field>
            <Field label="Date of birth" required id="dateOfBirth" error={errors.dateOfBirth?.message}><input type="date" {...f('dateOfBirth')} max={new Date().toISOString().slice(0, 10)} /></Field>
            <Field label="Sex" required id="gender-label" error={errors.gender?.message}>
              <div id="gender" tabIndex={-1} className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="gender-label-text" aria-invalid={errors.gender ? 'true' : undefined}>
                {['Female', 'Male', 'Other'].map((g) => (
                  <label key={g} className={clsx('flex min-h-[44px] cursor-pointer items-center justify-center rounded border text-md font-semibold transition', values.gender === g ? 'border-teal bg-teal-soft text-teal-dark' : 'border-line-strong bg-card hover:border-ink-faint')}>
                    <input type="radio" value={g} {...register('gender')} className="sr-only" />
                    {g}
                  </label>
                ))}
              </div>
            </Field>
            <Field label="Blood group" id="bloodGroup">
              <select {...f('bloodGroup')}>
                <option value="">Not known</option>
                {BLOOD.map((b) => <option key={b}>{b}</option>)}
              </select>
            </Field>
          </Fieldset>

          <Fieldset title="Contact" n={1}>
            <Field label="Mobile" required id="phoneNumber" hint="Accepts +880. Used for SMS reminders." error={errors.phoneNumber?.message}><input inputMode="tel" placeholder="01712345678" {...f('phoneNumber')} /></Field>
            <Field label="Alternate mobile" id="alternatePhone" error={errors.alternatePhone?.message}><input inputMode="tel" {...f('alternatePhone')} /></Field>
            <Field label="Email" id="email" error={errors.email?.message} className="sm:col-span-2"><input type="email" {...f('email')} /></Field>
            <Field label="Address" required id="addressLine1" error={errors.addressLine1?.message} className="sm:col-span-2"><input placeholder="House, road, area" {...f('addressLine1')} /></Field>
            <Field label="Address line 2" id="addressLine2" className="sm:col-span-2"><input {...f('addressLine2')} /></Field>
            <Field label="City / district" required id="city" error={errors.city?.message}><input {...f('city')} /></Field>
            <Field label="Division" required id="state" error={errors.state?.message}>
              <select {...f('state')}>
                <option value="">Choose…</option>
                {DIVISIONS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Postcode" required id="pincode" error={errors.pincode?.message}><input inputMode="numeric" placeholder="1205" {...f('pincode')} /></Field>
            <Field label="Country" id="country"><input {...f('country')} /></Field>
          </Fieldset>

          <Fieldset title="Emergency contact" n={2}>
            <Field label="Name" id="emergencyContactName"><input {...f('emergencyContactName')} /></Field>
            <Field label="Relation" id="emergencyContactRelation"><input placeholder="Spouse, son, daughter…" {...f('emergencyContactRelation')} /></Field>
            <Field label="Mobile" id="emergencyContactNumber" error={errors.emergencyContactNumber?.message}><input inputMode="tel" {...f('emergencyContactNumber')} /></Field>
          </Fieldset>

          <Fieldset title="Clinical background" n={3}>
            <Field label="Allergies" id="allergies" hint="Write “None known” if the patient has none. Shown on every screen of the record." className="sm:col-span-2"><input {...f('allergies')} /></Field>
            <Field label="Medical history" id="medicalHistory" className="sm:col-span-2"><textarea rows={3} {...f('medicalHistory')} /></Field>
            <Field label="Current medicines" id="currentMedications" className="sm:col-span-2"><textarea rows={2} {...f('currentMedications')} /></Field>
          </Fieldset>

          <Fieldset title="Patient portal login" n={4}>
            <Field label="Portal email" required id="loginEmail" error={errors.loginEmail?.message}><input type="email" autoComplete="off" {...f('loginEmail')} /></Field>
            <Field label="Temporary password" required id="loginPassword" hint="Share it with the patient privately." error={errors.loginPassword?.message}><input type="password" autoComplete="new-password" {...f('loginPassword')} /></Field>
          </Fieldset>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <AnimatePresence>
            {dupe && (
              <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="rounded border border-gold/30 bg-gold-tint p-4" role="status">
                <p className="flex items-center gap-2 font-semibold text-gold"><AlertTriangle className="h-4 w-4" /> This mobile is already registered</p>
                <p className="mt-1 text-md text-ink-2">{dupe.fullName} · <span className="font-mono">{dupe.registrationNumber}</span> · {dupe.age}{dupe.gender?.[0]}</p>
                <Link to={`/patients/${dupe.id}`} className="link mt-2 inline-flex items-center gap-1 text-md">Open that record instead <ExternalLink className="h-3.5 w-3.5" /></Link>
              </motion.div>
            )}
          </AnimatePresence>

          <Card>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Ring value={progress} />
                <span className="absolute inset-0 flex items-center justify-center text-sm font-bold num">
                  {progress >= 1 ? <Check className="h-5 w-5 text-moss" /> : `${filled}/${REQUIRED.length}`}
                </span>
              </div>
              <div>
                <p className="font-semibold">{progress >= 1 ? 'Ready to register' : 'Required fields'}</p>
                <p className="text-sm text-ink-muted">{progress >= 1 ? 'Everything needed is filled in.' : `${REQUIRED.length - filled} still to fill`}</p>
              </div>
            </div>
            <div className="mt-4 rounded bg-sunk p-3">
              <p className="text-sm font-semibold text-ink-muted">MRN</p>
              <p className="font-mono text-md text-ink-2">Assigned when you save</p>
            </div>
            <div className="mt-4 space-y-2">
              <Button type="submit" size="lg" icon={UserPlus} loading={isSubmitting} className="w-full">Register patient</Button>
              <Button type="button" variant="secondary" icon={CalendarPlus} className="w-full" onClick={onSubmit(true)} disabled={isSubmitting}>Register and book a visit</Button>
            </div>
            <p className="mt-3 flex items-start gap-2 text-sm text-ink-muted"><KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />The portal password is stored hashed and never shown again.</p>
          </Card>
        </aside>
      </form>
    </Page>
  );
}

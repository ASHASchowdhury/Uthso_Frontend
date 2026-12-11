import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CalendarPlus, Check, ChevronLeft, ExternalLink, UserPlus } from 'lucide-react';
import { forwardRef, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { patients as api } from '../../api/endpoints';
import { useDoctors, useNextMrn, useReference, useRegisterPatient } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { Page } from '../../components/motion';
import { Button, Card, Field, PageHeader } from '../../components/ui';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import { REFERRAL, REQUIRED, normalisePhone, patientSchema } from './schema';

const LABELS = {
  fullName: 'Full name', dateOfBirth: 'Date of birth', sex: 'Sex', mobile: 'Mobile', district: 'District',
  emergencyContactName: 'Emergency contact', emergencyContactPhone: 'Emergency phone', referralReason: 'Referral reason',
  leadDoctorId: 'Lead consultant', consentCare: 'Consent', nid: 'NID',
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

// forwardRef so react-hook-form's register() can attach to the real checkbox.
const Check2 = forwardRef(function Check2({ label, hint, ...rest }, ref) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded border border-line p-3 hover:bg-sunk sm:col-span-2">
      <input ref={ref} type="checkbox" className="mt-1 h-4 w-4 accent-teal" {...rest} />
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-sm text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
});

export default function RegisterPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const register$ = useRegisterPatient();
  const ref = useReference();
  const doctors = useDoctors();
  const mrn = useNextMrn();
  const [dupes, setDupes] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const {
    register, handleSubmit, watch, setError, getValues, setValue, formState: { errors, isDirty, isSubmitting, isSubmitSuccessful },
  } = useForm({
    resolver: zodResolver(patientSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      sex: undefined, bloodGroup: 'Unknown', messageLanguage: 'BN', district: '', referralReason: undefined,
      leadDoctorId: user?.doctorId ? String(user.doctorId) : '', consentCare: false, consentResearch: false, consentSms: true,
    },
  });
  const releaseGuard = useUnsavedGuard(isDirty && !isSubmitSuccessful);

  // The select only keeps the signed-in doctor as default once its option exists.
  useEffect(() => {
    if (!user?.doctorId || !doctors.data?.length) return;
    const cur = getValues('leadDoctorId');
    // Re-apply even when the form already holds it: the <select> rendered before its options existed.
    if (!cur || cur === String(user.doctorId)) setValue('leadDoctorId', String(user.doctorId));
  }, [doctors.data, user?.doctorId, getValues, setValue]);

  const values = watch();
  const filled = REQUIRED.filter((k) => (k === 'consentCare' ? values[k] === true : String(values[k] ?? '').trim())).length;
  const progress = filled / REQUIRED.length;

  // Duplicate check on name + date of birth, mobile and NID (debounced).
  const mobile = normalisePhone(values.mobile || '');
  const { fullName = '', dateOfBirth = '', nid = '' } = values;
  useEffect(() => {
    const params = {
      name: fullName.trim().length >= 3 ? fullName.trim() : undefined,
      dob: dateOfBirth || undefined,
      mobile: /^01[3-9]\d{8}$/.test(mobile) ? mobile : undefined,
      nid: nid.length >= 10 ? nid : undefined,
    };
    if (!params.mobile && !params.nid && !(params.name && params.dob)) return setDupes([]);
    const t = setTimeout(() => api.duplicates(params).then(setDupes).catch(() => setDupes([])), 400);
    return () => clearTimeout(t);
  }, [fullName, dateOfBirth, mobile, nid]);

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
      const body = { ...data, nid: data.nid || null, nameBn: data.nameBn || null, address: data.address || null, referredBy: data.referredBy || null };
      try {
        const p = await register$.mutateAsync(body);
        toast.success(`${data.fullName} registered · ${p.mrn}`);
        releaseGuard();
        navigate(andBook ? `/schedule?book=1&patient=${p.id}` : `/patients/${p.id}`);
      } catch (err) {
        setSubmitted(true);
        const fields = err.errors || {};
        Object.entries(fields).forEach(([k, m]) => setError(k, { message: m }));
        if (err.field && !fields[err.field]) setError(err.field, { message: err.message });
        if (!err.field && !Object.keys(fields).length) toast.error(err.message);
      }
    }, () => setSubmitted(true));

  const errorList = Object.entries(errors);
  const districts = ref.data?.districts || [];
  const bloods = ref.data?.bloodGroups || ['Unknown'];
  const sexes = ref.data?.sexes || [
    { value: 'FEMALE', label: 'Female' },
    { value: 'MALE', label: 'Male' },
    { value: 'OTHER', label: 'Other' },
  ];

  return (
    <Page>
      <Link to="/patients" className="mb-3 inline-flex items-center gap-1 text-md text-ink-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Patients
      </Link>
      <PageHeader title="Register a patient" sub="Takes about two minutes. Fields marked * are needed to open the record." />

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
          <Fieldset title="Who they are" n={0}>
            <Field label="Full name" required id="fullName" error={errors.fullName?.message}><input {...f('fullName')} autoComplete="off" /></Field>
            <Field label="Name in Bangla" id="nameBn"><input {...f('nameBn')} lang="bn" className="input bn" autoComplete="off" /></Field>
            <Field label="Date of birth" required id="dateOfBirth" error={errors.dateOfBirth?.message}><input type="date" {...f('dateOfBirth')} max={new Date().toISOString().slice(0, 10)} /></Field>
            <Field label="Sex" required id="sex-label" error={errors.sex?.message}>
              <div id="sex" tabIndex={-1} className="grid grid-cols-3 gap-2" role="radiogroup" aria-invalid={errors.sex ? 'true' : undefined}>
                {sexes.map((g) => (
                  <label key={g.value} className={clsx('flex min-h-[44px] cursor-pointer items-center justify-center rounded border text-md font-semibold transition', values.sex === g.value ? 'border-teal bg-teal-soft text-teal-dark' : 'border-line-strong bg-card hover:border-ink-faint')}>
                    <input type="radio" value={g.value} {...register('sex')} className="sr-only" />
                    {g.label}
                  </label>
                ))}
              </div>
            </Field>
            <Field label="National ID" id="nid" hint="Stored encrypted; only the last 4 digits are shown." error={errors.nid?.message}><input inputMode="numeric" {...f('nid')} autoComplete="off" /></Field>
            <Field label="Blood group" id="bloodGroup">
              <select {...f('bloodGroup')}>
                {bloods.map((b) => <option key={b}>{b}</option>)}
              </select>
            </Field>
          </Fieldset>

          <Fieldset title="How to reach them" n={1}>
            <Field label="Mobile" required id="mobile" hint="Accepts +880. Used for SMS reminders." error={errors.mobile?.message}><input inputMode="tel" placeholder="01712345678" {...f('mobile')} /></Field>
            <Field label="District" required id="district" error={errors.district?.message}>
              <select {...f('district')}>
                <option value="">Choose…</option>
                {districts.map((d) => <option key={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Address" id="address" className="sm:col-span-2"><input placeholder="House, road, area" {...f('address')} /></Field>
            <Field label="Emergency contact" required id="emergencyContactName" error={errors.emergencyContactName?.message}><input placeholder="Name and relation" {...f('emergencyContactName')} /></Field>
            <Field label="Emergency phone" required id="emergencyContactPhone" error={errors.emergencyContactPhone?.message}><input inputMode="tel" {...f('emergencyContactPhone')} /></Field>
            <Field label="Messages in" id="messageLanguage">
              <div className="grid grid-cols-2 gap-2" role="radiogroup">
                {[['BN', 'বাংলা'], ['EN', 'English']].map(([v, l]) => (
                  <label key={v} className={clsx('flex min-h-[44px] cursor-pointer items-center justify-center rounded border text-md font-semibold transition', values.messageLanguage === v ? 'border-teal bg-teal-soft text-teal-dark' : 'border-line-strong bg-card hover:border-ink-faint')}>
                    <input type="radio" value={v} {...register('messageLanguage')} className="sr-only" />
                    {l}
                  </label>
                ))}
              </div>
            </Field>
          </Fieldset>

          <Fieldset title="Referral and care team" n={2}>
            <Field label="Why they were referred" required id="referralReason" error={errors.referralReason?.message} className="sm:col-span-2">
              <select {...f('referralReason')} defaultValue="">
                <option value="" disabled>Choose…</option>
                {REFERRAL.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </Field>
            <Field label="Referred by" id="referredBy"><input placeholder="Doctor or hospital" {...f('referredBy')} /></Field>
            <Field label="Lead consultant" required id="leadDoctorId" error={errors.leadDoctorId?.message}>
              <select {...f('leadDoctorId')}>
                <option value="">Choose…</option>
                {(doctors.data || []).filter((d) => d.status !== 'INACTIVE').map((d) => (
                  <option key={d.id} value={d.id}>{d.fullName} · {d.specialization}</option>
                ))}
              </select>
            </Field>
          </Fieldset>

          <Fieldset title="Consent" n={3}>
            <Check2 id="consentCare" label="Consents to treatment and an electronic record *" hint="Required to open the record." {...register('consentCare')} aria-invalid={errors.consentCare ? 'true' : undefined} />
            {errors.consentCare && <p className="text-sm font-medium text-brick sm:col-span-2">{errors.consentCare.message}</p>}
            <Check2 label="SMS reminders" hint="Visit reminders and results-ready messages." {...register('consentSms')} />
            <Check2 label="De-identified research use" hint="Optional. Their care is the same either way." {...register('consentResearch')} />
          </Fieldset>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <AnimatePresence>
            {dupes.length > 0 && (
              <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="rounded border border-gold/30 bg-gold-tint p-4" role="status">
                <p className="flex items-center gap-2 font-semibold text-gold"><AlertTriangle className="h-4 w-4" /> Possibly already registered</p>
                {dupes.slice(0, 3).map((d) => (
                  <div key={d.id} className="mt-2 text-md text-ink-2">
                    <p>{d.name} · <span className="font-mono">{d.mrn}</span> · {d.age}{d.sex?.[0]}</p>
                    <p className="text-sm text-ink-muted">{d.message || `Same ${d.matchedOn?.join(', ').toLowerCase()}`}</p>
                    <Link to={`/patients/${d.id}`} className="link inline-flex items-center gap-1 text-sm">Open that record <ExternalLink className="h-3.5 w-3.5" /></Link>
                  </div>
                ))}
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
              <p className="font-mono text-md text-ink-2">{mrn.data?.mrn ? `${mrn.data.mrn} (likely)` : 'Assigned when you save'}</p>
            </div>
            <div className="mt-4 space-y-2">
              <Button type="submit" size="lg" icon={UserPlus} loading={isSubmitting} className="w-full">Register patient</Button>
              <Button type="button" variant="secondary" icon={CalendarPlus} className="w-full" onClick={onSubmit(true)} disabled={isSubmitting}>Register and book a visit</Button>
            </div>
          </Card>
        </aside>
      </form>
    </Page>
  );
}

import clsx from 'clsx';
import { addDays, addMonths } from 'date-fns';
import { motion } from 'framer-motion';
import { CalendarCheck, Minus, Moon, NotebookPen, Plus, Printer, ShieldAlert, Sun, Sunset, Trash2 } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePatientNotes, useSaveNote } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { SidePanel } from '../../components/Overlays';
import { Stagger } from '../../components/motion';
import { Button, Card, EmptyState, ErrorState, Field, SkeletonRows, Tag } from '../../components/ui';
import { fmtDate, fmtDay, fmtTime, isoDate } from '../../lib/format';
import { ServerErrors } from '../origin/forms';

const TIMING = ['After food', 'Before food', 'At bedtime', 'With food', ''];
const SLOTS = [
  { icon: Sun, label: 'Morning' },
  { icon: Sunset, label: 'Noon' },
  { icon: Moon, label: 'Night' },
];
const blank = () => ({ key: Math.random().toString(36).slice(2), name: '', strength: '', dose: [1, 0, 1], timing: 'After food', days: 7 });

/* ---------- allergy check: recorded words plus common drug families (not exhaustive) ---------- */
const FAMILIES = {
  penicillin: ['penicillin', 'amoxicillin', 'amoxiclav', 'co-amoxiclav', 'ampicillin', 'cloxacillin', 'flucloxacillin', 'piperacillin', 'tazobactam', 'benzathine'],
  sulfa: ['sulfa', 'sulpha', 'sulfamethoxazole', 'cotrimoxazole', 'co-trimoxazole', 'trimethoprim-sulfa', 'sulfasalazine', 'sulfadiazine'],
  nsaid: ['nsaid', 'aspirin', 'ibuprofen', 'diclofenac', 'naproxen', 'ketorolac', 'aceclofenac', 'etoricoxib', 'celecoxib', 'mefenamic'],
  cephalosporin: ['cephalosporin', 'cef', 'ceph'],
  opioid: ['opioid', 'morphine', 'tramadol', 'codeine', 'pethidine', 'oxycodone', 'fentanyl'],
};
function allergyWords(allergies) {
  if (!allergies || /^none( known)?$/i.test(allergies.trim())) return [];
  const text = allergies.toLowerCase();
  const words = text.split(/[^a-z-]+/).filter((w) => w.length >= 4 && !['drugs', 'drug', 'allergy', 'known', 'with', 'rash'].includes(w));
  for (const [fam, names] of Object.entries(FAMILIES)) {
    if (names.some((n) => n.length >= 4 && text.includes(n)) || text.includes(fam)) words.push(...names);
  }
  return [...new Set(words)];
}
const clashes = (name, words) => {
  const n = name.toLowerCase().trim();
  if (n.length < 3) return null;
  return words.find((w) => (w.length <= 4 ? n.startsWith(w) : n.includes(w)) || (n.length >= 5 && w.includes(n)));
};

/* ---------- 1+0+1 dose pill ---------- */
export function DosePills({ dose }) {
  const parts = String(dose || '').split('+');
  if (parts.length < 2) return <span className="font-mono">{dose || '—'}</span>;
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${dose}: ${parts.map((p, i) => `${SLOTS[i]?.label || ''} ${p}`).join(', ')}`}>
      {parts.map((p, i) => {
        const Icon = SLOTS[i]?.icon || Sun;
        const on = p !== '0';
        return (
          <span key={i} className={clsx('inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-sm', on ? 'bg-ochre-tint text-ochre' : 'bg-sunk text-ink-faint')}>
            <Icon className="h-3 w-3" aria-hidden="true" />
            {p}
          </span>
        );
      })}
    </span>
  );
}

function DoseBuilder({ value, onChange, name }) {
  return (
    <div className="flex gap-1.5" role="group" aria-label={`${name || 'Medicine'} dose`}>
      {SLOTS.map((s, i) => (
        <div key={s.label} className="flex flex-col items-center rounded border border-line bg-card px-1 py-0.5">
          <s.icon className="h-3.5 w-3.5 text-ochre" aria-hidden="true" />
          <div className="flex items-center">
            <button type="button" aria-label={`Less in the ${s.label.toLowerCase()}`} className="flex h-7 w-6 items-center justify-center text-ink-muted hover:text-ink" onClick={() => onChange(value.map((v, j) => (j === i ? Math.max(0, v - 1) : v)))}>
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-4 text-center font-mono text-md font-semibold" aria-label={`${s.label} ${value[i]}`}>{value[i]}</span>
            <button type="button" aria-label={`More in the ${s.label.toLowerCase()}`} className="flex h-7 w-6 items-center justify-center text-ink-muted hover:text-ink" onClick={() => onChange(value.map((v, j) => (j === i ? Math.min(4, v + 1) : v)))}>
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- composer ---------- */
function Composer({ patient, visits, visitId, onDone }) {
  const uid = useId();
  const { user } = useAuth();
  const save = useSaveNote();
  const today = isoDate(new Date());
  const linkable = useMemo(
    () => visits.filter((v) => v.status !== 'CANCELLED').sort((a, b) => (b.appointmentDate + b.appointmentTime).localeCompare(a.appointmentDate + a.appointmentTime)).slice(0, 8),
    [visits]
  );
  const todays = linkable.find((v) => v.appointmentDate === today && v.status !== 'COMPLETED');
  // null = not chosen yet, so today's visit is picked once the visit list arrives
  const [chosen, setVisit] = useState(visitId || null);
  const visit = chosen ?? (todays ? String(todays.id) : '');
  const [summary, setSummary] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [meds, setMeds] = useState([]);
  const [advice, setAdvice] = useState('');
  const [follow, setFollow] = useState('');
  const [local, setLocal] = useState(null);
  const words = allergyWords(patient.allergies);
  const doctorId = user?.doctorId || linkable.find((v) => String(v.id) === visit)?.doctorId;

  const add = (prefix) => setSummary((s) => (s && !s.endsWith('\n') ? `${s}\n` : s) + prefix);
  const setMed = (key, patch) => setMeds((ms) => ms.map((m) => (m.key === key ? { ...m, ...patch } : m)));

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    const filled = meds.filter((m) => m.name.trim());
    if (!summary.trim() && !diagnosis.trim() && !filled.length && !advice.trim()) errs.summary = 'Write a summary, a diagnosis, advice or at least one medicine.';
    if (!doctorId) errs.doctor = 'Sign in as a doctor, or link the note to a visit, so we know who wrote it.';
    setLocal(errs);
    if (Object.keys(errs).length) return;
    save.mutate(
      {
        patientId: patient.id,
        doctorId,
        appointmentId: visit ? Number(visit) : null,
        summary,
        diagnosis,
        advice,
        followUpDate: follow || null,
        medicines: filled.map((m) => ({ name: m.name.trim(), strength: m.strength.trim() || null, dose: m.dose.join('+'), timing: m.timing || null, days: Number(m.days) || null })),
      },
      { onSuccess: onDone }
    );
  };

  return (
    <form onSubmit={submit} className="space-y-5 p-5">
      {words.length > 0 && (
        <p className="flex items-center gap-2 rounded bg-brick-tint px-3 py-1.5 text-md font-semibold text-brick" role="note">
          <ShieldAlert className="h-4 w-4" /> Allergy: {patient.allergies}
        </p>
      )}
      {words.length > 0 && <p className="-mt-3 text-sm text-ink-muted">Utsho flags medicine names that match the allergy or its common drug family. It can't catch everything, so check yourself.</p>}
      <Field id={`${uid}-v`} label="Visit" hint={visit ? 'Saving marks this visit as seen.' : 'Optional. Notes can stand on their own.'}>
        <select id={`${uid}-v`} className="input" value={visit} onChange={(e) => setVisit(e.target.value)}>
          <option value="">Not linked to a visit</option>
          {linkable.map((v) => (
            <option key={v.id} value={v.id}>{fmtDay(v.appointmentDate)} {fmtTime(v.appointmentTime)} · {v.doctorName} · {v.symptoms || 'Consultation'}</option>
          ))}
        </select>
      </Field>

      <Field id={`${uid}-s`} label="Visit summary" error={local?.summary}>
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {['Complaint: ', 'Findings: ', 'Plan: '].map((p) => (
            <button key={p} type="button" onClick={() => add(p)} className="rounded-full border border-line bg-sunk px-2.5 py-0.5 text-sm text-ink-2 hover:border-teal hover:text-teal">
              + {p.replace(': ', '')}
            </button>
          ))}
        </div>
        <textarea id={`${uid}-s`} className="input min-h-[120px] resize-y" placeholder="What happened today, in your words." value={summary} onChange={(e) => setSummary(e.target.value)} />
      </Field>

      <Field id={`${uid}-dx`} label="Diagnosis">
        <input id={`${uid}-dx`} className="input" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="e.g. Metastatic adenocarcinoma, primary unknown" />
      </Field>

      <fieldset>
        <legend className="label flex w-full items-center justify-between">
          <span>Medicines <span className="font-serif text-lg text-ink-faint">℞</span></span>
          <Button type="button" size="sm" variant="text" icon={Plus} onClick={() => setMeds((m) => [...m, blank()])}>Add medicine</Button>
        </legend>
        {meds.length === 0 && <p className="rounded border border-dashed border-line-strong px-3 py-3 text-center text-md text-ink-muted">No medicines. That's fine for a review visit.</p>}
        <ul className="space-y-2.5">
          {meds.map((m, i) => {
            const clash = clashes(m.name, words);
            return (
              <motion.li key={m.key} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className={clsx('rounded border p-3', clash ? 'border-brick bg-brick-tint/40' : 'border-line bg-sunk/60')}>
                <div className="flex gap-2">
                  <input aria-label={`Medicine ${i + 1} name`} className="input flex-[2]" placeholder="Name" value={m.name} onChange={(e) => setMed(m.key, { name: e.target.value })} />
                  <input aria-label={`Medicine ${i + 1} strength`} className="input flex-1" placeholder="500 mg" value={m.strength} onChange={(e) => setMed(m.key, { strength: e.target.value })} />
                  <Button type="button" size="sm" variant="quiet" icon={Trash2} aria-label={`Remove medicine ${i + 1}`} onClick={() => setMeds((ms) => ms.filter((x) => x.key !== m.key))} />
                </div>
                {clash && <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-brick" role="alert"><ShieldAlert className="h-3.5 w-3.5" /> Matches the recorded allergy ({patient.allergies}). Check before prescribing.</p>}
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <DoseBuilder value={m.dose} name={m.name} onChange={(dose) => setMed(m.key, { dose })} />
                  <select aria-label={`Medicine ${i + 1} timing`} className="input w-auto min-w-[120px] flex-1" value={m.timing} onChange={(e) => setMed(m.key, { timing: e.target.value })}>
                    {TIMING.map((t) => <option key={t} value={t}>{t || 'No timing'}</option>)}
                  </select>
                  <label className="flex items-center gap-1.5 text-md text-ink-muted">
                    <input aria-label={`Medicine ${i + 1} days`} type="number" min="1" max="365" className="input w-[72px]" value={m.days} onChange={(e) => setMed(m.key, { days: e.target.value })} /> days
                  </label>
                </div>
              </motion.li>
            );
          })}
        </ul>
      </fieldset>

      <Field id={`${uid}-a`} label="Advice">
        <textarea id={`${uid}-a`} className="input min-h-[64px]" value={advice} onChange={(e) => setAdvice(e.target.value)} placeholder="Diet, warning signs, when to come back sooner" />
      </Field>

      <Field id={`${uid}-f`} label="Follow-up">
        <div className="flex flex-wrap items-center gap-2">
          {[['1 week', addDays(new Date(), 7)], ['2 weeks', addDays(new Date(), 14)], ['1 month', addMonths(new Date(), 1)]].map(([l, d]) => (
            <button key={l} type="button" onClick={() => setFollow(isoDate(d))} className={clsx('rounded-full border px-3 py-1 text-md', follow === isoDate(d) ? 'border-teal bg-teal text-white' : 'border-line-strong hover:border-teal')}>
              {l}
            </button>
          ))}
          <input id={`${uid}-f`} type="date" className="input w-auto" min={isoDate(new Date())} value={follow} onChange={(e) => setFollow(e.target.value)} />
        </div>
      </Field>

      {local?.doctor && <p className="text-md font-medium text-brick" role="alert">{local.doctor}</p>}
      <ServerErrors error={save.error && save.error.status !== 0 ? save.error : null} />
      <Button type="submit" size="lg" className="w-full" loading={save.isPending} icon={NotebookPen}>Save note</Button>
    </form>
  );
}

/* ---------- a saved note, printable ---------- */
function NoteCard({ n, patient }) {
  const [open, setOpen] = useState(false);
  const long = (n.summary || '').length > 260;
  const print = () => {
    const el = document.querySelector(`[data-note="${n.id}"]`);
    el?.classList.add('printing');
    window.print();
    el?.classList.remove('printing');
  };
  return (
    <Stagger.Item as="article" className="print-note rounded border border-line bg-card shadow-card" data-note={n.id}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <div>
          <p className="font-serif text-lg font-semibold">{fmtDay(n.createdAt)}</p>
          <p className="text-sm text-ink-muted">Dr. {n.doctorName} · {n.doctorSpecialization}</p>
        </div>
        <div className="flex items-center gap-2">
          {n.followUpDate && <Tag tone="teal" icon={CalendarCheck}>Back on {fmtDate(n.followUpDate)}</Tag>}
          <Button size="sm" variant="quiet" icon={Printer} onClick={print} className="no-print">Print</Button>
        </div>
      </header>
      <div className="space-y-4 px-5 py-4">
        <div className="print-only hidden">
          <p className="font-semibold">{patient.fullName} · {patient.age} y · {patient.gender} · {patient.registrationNumber}</p>
          {patient.allergies && <p>Allergy: {patient.allergies}</p>}
        </div>
        {n.diagnosis && <p className="text-base"><span className="text-sm font-semibold uppercase tracking-wide text-ink-faint">Dx </span>{n.diagnosis}</p>}
        {n.summary && (
          <div>
            <p className={clsx('whitespace-pre-line text-md text-ink-2', !open && long && 'line-clamp-4')}>{n.summary}</p>
            {long && <button className="link mt-1 text-sm no-print" onClick={() => setOpen((o) => !o)}>{open ? 'Show less' : 'Read all'}</button>}
          </div>
        )}
        {n.medicines?.length > 0 && (
          <div>
            <p className="mb-1.5 font-serif text-xl text-ink-faint">℞</p>
            <ul className="divide-y divide-line rounded border border-line">
              {n.medicines.map((m, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
                  <span className="min-w-[160px] flex-1"><b>{m.name}</b> {m.strength && <span className="text-ink-muted">{m.strength}</span>}</span>
                  <DosePills dose={m.dose} />
                  <span className="w-[96px] text-sm text-ink-muted">{m.timing}</span>
                  <span className="w-[64px] text-right font-mono text-sm">{m.days ? `${m.days} d` : ''}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {n.advice && <p className="rounded bg-sunk px-3 py-2 text-md text-ink-2"><b>Advice:</b> {n.advice}</p>}
        <p className="font-mono text-xs text-ink-faint">{n.prescriptionNumber}</p>
      </div>
    </Stagger.Item>
  );
}

export default function NotesTab({ patient, visits }) {
  const q = usePatientNotes(patient.id);
  const [params, setParams] = useSearchParams();
  const writing = params.get('write');
  const setWriting = (v) => {
    const n = new URLSearchParams(params);
    v ? n.set('write', v) : n.delete('write');
    setParams(n, { replace: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-md text-ink-muted">Visit summaries and prescriptions, newest first.</p>
        <Button icon={NotebookPen} onClick={() => setWriting('new')}>Write note</Button>
      </div>
      {q.isPending ? (
        <Card><SkeletonRows /></Card>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} what="notes" />
      ) : q.data.length === 0 ? (
        <Card>
          <EmptyState icon={NotebookPen} title="No notes yet" action={<Button variant="secondary" icon={NotebookPen} onClick={() => setWriting('new')}>Write the first note</Button>}>
            After you see {patient.firstName}, write what happened and what you prescribed. It shows up here and in Ask Utsho.
          </EmptyState>
        </Card>
      ) : (
        <Stagger className="space-y-4">
          {q.data.map((n) => <NoteCard key={n.id} n={n} patient={patient} />)}
        </Stagger>
      )}
      <SidePanel open={!!writing} onClose={() => setWriting(null)} width={600} title={`Note for ${patient.fullName}`}>
        {writing && <Composer patient={patient} visits={visits} visitId={writing !== 'new' ? writing : ''} onDone={() => setWriting(null)} />}
      </SidePanel>
    </div>
  );
}

import clsx from 'clsx';
import { addDays, addMonths } from 'date-fns';
import { motion } from 'framer-motion';
import { CalendarCheck, FileSignature, Minus, Moon, NotebookPen, Plus, Printer, ShieldAlert, Sun, Sunset, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { useSearchParams } from 'react-router-dom';
import { notes as notesApi } from '../../api/endpoints';
import { useChangeAppointment, usePatientNotes, useSaveNote } from '../../api/hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { SidePanel } from '../../components/Overlays';
import { Stagger } from '../../components/motion';
import { Button, Card, EmptyState, ErrorState, Field, SkeletonRows, Tag } from '../../components/ui';
import { fmtDate, fmtDay, isoDate } from '../../lib/format';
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
/* ---------- the note's text: plain, readable anywhere; medicine lines start with ℞ ---------- */
const medLine = (m) => `℞ ${[m.name.trim(), m.strength.trim()].filter(Boolean).join(' ')} · ${m.dose.join('+')}${m.timing ? ` · ${m.timing}` : ''}${m.days ? ` · ${m.days} days` : ''}`;
function composeText({ summary, diagnosis, meds, advice, follow }) {
  return [
    summary.trim(),
    diagnosis.trim() && `Diagnosis: ${diagnosis.trim()}`,
    meds.length && meds.map(medLine).join('\n'),
    advice.trim() && `Advice: ${advice.trim()}`,
    follow && `Follow-up: ${fmtDate(follow)}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
/** Splits a saved note back into parts for display. */
function parseText(text = '') {
  const out = { body: [], meds: [], diagnosis: null, advice: null, follow: null };
  for (const line of text.split('\n')) {
    if (line.startsWith('℞ ')) {
      const [name, dose, ...rest] = line.slice(2).split(' · ');
      out.meds.push({ name, dose, rest: rest.join(' · ') });
    } else if (line.startsWith('Diagnosis: ')) out.diagnosis = line.slice(11);
    else if (line.startsWith('Advice: ')) out.advice = line.slice(8);
    else if (line.startsWith('Follow-up: ')) out.follow = line.slice(11);
    else out.body.push(line);
  }
  out.body = out.body.join('\n').trim();
  return out;
}

function Composer({ patient, visits, onDone }) {
  const uid = useId();
  const save = useSaveNote();
  const change = useChangeAppointment();
  const today = isoDate(new Date());
  const todays = visits.find((v) => format(parseISO(v.start), 'yyyy-MM-dd') === today && ['BOOKED', 'CHECKED_IN'].includes(v.status));
  const [markSeen, setMarkSeen] = useState(true);
  const [toList, setToList] = useState(true);
  const [summary, setSummary] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [meds, setMeds] = useState([]);
  const [advice, setAdvice] = useState('');
  const [follow, setFollow] = useState('');
  const [local, setLocal] = useState(null);
  const words = allergyWords(patient.allergies);

  const add = (prefix) => setSummary((s) => (s && !s.endsWith('\n') ? `${s}\n` : s) + prefix);
  const setMed = (key, patch) => setMeds((ms) => ms.map((m) => (m.key === key ? { ...m, ...patch } : m)));

  const submit = (sign) => {
    const errs = {};
    const filled = meds.filter((m) => m.name.trim());
    if (!summary.trim() && !diagnosis.trim() && !filled.length && !advice.trim()) errs.summary = 'Write a summary, a diagnosis, advice or at least one medicine.';
    setLocal(errs);
    if (Object.keys(errs).length) return;
    const title = diagnosis.trim() ? `Clinic note: ${diagnosis.trim()}`.slice(0, 200) : `Clinic note ${fmtDate(today)}`;
    save.mutate(
      {
        patientId: patient.id,
        note: { title, text: composeText({ summary, diagnosis, meds: filled, advice, follow }), type: 'CLINIC_NOTE', sign },
        medicines: toList
          ? filled.map((m) => ({
              name: m.name.trim(),
              dose: m.strength.trim() || null,
              frequency: [m.dose.join('+'), m.timing, m.days && `${m.days} days`].filter(Boolean).join(', ').slice(0, 100),
              route: 'oral',
              startDate: today,
            }))
          : [],
      },
      {
        onSuccess: () => {
          if (todays && markSeen) change.mutate({ id: todays.id, version: todays.version, status: 'SEEN' });
          onDone();
        },
      }
    );
  };

  return (
    <form onSubmit={(e) => (e.preventDefault(), submit(true))} className="space-y-5 p-5">
      {words.length > 0 && (
        <p className="flex items-center gap-2 rounded bg-brick-tint px-3 py-1.5 text-md font-semibold text-brick" role="note">
          <ShieldAlert className="h-4 w-4" /> Allergy: {patient.allergies}
        </p>
      )}
      {words.length > 0 && <p className="-mt-3 text-sm text-ink-muted">Utsho flags medicine names that match the allergy or its common drug family. It can't catch everything, so check yourself.</p>}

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
        {meds.length > 0 && (
          <label className="mt-2 flex items-center gap-2 text-md text-ink-2">
            <input type="checkbox" className="h-4 w-4 accent-teal" checked={toList} onChange={(e) => setToList(e.target.checked)} /> Also add them to the medication list
          </label>
        )}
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
        {follow && <p className="mt-1 text-sm text-ink-muted">Book it from the schedule once the note is saved.</p>}
      </Field>

      {todays && (
        <label className="flex items-center gap-2 rounded bg-teal-soft px-3 py-2 text-md">
          <input type="checkbox" className="h-4 w-4 accent-teal" checked={markSeen} onChange={(e) => setMarkSeen(e.target.checked)} />
          Mark today's {format(parseISO(todays.start), 'HH:mm')} visit as seen
        </label>
      )}
      <ServerErrors error={save.error && save.error.status !== 0 ? save.error : null} />
      <div className="flex gap-2">
        <Button type="submit" size="lg" className="flex-1" loading={save.isPending} icon={FileSignature}>Sign and save</Button>
        <Button type="button" size="lg" variant="secondary" disabled={save.isPending} onClick={() => submit(false)}>Save draft</Button>
      </div>
    </form>
  );
}

const TYPE_LABEL = { CLINIC_NOTE: 'Clinic note', PROGRESS_NOTE: 'Progress note', NURSING_NOTE: 'Nursing note', BOARD_OUTCOME: 'Board outcome', CUP_DECISION: 'Origin decision', PATIENT_EXPLANATION: 'For the patient' };

function useSign(patientId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notesApi.sign,
    onSuccess: () => (qc.invalidateQueries({ queryKey: ['notes', String(patientId)] }), toast.success('Note signed')),
    onError: (e) => toast.error(e.message),
  });
}

/* ---------- a saved note, printable ---------- */
function NoteCard({ n, patient }) {
  const [open, setOpen] = useState(false);
  const sign = useSign(patient.id);
  const t = parseText(n.text);
  const long = t.body.length > 260;
  const print = () => {
    const el = document.querySelector(`[data-note="${n.id}"]`);
    el?.classList.add('printing');
    window.print();
    el?.classList.remove('printing');
  };
  return (
    <Stagger.Item as="article" className={clsx('print-note rounded border bg-card shadow-card', n.enteredInError ? 'border-line opacity-60' : 'border-line')} data-note={n.id}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <div className="min-w-0">
          <p className="font-serif text-lg font-semibold">{n.title}</p>
          <p className="text-sm text-ink-muted">{fmtDay(n.date)} · {n.author}{n.specialty ? ` · ${n.specialty}` : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone="neutral">{TYPE_LABEL[n.type] || n.type}</Tag>
          {n.status === 'DRAFT' ? <Tag tone="gold">Draft</Tag> : <Tag tone="moss">Signed</Tag>}
          {n.enteredInError && <Tag tone="brick">Entered in error</Tag>}
          {t.follow && <Tag tone="teal" icon={CalendarCheck}>Back on {t.follow}</Tag>}
          {n.status === 'DRAFT' && <Button size="sm" variant="secondary" icon={FileSignature} loading={sign.isPending} onClick={() => sign.mutate(n.id)} className="no-print">Sign</Button>}
          <Button size="sm" variant="quiet" icon={Printer} onClick={print} className="no-print">Print</Button>
        </div>
      </header>
      <div className="space-y-4 px-5 py-4">
        <div className="print-only hidden">
          <p className="font-semibold">{patient.name} · {patient.age} y · {patient.sex} · {patient.mrn}</p>
          {patient.allergies && <p>Allergy: {patient.allergies}</p>}
        </div>
        {t.diagnosis && <p className="text-base"><span className="text-sm font-semibold uppercase tracking-wide text-ink-faint">Dx </span>{t.diagnosis}</p>}
        {t.body && (
          <div>
            <p className={clsx('whitespace-pre-line text-md text-ink-2', !open && long && 'line-clamp-4')}>{t.body}</p>
            {long && <button className="link mt-1 text-sm no-print" onClick={() => setOpen((o) => !o)}>{open ? 'Show less' : 'Read all'}</button>}
          </div>
        )}
        {t.meds.length > 0 && (
          <div>
            <p className="mb-1.5 font-serif text-xl text-ink-faint">℞</p>
            <ul className="divide-y divide-line rounded border border-line">
              {t.meds.map((m, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
                  <span className="min-w-[160px] flex-1 font-semibold">{m.name}</span>
                  <DosePills dose={m.dose} />
                  <span className="text-sm text-ink-muted">{m.rest}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {t.advice && <p className="rounded bg-sunk px-3 py-2 text-md text-ink-2"><b>Advice:</b> {t.advice}</p>}
        {n.errorReason && <p className="text-sm text-brick">{n.errorReason}</p>}
      </div>
    </Stagger.Item>
  );
}

export default function NotesTab({ patient, visits = [] }) {
  const q = usePatientNotes(patient.id);
  const [params, setParams] = useSearchParams();
  const writing = params.get('write');
  const setWriting = (v) => {
    const n = new URLSearchParams(params);
    v ? n.set('write', v) : n.delete('write');
    setParams(n, { replace: true });
  };
  const list = [...(q.data || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-md text-ink-muted">Visit notes, prescriptions and decisions, newest first.</p>
        <Button icon={NotebookPen} onClick={() => setWriting('new')}>Write note</Button>
      </div>
      {q.isPending ? (
        <Card><SkeletonRows /></Card>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} what="notes" />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={NotebookPen} title="No notes yet" action={<Button variant="secondary" icon={NotebookPen} onClick={() => setWriting('new')}>Write the first note</Button>}>
            After you see {patient.name.split(' ')[0]}, write what happened and what you prescribed. It shows up here and in Ask Utsho.
          </EmptyState>
        </Card>
      ) : (
        <Stagger className="space-y-4">
          {list.map((n) => <NoteCard key={n.id} n={n} patient={patient} />)}
        </Stagger>
      )}
      <SidePanel open={!!writing} onClose={() => setWriting(null)} width={600} title={`Note for ${patient.name}`}>
        {writing && <Composer patient={patient} visits={visits} onDone={() => setWriting(null)} />}
      </SidePanel>
    </div>
  );
}

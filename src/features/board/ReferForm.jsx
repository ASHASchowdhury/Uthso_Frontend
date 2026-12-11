import { addDays, nextWednesday } from 'date-fns';
import { X } from 'lucide-react';
import { useId, useState } from 'react';
import { useDoctors, useRefer } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import PatientSearch from '../../components/PatientSearch';
import { Avatar, Button, Field } from '../../components/ui';
import { isoDate } from '../../lib/format';
import { ServerErrors } from '../origin/forms';
import { listWords, pct } from '../origin/parts';

/** One line a board member can read at a glance. */
export function snapshotOf(result) {
  if (!result) return null;
  const top = result.top3[0];
  const when = result.stage === 2 ? 'With NGS' : 'Day 0';
  return `${when} · leading ${top.site} ${pct(top.probability)} · plausible: ${listWords(result.prediction_set.sites)} · model says: ${result.recommendation.label}`;
}

function defaultQuestion(result) {
  if (!result) return '';
  const set = result.prediction_set.sites;
  if (set.length > 1) return `Plausible primaries are ${listWords(set)}. Which do we treat as, and is it worth waiting for more tests?`;
  return `Model points to ${set[0]}. Does the team agree before we start site-directed treatment?`;
}

export default function ReferForm({ patient: fixedPatient, cupCaseId, result, onDone, formId }) {
  const uid = useId();
  const { user } = useAuth();
  const docs = useDoctors();
  const refer = useRefer();
  const [patient, setPatient] = useState(fixedPatient || null);
  const wed = nextWednesday(addDays(new Date(), -1));
  const [date, setDate] = useState(isoDate(wed));
  const [presenter, setPresenter] = useState(user?.doctorId ? String(user.doctorId) : '');
  const [question, setQuestion] = useState(defaultQuestion(result));
  const [local, setLocal] = useState(null);

  const submit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!patient) errors.patient = 'Choose the patient';
    if (!presenter) errors.presenter = 'Choose who is presenting';
    if (!question.trim()) errors.question = 'Say what the board should decide';
    setLocal(errors);
    if (Object.keys(errors).length) return;
    refer.mutate(
      { patientId: patient.id, presenterId: Number(presenter), meetingDate: date, question: question.trim(), cupCaseId, cupSnapshot: snapshotOf(result) },
      { onSuccess: (c) => onDone?.(c) }
    );
  };

  return (
    <form id={formId} onSubmit={submit} className="space-y-4 p-5">
      {fixedPatient ? (
        <div className="flex items-center gap-3 rounded border border-line bg-sunk px-3 py-2">
          <Avatar name={fixedPatient.fullName} size={36} />
          <div>
            <p className="font-semibold">{fixedPatient.fullName}</p>
            <p className="font-mono text-sm text-ink-muted">{fixedPatient.registrationNumber}</p>
          </div>
        </div>
      ) : (
        <Field id={`${uid}-p`} label="Patient" required error={local?.patient}>
          {patient ? (
            <div className="flex items-center gap-3 rounded border border-line bg-sunk px-3 py-2">
              <Avatar name={patient.fullName} size={32} />
              <span className="flex-1 font-semibold">{patient.fullName}</span>
              <Button type="button" size="sm" variant="quiet" icon={X} aria-label="Change patient" onClick={() => setPatient(null)} />
            </div>
          ) : (
            <PatientSearch onPick={setPatient} placeholder="Find the patient" />
          )}
        </Field>
      )}
      {result && (
        <p className="rounded border border-teal/20 bg-teal-soft px-3 py-2 text-md text-teal-dark">
          The board will see the model result with the case: <span className="font-medium">{snapshotOf(result)}</span>
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id={`${uid}-d`} label="Meeting" required hint="Board meets on Wednesdays">
          <input id={`${uid}-d`} type="date" className="input" min={isoDate(new Date())} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field id={`${uid}-who`} label="Presenting" required error={local?.presenter}>
          <select id={`${uid}-who`} className="input" value={presenter} onChange={(e) => setPresenter(e.target.value)}>
            <option value="">Choose a doctor</option>
            {(docs.data || []).filter((d) => d.status !== 'INACTIVE').map((d) => (
              <option key={d.id} value={d.id}>Dr. {d.firstName} {d.lastName} · {d.specialization}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field id={`${uid}-q`} label="Question for the board" required error={local?.question}>
        <textarea id={`${uid}-q`} className="input min-h-[96px]" value={question} onChange={(e) => setQuestion(e.target.value)} />
      </Field>
      <ServerErrors error={refer.error && refer.error.status !== 0 ? refer.error : null} />
      <Button type="submit" className="w-full" loading={refer.isPending}>Add to the board</Button>
    </form>
  );
}

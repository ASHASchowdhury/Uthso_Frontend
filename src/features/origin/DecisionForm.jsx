import clsx from 'clsx';
import { format, parseISO } from 'date-fns';
import { Check, Gavel, PenLine } from 'lucide-react';
import { useId, useState } from 'react';
import { useAddBoardCase, useCupDecide, useNextBoard } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { Button, Field } from '../../components/ui';
import { ServerErrors } from './forms';
import { listWords, pct } from './parts';

/**
 * Signs the doctor's decision on the origin (backend POST /cup/decision). "Send to board" also puts the
 * patient on the next tumour-board agenda with a ready-made question.
 */
export default function DecisionForm({ patient, prediction, recommendation, version, replacing, sites, onDone }) {
  const uid = useId();
  const { user } = useAuth();
  const decide = useCupDecide();
  const addCase = useAddBoardCase();
  const next = useNextBoard();
  const top = prediction?.top3?.[0];
  const label = (k) => sites.find((s) => s.value === k)?.label || k;
  const setWords = listWords((prediction?.siteSet || []).map(label));
  const [choice, setChoice] = useState(recommendation === 'TUMOUR_BOARD' ? 'BOARD' : 'AGREE');
  const [site, setSite] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [reason, setReason] = useState('');
  const [question, setQuestion] = useState(
    prediction?.siteSet?.length > 1 ? `Which primary fits best: ${setWords}? Treat now or wait for more tests?` : 'Agree the primary site and first-line plan?'
  );

  const meeting = next.data;
  const submit = (e) => {
    e.preventDefault();
    decide.mutate(
      { patientId: patient.id, choice, site: choice === 'DIFFERENT' ? site || null : null, nextStep: nextStep.trim() || null, reason: reason.trim() || null, predictionId: prediction?.id ?? null, version },
      {
        onSuccess: () => {
          if (choice === 'BOARD' && meeting?.id) {
            const findings = prediction ? `AI ${prediction.stage === 2 ? 'with NGS' : 'Day 0'}: ${prediction.top3.map((t) => `${t.label} ${pct(t.probability)}`).join(', ')}. 90% set: ${setWords || 'none'}.` : null;
            addCase.mutate({ meetingId: meeting.id, patientId: patient.id, question: question.trim(), agendaTag: 'CUP', presentedByUserId: user?.id, keyFindings: findings }, { onSettled: onDone });
          } else onDone();
        },
      }
    );
  };

  const options = [
    { value: 'AGREE', icon: Check, title: top ? `Agree: ${top.label}` : 'Agree with the AI', sub: top ? `${pct(top.probability)} on ${prediction.stage === 2 ? 'the NGS update' : 'Day 0'}` : '' },
    { value: 'DIFFERENT', icon: PenLine, title: 'A different site', sub: 'Say which and why' },
    { value: 'BOARD', icon: Gavel, title: 'Send to the tumour board', sub: meeting ? `Next board ${format(parseISO(meeting.startsAt), 'EEE d MMM, HH:mm')}` : 'Let the team decide' },
  ];

  return (
    <form onSubmit={submit} className="space-y-5 p-5">
      <div className="space-y-2" role="radiogroup" aria-label="Decision">
        {options.map((o) => (
          <label key={o.value} className={clsx('flex cursor-pointer items-center gap-3 rounded border p-3 transition', choice === o.value ? 'border-teal bg-teal-soft' : 'border-line hover:border-line-strong')}>
            <input type="radio" name={`${uid}-c`} value={o.value} checked={choice === o.value} onChange={() => setChoice(o.value)} className="sr-only" />
            <o.icon className={clsx('h-5 w-5', choice === o.value ? 'text-teal' : 'text-ink-faint')} />
            <span>
              <span className="block font-semibold">{o.title}</span>
              {o.sub && <span className="block text-sm text-ink-muted">{o.sub}</span>}
            </span>
          </label>
        ))}
      </div>

      {choice === 'DIFFERENT' && (
        <Field id={`${uid}-s`} label="Primary site" required>
          <select id={`${uid}-s`} className="input" value={site} onChange={(e) => setSite(e.target.value)}>
            <option value="">Choose…</option>
            {sites.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </Field>
      )}
      {choice === 'BOARD' && (
        <Field id={`${uid}-q`} label="Question for the board" hint={meeting ? 'Added to the agenda with the AI summary.' : 'No board meeting is scheduled yet. The case is marked for the board; add it to a meeting later.'}>
          <textarea id={`${uid}-q`} className="input min-h-[72px]" value={question} onChange={(e) => setQuestion(e.target.value)} />
        </Field>
      )}
      {choice !== 'BOARD' && (
        <Field id={`${uid}-n`} label="Next step">
          <input id={`${uid}-n`} className="input" value={nextStep} onChange={(e) => setNextStep(e.target.value)} placeholder="e.g. Start FOLFIRINOX after MDT" />
        </Field>
      )}
      <Field id={`${uid}-r`} label={choice === 'DIFFERENT' || replacing ? 'Reason (needed)' : 'Reason'} hint={replacing ? 'This replaces the decision already signed.' : undefined}>
        <textarea id={`${uid}-r`} className="input min-h-[64px]" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <ServerErrors error={decide.error || addCase.error} />
      <p className="text-sm text-ink-muted">Signing writes an origin decision note in the record under your name.</p>
      <Button type="submit" size="lg" className="w-full" loading={decide.isPending || addCase.isPending}>
        {choice === 'BOARD' ? 'Sign and send to board' : 'Sign decision'}
      </Button>
    </form>
  );
}

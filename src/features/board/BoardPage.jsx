import clsx from 'clsx';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, CheckCircle2, Compass, Gavel, Plus, Users } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBoard, useDecide } from '../../api/hooks';
import { SidePanel } from '../../components/Overlays';
import { Page, Stagger } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, Field, PageHeader, SkeletonRows, Tag } from '../../components/ui';
import { fmtDate, fmtDay, isoDate, plural } from '../../lib/format';
import { ServerErrors } from '../origin/forms';
import ReferForm from './ReferForm';

function whenWords(date) {
  const d = differenceInCalendarDays(parseISO(date), new Date());
  if (d < 0) return 'Overdue';
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  return `In ${d} days`;
}

function DecisionForm({ c, onDone }) {
  const uid = useId();
  const decide = useDecide();
  const [decision, setDecision] = useState('');
  const [attendees, setAttendees] = useState('');
  const [err, setErr] = useState(null);
  const send = (status) => {
    if (status === 'DISCUSSED' && !decision.trim()) return setErr('Write down what the board decided.');
    setErr(null);
    decide.mutate({ id: c.id, status, decision: decision.trim() || null, attendees: attendees.trim() || null }, { onSuccess: onDone });
  };
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div className="mt-4 space-y-3 border-t border-line pt-4">
        <Field id={`${uid}-d`} label="What did the board decide?" error={err}>
          <textarea id={`${uid}-d`} autoFocus className="input min-h-[88px]" value={decision} onChange={(e) => setDecision(e.target.value)} placeholder="e.g. Treat as pancreatobiliary. Start gemcitabine-cisplatin. Re-image in 8 weeks." />
        </Field>
        <Field id={`${uid}-a`} label="Who was there" hint="Optional">
          <input id={`${uid}-a`} className="input" value={attendees} onChange={(e) => setAttendees(e.target.value)} placeholder="Oncology, pathology, radiology…" />
        </Field>
        <ServerErrors error={decide.error && decide.error.status !== 0 ? decide.error : null} />
        <div className="flex flex-wrap gap-2">
          <Button icon={CheckCircle2} loading={decide.isPending && decide.variables?.status === 'DISCUSSED'} onClick={() => send('DISCUSSED')}>Discussed</Button>
          <Button variant="secondary" loading={decide.isPending && decide.variables?.status === 'DEFERRED'} onClick={() => send('DEFERRED')}>Not reached, defer</Button>
        </div>
      </div>
    </motion.div>
  );
}

function AgendaItem({ c, n }) {
  const [open, setOpen] = useState(false);
  return (
    <Stagger.Item as="li" className="rounded border border-line bg-card p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-charcoal font-mono text-sm font-semibold text-sand">{n}</span>
        <div className="min-w-0 flex-[1_1_260px]">
          <Link to={`/patients/${c.patientId}/origin`} className="group inline-flex items-center gap-2">
            <Avatar name={c.patientName} size={28} />
            <span className="text-lg font-semibold group-hover:text-teal">{c.patientName}</span>
          </Link>
          <span className="ml-2 font-mono text-sm text-ink-faint">{c.patientRegistrationNumber}</span>
          <p className="mt-2 border-l-2 border-sand pl-3 font-serif text-lg leading-snug text-ink">“{c.question}”</p>
          <p className="mt-2 text-sm text-ink-muted">Presenting: Dr. {c.presenterName}</p>
          {c.cupSnapshot && (
            <p className="mt-2 inline-flex items-start gap-1.5 rounded bg-teal-soft px-2.5 py-1.5 text-sm text-teal-dark">
              <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {c.cupSnapshot}
            </p>
          )}
        </div>
        {!open && <Button variant="secondary" size="sm" icon={Gavel} onClick={() => setOpen(true)}>Record decision</Button>}
      </div>
      <AnimatePresence>{open && <DecisionForm c={c} onDone={() => setOpen(false)} />}</AnimatePresence>
    </Stagger.Item>
  );
}

export default function BoardPage() {
  const q = useBoard();
  const [adding, setAdding] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const today = isoDate(new Date());

  const { meetings, past } = useMemo(() => {
    const all = q.data || [];
    const queued = all.filter((c) => c.status === 'QUEUED');
    const groups = {};
    for (const c of queued) (groups[c.meetingDate] ||= []).push(c);
    return {
      meetings: Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)),
      past: all.filter((c) => c.status !== 'QUEUED').sort((a, b) => (b.discussedAt || b.createdAt).localeCompare(a.discussedAt || a.createdAt)),
    };
  }, [q.data]);

  return (
    <Page>
      <PageHeader
        eyebrow="Multidisciplinary"
        title="Tumour board"
        sub="Cases waiting for a team decision, and what the team decided."
        actions={<Button icon={Plus} onClick={() => setAdding(true)}>Add a patient</Button>}
      />

      {q.isPending ? (
        <Card><SkeletonRows /></Card>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} what="the board" />
      ) : (
        <div className="space-y-8">
          {meetings.length === 0 ? (
            <Card>
              <EmptyState icon={Users} title="Nothing on the agenda" action={<Button variant="secondary" icon={Plus} onClick={() => setAdding(true)}>Add a patient</Button>}>
                When a patient's origin result says “take to tumour board”, send them from their record. They'll show up here.
              </EmptyState>
            </Card>
          ) : (
            meetings.map(([date, items]) => (
              <section key={date} aria-labelledby={`m-${date}`}>
                <h2 id={`m-${date}`} className="mb-3 flex flex-wrap items-center gap-3">
                  <CalendarClock className="h-5 w-5 text-ink-faint" />
                  <span className="font-serif text-xl font-semibold">{fmtDay(date)}</span>
                  <Tag tone={date < today ? 'brick' : date === today ? 'teal' : 'neutral'}>
                    {whenWords(date)} · {plural(items.length, 'case')}
                  </Tag>
                </h2>
                <Stagger as="ol" className="space-y-3">
                  {items.map((c, i) => <AgendaItem key={c.id} c={c} n={i + 1} />)}
                </Stagger>
              </section>
            ))
          )}

          {past.length > 0 && (
            <section>
              <button onClick={() => setShowPast((s) => !s)} className="mb-3 flex items-center gap-2 text-md font-semibold text-ink-muted hover:text-ink" aria-expanded={showPast}>
                <CheckCircle2 className="h-4 w-4" /> {showPast ? 'Hide' : 'Show'} past decisions ({past.length})
              </button>
              <AnimatePresence>
                {showPast && (
                  <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
                    {past.map((c) => (
                      <li key={c.id} className={clsx('rounded border px-4 py-3', c.status === 'DISCUSSED' ? 'border-line bg-card' : 'border-dashed border-line-strong bg-sunk')}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link to={`/patients/${c.patientId}`} className="font-semibold hover:text-teal">{c.patientName}</Link>
                          <Tag tone={c.status === 'DISCUSSED' ? 'moss' : 'gold'}>{c.status === 'DISCUSSED' ? `Decided ${fmtDate(c.discussedAt)}` : 'Deferred'}</Tag>
                        </div>
                        {c.decision && <p className="mt-1 text-md text-ink-2">{c.decision}</p>}
                        {c.attendees && <p className="mt-0.5 text-sm text-ink-muted">With {c.attendees}</p>}
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </section>
          )}
        </div>
      )}

      <SidePanel open={adding} onClose={() => setAdding(false)} width={480} title="Add a patient to the board">
        {adding && <ReferForm onDone={() => setAdding(false)} />}
      </SidePanel>
    </Page>
  );
}

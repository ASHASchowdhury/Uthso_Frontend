import clsx from 'clsx';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, CheckCircle2, Crown, Gavel, Play, Plus, Square, Users } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAddBoardCase, useBoardOutcome, useMeeting, useMeetingState, useMeetings, useReference } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { SidePanel } from '../../components/Overlays';
import PatientSearch from '../../components/PatientSearch';
import { Page, Stagger } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, Field, PageHeader, SkeletonRows, Tag } from '../../components/ui';
import { fmtDate, plural } from '../../lib/format';
import { Segmented, ServerErrors } from '../origin/forms';

function whenWords(iso) {
  const d = differenceInCalendarDays(parseISO(iso), new Date());
  if (d < 0) return `${-d} day${d === -1 ? '' : 's'} ago`;
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  return `In ${d} days`;
}
const STATUS = { SCHEDULED: ['slate', 'Scheduled'], IN_PROGRESS: ['teal', 'In progress'], CLOSED: ['neutral', 'Closed'] };

function OutcomeForm({ c, meeting, onDone }) {
  const uid = useId();
  const ref = useReference();
  const outcome = useBoardOutcome();
  const [site, setSite] = useState('');
  const [plan, setPlan] = useState('START_TREATMENT');
  const [summary, setSummary] = useState('');
  const [task, setTask] = useState('');
  const [owner, setOwner] = useState('');
  const [due, setDue] = useState('');
  const send = () =>
    outcome.mutate(
      {
        caseId: c.id,
        consensusSite: site || null,
        plan,
        summary: summary.trim() || null,
        actions: task.trim() && owner ? [{ task: task.trim(), ownerUserId: Number(owner), dueDate: due || null }] : [],
        version: c.version,
      },
      { onSuccess: onDone }
    );
  const plans = ref.data?.boardPlans || [];
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div className="mt-4 space-y-3 border-t border-line pt-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id={`${uid}-s`} label="Agreed primary">
            <select id={`${uid}-s`} className="input" value={site} onChange={(e) => setSite(e.target.value)}>
              <option value="">Not agreed yet</option>
              {(ref.data?.cancerSites || []).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </Field>
          <Field id={`${uid}-p`} label="Plan">
            <Segmented label="Plan" value={plan} onChange={setPlan} options={plans.map((p) => ({ value: p.value, label: p.label.split(',')[0] }))} />
          </Field>
        </div>
        <Field id={`${uid}-d`} label="What did the board decide?">
          <textarea id={`${uid}-d`} autoFocus className="input min-h-[80px]" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="e.g. Treat as pancreatobiliary. Gemcitabine-cisplatin. Re-image in 8 weeks." />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <Field id={`${uid}-t`} label="Action" hint="Becomes a task for its owner.">
            <input id={`${uid}-t`} className="input" value={task} onChange={(e) => setTask(e.target.value)} placeholder="Book chemo consent visit" />
          </Field>
          <Field id={`${uid}-o`} label="Owner">
            <select id={`${uid}-o`} className="input" value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="">—</option>
              {(meeting.attendees || []).map((a) => <option key={a.userId} value={a.userId}>{a.name}</option>)}
            </select>
          </Field>
          <Field id={`${uid}-due`} label="Due">
            <input id={`${uid}-due`} type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        </div>
        <ServerErrors error={outcome.error} />
        <Button icon={CheckCircle2} loading={outcome.isPending} onClick={send}>Record outcome</Button>
      </div>
    </motion.div>
  );
}

function AgendaItem({ c, n, meeting }) {
  const [open, setOpen] = useState(false);
  const decided = c.status === 'DECIDED';
  return (
    <Stagger.Item as="li" className="rounded border border-line bg-card p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span className={clsx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold', decided ? 'bg-moss text-white' : 'bg-charcoal text-sand')}>
          {decided ? <CheckCircle2 className="h-4 w-4" /> : n}
        </span>
        <div className="min-w-0 flex-[1_1_260px]">
          <Link to={`/patients/${c.patientId}${c.agendaTag === 'CUP' ? '/origin' : ''}`} className="group inline-flex items-center gap-2">
            <Avatar name={c.patientName} size={28} />
            <span className="font-semibold group-hover:text-teal">{c.patientName}</span>
            <span className="font-mono text-sm text-ink-muted">{c.mrn}{c.age != null ? ` · ${c.age}${c.sex?.[0] || ''}` : ''}</span>
          </Link>
          <p className="mt-2 font-serif text-lg leading-snug">“{c.question}”</p>
          {c.keyFindings && <p className="mt-1.5 text-md text-ink-2">{c.keyFindings}</p>}
          {c.aiSummary && <p className="mt-1.5 rounded bg-sunk px-3 py-2 text-md text-ink-muted"><b className="text-ink-2">AI:</b> {c.aiSummary}</p>}
          <p className="mt-2 text-sm text-ink-muted">
            {c.presentedBy && `Presented by ${c.presentedBy}`}
            {c.slotAt && ` · ${format(parseISO(c.slotAt), 'HH:mm')}`}
          </p>
          {decided && (
            <div className="mt-3 rounded border border-moss/30 bg-moss-tint/60 px-3 py-2 text-md">
              <p className="font-semibold text-moss-dark">{c.consensusSiteLabel ? `Primary: ${c.consensusSiteLabel}` : 'No agreed primary'}{c.planLabel ? ` · ${c.planLabel}` : ''}</p>
              {c.notes && <p className="text-ink-2">{c.notes}</p>}
              {c.actions?.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-ink-2">
                  {c.actions.map((a) => <li key={a.id}>{a.task} · {a.ownerName}{a.dueDate ? ` by ${fmtDate(a.dueDate)}` : ''}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {c.agendaTag && <Tag tone="ochre">{c.agendaTag}</Tag>}
          {!decided && meeting.iAmChair && meeting.status !== 'CLOSED' && (
            <Button size="sm" variant={open ? 'quiet' : 'secondary'} onClick={() => setOpen((o) => !o)}>{open ? 'Close' : 'Record outcome'}</Button>
          )}
        </div>
      </div>
      <AnimatePresence>{open && <OutcomeForm c={c} meeting={meeting} onDone={() => setOpen(false)} />}</AnimatePresence>
    </Stagger.Item>
  );
}

function AddCasePanel({ meeting, open, onClose }) {
  const uid = useId();
  const { user } = useAuth();
  const add = useAddBoardCase();
  const [patient, setPatient] = useState(null);
  const [question, setQuestion] = useState('');
  const [findings, setFindings] = useState('');
  const [tag, setTag] = useState('CUP');
  const submit = () =>
    add.mutate(
      { meetingId: meeting.id, patientId: patient?.id, question: question.trim(), agendaTag: tag || null, presentedByUserId: user?.id, keyFindings: findings.trim() || null },
      { onSuccess: () => (setPatient(null), setQuestion(''), setFindings(''), onClose()) }
    );
  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={`Add to ${format(parseISO(meeting.startsAt), 'EEE d MMM')} board`}
      footer={<Button size="lg" className="w-full" icon={Plus} loading={add.isPending} disabled={!patient || !question.trim()} onClick={submit}>Add to agenda</Button>}
    >
      <div className="space-y-5 p-5">
        <Field label="Patient" required id={`${uid}-p`}>
          {patient ? (
            <div className="flex items-center gap-3 rounded border border-teal bg-teal-soft px-3 py-2">
              <Avatar name={patient.name} size={32} />
              <span className="flex-1 font-semibold">{patient.name} <span className="font-mono text-sm text-ink-muted">{patient.mrn}</span></span>
              <button className="link text-sm" onClick={() => setPatient(null)}>Change</button>
            </div>
          ) : (
            <PatientSearch onPick={setPatient} />
          )}
        </Field>
        <Field label="Question for the board" required id={`${uid}-q`}>
          <textarea id={`${uid}-q`} className="input min-h-[72px]" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Most likely primary, and treat now or wait for NGS?" />
        </Field>
        <Field label="Key findings" id={`${uid}-f`}>
          <textarea id={`${uid}-f`} className="input min-h-[72px]" value={findings} onChange={(e) => setFindings(e.target.value)} placeholder="IHC, PET-CT, markers…" />
        </Field>
        <Field label="Tag" id={`${uid}-t`}>
          <Segmented label="Tag" value={tag} onChange={setTag} options={[{ value: 'CUP', label: 'CUP' }, { value: 'NEW', label: 'New' }, { value: 'REVIEW', label: 'Review' }, { value: '', label: 'None', tone: 'bg-sunk text-ink-2' }]} />
        </Field>
        <ServerErrors error={add.error} />
      </div>
    </SidePanel>
  );
}

export default function BoardPage() {
  const [params, setParams] = useSearchParams();
  const meetings = useMeetings();
  const list = [...(meetings.data || [])].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const chosen = params.get('m') || String(list.find((m) => m.status !== 'CLOSED')?.id || list[0]?.id || '');
  const mq = useMeeting(chosen);
  const state = useMeetingState();
  const [adding, setAdding] = useState(false);
  const m = mq.data;
  const cases = m?.cases || [];
  const done = cases.filter((c) => c.status === 'DECIDED').length;

  return (
    <Page>
      <PageHeader
        title="Tumour board"
        sub="The agenda for each meeting, and what the team decided."
        actions={m && m.status !== 'CLOSED' && <Button icon={Plus} onClick={() => setAdding(true)}>Add a patient</Button>}
      />

      {meetings.isPending ? (
        <Card><SkeletonRows /></Card>
      ) : meetings.isError ? (
        <ErrorState error={meetings.error} onRetry={meetings.refetch} what="the board meetings" />
      ) : list.length === 0 ? (
        <Card><EmptyState icon={Gavel} title="No board meetings scheduled">Meetings are created by the board chair.</EmptyState></Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav aria-label="Meetings" className="space-y-2">
            {list.map((x) => (
              <button
                key={x.id}
                onClick={() => setParams({ m: String(x.id) }, { replace: true })}
                className={clsx('w-full rounded border p-3 text-left transition', String(x.id) === chosen ? 'border-teal bg-teal-soft' : 'border-line bg-card hover:border-line-strong')}
              >
                <p className="font-semibold">{format(parseISO(x.startsAt), 'EEE d MMM · HH:mm')}</p>
                <p className="text-sm text-ink-muted">{whenWords(x.startsAt)}{x.cases != null ? ` · ${plural(x.cases, 'case')}` : ''} · {STATUS[x.status]?.[1] || x.status}</p>
              </button>
            ))}
          </nav>

          <div className="space-y-5">
            {mq.isPending ? (
              <Card><SkeletonRows /></Card>
            ) : mq.isError ? (
              <ErrorState error={mq.error} onRetry={mq.refetch} what="this meeting" />
            ) : (
              <>
                <Card bodyClass="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="flex items-center gap-2 font-serif text-2xl font-semibold"><CalendarClock className="h-5 w-5 text-teal" /> {format(parseISO(m.startsAt), 'EEEE d MMMM, HH:mm')}</p>
                      <p className="mt-1 text-md text-ink-muted">{[m.room, m.videoLink && 'video link available', m.chairName && `chair ${m.chairName}`].filter(Boolean).join(' · ')}</p>
                      <p className="mt-1 text-md text-ink-2">{done} of {plural(cases.length, 'case')} decided</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Tag tone={STATUS[m.status]?.[0] || 'neutral'}>{STATUS[m.status]?.[1] || m.status}</Tag>
                      {m.iAmChair && m.status === 'SCHEDULED' && <Button size="sm" icon={Play} loading={state.isPending} onClick={() => state.mutate({ id: m.id, action: 'start' })}>Start</Button>}
                      {m.iAmChair && m.status === 'IN_PROGRESS' && <Button size="sm" variant="secondary" icon={Square} loading={state.isPending} onClick={() => state.mutate({ id: m.id, action: 'close' })}>Close meeting</Button>}
                    </div>
                  </div>
                  <ul className="mt-4 flex flex-wrap gap-2" aria-label="Attendees">
                    {(m.attendees || []).map((a) => (
                      <li key={a.userId} className="flex items-center gap-2 rounded-full border border-line bg-card py-1 pl-1 pr-3 text-sm">
                        <Avatar name={a.name} size={24} />
                        {a.name}
                        {a.chair && <Crown className="h-3.5 w-3.5 text-ochre" aria-label="chair" />}
                      </li>
                    ))}
                  </ul>
                  {!m.iAmChair && <p className="mt-3 text-sm text-ink-muted">Only the chair records outcomes. You can add patients to the agenda.</p>}
                </Card>
                {cases.length === 0 ? (
                  <Card><EmptyState icon={Users} title="Nothing on the agenda yet" action={m.status !== 'CLOSED' && <Button variant="secondary" icon={Plus} onClick={() => setAdding(true)}>Add a patient</Button>} /></Card>
                ) : (
                  <Stagger as="ol" className="space-y-3">
                    {[...cases].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((c, i) => <AgendaItem key={c.id} c={c} n={i + 1} meeting={m} />)}
                  </Stagger>
                )}
                <AddCasePanel meeting={m} open={adding} onClose={() => setAdding(false)} />
              </>
            )}
          </div>
        </div>
      )}
    </Page>
  );
}

import clsx from 'clsx';
import { motion } from 'framer-motion';
import {
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronLeft,
  Droplet,
  HeartPulse,
  History,
  NotebookPen,
  Mail,
  MapPin,
  Phone,
  Pill,
  Power,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useCancelAppointment, useCompleteAppointment, usePatient, usePatientAppointments, usePatientStatus } from '../../api/hooks';
import { SidePanel, useConfirm } from '../../components/Overlays';
import { Page, Stagger } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, Skeleton, SkeletonRows, StatusTag, Tabs, Tag } from '../../components/ui';
import { fmtDate, fmtDay, fmtTime } from '../../lib/format';
import AskPanel, { AskPanelTitle } from '../ask/AskPanel';
import NotesTab from '../notes/NotesTab';
import OriginTab from '../origin/OriginTab';
import { nextVisit } from '../ask/engine';

const knownNone = (v) => /^none( known)?$/i.test(String(v || '').trim());

function SafetyStrip({ p }) {
  const allergies = p.allergies?.trim();
  if (allergies && !knownNone(allergies))
    return (
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 rounded bg-brick-tint px-3 py-1.5 text-md font-semibold text-brick" role="note">
        <ShieldAlert className="h-4 w-4 shrink-0" /> Allergy: {allergies}
      </motion.p>
    );
  if (allergies)
    return (
      <p className="flex items-center gap-2 rounded bg-moss-tint px-3 py-1.5 text-md font-medium text-moss-dark" role="note">
        <ShieldCheck className="h-4 w-4" /> No known allergies
      </p>
    );
  return (
    <p className="flex items-center gap-2 rounded bg-gold-tint px-3 py-1.5 text-md font-medium text-gold" role="note">
      <ShieldAlert className="h-4 w-4" /> Allergies not recorded. Ask before prescribing.
    </p>
  );
}

function PatientHeader({ p, actions }) {
  return (
    <header className="z-20 -mx-4 mb-5 border-b border-line bg-paper/90 px-4 py-4 backdrop-blur md:sticky md:top-0 md:-mx-6 md:px-6">
      <div className="flex flex-wrap items-center gap-4">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
          <Avatar name={p.fullName} size={56} />
        </motion.div>
        <div className="min-w-0 flex-[1_1_240px]">
          <div className="flex flex-wrap items-center gap-2">
            <h1>{p.fullName}</h1>
            <StatusTag status={p.status} />
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-md text-ink-muted">
            <span>
              {p.age} y · {p.gender}
            </span>
            <span>DOB {fmtDate(p.dateOfBirth)}</span>
            <span className="font-mono text-ink-2">{p.registrationNumber}</span>
            {p.bloodGroup && (
              <span className="flex items-center gap-1">
                <Droplet className="h-3.5 w-3.5 text-brick" /> {p.bloodGroup}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      <div className="mt-3">
        <SafetyStrip p={p} />
      </div>
    </header>
  );
}

/** Care pathway from real visits: done → now → next. */
function CareTimeline({ visits }) {
  const sorted = [...visits].filter((v) => v.status !== 'CANCELLED').sort((a, b) => (a.appointmentDate + a.appointmentTime).localeCompare(b.appointmentDate + b.appointmentTime));
  const nv = nextVisit(visits);
  const steps = [{ label: 'Registered', state: 'done' }, ...sorted.slice(-4).map((v) => ({ label: v.symptoms || 'Consultation', date: v.appointmentDate, state: v.status === 'COMPLETED' ? 'done' : v.id === nv?.id ? 'now' : 'next' }))];
  return (
    <ol className="flex gap-0 overflow-x-auto pb-1">
      {steps.map((s, i) => (
        <li key={i} className="relative min-w-[130px] flex-1 pr-3">
          {i < steps.length - 1 && (
            <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.2 + i * 0.15, duration: 0.4 }} className={clsx('absolute left-4 right-0 top-[11px] h-0.5 origin-left', s.state === 'done' ? 'bg-moss' : 'bg-line-strong')} />
          )}
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.1 + i * 0.15, type: 'spring', stiffness: 400, damping: 18 }}
            className={clsx(
              'relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2',
              s.state === 'done' && 'border-moss bg-moss text-white',
              s.state === 'now' && 'border-teal bg-card',
              s.state === 'next' && 'border-line-strong bg-card'
            )}
          >
            {s.state === 'done' && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            {s.state === 'now' && <span className="h-2.5 w-2.5 animate-breathe rounded-full bg-teal" />}
          </motion.span>
          <p className={clsx('mt-2 text-md font-semibold leading-snug', s.state === 'next' && 'text-ink-muted')}>{s.label}</p>
          {s.date && <p className="font-mono text-xs text-ink-faint">{fmtDate(s.date)}</p>}
        </li>
      ))}
    </ol>
  );
}

function Fact({ icon: Icon, label, children, tone = 'bg-sunk text-ink-muted' }) {
  return (
    <Stagger.Item className="flex gap-3">
      <span className={clsx('flex h-9 w-9 shrink-0 items-center justify-center rounded-icon', tone)}>
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink-muted">{label}</p>
        <div className="text-base text-ink">{children || <span className="text-ink-faint">Not recorded</span>}</div>
      </div>
    </Stagger.Item>
  );
}

function VisitsTable({ visits, patientId }) {
  const complete = useCompleteAppointment();
  const cancel = useCancelAppointment();
  const confirm = useConfirm();
  const sorted = [...visits].sort((a, b) => (b.appointmentDate + b.appointmentTime).localeCompare(a.appointmentDate + a.appointmentTime));
  if (!visits.length)
    return (
      <EmptyState icon={CalendarClock} title="No visits yet" action={<Button variant="secondary" icon={CalendarPlus} to={`/schedule?book=1&patient=${patientId}`}>Book the first visit</Button>}>
        Book a visit to start this patient's care pathway.
      </EmptyState>
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left">
        <caption className="sr-only">Visits, newest first</caption>
        <thead className="bg-sunk text-sm text-ink-muted">
          <tr>
            {['When', 'Doctor', 'Reason', 'Status', ''].map((h) => (
              <th key={h} scope="col" className="border-b border-line px-4 py-2.5 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((v, i) => {
            const open = ['SCHEDULED', 'RESCHEDULED'].includes(v.status);
            return (
              <motion.tr key={v.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="hover:bg-sunk/60">
                <td className="border-b border-line px-4 py-3 font-mono text-md">{fmtDay(v.appointmentDate)} · {fmtTime(v.appointmentTime)}</td>
                <td className="border-b border-line px-4 py-3">
                  <Link to={`/doctors/${v.doctorId}`} className="font-medium hover:text-teal">{v.doctorName}</Link>
                  <span className="block text-sm text-ink-muted">{v.specialization}</span>
                </td>
                <td className="border-b border-line px-4 py-3 text-md">{v.symptoms || '—'}</td>
                <td className="border-b border-line px-4 py-3"><StatusTag status={v.status} /></td>
                <td className="border-b border-line px-4 py-3 text-right">
                  <span className="inline-flex gap-1">
                    <Button size="sm" variant="quiet" icon={NotebookPen} to={`/patients/${patientId}/notes?write=${v.id}`} aria-label={`Write note for ${fmtDay(v.appointmentDate)} visit`} />
                  </span>
                  {open && (
                    <span className="ml-1 inline-flex gap-1">
                      <Button size="sm" variant="secondary" icon={Check} onClick={() => complete.mutate(v.id)} loading={complete.isPending && complete.variables === v.id}>Seen</Button>
                      <Button
                        size="sm"
                        variant="quiet"
                        icon={X}
                        aria-label="Cancel visit"
                        onClick={async () => (await confirm({ title: 'Cancel this visit?', body: `${fmtDay(v.appointmentDate)} at ${fmtTime(v.appointmentTime)} with ${v.doctorName}. The slot becomes free for others.`, confirmText: 'Cancel visit', cancelText: 'Keep it', tone: 'critical' })) && cancel.mutate(v.id)}
                      />
                    </span>
                  )}
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function RecordPage({ tab: forcedTab }) {
  const { id, tab: tabParam } = useParams();
  const tab = forcedTab || tabParam || 'summary';
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const pq = usePatient(id);
  const vq = usePatientAppointments(id);
  const status = usePatientStatus();
  const p = pq.data;
  const visits = useMemo(() => vq.data || [], [vq.data]);
  const askOpen = params.get('ask') === '1';
  const setAsk = (open) => {
    const n = new URLSearchParams(params);
    open ? n.set('ask', '1') : n.delete('ask');
    setParams(n, { replace: true });
  };

  useEffect(() => {
    if (p) document.title = `${p.fullName} · ${p.registrationNumber} · Utsho`;
    return () => (document.title = 'Utsho');
  }, [p]);

  if (pq.isPending)
    return (
      <Page>
        <div className="mb-6 flex items-center gap-4">
          <Skeleton className="h-14 w-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-80" />
          </div>
        </div>
        <SkeletonRows rows={5} />
      </Page>
    );
  if (pq.isError)
    return (
      <Page>
        <ErrorState error={pq.error} onRetry={pq.refetch} what="this record" />
      </Page>
    );

  const active = p.status !== 'INACTIVE';
  const nv = nextVisit(visits);

  return (
    <Page>
      <Link to="/patients" className="mb-1 inline-flex items-center gap-1 text-md text-ink-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Patients
      </Link>
      <PatientHeader
        p={p}
        actions={
          <>
            <Button variant="secondary" icon={Sparkles} onClick={() => setAsk(true)}>Ask Utsho</Button>
            <Button variant="secondary" icon={NotebookPen} to={`/patients/${p.id}/notes?write=new`}>Write note</Button>
            <Button icon={CalendarPlus} to={`/schedule?book=1&patient=${p.id}`}>Book visit</Button>
          </>
        }
      />

      <Tabs
        id="rtabs"
        value={tab}
        onChange={(t) => navigate(`/patients/${id}${t === 'summary' ? '' : `/${t}`}`)}
        items={[
          { value: 'summary', label: 'Summary' },
          { value: 'notes', label: 'Notes & Rx' },
          { value: 'origin', label: 'Origin' },
          { value: 'visits', label: 'Visits', count: visits.length },
          { value: 'details', label: 'Details' },
        ]}
      />

      <div className="mt-5">
        {tab === 'summary' && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="space-y-5">
              <Card title="Care pathway">
                {vq.isPending ? <Skeleton className="h-16 w-full" /> : <CareTimeline visits={visits} />}
              </Card>
              <Card title="Clinical background">
                <Stagger className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <Fact icon={HeartPulse} label="Medical history" tone="bg-teal-tint text-teal">{p.medicalHistory}</Fact>
                  <Fact icon={Pill} label="Current medicines" tone="bg-ochre-tint text-ochre">{p.currentMedications}</Fact>
                  <Fact icon={ShieldAlert} label="Allergies" tone="bg-brick-tint text-brick">{p.allergies}</Fact>
                  <Fact icon={Droplet} label="Blood group" tone="bg-slate-tint text-slate">{p.bloodGroup}</Fact>
                </Stagger>
              </Card>
            </div>
            <div className="space-y-5">
              <Card title="Next visit">
                {vq.isPending ? (
                  <Skeleton className="h-16" />
                ) : nv ? (
                  <div>
                    <p className="font-serif text-2xl font-semibold">{fmtDay(nv.appointmentDate)}</p>
                    <p className="font-mono text-lg text-teal">{fmtTime(nv.appointmentTime)}</p>
                    <p className="mt-2 text-md text-ink-2">{nv.doctorName} · {nv.specialization}</p>
                    <p className="text-sm text-ink-muted">{nv.symptoms}</p>
                  </div>
                ) : (
                  <EmptyState icon={CalendarClock} title="Nothing booked" action={<Button size="sm" variant="secondary" to={`/schedule?book=1&patient=${p.id}`}>Book now</Button>} />
                )}
              </Card>
              <Card title="Reach the patient">
                <ul className="space-y-2.5 text-md">
                  <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-ink-faint" /> <a className="link font-mono" href={`tel:${p.phoneNumber}`}>{p.phoneNumber}</a></li>
                  {p.email && <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-ink-faint" /> {p.email}</li>}
                  <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-ink-faint" /> {p.city}, {p.state}</li>
                  {p.emergencyContactName && <li className="flex items-start gap-2"><UserRound className="mt-0.5 h-4 w-4 text-ink-faint" /> <span>{p.emergencyContactName} <span className="text-ink-muted">({p.emergencyContactRelation})</span><br /><span className="font-mono">{p.emergencyContactNumber}</span></span></li>}
                </ul>
              </Card>
            </div>
          </div>
        )}

        {tab === 'notes' && <NotesTab patient={p} visits={visits} />}

        {tab === 'origin' && <OriginTab patient={p} />}

        {tab === 'visits' && (
          <Card bodyClass="p-0" title="All visits" actions={<Button size="sm" variant="text" icon={CalendarPlus} to={`/schedule?book=1&patient=${p.id}`}>Book</Button>}>
            {vq.isPending ? <div className="p-5"><SkeletonRows /></div> : vq.isError ? <div className="p-5"><ErrorState error={vq.error} onRetry={vq.refetch} what="visits" /></div> : <VisitsTable visits={visits} patientId={p.id} />}
          </Card>
        )}

        {tab === 'details' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card title="Identity & contact">
              <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-2.5 text-md">
                {[
                  ['MRN', <span key="m" className="font-mono">{p.registrationNumber}</span>],
                  ['Name', p.fullName],
                  ['Date of birth', fmtDate(p.dateOfBirth)],
                  ['Sex', p.gender],
                  ['Mobile', <span key="ph" className="font-mono">{p.phoneNumber}</span>],
                  ['Alternate', p.alternatePhone],
                  ['Email', p.email],
                  ['Address', [p.addressLine1, p.addressLine2, p.city, p.state, p.pincode, p.country].filter(Boolean).join(', ')],
                  ['Registered', fmtDate(p.registrationDate)],
                ].map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="font-semibold text-ink-muted">{k}</dt>
                    <dd>{v || <span className="text-ink-faint">—</span>}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card title="Record status">
              <p className="text-md text-ink-2">
                {active ? 'This record is active and appears in lists and searches.' : 'This record is inactive. It stays in the archive and can be re-activated.'}
              </p>
              <Button
                className="mt-4"
                variant={active ? 'secondary' : 'primary'}
                icon={Power}
                loading={status.isPending}
                onClick={async () => {
                  if (active && !(await confirm({ title: `Mark ${p.firstName}'s record inactive?`, body: 'Use this when the patient has moved or care has ended. Nothing is deleted.', confirmText: 'Mark inactive' }))) return;
                  status.mutate({ id: p.id, active: !active });
                }}
              >
                {active ? 'Mark inactive' : 'Re-activate record'}
              </Button>
              <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted"><History className="h-4 w-4" /> Inactive records are kept, never deleted.</p>
              <div className="mt-3 flex gap-2"><Tag tone="neutral">Patient id {p.id}</Tag></div>
            </Card>
          </div>
        )}
      </div>

      <SidePanel open={askOpen} onClose={() => setAsk(false)} title={<AskPanelTitle />}>
        <AskPanel patient={p} visits={visits} />
      </SidePanel>
    </Page>
  );
}

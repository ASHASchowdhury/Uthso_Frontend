import clsx from 'clsx';
import { format, parseISO } from 'date-fns';
import { motion } from 'framer-motion';
import {
  Activity,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronLeft,
  CircleDot,
  Droplet,
  FileText,
  FlaskConical,
  NotebookPen,
  Phone,
  Pill,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAcknowledge, usePatient, usePatientAppointments, useResults, useSummary } from '../../api/hooks';
import { SidePanel } from '../../components/Overlays';
import { Page, Stagger } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, Skeleton, SkeletonRows, StatusTag, Tabs, Tag, toneOf } from '../../components/ui';
import { fmtDate } from '../../lib/format';
import AskPanel, { AskPanelTitle } from '../ask/AskPanel';
import NotesTab from '../notes/NotesTab';
import OriginTab from '../origin/OriginTab';

const when = (iso) => (iso ? format(parseISO(iso), 'EEE dd MMM · HH:mm') : '—');

function SafetyStrip({ s }) {
  if (s.allergiesRecorded && s.allergies && !/^none/i.test(s.allergies))
    return (
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 rounded bg-brick-tint px-3 py-1.5 text-md font-semibold text-brick" role="note">
        <ShieldAlert className="h-4 w-4 shrink-0" /> Allergy: {s.allergies}
        {s.ecog != null && <span className="ml-auto font-medium text-ink-2">ECOG {s.ecog}</span>}
      </motion.p>
    );
  if (s.allergiesRecorded)
    return (
      <p className="flex items-center gap-2 rounded bg-moss-tint px-3 py-1.5 text-md font-medium text-moss-dark" role="note">
        <ShieldCheck className="h-4 w-4" /> No known allergies
        {s.ecog != null && <span className="ml-auto text-ink-2">ECOG {s.ecog}</span>}
      </p>
    );
  return (
    <p className="flex items-center gap-2 rounded bg-gold-tint px-3 py-1.5 text-md font-medium text-gold" role="note">
      <ShieldAlert className="h-4 w-4" /> Allergies not recorded. Ask before prescribing.
    </p>
  );
}

function PatientHeader({ h, s, diagnosis, actions }) {
  return (
    <header className="z-20 -mx-4 mb-5 border-b border-line bg-paper/90 px-4 py-4 backdrop-blur md:sticky md:top-0 md:-mx-6 md:px-6">
      <div className="flex flex-wrap items-center gap-4">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
          <Avatar name={h.name} size={56} />
        </motion.div>
        <div className="min-w-0 flex-[1_1_240px]">
          <div className="flex flex-wrap items-center gap-2">
            <h1>{h.name}</h1>
            {h.nameBn && <span className="bn text-lg text-ink-muted">{h.nameBn}</span>}
            {h.cup && <Tag tone="ochre">CUP</Tag>}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-md text-ink-muted">
            <span>{h.age} y · {h.sex}</span>
            <span>DOB {fmtDate(h.dateOfBirth)}</span>
            <span className="font-mono text-ink-2">{h.mrn}</span>
            {s.bloodGroup && s.bloodGroup !== 'Unknown' && (
              <span className="flex items-center gap-1"><Droplet className="h-3.5 w-3.5 text-brick" /> {s.bloodGroup}</span>
            )}
            {diagnosis?.text && <span className="text-ink-2">{diagnosis.text}{diagnosis.stage ? ` · ${diagnosis.stage}` : ''}</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      <div className="mt-3">
        <SafetyStrip s={s} />
      </div>
    </header>
  );
}

/** The care pathway the backend works out: done → now → next. */
function Pathway({ steps }) {
  return (
    <ol className="flex gap-0 overflow-x-auto pb-1">
      {steps.map((st, i) => {
        const state = st.state?.toLowerCase();
        return (
          <li key={st.key} className="relative min-w-[120px] flex-1 pr-3">
            {i < steps.length - 1 && (
              <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.2 + i * 0.12, duration: 0.4 }} className={clsx('absolute left-4 right-0 top-[11px] h-0.5 origin-left', state === 'done' ? 'bg-moss' : 'bg-line-strong')} />
            )}
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1 + i * 0.12, type: 'spring', stiffness: 400, damping: 18 }}
              className={clsx(
                'relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2',
                state === 'done' && 'border-moss bg-moss text-white',
                state === 'now' && 'border-teal bg-card',
                state === 'next' && 'border-line-strong bg-card'
              )}
            >
              {state === 'done' && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              {state === 'now' && <span className="h-2.5 w-2.5 animate-breathe rounded-full bg-teal" />}
            </motion.span>
            <p className={clsx('mt-2 text-md font-semibold leading-snug', state === 'next' && 'text-ink-muted')}>{st.label}</p>
            {st.date && <p className="font-mono text-xs text-ink-faint">{fmtDate(st.date)}</p>}
          </li>
        );
      })}
    </ol>
  );
}

function ResultsTab({ patientId }) {
  const q = useResults(patientId);
  const ack = useAcknowledge();
  if (q.isPending) return <SkeletonRows rows={5} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} what="results" />;
  const { labs = [], reports = [] } = q.data;
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card title="Labs" bodyClass="p-0">
        {labs.length === 0 ? (
          <EmptyState icon={FlaskConical} title="No lab results yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead className="bg-sunk text-sm text-ink-muted">
                <tr>{['Test', 'Result', 'Range', 'Reported', ''].map((h) => <th key={h} className="border-b border-line px-4 py-2.5 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {labs.map((l) => (
                  <tr key={l.id} className={clsx(l.critical && 'bg-brick-tint/50', l.enteredInError && 'opacity-50 line-through')}>
                    <td className="border-b border-line px-4 py-2.5"><span className="font-semibold">{l.test}</span><span className="block text-sm text-ink-muted">{l.panel}</span></td>
                    <td className="border-b border-line px-4 py-2.5 font-mono">
                      {l.value} {l.unit}{' '}
                      {l.flag && <Tag tone={l.critical ? 'brick' : 'gold'}>{l.critical ? 'Critical' : l.flag === 'H' ? 'High' : l.flag === 'L' ? 'Low' : l.flag}</Tag>}
                    </td>
                    <td className="border-b border-line px-4 py-2.5 font-mono text-sm text-ink-muted">{l.range}</td>
                    <td className="border-b border-line px-4 py-2.5 font-mono text-sm">{fmtDate(l.reportedAt)}</td>
                    <td className="border-b border-line px-4 py-2.5 text-right">
                      {l.reviewed ? (
                        <span className="text-sm text-moss">Reviewed</span>
                      ) : (
                        <Button size="sm" variant="secondary" loading={ack.isPending && ack.variables === l.id} onClick={() => ack.mutate(l.id)}>Reviewed</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Reports" bodyClass="p-2">
        {reports.length === 0 ? (
          <EmptyState icon={FileText} title="No reports yet" />
        ) : (
          <ul>
            {reports.map((r) => (
              <li key={`${r.kind}${r.id}`} className="flex items-center gap-3 rounded px-3 py-2.5 hover:bg-sunk">
                <FileText className="h-4 w-4 text-ink-faint" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{r.title}</span>
                  <span className="block text-sm text-ink-muted">{r.kind.toLowerCase()} · {r.source} · {fmtDate(r.reportedAt)}</span>
                </span>
                {!r.reviewed && <Tag tone="gold">New</Tag>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function VisitsTab({ patientId }) {
  const q = useAppointmentsSorted(patientId);
  if (q.isPending) return <div className="p-5"><SkeletonRows /></div>;
  if (q.isError) return <div className="p-5"><ErrorState error={q.error} onRetry={q.refetch} what="visits" /></div>;
  if (!q.list.length)
    return (
      <EmptyState icon={CalendarClock} title="No visits yet" action={<Button variant="secondary" icon={CalendarPlus} to={`/schedule?book=1&patient=${patientId}`}>Book the first visit</Button>}>
        Book a visit to start this patient's care.
      </EmptyState>
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left">
        <caption className="sr-only">Visits, newest first</caption>
        <thead className="bg-sunk text-sm text-ink-muted">
          <tr>{['When', 'Doctor', 'Visit', 'Status'].map((h) => <th key={h} scope="col" className="border-b border-line px-4 py-2.5 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {q.list.map((v, i) => (
            <motion.tr key={v.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="hover:bg-sunk/60">
              <td className="border-b border-line px-4 py-3 font-mono text-md">{when(v.start)}</td>
              <td className="border-b border-line px-4 py-3"><Link to={`/doctors/${v.doctorId}`} className="font-medium hover:text-teal">{v.doctorName}</Link></td>
              <td className="border-b border-line px-4 py-3 text-md">{v.visitTypeLabel}{v.reason ? ` · ${v.reason}` : ''}</td>
              <td className="border-b border-line px-4 py-3"><StatusTag status={v.status} /></td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function useAppointmentsSorted(id) {
  const q = usePatientAppointments(id);
  const list = [...(q.data || [])].sort((a, b) => b.start.localeCompare(a.start));
  return { ...q, list };
}

export default function RecordPage() {
  const { id, tab: tabParam } = useParams();
  const tab = tabParam || 'summary';
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const sq = useSummary(id);
  const pq = usePatient(id);
  const vq = useAppointmentsSorted(id);
  const sum = sq.data;
  const askOpen = params.get('ask') === '1';
  const setAsk = (open) => {
    const n = new URLSearchParams(params);
    open ? n.set('ask', '1') : n.delete('ask');
    setParams(n, { replace: true });
  };

  useEffect(() => {
    if (sum) document.title = `${sum.header.name} · ${sum.header.mrn} · Utsho`;
    return () => (document.title = 'Utsho');
  }, [sum]);

  if (sq.isPending)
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
  if (sq.isError)
    return (
      <Page>
        <ErrorState error={sq.error} onRetry={sq.refetch} what="this record" />
      </Page>
    );

  const h = sum.header;
  const s = sum.safety;
  // the shape the notes, origin and Ask panels share
  const patient = { id: h.id, name: h.name, mrn: h.mrn, age: h.age, sex: h.sex, cup: h.cup, allergies: s.allergiesRecorded ? s.allergies : null, leadDoctorId: s.leadDoctorId };
  const nv = [...vq.list].reverse().find((v) => v.start >= new Date().toISOString() && ['BOOKED', 'CHECKED_IN'].includes(v.status));
  const meds = (sum.problems || []).flatMap((p) => (p.medications || []).filter((m) => m.active).map((m) => ({ ...m, problem: p.name })));
  const r = sum.cupReadiness;
  const p = pq.data;

  return (
    <Page>
      <Link to="/patients" className="mb-1 inline-flex items-center gap-1 text-md text-ink-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Patients
      </Link>
      <PatientHeader
        h={h}
        s={s}
        diagnosis={sum.diagnosis}
        actions={
          <>
            <Button variant="secondary" icon={Sparkles} onClick={() => setAsk(true)}>Ask Utsho</Button>
            <Button variant="secondary" icon={NotebookPen} to={`/patients/${h.id}/notes?write=new`}>Write note</Button>
            <Button icon={CalendarPlus} to={`/schedule?book=1&patient=${h.id}`}>Book visit</Button>
          </>
        }
      />

      <Tabs
        id="rtabs"
        value={tab}
        onChange={(t) => navigate(`/patients/${id}${t === 'summary' ? '' : `/${t}`}`)}
        items={[
          { value: 'summary', label: 'Summary' },
          { value: 'results', label: 'Results' },
          { value: 'notes', label: 'Notes & Rx' },
          ...(h.cup ? [{ value: 'origin', label: 'Origin' }] : []),
          { value: 'visits', label: 'Visits', count: vq.list.length },
          { value: 'details', label: 'Details' },
        ]}
      />

      <div className="mt-5">
        {tab === 'summary' && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="space-y-5">
              {sum.pathway?.length > 0 && (
                <Card title="Care pathway" actions={sum.diagnosis?.status && <Tag tone={toneOf(sum.diagnosis.status.tone)}>{sum.diagnosis.status.label}</Tag>}>
                  <Pathway steps={sum.pathway} />
                </Card>
              )}
              {h.cup && r && (
                <Card title="Origin work-up" actions={<Button size="sm" variant="text" to={`/patients/${h.id}/origin`}>Open</Button>}>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {['pathology', 'ihc', 'petct', 'ngs'].map((k) => (
                      <div key={k} className={clsx('rounded border p-3', r[k]?.present ? 'border-moss/30 bg-moss-tint/50' : 'border-dashed border-line-strong')}>
                        <p className="flex items-center gap-1.5 text-sm font-semibold">
                          {r[k]?.present ? <Check className="h-3.5 w-3.5 text-moss" /> : <CircleDot className="h-3.5 w-3.5 text-ink-faint" />}
                          {r[k]?.label}
                        </p>
                        <p className="mt-0.5 text-sm text-ink-muted">{r[k]?.detail}</p>
                      </div>
                    ))}
                  </div>
                  {r.note && <p className="mt-3 text-md text-ink-2">{r.note}</p>}
                </Card>
              )}
              <Card title="Key results" bodyClass="p-2" actions={<Button size="sm" variant="text" to={`/patients/${h.id}/results`}>All results</Button>}>
                {(sum.keyResults || []).length === 0 ? (
                  <EmptyState icon={FlaskConical} title="No results yet" />
                ) : (
                  <Stagger as="ul">
                    {sum.keyResults.map((k) => (
                      <Stagger.Item as="li" key={k.id} className={clsx('flex items-center gap-3 rounded px-3 py-2', k.critical && 'bg-brick-tint/60')}>
                        <Activity className={clsx('h-4 w-4', k.critical ? 'text-brick' : 'text-ink-faint')} />
                        <span className="flex-1 font-semibold">{k.test}</span>
                        <span className="font-mono">{k.value} {k.unit}</span>
                        {k.flag && <Tag tone={k.critical ? 'brick' : 'gold'}>{k.flag}</Tag>}
                        <span className="hidden w-24 text-right font-mono text-sm text-ink-muted sm:inline">{fmtDate(k.date)}</span>
                      </Stagger.Item>
                    ))}
                  </Stagger>
                )}
              </Card>
            </div>
            <div className="space-y-5">
              <Card title="Next visit">
                {vq.isPending ? (
                  <Skeleton className="h-16" />
                ) : nv ? (
                  <div>
                    <p className="font-serif text-2xl font-semibold">{format(parseISO(nv.start), 'EEE, d MMM')}</p>
                    <p className="font-mono text-lg text-teal">{format(parseISO(nv.start), 'HH:mm')}</p>
                    <p className="mt-2 text-md text-ink-2">{nv.doctorName} · {nv.visitTypeLabel}</p>
                  </div>
                ) : (
                  <EmptyState icon={CalendarClock} title="Nothing booked" action={<Button size="sm" variant="secondary" to={`/schedule?book=1&patient=${h.id}`}>Book now</Button>} />
                )}
              </Card>
              <Card title="Medicines" bodyClass="p-2">
                {meds.length === 0 ? (
                  <p className="px-3 py-2 text-md text-ink-muted">No active medicines.</p>
                ) : (
                  <ul>
                    {meds.map((m) => (
                      <li key={m.id} className="flex items-start gap-3 px-3 py-2">
                        <Pill className="mt-0.5 h-4 w-4 text-ochre" />
                        <span>
                          <span className="block font-semibold">{m.name} {m.dose}</span>
                          <span className="block text-sm text-ink-muted">{[m.frequency, m.route, m.problem].filter(Boolean).join(' · ')}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card title="Care team">
                <ul className="space-y-2.5 text-md">
                  <li className="flex items-center gap-2"><UserRound className="h-4 w-4 text-ink-faint" /> Lead: {s.leadDoctor ? <Link className="link" to={`/doctors/${s.leadDoctorId}`}>{s.leadDoctor}</Link> : '—'}</li>
                  {s.phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-ink-faint" /> Patient: <a className="link font-mono" href={`tel:${s.phone}`}>{s.phone}</a></li>}
                </ul>
              </Card>
            </div>
          </div>
        )}

        {tab === 'results' && <ResultsTab patientId={h.id} />}

        {tab === 'notes' && <NotesTab patient={patient} visits={vq.list} />}

        {tab === 'origin' && <OriginTab patient={patient} />}

        {tab === 'visits' && (
          <Card bodyClass="p-0" title="All visits" actions={<Button size="sm" variant="text" icon={CalendarPlus} to={`/schedule?book=1&patient=${h.id}`}>Book</Button>}>
            <VisitsTab patientId={h.id} />
          </Card>
        )}

        {tab === 'details' && (
          <Card title="Identity & contact">
            {pq.isPending ? (
              <SkeletonRows />
            ) : pq.isError ? (
              <ErrorState error={pq.error} onRetry={pq.refetch} what="details" />
            ) : (
              <dl className="grid grid-cols-[160px_1fr] gap-x-4 gap-y-2.5 text-md">
                {[
                  ['MRN', <span key="m" className="font-mono">{p.mrn}</span>],
                  ['Name', p.fullName],
                  ['Name (Bangla)', p.nameBn && <span key="bn" className="bn">{p.nameBn}</span>],
                  ['Date of birth', fmtDate(p.dateOfBirth)],
                  ['Sex', p.sex],
                  ['NID', p.nidMasked && <span key="nid" className="font-mono">{p.nidMasked}</span>],
                  ['Mobile', <span key="ph" className="font-mono">{p.mobile}</span>],
                  ['District', p.district],
                  ['Address', p.address],
                  ['Emergency contact', p.emergencyContactName && `${p.emergencyContactName} · ${p.emergencyContactPhone}`],
                  ['Messages in', p.messageLanguage === 'BN' ? 'বাংলা' : 'English'],
                  ['Referral', [p.referralReason, p.referredBy].filter(Boolean).join(' · ')],
                  ['Lead consultant', p.leadDoctorName],
                  ['Consent', [p.consentCare && 'care', p.consentSms && 'SMS', p.consentResearch && 'research'].filter(Boolean).join(', ')],
                  ['Registered', fmtDate(p.registeredAt)],
                  ['Status', <StatusTag key="st" status={p.status} />],
                ].map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="font-semibold text-ink-muted">{k}</dt>
                    <dd>{v || <span className="text-ink-faint">—</span>}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Card>
        )}
      </div>

      <SidePanel open={askOpen} onClose={() => setAsk(false)} title={<AskPanelTitle />}>
        <AskPanel patient={patient} />
      </SidePanel>
    </Page>
  );
}

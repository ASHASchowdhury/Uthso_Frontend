import clsx from 'clsx';
import { format, parseISO } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowUp, ArrowUpRight, CalendarClock, ClipboardList, Compass, FlaskConical, Maximize2, Pill, ShieldAlert, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAsk, useBrief } from '../../api/hooks';
import { SkeletonRows } from '../../components/ui';

// Last few questions per patient, for this session only (never written to the browser's storage).
const memory = new Map();

/** One tap = one question to the backend; `cats` picks the brief lines used if the language model is offline. */
const QUICK = [
  { id: 'allergy', icon: ShieldAlert, label: 'Allergies?', q: 'What allergies are recorded?', cats: ['Safety'] },
  { id: 'meds', icon: Pill, label: 'Medicines?', q: 'What medicines is the patient taking now?', cats: ['Medication'] },
  { id: 'results', icon: FlaskConical, label: 'Latest results?', q: 'What are the latest abnormal results?', cats: ['Results', 'Urgent'] },
  { id: 'diagnosis', icon: ClipboardList, label: 'Diagnosis?', q: 'What is the diagnosis and stage?', cats: ['Diagnosis'] },
  { id: 'origin', icon: Compass, label: 'Origin work-up?', q: 'Where is the cancer of unknown primary work-up and what did the AI suggest?', cats: ['CUP', 'Origin', 'Decision'] },
  { id: 'next', icon: CalendarClock, label: 'Next visit?', q: 'When is the next appointment?', cats: ['Appointment', 'Next'] },
];

const SOURCE_TAB = { LAB: 'results', IMAGING: 'results', PATHOLOGY: 'results', NGS: 'results', NOTE: 'notes', MEDICATION: '', CUP: 'origin', PREDICTION: 'origin' };

function Source({ source, patientId }) {
  if (!source?.label) return null;
  const tab = SOURCE_TAB[source.type] ?? '';
  return (
    <Link to={`/patients/${patientId}${tab ? `/${tab}` : ''}`} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-teal">
      From {source.label}
      {source.date ? `, ${format(parseISO(source.date), 'd MMM')}` : ''} <ArrowUpRight className="h-3 w-3" />
    </Link>
  );
}

/** When the language model is offline: the brief lines that match the question's topic, or its words. */
function fromBrief(brief, question, cats) {
  const lines = brief?.lines || [];
  let hit = cats ? lines.filter((l) => cats.some((c) => l.category?.toLowerCase().includes(c.toLowerCase()))) : [];
  if (!hit.length) {
    const words = question.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    hit = lines.filter((l) => words.some((w) => l.text.toLowerCase().includes(w) || l.category?.toLowerCase().includes(w)));
  }
  if (!hit.length) return { text: 'Not found in the record summary.', tone: 'muted', sources: [] };
  return { text: hit.slice(0, 3).map((l) => l.text).join(' '), tone: hit.some((l) => l.urgent) ? 'alert' : null, sources: hit.slice(0, 3).map((l) => l.source).filter(Boolean), offline: true };
}

export default function AskPanel({ patient, full = false }) {
  const brief = useBrief(patient.id);
  const ask = useAsk();
  const [log, setLog] = useState(() => memory.get(patient.id) || []);
  const [q, setQ] = useState('');
  const [showOld, setShowOld] = useState(false);

  useEffect(() => {
    memory.set(patient.id, log.slice(-6));
  }, [log, patient.id]);

  const send = (label, question, cats) => {
    const id = Date.now();
    setLog((l) => [...l, { id, question: label, pending: true }]);
    const done = (a) => setLog((l) => l.map((m) => (m.id === id ? { id, question: label, ...a } : m)));
    ask.mutate(
      { patientId: patient.id, question },
      {
        onSuccess: (a) =>
          done({ text: a.text, tone: a.found ? null : 'muted', sources: (a.citations || []).map((c) => c.source) }),
        onError: (e) => (e.status === 503 || e.status === 0 ? done(fromBrief(brief.data, question, cats)) : done({ text: e.message, tone: 'warn', sources: [] })),
      }
    );
  };
  const submit = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    send(q.trim(), q.trim());
    setQ('');
  };
  const latest = log[log.length - 1];
  const earlier = log.slice(0, -1).reverse();
  const lines = [...(brief.data?.lines || [])].sort((a, b) => Number(b.urgent) - Number(a.urgent)).slice(0, 3);
  const first = patient.name.split(' ')[0];

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <section aria-label="At a glance">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-[.06em] text-ink-faint">At a glance</h3>
            {!full && (
              <Link to={`/ask/${patient.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-teal">
                <Maximize2 className="h-3 w-3" /> Bigger
              </Link>
            )}
          </div>
          {brief.isPending ? (
            <SkeletonRows rows={3} />
          ) : brief.isError ? (
            <p className="rounded bg-sunk px-3 py-2 text-md text-ink-muted">{brief.error.message}</p>
          ) : (
            <ul className="space-y-1.5">
              {lines.map((l, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.07 }} className={clsx('rounded px-3 py-2 text-md', l.urgent ? 'bg-brick-tint text-brick' : 'bg-sunk text-ink')}>
                  <span className={clsx(l.urgent && 'font-semibold')}><span className="text-ink-faint">{l.category}: </span>{l.text}</span>
                </motion.li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Quick questions">
          <div className="grid grid-cols-2 gap-2">
            {QUICK.map((t, i) => (
              <motion.button
                key={t.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.04 }}
                whileTap={{ scale: 0.97 }}
                disabled={ask.isPending}
                onClick={() => send(t.label, t.q, t.cats)}
                className={clsx(
                  'flex min-h-[48px] items-center gap-2.5 rounded border px-3 text-left text-md font-semibold transition-colors disabled:opacity-60',
                  latest?.question === t.label ? 'border-teal bg-teal-soft text-teal-dark' : 'border-line bg-card text-ink-2 hover:border-teal hover:text-teal'
                )}
              >
                <t.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} /> {t.label}
              </motion.button>
            ))}
          </div>
        </section>

        <section aria-live="polite" aria-label="Answer">
          <AnimatePresence mode="wait">
            {latest && (
              <motion.div
                key={latest.id + String(latest.pending)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className={clsx('rounded-lg border px-4 py-3', latest.tone === 'alert' ? 'border-brick/30 bg-brick-tint' : latest.tone === 'warn' ? 'border-gold/30 bg-gold-tint' : 'border-line bg-card')}
              >
                <p className="text-xs font-semibold uppercase tracking-[.06em] text-ink-faint">{latest.question}</p>
                {latest.pending ? (
                  <p className="mt-1 flex items-center gap-2 text-ink-muted"><Sparkles className="h-4 w-4 animate-pulse text-teal" /> Reading the record…</p>
                ) : (
                  <>
                    <p className={clsx('mt-1 text-base leading-relaxed', latest.tone === 'alert' ? 'font-semibold text-brick' : latest.tone === 'muted' ? 'text-ink-muted' : 'text-ink')}>
                      {latest.tone === 'warn' && <AlertTriangle className="mr-1 inline h-4 w-4 -translate-y-px text-gold" />}
                      {latest.text}
                    </p>
                    <div className="flex flex-col">
                      {(latest.sources || []).slice(0, 3).map((s, i) => <Source key={i} source={s} patientId={patient.id} />)}
                    </div>
                    {latest.offline && <p className="mt-1.5 text-xs text-ink-faint">Language model offline, so this comes straight from the record summary.</p>}
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          {earlier.length > 0 && (
            <div className="mt-2">
              <button onClick={() => setShowOld((s) => !s)} className="text-sm text-ink-muted hover:text-ink" aria-expanded={showOld}>
                {showOld ? 'Hide' : 'Show'} earlier ({earlier.length})
              </button>
              {showOld && (
                <ul className="mt-2 space-y-1.5">
                  {earlier.map((m) => (
                    <li key={m.id} className="rounded bg-sunk px-3 py-2 text-md">
                      <span className="text-ink-muted">{m.question}: </span>
                      {m.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>

      <form onSubmit={submit} className="border-t border-line bg-sunk/70 p-4">
        <div className="relative">
          <input className="input pr-12" placeholder="Or type a question…" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Ask about ${first}`} />
          <button type="submit" disabled={!q.trim() || ask.isPending} aria-label="Ask" className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded bg-teal text-white transition hover:bg-teal-dark disabled:opacity-40">
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-xs text-ink-muted">{brief.data?.disclaimer || `Reads only ${first}'s record. Not a diagnosis.`}</p>
      </form>
    </div>
  );
}

export function AskPanelTitle() {
  return (
    <span className="flex items-center gap-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-icon bg-teal-tint text-teal">
        <Sparkles className="h-4 w-4" />
      </span>
      <span className="text-lg font-semibold">Ask Utsho</span>
    </span>
  );
}

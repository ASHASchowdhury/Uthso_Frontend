import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUp,
  CalendarClock,
  ClipboardList,
  Compass,
  History,
  Maximize2,
  Pill,
  ShieldAlert,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCupCases, usePatientBoard, usePatientNotes } from '../../api/hooks';
import { answer, answerTopic, glance, QUICK, recordOf } from './engine';

// Last few questions per patient, for this session only (never written to the browser's storage).
const memory = new Map();
const ICONS = { allergy: ShieldAlert, meds: Pill, last: History, plan: ClipboardList, origin: Compass, next: CalendarClock };

function Source({ source }) {
  if (!source) return null;
  return (
    <Link to={source.to} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-teal">
      From {source.label} <ArrowUpRight className="h-3 w-3" />
    </Link>
  );
}

const toneCls = {
  alert: 'bg-brick-tint text-brick',
  warn: 'bg-gold-tint text-gold',
  muted: 'bg-sunk text-ink-muted',
};

export default function AskPanel({ patient, visits = [], full = false }) {
  const notes = usePatientNotes(patient.id);
  const cup = useCupCases(patient.id);
  const board = usePatientBoard(patient.id);
  const r = useMemo(
    () => recordOf({ patient, visits, notes: notes.data || [], cup: cup.data?.[0] || null, board: board.data || [] }),
    [patient, visits, notes.data, cup.data, board.data]
  );
  const lines = useMemo(() => glance(r), [r]);
  const [log, setLog] = useState(() => memory.get(patient.id) || []);
  const [q, setQ] = useState('');
  const [showOld, setShowOld] = useState(false);
  const loading = notes.isPending || board.isPending;

  useEffect(() => {
    memory.set(patient.id, log.slice(-6));
  }, [log, patient.id]);

  const push = (question, a) => setLog((l) => [...l, { id: Date.now(), question, ...a }]);
  const ask = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    push(q.trim(), answer(q, r));
    setQ('');
  };
  const latest = log[log.length - 1];
  const earlier = log.slice(0, -1).reverse();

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
          <ul className="space-y-1.5">
            {lines.map((l, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.07 }}
                className={clsx('rounded px-3 py-2 text-md', toneCls[l.tone] || 'bg-sunk text-ink')}
              >
                <span className={clsx(l.tone === 'alert' && 'font-semibold')}>{l.text}</span>
                {loading && i > 0 && <span className="ml-1 text-ink-faint">…</span>}
              </motion.li>
            ))}
          </ul>
        </section>

        <section aria-label="Quick questions">
          <div className="grid grid-cols-2 gap-2">
            {QUICK.map((t, i) => {
              const Icon = ICONS[t.id];
              return (
                <motion.button
                  key={t.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.04 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => push(t.label, answerTopic(t.id, r))}
                  className={clsx(
                    'flex min-h-[48px] items-center gap-2.5 rounded border px-3 text-left text-md font-semibold transition-colors',
                    latest?.question === t.label ? 'border-teal bg-teal-soft text-teal-dark' : 'border-line bg-card text-ink-2 hover:border-teal hover:text-teal'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} /> {t.label}
                </motion.button>
              );
            })}
          </div>
        </section>

        <section aria-live="polite" aria-label="Answer">
          <AnimatePresence mode="wait">
            {latest && (
              <motion.div
                key={latest.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className={clsx('rounded-lg border px-4 py-3', latest.tone === 'alert' ? 'border-brick/30 bg-brick-tint' : latest.tone === 'warn' ? 'border-gold/30 bg-gold-tint' : 'border-line bg-card')}
              >
                <p className="text-xs font-semibold uppercase tracking-[.06em] text-ink-faint">{latest.question}</p>
                <p className={clsx('mt-1 text-base leading-relaxed', latest.tone === 'alert' ? 'font-semibold text-brick' : latest.tone === 'muted' ? 'text-ink-muted' : 'text-ink')}>
                  {latest.tone === 'warn' && <AlertTriangle className="mr-1 inline h-4 w-4 -translate-y-px text-gold" />}
                  {latest.text}
                </p>
                <Source source={latest.source} />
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

      <form onSubmit={ask} className="border-t border-line bg-sunk/70 p-4">
        <div className="relative">
          <input className="input pr-12" placeholder="Or type a question…" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Ask about ${patient.firstName}`} />
          <button type="submit" disabled={!q.trim()} aria-label="Ask" className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded bg-teal text-white transition hover:bg-teal-dark disabled:opacity-40">
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-xs text-ink-muted">Reads only {patient.firstName}'s record. No AI model is connected. Not a diagnosis.</p>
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

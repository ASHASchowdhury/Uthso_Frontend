import clsx from 'clsx';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowUp, FileText, Maximize2, ShieldAlert, Sparkles, Square } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tag } from '../../components/ui';
import { fmtDate } from '../../lib/format';
import { answer, brief, sourcesFor } from './engine';

// Conversation kept in memory per patient for this session only (never stored in the browser).
const memory = new Map();

const CHIPS = ['Summarise this patient', 'Any allergies?', 'Current medicines?', 'When is the next visit?', 'Emergency contact?'];

function Citation({ n, onOpen, active }) {
  return (
    <button
      onClick={() => onOpen(n)}
      className={clsx('mx-0.5 inline-flex h-[18px] min-w-[18px] -translate-y-1 items-center justify-center rounded-tag px-1 align-baseline font-mono text-[11px] font-medium transition', active ? 'bg-teal text-white' : 'bg-teal-tint text-teal-dark hover:bg-teal hover:text-white')}
      aria-label={`Open source ${n}`}
    >
      {n}
    </button>
  );
}

/** Reveals text word by word; Stop finishes instantly. */
function useTypewriter(full, run) {
  const [n, setN] = useState(run ? 0 : full.length);
  useEffect(() => {
    if (!run) return setN(full.length);
    setN(0);
    const words = full.split(/(\s+)/);
    let i = 0;
    const t = setInterval(() => {
      i += 2;
      setN(words.slice(0, i).join('').length);
      if (i >= words.length) clearInterval(t);
    }, 38);
    return () => clearInterval(t);
  }, [full, run]);
  return [full.slice(0, n), n < full.length, () => setN(full.length)];
}

function Message({ m, onCite, activeCite, onDone }) {
  const [text, typing, stop] = useTypewriter(m.text, m.fresh);
  useEffect(() => {
    if (!typing && m.fresh) onDone(m.id);
  }, [typing, m, onDone]);
  if (m.role === 'user')
    return (
      <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="ml-10 rounded-lg rounded-br-sm bg-teal px-3.5 py-2 text-md text-white">
        {m.text}
      </motion.div>
    );
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={clsx('mr-6 rounded-lg rounded-bl-sm border px-3.5 py-2.5 text-md leading-relaxed', m.notFound ? 'border-line bg-sunk text-ink-muted' : 'border-line bg-card')}>
      {text}
      {typing && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-breathe bg-teal" aria-hidden="true" />}
      {!typing && m.refs?.map((n) => <Citation key={n} n={n} onOpen={onCite} active={activeCite === n} />)}
      {typing && (
        <button onClick={stop} className="ml-2 inline-flex items-center gap-1 rounded border border-line px-1.5 text-xs text-ink-muted hover:bg-sunk">
          <Square className="h-2.5 w-2.5 fill-current" /> Stop
        </button>
      )}
    </motion.div>
  );
}

export default function AskPanel({ patient, visits = [], full = false }) {
  const sources = useMemo(() => sourcesFor(patient, visits), [patient, visits]);
  const items = useMemo(() => brief(patient, visits, sources), [patient, visits, sources]);
  const [messages, setMessages] = useState(() => memory.get(patient.id) || []);
  const [q, setQ] = useState('');
  const [activeCite, setActiveCite] = useState(null);
  const end = useRef(null);

  useEffect(() => {
    memory.set(patient.id, messages.map((m) => ({ ...m, fresh: false })));
  }, [messages, patient.id]);
  useEffect(() => {
    if (messages.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const ask = (text) => {
    const question = text.trim();
    if (!question) return;
    const a = answer(question, patient, visits, sources);
    const id = Date.now();
    setMessages((ms) => [...ms, { id: id - 1, role: 'user', text: question }, { id, role: 'ai', fresh: true, ...a }]);
    setQ('');
  };
  const done = (id) => setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, fresh: false } : m)));
  const openCite = (n) => {
    setActiveCite(n);
    document.getElementById(`src-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-ink-muted">
            Read {patient.firstName}'s record: {visits.length} visits, {sources.length} sources
          </p>
          {!full && (
            <Link to={`/ask/${patient.id}`} className="link inline-flex items-center gap-1 text-sm">
              <Maximize2 className="h-3.5 w-3.5" /> Full screen
            </Link>
          )}
        </div>

        <section>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-[.06em] text-ink-faint">Patient brief</h3>
          <ul className="space-y-2">
            {items.map((b, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.08 }}
                className={clsx('flex gap-2 rounded px-3 py-2 text-md', b.alert ? 'bg-brick-tint text-brick' : b.warn ? 'bg-gold-tint text-gold' : 'bg-sunk')}
              >
                {b.alert ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> : b.warn ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" />}
                <span className={b.alert ? 'font-semibold' : ''}>
                  {b.text}
                  {b.refs.filter(Boolean).map((n) => (
                    <Citation key={n} n={n} onOpen={openCite} active={activeCite === n} />
                  ))}
                </span>
              </motion.li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-[.06em] text-ink-faint">Ask about this record</h3>
          <div className="flex flex-wrap gap-1.5">
            {CHIPS.map((c) => (
              <button key={c} onClick={() => ask(c)} className="rounded-full border border-line bg-card px-3 py-1.5 text-sm font-medium text-ink-2 transition hover:-translate-y-0.5 hover:border-teal hover:text-teal">
                {c}
              </button>
            ))}
          </div>
        </section>

        {messages.length > 0 && (
          <section className="space-y-3" aria-live="polite">
            {messages.map((m) => (
              <Message key={m.id} m={m} onCite={openCite} activeCite={activeCite} onDone={done} />
            ))}
          </section>
        )}

        <section>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-[.06em] text-ink-faint">Sources</h3>
          <ol className="space-y-1">
            {sources.map((s) => (
              <li
                key={s.n}
                id={`src-${s.n}`}
                className={clsx('flex items-start gap-2 rounded px-2 py-1.5 text-sm transition-colors duration-500', activeCite === s.n ? 'bg-teal-tint' : '')}
              >
                <span className="font-mono text-ink-faint">[{s.n}]</span>
                <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />
                <span className="min-w-0">
                  <span className="font-medium text-ink-2">{s.label}</span> <span className="font-mono text-ink-faint">· {fmtDate(s.date)}</span>
                  <span className="block truncate text-ink-muted">{s.field}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => (e.preventDefault(), ask(q))}
        className="border-t border-line bg-sunk/70 p-4"
      >
        <div className="relative">
          <input
            className="input pr-12"
            placeholder={`Ask anything about ${patient.firstName}…`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label={`Ask about ${patient.firstName}`}
          />
          <button type="submit" disabled={!q.trim()} aria-label="Send" className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded bg-teal text-white transition hover:bg-teal-dark disabled:opacity-40">
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <Tag tone="neutral" className="!text-xs">Record lookup · no AI model connected</Tag>
          Suggestions, not a diagnosis. Utsho cannot order or sign.
        </p>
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


import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, UserPlus } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePatients } from '../api/hooks';
import { patients as patientApi } from '../api/endpoints';
import { sexShort } from '../lib/format';
import { Avatar } from './ui';

const useDebounced = (v, ms) => {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
};

/** Combobox: name, MRN or phone. Debounced 250 ms, min 2 characters, arrows + Enter. */
export default function PatientSearch({ onPick, placeholder = 'Find a patient: name, MRN or phone', autoFocus, className = '' }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const dq = useDebounced(q.trim().toLowerCase(), 250);
  const { data: all = [] } = usePatients();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const listId = useId();
  const box = useRef(null);

  const results = useMemo(() => {
    if (dq.length < 2) return [];
    return all
      .filter((p) => [p.fullName, p.registrationNumber, p.phoneNumber].some((f) => f?.toLowerCase().includes(dq)))
      .slice(0, 6);
  }, [all, dq]);

  useEffect(() => setActive(0), [dq]);
  useEffect(() => {
    const close = (e) => !box.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (p) => {
    setOpen(false);
    setQ('');
    onPick ? onPick(p) : navigate(`/patients/${p.id}`);
  };
  const prefetch = (p) => qc.prefetchQuery({ queryKey: ['patient', String(p.id)], queryFn: () => patientApi.byId(p.id) });

  const onKey = (e) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown') (e.preventDefault(), setActive((a) => (a + 1) % results.length));
    if (e.key === 'ArrowUp') (e.preventDefault(), setActive((a) => (a - 1 + results.length) % results.length));
    if (e.key === 'Enter') (e.preventDefault(), pick(results[active]));
    if (e.key === 'Escape') setOpen(false);
  };

  const show = open && dq.length >= 2;
  return (
    <div ref={box} className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" strokeWidth={1.75} aria-hidden="true" />
      <input
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && results[active] ? `${listId}-${results[active].id}` : undefined}
        aria-label="Search patients"
        className="input pl-9"
        placeholder={placeholder}
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => (setQ(e.target.value), setOpen(true))}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
      />
      <AnimatePresence>
        {show && (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="absolute z-30 mt-1.5 w-full overflow-hidden rounded border border-line bg-card shadow-lift"
          >
            {results.map((p, i) => (
              <li
                key={p.id}
                id={`${listId}-${p.id}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => (setActive(i), prefetch(p))}
                onMouseDown={(e) => (e.preventDefault(), pick(p))}
                className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 ${i === active ? 'bg-teal-soft' : ''}`}
              >
                <Avatar name={p.fullName} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.fullName}</p>
                  <p className="truncate text-sm text-ink-muted">
                    <span className="font-mono">{p.registrationNumber}</span> · {p.age ?? '—'}
                    {sexShort(p.gender)} · {p.city}
                  </p>
                </div>
              </li>
            ))}
            {results.length === 0 && (
              <li className="px-3 py-3 text-md text-ink-muted">
                No patient found.{' '}
                <Link to="/patients/new" className="link inline-flex items-center gap-1" onMouseDown={(e) => e.preventDefault()}>
                  <UserPlus className="h-3.5 w-3.5" /> Register new patient
                </Link>
              </li>
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

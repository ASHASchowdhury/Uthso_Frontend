import clsx from 'clsx';
import { format, parseISO } from 'date-fns';
import { motion } from 'framer-motion';
import { useFreeSlots } from '../../api/hooks';

/** Free slots from the backend (clinic blocks minus bookings), grouped by day. value = slot.start (ISO instant). */
export default function SlotPicker({ doctorId, visitType, from, value, onChange }) {
  const q = useFreeSlots(doctorId, visitType, from);
  if (!doctorId || !visitType) return <p className="text-md text-ink-muted">Choose a doctor and a visit type to see free times.</p>;
  if (q.isPending) return <p className="text-md text-ink-muted">Checking free times…</p>;
  if (q.isError) return <p className="text-md text-brick">{q.error.message}</p>;
  const slots = q.data || [];
  if (!slots.length) return <p className="text-md text-ink-muted">No free clinic time from this date. Try a later date or another doctor.</p>;

  const days = slots.reduce((acc, s) => {
    const k = format(parseISO(s.start), 'yyyy-MM-dd');
    (acc[k] ||= []).push(s);
    return acc;
  }, {});

  return (
    <div className="space-y-3" role="radiogroup" aria-label="Free times">
      {Object.entries(days).map(([day, list], di) => (
        <div key={day}>
          <p className="mb-1.5 text-sm font-semibold text-ink-muted">{format(parseISO(day), 'EEEE d MMM')}</p>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
            {list.map((s, i) => {
              const on = value === s.start;
              return (
                <motion.button
                  key={s.start}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: di * 0.04 + i * 0.015 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onChange(s.start, s)}
                  className={clsx(
                    'min-h-[40px] rounded border font-mono text-md transition-colors',
                    on ? 'border-teal bg-teal text-white shadow-lift' : 'border-line-strong bg-card hover:border-teal hover:text-teal'
                  )}
                >
                  {format(parseISO(s.start), 'HH:mm')}
                </motion.button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

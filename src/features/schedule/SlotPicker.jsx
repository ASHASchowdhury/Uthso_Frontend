import clsx from 'clsx';
import { motion } from 'framer-motion';
import { useAppointments } from '../../api/hooks';
import { isoDate, minutesOf } from '../../lib/format';

export const DAY_START = 9 * 60;
export const DAY_END = 16 * 60 + 30;
const STEP = 30;

export const allSlots = () => {
  const s = [];
  for (let m = DAY_START; m <= DAY_END; m += STEP) s.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  return s;
};

/** Free 30-minute slots for one doctor on one date; taken and past slots are shown but disabled. */
export default function SlotPicker({ doctorId, date, value, onChange, ignoreId }) {
  const { data: all = [], isPending } = useAppointments();
  const taken = new Set(
    all
      .filter((a) => String(a.doctorId) === String(doctorId) && a.appointmentDate === date && a.status !== 'CANCELLED' && a.id !== ignoreId)
      .map((a) => a.appointmentTime.slice(0, 5))
  );
  const now = new Date();
  const isToday = date === isoDate(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  if (!doctorId || !date) return <p className="text-md text-ink-muted">Choose a doctor and a date to see free times.</p>;
  if (isPending) return <p className="text-md text-ink-muted">Checking free times…</p>;
  const slots = allSlots();
  const free = slots.filter((s) => !taken.has(s) && !(isToday && minutesOf(s) <= nowMin));

  return (
    <div>
      <p className="mb-2 text-sm text-ink-muted">{free.length ? `${free.length} free` : 'No free time left on this day'}</p>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5" role="radiogroup" aria-label="Free times">
        {slots.map((s, i) => {
          const busy = taken.has(s);
          const past = isToday && minutesOf(s) <= nowMin;
          const on = value === s;
          return (
            <motion.button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={busy || past}
              title={busy ? 'Booked' : past ? 'Already passed' : undefined}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.015 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => onChange(s)}
              className={clsx(
                'min-h-[40px] rounded border font-mono text-md transition-colors',
                on && 'border-teal bg-teal text-white shadow-lift',
                !on && !busy && !past && 'border-line-strong bg-card hover:border-teal hover:text-teal',
                busy && 'cursor-not-allowed border-dashed border-line bg-sunk text-ink-faint line-through',
                past && !busy && 'cursor-not-allowed border-line bg-sunk/50 text-ink-faint'
              )}
            >
              {s}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

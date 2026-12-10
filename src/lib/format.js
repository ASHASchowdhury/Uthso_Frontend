import { differenceInYears, format, isValid, parseISO } from 'date-fns';

const toDate = (v) => (v instanceof Date ? v : typeof v === 'string' ? parseISO(v) : null);

/** "08 Dec 2026" */
export const fmtDate = (v) => {
  const d = toDate(v);
  return d && isValid(d) ? format(d, 'dd MMM yyyy') : '—';
};
/** "Thu, 11 Dec" */
export const fmtDay = (v) => {
  const d = toDate(v);
  return d && isValid(d) ? format(d, 'EEE, dd MMM') : '—';
};
/** "10:30" from "10:30:00" */
export const fmtTime = (t) => (t ? String(t).slice(0, 5) : '—');
/** "2026-12-11" */
export const isoDate = (d) => format(d, 'yyyy-MM-dd');

export const ageFrom = (dob) => {
  const d = toDate(dob);
  return d && isValid(d) ? differenceInYears(new Date(), d) : null;
};

export const sexShort = (g) => (g ? g[0].toUpperCase() : '');

export const initials = (name = '') =>
  name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

export const firstName = (name = '') => name.replace(/^Dr\.?\s+/i, '').split(/\s+/)[0] || '';

/** Time-of-day greeting in the clinic's zone. */
export const greeting = (d = new Date()) => {
  const h = d.getHours();
  if (h < 5) return 'Working late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

/** Minutes since midnight for "HH:mm[:ss]". */
export const minutesOf = (t) => {
  const [h, m] = String(t).split(':').map(Number);
  return h * 60 + m;
};

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

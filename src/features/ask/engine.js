import { fmtDate, fmtTime, minutesOf } from '../../lib/format';

/**
 * Record-grounded answers. No language model is connected, so Ask Utsho answers only from
 * fields already in the record (registration, visits, visit notes, origin result, tumour board)
 * and says where each answer came from.
 */

const has = (v) => v && String(v).trim() && !/^none( known)?$/i.test(String(v).trim());
const clip = (s, n = 220) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s);
const pct = (p) => (p >= 0.995 ? '>99%' : p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`);
const list = (xs) => (xs.length <= 1 ? xs[0] || '' : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

const sortVisits = (visits) =>
  [...visits].sort((a, b) => (a.appointmentDate + a.appointmentTime).localeCompare(b.appointmentDate + b.appointmentTime));

export function nextVisit(visits) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const mins = now.getHours() * 60 + now.getMinutes();
  return sortVisits(visits).find(
    (v) => ['SCHEDULED', 'RESCHEDULED'].includes(v.status) && (v.appointmentDate > today || (v.appointmentDate === today && minutesOf(v.appointmentTime) >= mins))
  );
}

const medLine = (m) => [m.name, m.strength, m.dose, m.timing?.toLowerCase(), m.days && `${m.days} days`].filter(Boolean).join(' ');

/** Everything Ask Utsho may read, gathered once. */
export function recordOf({ patient: p, visits = [], notes = [], cup = null, board = [] }) {
  const base = `/patients/${p.id}`;
  const note = notes[0] || null;
  const cupResult = cup ? cup.stage2 || cup.stage1 : null;
  const onBoard = board.find((b) => b.status === 'QUEUED') || null;
  const decided = board.find((b) => b.status === 'DISCUSSED') || null;
  return {
    p,
    visits,
    note,
    cup,
    cupResult,
    onBoard,
    decided,
    src: {
      allergy: { label: 'Allergies field', to: `${base}/details` },
      reg: { label: 'Registration', to: `${base}/details` },
      history: { label: 'Medical history', to: base },
      note: note && { label: `Note · Dr. ${note.doctorName} · ${fmtDate(note.createdAt)}`, to: `${base}/notes` },
      cup: cup && { label: `Origin result · ${cupResult.stage === 2 ? 'with NGS' : 'Day 0'}`, to: `${base}/origin` },
      board: (onBoard || decided) && { label: `Tumour board · ${fmtDate((onBoard || decided).meetingDate)}`, to: '/board' },
      visits: { label: 'Visits', to: `${base}/visits` },
    },
  };
}

/* ---------- topics: each returns { text, source, tone? } ---------- */
const T = {
  allergy: (r) =>
    has(r.p.allergies)
      ? { text: `Allergic to ${r.p.allergies}. Check before prescribing.`, source: r.src.allergy, tone: 'alert' }
      : { text: r.p.allergies ? 'No known allergies.' : 'Allergies not recorded. Ask before prescribing.', source: r.src.allergy, tone: r.p.allergies ? undefined : 'warn' },

  meds: (r) => {
    if (r.note?.medicines?.length) return { text: `From the last note: ${r.note.medicines.map(medLine).join('; ')}.`, source: r.src.note };
    if (has(r.p.currentMedications)) return { text: `Takes ${r.p.currentMedications}.`, source: r.src.reg };
    return { text: 'No medicines on the record.', source: r.src.reg };
  },

  last: (r) => {
    if (r.note?.summary) return { text: clip(r.note.summary), source: r.src.note };
    const seen = sortVisits(r.visits).filter((v) => v.status === 'COMPLETED').pop();
    if (seen) return { text: `Last seen ${fmtDate(seen.appointmentDate)} by ${seen.doctorName} for ${seen.symptoms || 'a consultation'}. No note was written.`, source: r.src.visits };
    return { text: 'No visit has been completed yet.', source: r.src.visits };
  },

  plan: (r) => {
    const bits = [];
    if (r.note?.advice) bits.push(r.note.advice.replace(/\.?$/, '.'));
    if (r.note?.followUpDate) bits.push(`Follow-up on ${fmtDate(r.note.followUpDate)}.`);
    if (r.onBoard) bits.push(`On the ${fmtDate(r.onBoard.meetingDate)} tumour board.`);
    else if (r.decided) bits.push(`Board decided: ${r.decided.decision}`);
    if (!bits.length) return { text: 'No plan written yet. Add one in a visit note.', source: r.src.note || r.src.visits, tone: 'warn' };
    return { text: bits.join(' '), source: r.onBoard || r.decided ? r.src.board : r.src.note };
  },

  origin: (r) => {
    if (!r.cupResult) return { text: 'No origin assessment yet. Start one from the Origin tab.', source: { label: 'Origin', to: `/patients/${r.p.id}/origin` } };
    const top = r.cupResult.top3[0];
    const set = r.cupResult.prediction_set.sites;
    return {
      text: `${r.cupResult.stage === 2 ? 'With NGS' : 'At Day 0'}, the model leans ${top.site} (${pct(top.probability)}). Plausible: ${list(set)}. It suggests: ${r.cupResult.recommendation.label.toLowerCase()}. Decision support only.`,
      source: r.src.cup,
    };
  },

  next: (r) => {
    const nv = nextVisit(r.visits);
    return nv
      ? { text: `${fmtDate(nv.appointmentDate)} at ${fmtTime(nv.appointmentTime)} with ${nv.doctorName}.`, source: r.src.visits }
      : { text: 'Nothing booked.', source: r.src.visits, tone: 'warn' };
  },

  diagnosis: (r) =>
    r.note?.diagnosis
      ? { text: r.note.diagnosis, source: r.src.note }
      : has(r.p.medicalHistory)
        ? { text: `History on file: ${r.p.medicalHistory}`, source: r.src.history }
        : { text: 'No diagnosis or history written yet.', source: r.src.history },

  contact: (r) => ({
    text: `Mobile ${r.p.phoneNumber}.${r.p.emergencyContactName ? ` Emergency: ${r.p.emergencyContactName} (${r.p.emergencyContactRelation || 'relation not given'}), ${r.p.emergencyContactNumber}.` : ''}`,
    source: r.src.reg,
  }),

  blood: (r) => ({ text: r.p.bloodGroup ? `Blood group ${r.p.bloodGroup}.` : 'Blood group not recorded.', source: r.src.reg }),
};

/** The one-tap questions, in the order shown. */
export const QUICK = [
  { id: 'allergy', label: 'Allergies' },
  { id: 'meds', label: 'Medicines now' },
  { id: 'last', label: 'Last visit' },
  { id: 'plan', label: "What's the plan?" },
  { id: 'origin', label: 'Where did it start?' },
  { id: 'next', label: 'Next visit' },
];

/** Three lines a doctor reads before walking in. */
export function glance(r) {
  const out = [T.allergy(r)];
  const dx = T.diagnosis(r);
  out.push(r.cupResult ? T.origin(r) : r.note?.diagnosis ? { ...dx, text: `Diagnosis: ${dx.text}` } : dx);
  const plan = T.plan(r);
  if (plan.tone !== 'warn') out.push({ ...plan, text: `Plan: ${plan.text}` });
  else {
    const nv = T.next(r);
    out.push({ ...nv, text: nv.tone === 'warn' ? 'No plan written and nothing booked.' : `Next visit: ${nv.text}` });
  }
  return out;
}

const MATCH = [
  [/allerg|react/i, 'allergy'],
  [/medic|drug|taking|tablet|rx|prescri|dose/i, 'meds'],
  [/origin|primary|start|cup|site|ngs|model/i, 'origin'],
  [/plan|advice|follow|board|decid/i, 'plan'],
  [/last|recent|summary of|happened|note/i, 'last'],
  [/next|appoint|booked|schedule|when/i, 'next'],
  [/diagnos|histor|background|condition/i, 'diagnosis'],
  [/contact|phone|call|family|emergency/i, 'contact'],
  [/blood/i, 'blood'],
];

export function answer(question, r) {
  const hit = MATCH.find(([re]) => re.test(question));
  if (!hit) return { text: `I couldn't find that in ${r.p.firstName}'s record. Try one of the buttons.`, source: null, tone: 'muted' };
  return T[hit[1]](r);
}

export const answerTopic = (id, r) => T[id](r);

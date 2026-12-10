import { fmtDate, fmtTime, minutesOf } from '../../lib/format';

/**
 * Record-grounded answers. No AI model is connected to the backend yet, so Ask Utsho
 * answers only from fields in the record and cites each one. Swap `answer()` for a call to
 * POST /api/patients/:id/assistant/ask when that endpoint exists.
 */

const has = (v) => v && String(v).trim() && !/^none( known)?$/i.test(String(v).trim());

export function sourcesFor(p, visits = []) {
  const s = [
    { id: 'reg', label: 'Registration record', date: p.registrationDate, field: 'Identity, contact' },
    { id: 'allergy', label: 'Allergies field', date: p.registrationDate, field: p.allergies || 'not recorded' },
    { id: 'history', label: 'Medical history', date: p.registrationDate, field: p.medicalHistory || 'not recorded' },
    { id: 'meds', label: 'Current medicines', date: p.registrationDate, field: p.currentMedications || 'not recorded' },
  ];
  visits.forEach((v) => s.push({ id: `v${v.id}`, label: `Visit · ${v.doctorName}`, date: v.appointmentDate, field: v.symptoms || 'Consultation' }));
  return s.map((x, i) => ({ ...x, n: i + 1 }));
}

const cite = (sources, id) => sources.find((s) => s.id === id)?.n;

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

/** 3–5 bullet brief, each bullet ending with its citation numbers. */
export function brief(p, visits, sources) {
  const b = [];
  b.push({ text: `${p.age}-year-old ${p.gender?.toLowerCase()} from ${p.city}, registered ${fmtDate(p.registrationDate)}.`, refs: [cite(sources, 'reg')] });
  b.push(
    has(p.allergies)
      ? { text: `Allergic to ${p.allergies}. Check before prescribing.`, refs: [cite(sources, 'allergy')], alert: true }
      : { text: p.allergies ? 'No known allergies recorded.' : 'Allergies have not been recorded yet.', refs: [cite(sources, 'allergy')], warn: !p.allergies }
  );
  if (has(p.medicalHistory)) b.push({ text: `History: ${p.medicalHistory}`, refs: [cite(sources, 'history')] });
  if (has(p.currentMedications)) b.push({ text: `Takes ${p.currentMedications}.`, refs: [cite(sources, 'meds')] });
  const seen = visits.filter((v) => v.status === 'COMPLETED').length;
  const nv = nextVisit(visits);
  if (visits.length)
    b.push({
      text: `${seen} of ${visits.length} visits completed.${nv ? ` Next: ${fmtDate(nv.appointmentDate)} at ${fmtTime(nv.appointmentTime)} with ${nv.doctorName}.` : ' No upcoming visit booked.'}`,
      refs: nv ? [cite(sources, `v${nv.id}`)] : [],
    });
  return b.slice(0, 5);
}

const RULES = [
  { re: /allerg/i, fn: (p) => (has(p.allergies) ? [`${p.firstName} is recorded as allergic to ${p.allergies}.`, ['allergy']] : [p.allergies ? 'The record says no known allergies.' : 'Allergies are not recorded. Please ask the patient and update the record.', ['allergy']]) },
  { re: /medic|drug|taking|tablet/i, fn: (p) => [has(p.currentMedications) ? `Current medicines on the record: ${p.currentMedications}.` : 'No current medicines are recorded.', ['meds']] },
  { re: /histor|background|past|diagnos/i, fn: (p) => [has(p.medicalHistory) ? `The history on file says: ${p.medicalHistory}` : 'No medical history has been entered.', ['history']] },
  {
    re: /next|appoint|visit|when|booked|schedule/i,
    fn: (p, v) => {
      const nv = nextVisit(v);
      return nv
        ? [`The next visit is ${fmtDate(nv.appointmentDate)} at ${fmtTime(nv.appointmentTime)} with ${nv.doctorName} (${nv.symptoms || 'consultation'}).`, [`v${nv.id}`]]
        : ['No upcoming visit is booked. You can book one from the Schedule.', []];
    },
  },
  { re: /blood/i, fn: (p) => [p.bloodGroup ? `Blood group is ${p.bloodGroup}.` : 'Blood group is not recorded.', ['reg']] },
  { re: /contact|phone|call|family|emergency/i, fn: (p) => [`Mobile ${p.phoneNumber}.${p.emergencyContactName ? ` Emergency contact: ${p.emergencyContactName} (${p.emergencyContactRelation || 'relation not given'}), ${p.emergencyContactNumber}.` : ' No emergency contact recorded.'}`, ['reg']] },
  { re: /summar|brief|overview|who/i, fn: (p, v, s) => [brief(p, v, s).map((b) => b.text).join(' '), ['reg', 'allergy', 'history']] },
];

export function answer(question, p, visits, sources) {
  const rule = RULES.find((r) => r.re.test(question));
  if (!rule) return { text: `Not found in the record. I can only answer from ${p.firstName}'s registration, history, medicines, allergies and visits.`, refs: [], notFound: true };
  const [text, ids] = rule.fn(p, visits, sources);
  return { text, refs: ids.map((id) => cite(sources, id)).filter(Boolean) };
}

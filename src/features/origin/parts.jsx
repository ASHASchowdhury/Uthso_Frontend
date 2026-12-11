import clsx from 'clsx';
import { motion } from 'framer-motion';
import { Check, Clock3, Dna, FlaskConical, Info, Microscope, ScanLine, ShieldAlert, Stethoscope, Users, Zap } from 'lucide-react';
import { Tag } from '../../components/ui';

/* ---------- words ---------- */
export const MARKER_LABEL = { TTF1: 'TTF-1', NAPSIN_A: 'Napsin A', NKX3_1: 'NKX3.1', MELAN_A: 'Melan-A', MAMMAGLOBIN: 'Mammaglobin' };
export const markerLabel = (m) => MARKER_LABEL[m] || m;
export const pct = (p) => (p >= 0.995 ? '>99%' : p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`);

/** "about 7 in 10" — how a person would say a chance out loud. Matches the service's wording. */
export function inWords(chance) {
  if (chance == null) return '';
  if (chance < 0.1) return `about ${Math.max(1, Math.round(chance * 100))} in 100`;
  return `about ${Math.min(10, Math.round(chance * 10))} in 10`;
}

export function listWords(items) {
  if (items.length <= 1) return items[0] || '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/* ---------- stage track ---------- */
function StageNode({ n, title, sub, stage }) {
  const done = stage >= n;
  const current = stage === n;
  return (
    <li className="flex min-w-0 items-start gap-2.5" aria-current={current ? 'step' : undefined}>
      <span
        className={clsx(
          'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 font-mono text-sm font-semibold',
          done ? 'border-teal bg-teal text-white' : 'border-line-strong bg-card text-ink-faint'
        )}
      >
        {done && !current ? <Check className="h-4 w-4" strokeWidth={3} /> : n}
        {current && <span className="absolute inset-0 animate-ping2 rounded-full border-2 border-teal" aria-hidden="true" />}
      </span>
      <span>
        <span className={clsx('block text-md font-semibold', !done && 'text-ink-muted')}>{title}</span>
        <span className="hidden text-sm text-ink-muted sm:block">{sub}</span>
      </span>
    </li>
  );
}

export function StageTrack({ stage }) {
  return (
    <ol className="flex items-start gap-3" aria-label={`Stage ${stage} of 2`}>
      <StageNode n={1} stage={stage} title="Day 0" sub="Notes, pathology, IHC, PET-CT" />
      <li aria-hidden="true" className="mt-4 h-0.5 min-w-[24px] flex-1 overflow-hidden rounded-full bg-line-strong">
        <motion.span
          className="block h-full origin-left bg-teal"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: stage >= 2 ? 1 : 0.3 }}
          transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
        />
      </li>
      <StageNode n={2} stage={stage} title="NGS received" sub="Gene panel, TMB, MSI" />
    </ol>
  );
}

/* ---------- which inputs the model saw ---------- */
export function InputBadges({ present }) {
  const ihc = present.ihc;
  const ngs = present.ngs;
  const items = [
    { on: present.clinical_notes, icon: Stethoscope, label: 'Clinical notes' },
    { on: present.pathology_report, icon: Microscope, label: 'Pathology' },
    { on: ihc.tested > 0, icon: FlaskConical, label: `IHC ${ihc.tested}/${ihc.of}`, part: ihc.tested > 0 && ihc.tested < ihc.of },
    { on: present.pet_ct_report, icon: ScanLine, label: 'PET-CT' },
    { on: !!ngs, icon: Dna, label: ngs ? `NGS ${ngs.tested_genes}/${ngs.of} genes` : 'NGS' },
  ];
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Inputs the model used">
      {items.map((it) => (
        <li
          key={it.label}
          className={clsx(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-medium',
            it.on ? (it.part ? 'border-gold/30 bg-gold-tint text-gold' : 'border-teal/20 bg-teal-tint text-teal-dark') : 'border-dashed border-line-strong text-ink-faint'
          )}
        >
          <it.icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          {it.label}
          <span className="sr-only">{it.on ? (it.part ? ', partly present' : ', present') : ', missing'}</span>
          {!it.on && <span aria-hidden="true">· missing</span>}
        </li>
      ))}
    </ul>
  );
}

/* ---------- 10-dot chance picture ---------- */
export function ChanceDots({ chance, tone = 'bg-ochre' }) {
  const filled = Math.round(chance * 10);
  return (
    <span className="inline-grid grid-cols-10 gap-1" role="img" aria-label={`${filled} out of 10`}>
      {Array.from({ length: 10 }).map((_, i) => (
        <motion.span
          key={i}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.25 + i * 0.04, type: 'spring', stiffness: 500, damping: 20 }}
          className={clsx('h-2.5 w-2.5 rounded-full', i < filled ? tone : 'bg-line-strong/70')}
        />
      ))}
    </span>
  );
}

/* ---------- recommendation ---------- */
const REC = {
  ACT_NOW: { icon: Zap, wrap: 'border-moss/30 bg-moss-tint', ink: 'text-moss-dark', dot: 'bg-moss', say: 'Act now' },
  WAIT_FOR_NGS: { icon: Clock3, wrap: 'border-ochre/30 bg-ochre-tint', ink: 'text-ochre', dot: 'bg-ochre', say: 'Wait for NGS' },
  TUMOUR_BOARD: { icon: Users, wrap: 'border-slate/25 bg-slate-tint', ink: 'text-slate', dot: 'bg-slate', say: 'Take to tumour board' },
};

export function Recommendation({ result, action }) {
  const rec = result.recommendation;
  const s = REC[rec.code];
  const chance = result.ngs_change_chance;
  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={clsx('flex flex-wrap items-center gap-x-5 gap-y-3 rounded border px-4 py-3.5 sm:px-5', s.wrap)}
      aria-label="Recommendation"
    >
      <span className={clsx('flex h-11 w-11 shrink-0 items-center justify-center rounded-icon bg-card/70', s.ink)}>
        <s.icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-[1_1_260px]">
        <p className={clsx('font-serif text-xl font-semibold', s.ink)}>{s.say}</p>
        <p className="text-md text-ink-2">{rec.reason}</p>
      </div>
      {chance != null && (
        <div className="shrink-0">
          <ChanceDots chance={chance} tone={s.dot} />
          <p className="mt-1 text-sm text-ink-muted">
            Chance NGS changes the answer: <b className="text-ink-2">{inWords(chance)}</b>
          </p>
        </div>
      )}
      {action}
    </motion.section>
  );
}

/* ---------- result card body ---------- */
export function TopSites({ result }) {
  const inSet = new Set(result.prediction_set.sites);
  return (
    <ol className="space-y-3.5">
      {result.top3.map((s, i) => (
        <li key={s.site}>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <span className="flex items-center gap-2">
              <span className="font-mono text-sm text-ink-faint">{i + 1}</span>
              <span className={clsx('font-semibold', i === 0 ? 'text-lg' : 'text-base')}>{s.site}</span>
              {inSet.has(s.site) && <Tag tone="teal">plausible</Tag>}
            </span>
            <span className={clsx('num font-mono', i === 0 ? 'text-xl font-semibold text-teal-dark' : 'text-base text-ink-2')}>{pct(s.probability)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-sunk" aria-hidden="true">
            <motion.div
              className={clsx('h-full rounded-full', i === 0 ? 'bg-teal' : 'bg-slate/60')}
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(2, s.probability * 100)}%` }}
              transition={{ duration: 0.9, delay: 0.1 + i * 0.12, ease: [0.2, 0.7, 0.2, 1] }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PlausibleSet({ result, sites }) {
  const set = result.prediction_set;
  const inSet = new Set(set.sites);
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink-muted">
        Plausible sites ({Math.round(set.target_coverage * 100)}% coverage target)
        <span className="group relative inline-flex">
          <Info className="h-3.5 w-3.5 cursor-help text-ink-faint" tabIndex={0} aria-describedby="cov-tip" />
          <span id="cov-tip" role="tooltip" className="pointer-events-none invisible absolute bottom-full right-[-8px] z-30 mb-2 w-64 max-w-[calc(100vw-48px)] rounded bg-charcoal px-3 py-2 text-sm font-normal text-charcoal-text opacity-0 shadow-lift transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
            Across past cases, the true site was inside this list about 9 times in 10. That's an average, not a promise for this patient.
          </span>
        </span>
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {sites.map((s, i) => (
          <motion.li
            key={s}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + i * 0.03 }}
            className={clsx(
              'rounded-full border px-3 py-1 text-md',
              inSet.has(s) ? 'border-teal bg-teal font-semibold text-white' : 'border-line text-ink-faint line-through decoration-line-strong'
            )}
          >
            {s}
            <span className="sr-only">{inSet.has(s) ? ' (plausible)' : ' (ruled out at this level)'}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Stage 1 vs Stage 2 ---------- */
export function Compare({ s1, s2 }) {
  const c = s2.comparison;
  const before = Object.fromEntries(s1.probabilities.map((x) => [x.site, x.probability]));
  const rows = s2.probabilities;
  const moved = rows
    .map((r) => ({ ...r, from: before[r.site] }))
    .filter((r) => Math.abs(r.probability - r.from) >= 0.05)
    .sort((a, b) => Math.abs(b.probability - b.from) - Math.abs(a.probability - a.from))
    .slice(0, 2);

  const headline = c.top1_changed
    ? `NGS changed the leading site from ${c.stage1_top1} to ${c.stage2_top1}.`
    : `NGS kept ${c.stage2_top1} as the leading site.`;
  const setLine = c.set_shrank
    ? `The plausible list narrowed from ${c.set_before.length} to ${c.set_after.length} (${listWords(c.set_after)}).`
    : c.set_after.length > c.set_before.length
      ? `The plausible list widened to ${c.set_after.length} sites, so NGS added doubt rather than removing it.`
      : `The plausible list stayed at ${c.set_after.length} (${listWords(c.set_after)}).`;

  return (
    <div>
      <p className="font-serif text-lg font-semibold leading-snug">{headline}</p>
      <p className="mt-1 text-md text-ink-2">{setLine}</p>
      {moved.length > 0 && (
        <p className="mt-1 text-md text-ink-muted">
          Biggest moves: {moved.map((m) => `${m.site} ${pct(m.from)} → ${pct(m.probability)}`).join('; ')}.
        </p>
      )}
      <div className="mt-4 flex items-center gap-4 text-sm text-ink-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-slate bg-card" /> Day 0</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-teal" /> With NGS</span>
      </div>
      <table className="mt-2 w-full text-md">
        <caption className="sr-only">Probability of each site before and after NGS</caption>
        <thead className="sr-only">
          <tr><th>Site</th><th>Day 0</th><th>With NGS</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const a = before[r.site];
            const b = r.probability;
            const lo = Math.min(a, b) * 100;
            const hi = Math.max(a, b) * 100;
            const plausible = c.set_after.includes(r.site);
            return (
              <tr key={r.site} className="h-8">
                <th scope="row" className={clsx('w-[132px] pr-3 text-left font-medium', plausible ? 'text-ink' : 'text-ink-muted')}>{r.site}</th>
                <td className="relative">
                  <span className="sr-only">{pct(a)}</span>
                  <div className="relative h-2" aria-hidden="true">
                    <div className="absolute inset-y-[3px] left-0 right-0 rounded-full bg-sunk" />
                    <motion.div
                      className={clsx('absolute inset-y-[3px] rounded-full', b >= a ? 'bg-teal/35' : 'bg-brick/25')}
                      initial={{ left: `${a * 100}%`, width: 0 }}
                      animate={{ left: `${lo}%`, width: `${hi - lo}%` }}
                      transition={{ duration: 0.8, delay: 0.2 + i * 0.05 }}
                    />
                    <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate bg-card" style={{ left: `${a * 100}%` }} />
                    <motion.span
                      className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal"
                      initial={{ left: `${a * 100}%` }}
                      animate={{ left: `${b * 100}%` }}
                      transition={{ duration: 0.8, delay: 0.2 + i * 0.05, ease: [0.2, 0.7, 0.2, 1] }}
                    />
                  </div>
                </td>
                <td className="w-[92px] pl-3 text-right font-mono text-sm">
                  <span className="text-ink-faint">{pct(a)}</span> <span className="text-ink-faint">→</span>{' '}
                  <span className={clsx(plausible ? 'font-semibold text-teal-dark' : 'text-ink-2')}>{pct(b)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- fixed footer ---------- */
export function Disclaimer() {
  return (
    <p className="flex items-start gap-2 rounded border border-line bg-sunk px-4 py-3 text-sm text-ink-muted" role="note">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
      <span>
        <b className="text-ink-2">Decision support only, not a diagnosis.</b> The 90% coverage is an average over past cases and may be lower at a
        new hospital. Confirm with pathology, imaging and the treating team.
      </span>
    </p>
  );
}

export function DemoBanner({ model }) {
  if (!model?.demo) return null;
  return (
    <p className="flex items-start gap-2 rounded border border-gold/30 bg-gold-tint px-4 py-2.5 text-md text-gold" role="note">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        <b>Demo model.</b> Built from synthetic cases so the screens can be tried out. It is not the trained Colab pipeline. Don't use it for a real patient.
      </span>
    </p>
  );
}

import clsx from 'clsx';
import { AlertCircle, ListChecks, RotateCcw } from 'lucide-react';
import { useId, useState } from 'react';
import { Button, Field } from '../../components/ui';

/* ---------- small controls ---------- */
export function Segmented({ value, onChange, options, label, disabled }) {
  return (
    <div role="radiogroup" aria-label={label} className={clsx('inline-flex rounded border border-line-strong bg-card p-0.5', disabled && 'opacity-45')}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.aria || o.label}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={clsx('min-h-[32px] min-w-[34px] rounded-[4px] px-2 text-sm font-semibold transition-colors', on ? o.tone || 'bg-teal text-white' : 'text-ink-muted hover:bg-sunk')}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function ServerErrors({ error }) {
  if (!error) return null;
  const list = Object.entries(error.errors || {});
  return (
    <div role="alert" className="rounded border border-brick/30 bg-brick-tint px-4 py-3 text-md text-brick">
      <p className="flex items-center gap-2 font-semibold"><AlertCircle className="h-4 w-4" /> {error.message}</p>
      {list.length > 0 && (
        <ul className="mt-1 list-disc pl-6">
          {list.map(([k, v]) => <li key={k}>{v}</li>)}
        </ul>
      )}
    </div>
  );
}

const IHC_OPTIONS = [
  { value: 'POS', label: '+', aria: 'Positive', tone: 'bg-teal text-white' },
  { value: 'NEG', label: '−', aria: 'Negative', tone: 'bg-slate text-white' },
  { value: 'NOT_TESTED', label: 'not done', aria: 'Not done', tone: 'bg-sunk text-ink-2' },
];

/** Pick-many chips for a fixed panel list (genes, CNVs, fusions, signatures). */
function Chips({ label, options, value, onChange, hint }) {
  const on = new Set(value);
  return (
    <fieldset>
      <legend className="label flex w-full items-center justify-between">
        <span>{label}</span>
        <span className="font-mono text-sm font-normal text-ink-muted">{value.length} picked</span>
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={on.has(o)}
            onClick={() => onChange(on.has(o) ? value.filter((x) => x !== o) : [...value, o])}
            className={clsx('rounded-full border px-2.5 py-1 font-mono text-sm transition-colors', on.has(o) ? 'border-teal bg-teal text-white' : 'border-line-strong bg-card text-ink-2 hover:border-teal')}
          >
            {o}
          </button>
        ))}
      </div>
      {hint && <p className="mt-1 text-sm text-ink-muted">{hint}</p>}
    </fieldset>
  );
}

/**
 * Edits the backend's CupInputs. Age, sex and sources stay server-owned.
 * mode "day0" shows reports and IHC first; "ngs" opens on the NGS part.
 */
export function InputsForm({ panel, initial, onSubmit, pending, error, formId, mode = 'day0' }) {
  const uid = useId();
  const [path, setPath] = useState(initial?.pathologyText || '');
  const [img, setImg] = useState(initial?.imagingText || '');
  const [ihc, setIhc] = useState(() => Object.fromEntries((initial?.ihc || []).map((i) => [i.marker, i.status])));
  const [genes, setGenes] = useState(initial?.genes || []);
  const [cnvs, setCnvs] = useState(initial?.cnvs || []);
  const [fusions, setFusions] = useState(initial?.fusions || []);
  const [signatures, setSignatures] = useState(initial?.signatures || []);
  const [tmb, setTmb] = useState(initial?.tmb ?? '');
  const [msi, setMsi] = useState(initial?.msi ?? null);
  const [reason, setReason] = useState('');
  const [geneFilter, setGeneFilter] = useState('');
  const done = Object.values(ihc).filter((v) => v && v !== 'NOT_TESTED').length;

  const submit = (e) => {
    e.preventDefault();
    onSubmit(
      {
        ...initial,
        pathologyText: path.trim() || null,
        imagingText: img.trim() || null,
        ihc: Object.entries(ihc)
          .filter(([, v]) => v)
          .map(([marker, status]) => ({ marker, status, source: (initial?.ihc || []).find((i) => i.marker === marker && i.status === status)?.source || null })),
        genes,
        cnvs,
        fusions,
        signatures,
        tmb: tmb === '' ? null : Number(tmb),
        msi,
      },
      reason.trim() || null
    );
  };

  const ngsPart = (
    <div className="space-y-5 rounded border border-line p-4">
      <p className="text-md text-ink-muted">
        Pick only what the report says is <b>altered</b>. Leave TMB and MSI empty if the lab didn't report them; empty means "not known", never
        "normal".
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field id={`${uid}-tmb`} label="TMB (mut/Mb)">
          <input id={`${uid}-tmb`} type="number" min="0" max="500" step="0.1" className="input" value={tmb} onChange={(e) => setTmb(e.target.value)} placeholder="e.g. 4.2" />
        </Field>
        <Field id={`${uid}-msi`} label="MSI">
          <Segmented
            label="MSI"
            value={msi}
            onChange={setMsi}
            options={[
              { value: 'MSS', label: 'MSS' },
              { value: 'MSI_H', label: 'MSI-H', tone: 'bg-ochre text-white' },
              { value: null, label: 'not given', tone: 'bg-sunk text-ink-2' },
            ]}
          />
        </Field>
      </div>
      <div>
        <input className="input mb-2" placeholder="Filter genes" aria-label="Filter genes" value={geneFilter} onChange={(e) => setGeneFilter(e.target.value)} />
        <Chips label="Altered genes" options={panel.genes.filter((g) => g.toLowerCase().includes(geneFilter.toLowerCase()))} value={genes} onChange={setGenes} />
      </div>
      <Chips label="Copy-number changes" options={panel.cnvs} value={cnvs} onChange={setCnvs} />
      <Chips label="Fusions" options={panel.fusions} value={fusions} onChange={setFusions} />
      <Chips label="Mutational signatures" options={panel.signatures} value={signatures} onChange={setSignatures} />
      {(genes.length > 0 || cnvs.length > 0 || fusions.length > 0) && (
        <button type="button" className="link inline-flex items-center gap-1 text-sm" onClick={() => (setGenes([]), setCnvs([]), setFusions([]))}>
          <RotateCcw className="h-3.5 w-3.5" /> Clear all NGS findings
        </button>
      )}
    </div>
  );

  return (
    <form id={formId} onSubmit={submit} className="space-y-5 p-5">
      {mode === 'ngs' ? (
        <>
          <p className="flex items-center gap-2 font-semibold"><ListChecks className="h-4 w-4 text-teal" /> NGS report</p>
          {ngsPart}
        </>
      ) : (
        <>
          <p className="text-md text-ink-muted">
            These came from the record. Fix anything the extraction got wrong. Words that name a site are hidden from the model, so a report can't
            hand it the answer.
          </p>
          <Field id={`${uid}-p`} label="Pathology report">
            <textarea id={`${uid}-p`} className="input min-h-[96px] resize-y" value={path} onChange={(e) => setPath(e.target.value)} />
          </Field>
          <Field id={`${uid}-i`} label="PET-CT / imaging" hint={!img.trim() ? 'Leave empty if not done yet' : undefined}>
            <textarea id={`${uid}-i`} className="input min-h-[72px] resize-y" value={img} onChange={(e) => setImg(e.target.value)} />
          </Field>
          <fieldset>
            <legend className="label flex w-full items-center justify-between">
              <span>IHC panel</span>
              <span className="font-mono text-sm font-normal text-ink-muted">{done}/{panel.ihcMarkers.length} done</span>
            </legend>
            <ul className="divide-y divide-line rounded border border-line">
              {panel.ihcMarkers.map((m) => (
                <li key={m} className="flex items-center justify-between gap-3 px-3 py-1.5">
                  <span className={clsx('font-mono text-md', ihc[m] && ihc[m] !== 'NOT_TESTED' ? 'font-semibold text-ink' : 'text-ink-muted')}>{m}</span>
                  <Segmented label={m} value={ihc[m] ?? 'NOT_TESTED'} onChange={(v) => setIhc((s) => ({ ...s, [m]: v }))} options={IHC_OPTIONS} />
                </li>
              ))}
            </ul>
          </fieldset>
          <details className="group">
            <summary className="cursor-pointer text-md font-semibold text-teal">NGS results {genes.length + cnvs.length + fusions.length ? `(${genes.length + cnvs.length + fusions.length} findings)` : ''}</summary>
            <div className="mt-3">{ngsPart}</div>
          </details>
        </>
      )}
      <Field id={`${uid}-r`} label="Why the change" hint="Kept in the input history next to your name.">
        <input id={`${uid}-r`} className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. CK20 re-read as negative on review" />
      </Field>
      <ServerErrors error={error} />
      <Button type="submit" loading={pending} className="w-full" size="lg">Save inputs</Button>
    </form>
  );
}

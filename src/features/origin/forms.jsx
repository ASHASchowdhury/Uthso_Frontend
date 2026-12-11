import clsx from 'clsx';
import { AlertCircle, ListChecks, RotateCcw } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Button, Field } from '../../components/ui';
import { markerLabel } from './parts';

/* ---------- small controls ---------- */
function Segmented({ value, onChange, options, label, disabled }) {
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

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx('relative h-6 w-10 shrink-0 rounded-full transition-colors', checked ? 'bg-teal' : 'bg-line-strong')}
    >
      <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
    </button>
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

/* ---------- Day 0 form ---------- */
const IHC_OPTIONS = [
  { value: 'positive', label: '+', aria: 'Positive', tone: 'bg-teal text-white' },
  { value: 'negative', label: '−', aria: 'Negative', tone: 'bg-slate text-white' },
  { value: 'equivocal', label: '±', aria: 'Equivocal', tone: 'bg-gold text-white' },
  { value: null, label: 'not done', aria: 'Not done', tone: 'bg-sunk text-ink-2' },
];

export function Stage1Form({ model, initial, onSubmit, pending, error, formId }) {
  const uid = useId();
  const [text, setText] = useState({
    clinical_notes: initial?.clinical_notes || '',
    pathology_report: initial?.pathology_report || '',
    pet_ct_report: initial?.pet_ct_report || '',
  });
  const [ihc, setIhc] = useState(() => ({ ...(initial?.ihc || {}) }));
  const done = Object.values(ihc).filter(Boolean).length;
  const fields = [
    ['clinical_notes', 'Clinical notes', 'Age, symptoms, smoking, tumour markers (CEA, CA-125, CA19-9, PSA)…'],
    ['pathology_report', 'Pathology report', 'Histology, differentiation, special features (mucinous, clear cell, pigment)…'],
    ['pet_ct_report', 'PET-CT report', 'Where the disease is: nodes, liver, bone, peritoneum…'],
  ];

  const submit = (e) => {
    e.preventDefault();
    const body = { ihc: Object.fromEntries(Object.entries(ihc).filter(([, v]) => v)) };
    for (const [k] of fields) if (text[k].trim()) body[k] = text[k].trim();
    onSubmit(body);
  };

  return (
    <form id={formId} onSubmit={submit} className="space-y-5 p-5">
      <p className="text-md text-ink-muted">
        Fill in what you have today. Missing pieces are fine; the result says which ones it didn't see. Words that name a site (like "renal" or "lung")
        are hidden from the model so a report can't hand it the answer.
      </p>
      {fields.map(([k, label, ph]) => (
        <Field key={k} id={`${uid}-${k}`} label={label} hint={!text[k].trim() ? 'Leave empty if not available yet' : undefined}>
          <textarea
            id={`${uid}-${k}`}
            className="input min-h-[84px] resize-y"
            placeholder={ph}
            value={text[k]}
            onChange={(e) => setText((t) => ({ ...t, [k]: e.target.value }))}
          />
        </Field>
      ))}
      <fieldset>
        <legend className="label flex w-full items-center justify-between">
          <span>IHC panel</span>
          <span className="font-mono text-sm font-normal text-ink-muted">{done}/{model.ihc_markers.length} done</span>
        </legend>
        <ul className="divide-y divide-line rounded border border-line">
          {model.ihc_markers.map((m) => (
            <li key={m} className="flex items-center justify-between gap-3 px-3 py-1.5">
              <span className={clsx('font-mono text-md', ihc[m] ? 'font-semibold text-ink' : 'text-ink-muted')}>{markerLabel(m)}</span>
              <Segmented label={markerLabel(m)} value={ihc[m] ?? null} onChange={(v) => setIhc((s) => ({ ...s, [m]: v }))} options={IHC_OPTIONS} />
            </li>
          ))}
        </ul>
        {model.ihc_markers.includes('SMAD4') && <p className="mt-1 text-sm text-ink-muted">SMAD4: “−” means loss of staining.</p>}
      </fieldset>
      <ServerErrors error={error} />
      <Button type="submit" loading={pending} className="w-full" size="lg">Get Day-0 result</Button>
    </form>
  );
}

/* ---------- NGS form ---------- */
export function NgsForm({ model, initial, onSubmit, pending, error, formId }) {
  const uid = useId();
  const [genes, setGenes] = useState(() => {
    const g = {};
    for (const name of model.genes) g[name] = initial?.genes?.[name] || { tested: false, status: null };
    return g;
  });
  const [tmb, setTmb] = useState(initial?.tmb ?? '');
  const [msi, setMsi] = useState(initial?.msi ?? null);
  const [panel, setPanel] = useState(initial?.panel_size_mb ?? '');
  const [filter, setFilter] = useState('');
  const tested = Object.values(genes).filter((g) => g.tested).length;
  const altered = Object.entries(genes).filter(([, g]) => g.tested && g.status === 'altered').map(([n]) => n);
  const shown = useMemo(() => model.genes.filter((n) => n.toLowerCase().includes(filter.trim().toLowerCase())), [model.genes, filter]);

  const set = (name, patch) => setGenes((s) => ({ ...s, [name]: { ...s[name], ...patch } }));
  const toggle = (name, on) => set(name, on ? { tested: true, status: genes[name].status || 'not_altered' } : { tested: false, status: null });
  const allTested = () => setGenes((s) => Object.fromEntries(Object.entries(s).map(([n, g]) => [n, { tested: true, status: g.status || 'not_altered' }])));
  const clear = () => setGenes((s) => Object.fromEntries(Object.keys(s).map((n) => [n, { tested: false, status: null }])));

  const submit = (e) => {
    e.preventDefault();
    const body = {
      genes: Object.fromEntries(Object.entries(genes).map(([n, g]) => [n, g.tested ? g : { tested: false }])),
      panel_size_mb: panel === '' ? null : Number(panel),
      tmb: tmb === '' ? null : Number(tmb),
      msi,
    };
    onSubmit(body);
  };

  return (
    <form id={formId} onSubmit={submit} className="space-y-5 p-5">
      <p className="text-md text-ink-muted">
        Switch on each gene your lab's panel actually covered. A gene that wasn't on the panel is sent as <i>unknown</i>, never as “not altered”, so a small
        panel doesn't pretend to rule things out.
      </p>
      <div className="grid grid-cols-3 gap-3">
        <Field id={`${uid}-tmb`} label="TMB" hint="mut/Mb">
          <input id={`${uid}-tmb`} type="number" step="0.1" min="0" className="input" value={tmb} onChange={(e) => setTmb(e.target.value)} />
        </Field>
        <Field id={`${uid}-panel`} label="Panel size" hint="Mb">
          <input id={`${uid}-panel`} type="number" step="0.1" min="0" className="input" value={panel} onChange={(e) => setPanel(e.target.value)} />
        </Field>
        <div>
          <span className="label" id={`${uid}-msi`}>MSI</span>
          <Segmented
            label="MSI status"
            value={msi}
            onChange={setMsi}
            options={[
              { value: 'MSI-H', label: 'MSI-H', tone: 'bg-ochre text-white' },
              { value: 'MSS', label: 'MSS', tone: 'bg-slate text-white' },
              { value: null, label: '?', aria: 'Not reported', tone: 'bg-sunk text-ink-2' },
            ]}
          />
        </div>
      </div>

      <fieldset>
        <legend className="label flex w-full flex-wrap items-center justify-between gap-2">
          <span>Genes <span className="font-mono text-sm font-normal text-ink-muted">· {tested}/{model.genes.length} on panel{altered.length ? ` · ${altered.length} altered` : ''}</span></span>
          <span className="flex gap-1">
            <Button type="button" size="sm" variant="text" icon={ListChecks} onClick={allTested}>All on panel</Button>
            <Button type="button" size="sm" variant="quiet" icon={RotateCcw} onClick={clear}>Clear</Button>
          </span>
        </legend>
        <input className="input mb-2" placeholder="Filter genes" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter genes" />
        <ul className="max-h-[42vh] divide-y divide-line overflow-y-auto rounded border border-line">
          {shown.map((n) => {
            const g = genes[n];
            return (
              <li key={n} className={clsx('flex items-center gap-3 px-3 py-1.5', g.tested && g.status === 'altered' && 'bg-ochre-tint/50')}>
                <Switch checked={g.tested} onChange={(on) => toggle(n, on)} label={`${n} on panel`} />
                <span className={clsx('flex-1 font-mono text-md', g.tested ? 'font-semibold' : 'text-ink-faint')}>{n}</span>
                {g.tested ? (
                  <Segmented
                    label={`${n} result`}
                    value={g.status}
                    onChange={(v) => set(n, { status: v })}
                    options={[
                      { value: 'altered', label: 'Altered', tone: 'bg-ochre text-white' },
                      { value: 'not_altered', label: 'Wild-type', tone: 'bg-slate text-white' },
                    ]}
                  />
                ) : (
                  <span className="text-sm italic text-ink-faint">not on panel</span>
                )}
              </li>
            );
          })}
        </ul>
      </fieldset>
      <ServerErrors error={error} />
      <Button type="submit" loading={pending} className="w-full" size="lg">Update with NGS</Button>
    </form>
  );
}

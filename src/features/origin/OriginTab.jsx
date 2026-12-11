import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, CircleDot, Dna, FileSearch, Gavel, History, PenLine, PlayCircle, RotateCcw, ShieldCheck, Signature } from 'lucide-react';
import { useState } from 'react';
import { useCupCase, useCupConfirm, useCupExtract, useCupInputs, useCupRun, useCupSaveInputs, useReference } from '../../api/hooks';
import { SidePanel } from '../../components/Overlays';
import { Button, Card, EmptyState, ErrorState, SkeletonRows, Tag } from '../../components/ui';
import { fmtDate } from '../../lib/format';
import DecisionForm from './DecisionForm';
import { InputsForm, ServerErrors } from './forms';
import { Disclaimer, InputBadges, PlausibleSet, Recommendation, StageTrack, TopSites, listWords, pct } from './parts';

const SITES = ['LUNG', 'BREAST', 'COLORECTAL', 'PANCREATOBILIARY', 'OVARY', 'PROSTATE', 'KIDNEY', 'MELANOMA'];

/**
 * The backend gives the calibrated top 3 and the 90% site set. What to do next is read from those:
 * one plausible site → act now; several before NGS is in → wait for NGS; several after NGS → tumour board.
 */
function recommendationOf(pred, label, ngsIn) {
  const set = pred.siteSet.map(label);
  if (pred.referToBoard || !set.length)
    return { code: 'TUMOUR_BOARD', reason: pred.uncertaintyText || 'No small group of sites covers 90%. A team decision is safer than the model’s top pick.' };
  if (set.length === 1) return { code: 'ACT_NOW', reason: `Only ${set[0]} is plausible at the 90% coverage target.` };
  if (pred.stage === 1 && !ngsIn)
    return { code: 'WAIT_FOR_NGS', reason: `${set.length} sites still fit (${listWords(set)}). If treatment can safely wait, NGS may narrow the list.` };
  return { code: 'TUMOUR_BOARD', reason: `${set.length} sites are still plausible after ${pred.stage === 2 ? 'NGS' : 'all the tests'}: ${listWords(set)}.` };
}

/** Maps the backend PredictionView onto the result shape the cards draw. */
function asResult(pred, label, ngsIn) {
  return {
    stage: pred.stage,
    top3: pred.top3.map((t) => ({ site: t.label, probability: t.probability })),
    prediction_set: { sites: pred.siteSet.map(label), target_coverage: 0.9 },
    recommendation: recommendationOf(pred, label, ngsIn),
    ngs_change_chance: null,
  };
}

function presentOf(inputs) {
  const i = inputs || {};
  const tested = (i.ihc || []).filter((x) => x.status !== 'NOT_TESTED').length;
  const ngsCount = (i.genes?.length || 0) + (i.cnvs?.length || 0) + (i.fusions?.length || 0);
  const ngsIn = ngsCount > 0 || i.tmb != null || i.msi != null || !!i.ngsSource;
  return {
    pathology_report: !!i.pathologyText,
    pet_ct_report: !!i.imagingText,
    ihc: { tested, of: 17 },
    ngs: ngsIn ? { label: `NGS: ${ngsCount} finding${ngsCount === 1 ? '' : 's'}${i.tmb != null ? `, TMB ${i.tmb}` : ''}${i.msi ? `, ${i.msi === 'MSI_H' ? 'MSI-H' : 'MSS'}` : ''}` } : null,
  };
}

function Readiness({ r }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {['pathology', 'ihc', 'petct', 'ngs'].map((k) => (
        <div key={k} className={clsx('rounded border p-3', r[k]?.present ? 'border-moss/30 bg-moss-tint/50' : 'border-dashed border-line-strong')}>
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            {r[k]?.present ? <Check className="h-3.5 w-3.5 text-moss" /> : <CircleDot className="h-3.5 w-3.5 text-ink-faint" />}
            {r[k]?.label}
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">{r[k]?.detail}</p>
        </div>
      ))}
    </div>
  );
}

/** Day 0 vs with NGS, from the two runs' top 3 and site sets. */
function CompareRuns({ s1, s2, label }) {
  const a = s1.top3[0];
  const b = s2.top3[0];
  const before = s1.siteSet.map(label);
  const after = s2.siteSet.map(label);
  const p1 = Object.fromEntries(s1.top3.map((t) => [t.label, t.probability]));
  return (
    <div>
      <p className="font-serif text-lg font-semibold leading-snug">
        {a.site !== b.site ? `NGS changed the leading site from ${a.label} to ${b.label}.` : `NGS kept ${b.label} as the leading site.`}
      </p>
      <p className="mt-1 text-md text-ink-2">
        {after.length < before.length
          ? `The plausible list narrowed from ${before.length} to ${after.length} (${listWords(after)}).`
          : after.length > before.length
            ? `The plausible list widened to ${after.length} sites, so NGS added doubt rather than removing it.`
            : `The plausible list stayed at ${after.length} (${listWords(after)}).`}
      </p>
      <ul className="mt-3 space-y-2">
        {s2.top3.map((t, i) => (
          <li key={t.site} className="flex items-center gap-3">
            <span className="w-36 font-medium">{t.label}</span>
            <div className="relative h-2 flex-1 rounded-full bg-sunk" aria-hidden="true">
              {p1[t.label] != null && <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate bg-card" style={{ left: `${p1[t.label] * 100}%` }} />}
              <motion.span
                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal"
                initial={{ left: `${(p1[t.label] ?? 0) * 100}%` }}
                animate={{ left: `${t.probability * 100}%` }}
                transition={{ duration: 0.8, delay: 0.2 + i * 0.08 }}
              />
            </div>
            <span className="w-28 text-right font-mono text-sm">
              <span className="text-ink-faint">{p1[t.label] != null ? pct(p1[t.label]) : 'not top 3'}</span> → <b className="text-teal-dark">{pct(t.probability)}</b>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-4 text-sm text-ink-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-slate bg-card" /> Day 0</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-teal" /> With NGS</span>
      </div>
    </div>
  );
}

export default function OriginTab({ patient }) {
  const ref = useReference();
  const cq = useCupCase(patient.id);
  const c = cq.data;
  const hasCase = !!c?.caseId;
  const iq = useCupInputs(patient.id, hasCase);
  const extract = useCupExtract();
  const save = useCupSaveInputs();
  const confirm = useCupConfirm();
  const run = useCupRun();
  const [panel, setPanel] = useState(null); // 'day0' | 'ngs' | 'decide' | 'history'
  const [view, setView] = useState(null); // run id when looking at an older run

  const labels = Object.fromEntries((ref.data?.cancerSites || []).map((s) => [s.value, s.label]));
  const label = (k) => labels[k] || k.charAt(0) + k.slice(1).toLowerCase();
  const panelCfg = ref.data?.cupPanel;

  if (cq.isPending) return <Card><SkeletonRows rows={4} /></Card>;
  if (cq.isError) return <ErrorState error={cq.error} onRetry={cq.refetch} what="the origin work-up" />;

  const ci = iq.data;
  const inputs = ci?.inputs;
  const present = presentOf(inputs);
  const ngsIn = !!present.ngs;
  const latest = c.latest;
  const runs = [latest, ...(c.previousRuns || [])].filter((r, i, all) => r && all.findIndex((x) => x?.id === r.id) === i);
  const shown = runs.find((r) => r.id === view) || latest;
  const day0 = shown && runs.find((r) => r.stage === 1 && r.id !== shown.id && r.createdAt <= shown.createdAt);
  const result = shown && asResult(shown, label, ngsIn);
  const decided = c.activeDecision;
  const version = ci?.caseVersion ?? c.version;
  const busy = extract.isPending || confirm.isPending || run.isPending;
  const runError = run.error || confirm.error || extract.error;

  const doExtract = () => extract.mutate({ patientId: patient.id }, { onSuccess: () => setView(null) });
  const doRun = async (stage) => {
    let v = version;
    try {
      if (!ci?.confirmed) v = (await confirm.mutateAsync({ patientId: patient.id, version: v })).caseVersion;
    } catch {
      return;
    }
    run.mutate({ patientId: patient.id, version: v, stage }, { onSuccess: (p) => setView(p.id) });
  };
  const saveInputs = (next, reason) => save.mutate({ patientId: patient.id, inputs: next, reason, version }, { onSuccess: () => setPanel(null) });

  /* ---------- nothing started ---------- */
  if (!hasCase)
    return (
      <div className="space-y-5">
        <Card>
          <EmptyState
            icon={FileSearch}
            title="Where did this cancer start?"
            action={
              <Button icon={FileSearch} loading={extract.isPending} disabled={!c.readiness?.canRun} onClick={doExtract}>
                Pull inputs from the record
              </Button>
            }
          >
            Utsho reads the biopsy, IHC, PET-CT and NGS already in {patient.name.split(' ')[0]}'s record. You check them, then the model suggests the
            likely primary site. {c.readiness?.note}
          </EmptyState>
          {c.readiness && <Readiness r={c.readiness} />}
          <div className="mt-3"><ServerErrors error={extract.error} /></div>
        </Card>
        <Disclaimer />
      </div>
    );

  return (
    <div className="space-y-5">
      <Card bodyClass="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <StageTrack stage={shown?.stage === 2 || (ngsIn && !shown) ? 2 : 1} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={PenLine} onClick={() => setPanel('day0')} disabled={!inputs}>Check inputs</Button>
            <Button size="sm" variant="secondary" icon={Dna} onClick={() => setPanel('ngs')} disabled={!inputs}>{ngsIn ? 'Edit NGS' : 'NGS arrived'}</Button>
            <Button size="sm" variant="quiet" icon={RotateCcw} loading={extract.isPending} onClick={doExtract}>Re-read record</Button>
          </div>
        </div>
        <div className="mt-4"><InputBadges present={present} /></div>
        {(ci?.missing?.length > 0 || ci?.warnings?.length > 0 || c.outOfDate) && (
          <ul className="mt-3 space-y-1.5">
            {c.outOfDate && <li className="flex items-start gap-2 text-md text-gold"><AlertTriangle className="mt-0.5 h-4 w-4" /> The inputs changed after the last result. Run again before deciding.</li>}
            {(ci?.missing || []).map((m) => <li key={m} className="flex items-start gap-2 text-md text-ink-muted"><CircleDot className="mt-0.5 h-4 w-4" /> Missing: {m}</li>)}
            {(ci?.warnings || []).map((w) => <li key={w} className="flex items-start gap-2 text-md text-gold"><AlertTriangle className="mt-0.5 h-4 w-4" /> {w}</li>)}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {ci?.confirmed ? (
            <Tag tone="moss" icon={ShieldCheck}>Inputs checked by {ci.confirmedBy}</Tag>
          ) : (
            <Tag tone="gold">Not checked yet. Running confirms the inputs in your name.</Tag>
          )}
          <span className="flex-1" />
          {!decided && (
            <>
              <Button icon={PlayCircle} loading={run.isPending && run.variables?.stage === 1} disabled={busy || !inputs} onClick={() => doRun(1)} variant={ngsIn ? 'secondary' : 'primary'}>
                Day-0 result
              </Button>
              {ngsIn && (
                <Button icon={Dna} loading={run.isPending && run.variables?.stage === 2} disabled={busy} onClick={() => doRun(2)}>
                  Result with NGS
                </Button>
              )}
            </>
          )}
        </div>
        {runError && <div className="mt-3"><ServerErrors error={runError} /></div>}
      </Card>

      {decided && (
        <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-4 rounded border border-moss/30 bg-moss-tint px-5 py-4">
          <Signature className="h-6 w-6 text-moss-dark" />
          <div className="min-w-0 flex-1">
            <p className="font-serif text-xl font-semibold text-moss-dark">{decided.choice === 'BOARD' ? 'Sent to the tumour board' : `Primary: ${decided.siteLabel}`}</p>
            <p className="text-md text-ink-2">
              Signed by {decided.signedBy} on {fmtDate(decided.signedAt)}
              {decided.nextStep ? ` · Next: ${decided.nextStep}` : ''}
              {decided.reason ? ` · ${decided.reason}` : ''}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setPanel('decide')}>Change decision</Button>
          <Button variant="quiet" size="sm" icon={RotateCcw} onClick={doExtract} loading={extract.isPending}>Start a new work-up</Button>
        </motion.section>
      )}

      <AnimatePresence mode="wait">
        {shown ? (
          <motion.div key={shown.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
            {runs.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 text-md">
                <span className="text-ink-muted">Showing</span>
                {runs.slice(0, 4).map((r) => (
                  <button key={r.id} onClick={() => setView(r.id)} className={clsx('rounded-full border px-3 py-1', r.id === shown.id ? 'border-teal bg-teal text-white' : 'border-line-strong hover:border-teal')}>
                    {r.stage === 2 ? 'With NGS' : 'Day 0'} · {fmtDate(r.createdAt)}
                  </button>
                ))}
              </div>
            )}
            {!decided && (
              <Recommendation
                result={result}
                action={
                  <Button icon={result.recommendation.code === 'TUMOUR_BOARD' ? Gavel : Signature} onClick={() => setPanel('decide')} disabled={c.outOfDate}>
                    {result.recommendation.code === 'TUMOUR_BOARD' ? 'Send to board' : 'Decide'}
                  </Button>
                }
              />
            )}
            {shown.demo && (
              <p className="flex items-start gap-2 rounded border border-gold/30 bg-gold-tint px-4 py-2.5 text-md text-gold" role="note">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span><b>Demo model ({shown.modelVersion}).</b> Built from synthetic cases so the screens can be tried. Don't use it for a real patient.</span>
              </p>
            )}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card title={shown.stage === 2 ? 'Most likely origin, with NGS' : 'Most likely origin, Day 0'}>
                <TopSites result={result} />
                <div className="mt-5 border-t border-line pt-4">
                  <PlausibleSet result={result} sites={SITES.map(label)} />
                </div>
                {shown.removedSites?.length > 0 && <p className="mt-3 text-sm text-ink-muted">Left out: {shown.removedSites.join('; ')}.</p>}
              </Card>
              <Card title={day0 && shown.stage === 2 ? 'What NGS changed' : 'How it was worked out'}>
                {day0 && shown.stage === 2 ? (
                  <CompareRuns s1={day0} s2={shown} label={label} />
                ) : (
                  <div className="space-y-3 text-md">
                    <p className="text-ink-2">{shown.uncertaintyText}</p>
                    {[shown.model1, shown.model2].filter((m) => m?.ran && m.siteLabel).map((m) => (
                      <p key={m.name} className="text-ink-muted"><b className="text-ink-2">{m.name}</b> read {m.reads.toLowerCase()} and leaned to {m.siteLabel} ({pct(m.probability)}).</p>
                    ))}
                    {!ngsIn && <p className="rounded bg-sunk px-3 py-2 text-ink-muted">When NGS comes back, press <b>NGS arrived</b>, then <b>Result with NGS</b>. The Day-0 result is updated with the gene findings, not thrown away.</p>}
                  </div>
                )}
                <p className="mt-4 font-mono text-xs text-ink-faint">
                  {shown.modelVersion} · inputs v{shown.inputVersion} · run by {shown.runBy}{shown.latencyMs != null ? ` · ${shown.latencyMs} ms` : ''}
                </p>
              </Card>
            </div>
          </motion.div>
        ) : (
          <Card key="none">
            <EmptyState icon={PlayCircle} title="No result yet">
              Check the inputs above, then press <b>Day-0 result</b>.
            </EmptyState>
          </Card>
        )}
      </AnimatePresence>

      {ci?.history?.length > 1 && (
        <button className="link inline-flex items-center gap-1 text-sm" onClick={() => setPanel('history')}>
          <History className="h-3.5 w-3.5" /> Input history ({ci.history.length} versions)
        </button>
      )}
      <Disclaimer />

      <SidePanel open={panel === 'day0' || panel === 'ngs'} onClose={() => setPanel(null)} width={560} title={panel === 'ngs' ? 'NGS results' : 'Check the inputs'}>
        {inputs && panelCfg && (panel === 'day0' || panel === 'ngs') && (
          <InputsForm key={`${panel}-${ci.inputVersion}`} mode={panel} panel={panelCfg} initial={inputs} onSubmit={saveInputs} pending={save.isPending} error={save.error} />
        )}
      </SidePanel>
      <SidePanel open={panel === 'decide'} onClose={() => setPanel(null)} width={500} title="Sign the decision">
        {panel === 'decide' && (
          <DecisionForm patient={patient} prediction={shown} recommendation={result?.recommendation.code} version={c.version} replacing={!!decided} sites={ref.data?.cancerSites || []} onDone={() => setPanel(null)} />
        )}
      </SidePanel>
      <SidePanel open={panel === 'history'} onClose={() => setPanel(null)} title="Input history">
        <ol className="space-y-3 p-5">
          {(ci?.history || []).map((h) => (
            <li key={h.versionNo} className="rounded border border-line p-3">
              <p className="font-semibold">v{h.versionNo} · {h.origin.toLowerCase()} · {fmtDate(h.createdAt)}</p>
              <p className="text-sm text-ink-muted">{h.createdBy}{h.reason ? ` · ${h.reason}` : ''}</p>
              <ul className="mt-1 list-disc pl-5 text-md text-ink-2">{h.changes.map((x) => <li key={x}>{x}</li>)}</ul>
            </li>
          ))}
        </ol>
      </SidePanel>
    </div>
  );
}

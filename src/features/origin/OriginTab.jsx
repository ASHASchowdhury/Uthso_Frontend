import clsx from 'clsx';
import { AlertTriangle, Compass, Dna, RefreshCw, Users } from 'lucide-react';
import { useState } from 'react';
import { usePatientBoard, useCupCases, useCupModel, useStage1, useStage2 } from '../../api/hooks';
import { SidePanel } from '../../components/Overlays';
import { Button, Card, EmptyState, ErrorState, Skeleton, Tag } from '../../components/ui';
import { fmtDate } from '../../lib/format';
import ReferForm from '../board/ReferForm';
import { NgsForm, Stage1Form } from './forms';
import { Compare, DemoBanner, Disclaimer, InputBadges, PlausibleSet, Recommendation, StageTrack, TopSites } from './parts';

export default function OriginTab({ patient }) {
  const model = useCupModel();
  const cases = useCupCases(patient.id);
  const boardQ = usePatientBoard(patient.id);
  const s1 = useStage1();
  const s2 = useStage2();
  const [panel, setPanel] = useState(null); // 'stage1' | 'ngs' | 'board'
  const [view, setView] = useState(null); // 1 | 2 — which stage to show when both exist

  if (model.isPending || cases.isPending)
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  const err = model.error || cases.error;
  if (err)
    return (
      <div className="space-y-4">
        <ErrorState error={err} onRetry={() => { model.refetch(); cases.refetch(); }} what="the origin model" />
        <Disclaimer />
      </div>
    );

  const m = model.data;
  const latest = cases.data[0];
  const close = () => { setPanel(null); s1.reset(); s2.reset(); };
  const onBoard = (boardQ.data || []).find((b) => b.status === 'QUEUED');

  const panels = (
    <>
      <SidePanel open={panel === 'stage1'} onClose={close} width={520} title={latest ? 'New Day-0 assessment' : 'Day-0 assessment'}>
        <Stage1Form
          model={m}
          initial={latest?.stage1_input}
          pending={s1.isPending}
          error={s1.error}
          onSubmit={(body) => s1.mutate({ ...body, patient_id: String(patient.id) }, { onSuccess: () => { close(); setView(null); } })}
        />
      </SidePanel>
      <SidePanel open={panel === 'ngs'} onClose={close} width={520} title="Add the NGS report">
        {latest && (
          <NgsForm
            model={m}
            initial={latest.stage2_input?.ngs}
            pending={s2.isPending}
            error={s2.error}
            onSubmit={(ngs) => s2.mutate({ case_id: latest.case_id, ngs }, { onSuccess: () => { close(); setView(2); } })}
          />
        )}
      </SidePanel>
      <SidePanel open={panel === 'board'} onClose={close} width={480} title="Take to tumour board">
        <ReferForm patient={patient} cupCaseId={latest?.case_id} result={latest?.stage2 || latest?.stage1} onDone={close} />
      </SidePanel>
    </>
  );

  if (!latest)
    return (
      <div className="space-y-4">
        <DemoBanner model={m} />
        <Card>
          <EmptyState
            icon={Compass}
            title="Where did this cancer start?"
            action={<Button icon={Compass} onClick={() => setPanel('stage1')}>Start Day-0 assessment</Button>}
          >
            Give Utsho today's notes, pathology, IHC and PET-CT. You get the likely primary sites, how sure the model is, and whether waiting for NGS is worth it.
          </EmptyState>
        </Card>
        <Disclaimer />
        {panels}
      </div>
    );

  const stage = latest.stage;
  const shown = view ?? stage;
  const result = shown === 2 && latest.stage2 ? latest.stage2 : latest.stage1;
  const warnings = result.warnings || [];
  const boardAction =
    result.recommendation.code === 'TUMOUR_BOARD' &&
    (onBoard ? (
      <Tag tone="slate" icon={Users}>On the {fmtDate(onBoard.meetingDate)} board</Tag>
    ) : (
      <Button variant="secondary" size="sm" icon={Users} onClick={() => setPanel('board')}>Send to board</Button>
    ));

  return (
    <div className="space-y-4">
      <DemoBanner model={m} />

      <Card bodyClass="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-[1_1_260px]"><StageTrack stage={stage} /></div>
          <div className="flex flex-wrap gap-2">
            {stage === 1 && <Button icon={Dna} onClick={() => setPanel('ngs')}>NGS arrived</Button>}
            {stage === 2 && <Button variant="secondary" icon={Dna} onClick={() => setPanel('ngs')}>Edit NGS</Button>}
            <Button variant="quiet" icon={RefreshCw} onClick={() => setPanel('stage1')}>New assessment</Button>
          </div>
        </div>
        <div className="mt-4 border-t border-line pt-3">
          <InputBadges present={result.inputs_present} />
        </div>
      </Card>

      {stage === 2 && (
        <div role="tablist" aria-label="Which result" className="inline-flex rounded border border-line-strong bg-card p-0.5">
          {[[1, 'Day 0'], [2, 'With NGS']].map(([v, label]) => (
            <button
              key={v}
              role="tab"
              aria-selected={shown === v}
              onClick={() => setView(v)}
              className={clsx('min-h-[36px] rounded-[4px] px-3 text-md font-semibold', shown === v ? 'bg-teal text-white' : 'text-ink-muted hover:bg-sunk')}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <Recommendation key={`rec-${shown}`} result={result} action={boardAction} />

      {warnings.length > 0 && (
        <ul className="space-y-1.5">
          {warnings.map((w) => (
            <li key={w} className="flex items-start gap-2 rounded bg-gold-tint px-3 py-2 text-md text-gold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {w}
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card
          key={`res-${shown}`}
          title={shown === 2 ? 'Most likely sites, with NGS' : 'Most likely sites, Day 0'}
          actions={<span className="font-mono text-xs text-ink-faint">{fmtDate(shown === 2 ? latest.updated_at : latest.created_at)}</span>}
        >
          <TopSites result={result} />
          <div className="mt-5 border-t border-line pt-4">
            <PlausibleSet result={result} sites={m.sites} />
          </div>
          <p className="mt-4 text-sm text-ink-faint">Confidence is calibrated separately for each stage, so 70% means right about 7 times in 10 on past cases.</p>
        </Card>

        {latest.stage2 ? (
          <Card title="What NGS changed">
            <Compare s1={latest.stage1} s2={latest.stage2} />
          </Card>
        ) : (
          <Card title="When NGS comes back">
            <div className="space-y-3 text-md text-ink-2">
              <p>
                Add the report here and Utsho updates today's result rather than starting over. Day-0 evidence stays in; the genes only move it.
              </p>
              <p className="text-ink-muted">
                Only switch on genes your panel covered. Untested genes are treated as unknown, so a small panel can't pretend to rule a site out.
              </p>
              <Button icon={Dna} onClick={() => setPanel('ngs')}>Add NGS report</Button>
            </div>
          </Card>
        )}
      </div>

      {cases.data.length > 1 && (
        <p className="text-sm text-ink-muted">
          {cases.data.length - 1} earlier assessment{cases.data.length > 2 ? 's' : ''} kept in the log. Showing the latest.
        </p>
      )}
      <Disclaimer />
      <p className="font-mono text-xs text-ink-faint">Model {m.tag} · case {latest.case_id}</p>
      {panels}
    </div>
  );
}

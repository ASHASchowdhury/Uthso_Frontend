import { Sparkles } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePatient, usePatientAppointments } from '../../api/hooks';
import PatientSearch from '../../components/PatientSearch';
import { Page, Pulse } from '../../components/motion';
import { Avatar, Button, Card, ErrorState, PageHeader, SkeletonRows } from '../../components/ui';
import AskPanel from './AskPanel';

export default function AskPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const pq = usePatient(patientId);
  const vq = usePatientAppointments(patientId);

  if (!patientId)
    return (
      <Page>
        <div className="mx-auto max-w-xl pt-10 text-center">
          <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-icon bg-teal-tint text-teal">
            <Sparkles className="h-7 w-7" />
          </span>
          <h1>Ask Utsho</h1>
          <p className="mx-auto mt-2 max-w-md text-ink-muted">Pick a patient. Tap a question and get a one-line answer from their record, with where it came from.</p>
          <Pulse className="mx-auto my-6 text-teal" width={300} />
          <PatientSearch autoFocus onPick={(p) => navigate(`/ask/${p.id}`)} className="text-left" />
        </div>
      </Page>
    );

  return (
    <Page>
      <PageHeader
        eyebrow="Ask Utsho"
        title={pq.data ? <span className="flex items-center gap-3"><Avatar name={pq.data.fullName} size={40} />{pq.data.fullName}</span> : 'Loading…'}
        actions={
          <>
            <Button variant="secondary" to={`/patients/${patientId}`}>Open record</Button>
            <Button variant="quiet" to="/ask">Another patient</Button>
          </>
        }
      />
      <Card bodyClass="p-0" className="mx-auto h-[calc(100vh-220px)] min-h-[520px] max-w-2xl overflow-hidden">
        {pq.isPending || vq.isPending ? <div className="p-6"><SkeletonRows /></div> : pq.isError ? <div className="p-6"><ErrorState error={pq.error} onRetry={pq.refetch} what="this record" /></div> : <AskPanel full patient={pq.data} visits={vq.data || []} />}
      </Card>
    </Page>
  );
}

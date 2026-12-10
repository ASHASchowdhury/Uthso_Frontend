import { motion } from 'framer-motion';
import { Compass, LifeBuoy, LogOut, Lock, Server } from 'lucide-react';
import { useRouteError } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { Wordmark } from '../../components/Logo';
import { Page, Pulse } from '../../components/motion';
import { Avatar, Button, Card, PageHeader, Tag } from '../../components/ui';

export function NotFoundPage() {
  return (
    <Page>
      <div className="mx-auto max-w-md pt-16 text-center">
        <motion.span initial={{ rotate: -30, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={{ type: 'spring' }} className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-icon bg-sunk text-ink-muted">
          <Compass className="h-7 w-7" />
        </motion.span>
        <h1>This page isn't here</h1>
        <p className="mt-2 text-ink-muted">The link may be old or mistyped. Nothing was changed.</p>
        <Button className="mt-6" to="/today">Back to Today</Button>
      </div>
    </Page>
  );
}

export function RouteErrorPage() {
  const error = useRouteError();
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="max-w-lg">
        <span className="flex h-12 w-12 items-center justify-center rounded-icon bg-brick-tint text-brick"><LifeBuoy className="h-6 w-6" /></span>
        <h1 className="mt-4 !text-2xl">Something went wrong on this screen</h1>
        <p className="mt-2 text-ink-muted">Nothing you saved is lost. Reload to try again, or go back to Today.</p>
        <p className="mt-3 rounded bg-sunk px-3 py-2 font-mono text-sm text-ink-muted">{error?.message || error?.statusText || 'Unknown error'}</p>
        <div className="mt-5 flex gap-2">
          <Button onClick={() => window.location.reload()}>Reload</Button>
          <Button variant="secondary" onClick={() => (window.location.href = '/today')}>Go to Today</Button>
        </div>
      </Card>
    </div>
  );
}

export function StaffOnlyPage() {
  const { user, logout } = useAuth();
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="max-w-md text-center">
        <div className="flex justify-center"><Wordmark /></div>
        <span className="mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-icon bg-sunk text-ink-muted"><Lock className="h-6 w-6" /></span>
        <h1 className="mt-4 !text-2xl">Hello, {user?.name?.split(' ')[0]}</h1>
        <p className="mt-2 text-ink-muted">Utsho is the hospital staff workspace. The patient portal is coming soon; until then, the front desk can help with your visits.</p>
        <Button className="mt-6" variant="secondary" icon={LogOut} onClick={logout}>Sign out</Button>
      </Card>
    </div>
  );
}

export function SettingsPage() {
  const { user } = useAuth();
  return (
    <Page>
      <PageHeader title="Settings" sub="Your profile and how Utsho behaves on this device." />
      <div className="grid max-w-4xl gap-5 lg:grid-cols-2">
        <Card title="My profile">
          <div className="flex items-center gap-4">
            <Avatar name={user?.name} size={56} />
            <div>
              <p className="font-serif text-xl font-semibold">{user?.name}</p>
              <p className="text-md text-ink-muted">{user?.email}</p>
              <div className="mt-1.5 flex gap-1.5"><Tag tone="teal">{user?.role}</Tag>{user?.specialty && <Tag tone="ochre">{user.specialty}</Tag>}</div>
            </div>
          </div>
        </Card>
        <Card title="Motion">
          <p className="text-md text-ink-2">Utsho animates gently. If your device asks for reduced motion, every animation turns off automatically.</p>
          <Pulse className="mt-4 text-teal" width={260} />
        </Card>
        <Card title="Language">
          <p className="text-md text-ink-2">English is used for the interface. Clinical terms, drug and marker names stay in English in both languages.</p>
          <p className="bn mt-2 text-md text-ink-muted">বাংলা ইন্টারফেস শীঘ্রই আসছে।</p>
        </Card>
        <Card title="Connection">
          <p className="flex items-center gap-2 text-md text-ink-2"><Server className="h-4 w-4 text-ink-faint" /> API: <span className="font-mono">{import.meta.env.VITE_API_URL || '/api (dev proxy)'}</span></p>
          <p className="mt-2 text-sm text-ink-muted">Build: {import.meta.env.MODE}</p>
        </Card>
      </div>
    </Page>
  );
}

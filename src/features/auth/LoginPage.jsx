import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { Wordmark } from '../../components/Logo';
import { Pulse } from '../../components/motion';
import { Button, Field } from '../../components/ui';

const LINES = [
  'Every record is a person waiting for an answer.',
  'Find the source. Then find the way forward.',
  'Calm screens for hard days on the ward.',
];

// Seeded by the backend "demo" profile (DemoDataSeeder, password UTSHO_DEMO_PASSWORD). Development builds only.
const DEMO = [
  { label: 'Doctor', email: 'dr.rahim@utsho.local', password: 'ChangeMe-Demo1' },
  { label: 'Nurse', email: 'nurse@utsho.local', password: 'ChangeMe-Demo1' },
  { label: 'Admin', email: 'admin@utsho.local', password: 'ChangeMe-Demo1' },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [line, setLine] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setLine((l) => (l + 1) % LINES.length), 4800);
    return () => clearInterval(t);
  }, []);

  if (user) return <Navigate to={params.get('next') || '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password) return setError('Enter your email and password.');
    setBusy(true);
    try {
      const res = await login(form.email.trim(), form.password);
      if (res.ok) navigate(params.get('next') || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Story side */}
      <section className="relative hidden overflow-hidden bg-charcoal p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Wordmark dark sub="Oncology record · Bangladesh" />
        <div>
          <Pulse className="mb-10 text-sand" width={420} />
          <div className="h-[156px]">
            <AnimatePresence mode="wait">
              <motion.p
                key={line}
                initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                transition={{ duration: 0.6 }}
                className="max-w-md font-serif text-4xl font-medium leading-tight text-white"
              >
                {LINES[line]}
              </motion.p>
            </AnimatePresence>
          </div>
          <div className="mt-6 flex gap-1.5" aria-hidden="true">
            {LINES.map((_, i) => (
              <motion.span key={i} animate={{ width: i === line ? 28 : 8, opacity: i === line ? 1 : 0.35 }} className="h-1.5 rounded-full bg-sand" />
            ))}
          </div>
        </div>
        <p className="bn text-md text-charcoal-sub">উৎস — প্রতিটি রোগীর গল্পের শুরু যেখানে।</p>
        {/* soft paper edge */}
        <svg className="absolute -right-px top-0 h-full w-10 text-paper" viewBox="0 0 40 800" preserveAspectRatio="none" aria-hidden="true">
          <path d="M40 0 V800 H20 C34 700 8 620 22 520 C36 420 6 330 20 230 C30 150 10 80 24 0 Z" fill="currentColor" />
        </svg>
      </section>

      {/* Form side */}
      <section className="flex items-center justify-center px-5 py-12">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-[400px]">
          <div className="mb-8 lg:hidden">
            <Wordmark />
          </div>
          <h1 className="text-3xl">Welcome back</h1>
          <p className="mt-1.5 text-ink-muted">Sign in to see today's clinic and your patients.</p>

          <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
            <Field label="Work email" id="email">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" strokeWidth={1.75} />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  className="input pl-9"
                  placeholder="you@hospital.org"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  autoFocus
                />
              </div>
            </Field>
            <Field label="Password" id="password">
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" strokeWidth={1.75} />
                <input
                  id="password"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="input px-9"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-ink-muted hover:bg-sunk"
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, height: 0, x: 0 }}
                  animate={{ opacity: 1, height: 'auto', x: [0, -6, 6, -3, 0] }}
                  exit={{ opacity: 0, height: 0 }}
                  className="rounded border border-brick/25 bg-brick-tint px-3 py-2 text-md font-medium text-brick"
                  role="alert"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <Button type="submit" size="lg" loading={busy} className="group w-full">
              {busy ? 'Signing in…' : 'Sign in'}
              {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
            </Button>
          </form>

          {import.meta.env.DEV && (
            <div className="mt-8 rounded border border-dashed border-line-strong p-4">
              <p className="text-sm font-semibold text-ink-muted">Demo accounts (backend demo profile)</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {DEMO.map((d) => (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => setForm({ email: d.email, password: d.password })}
                    className="rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-ink-2 transition hover:-translate-y-0.5 hover:border-teal hover:text-teal"
                  >
                    Fill {d.label.toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="mt-8 text-sm text-ink-faint">Shared computer? Sign out when you leave. Your session ends when this tab closes.</p>
        </motion.div>
      </section>
    </div>
  );
}

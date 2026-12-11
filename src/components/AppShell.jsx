import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarDays,
  Gavel,
  ChevronUp,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Stethoscope,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useToday } from '../api/hooks';
import { useAuth } from '../auth/AuthProvider';
import { LogoMark, Wordmark } from './Logo';
import { Avatar, SkeletonRows } from './ui';

const NAV = [
  { to: '/today', label: 'Today', icon: Sun, badge: 'today' },
  { to: '/patients', label: 'Patients', icon: Users },
  { to: '/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/doctors', label: 'Doctors', icon: Stethoscope },
  { to: '/board', label: 'Tumour board', icon: Gavel },
  { divider: true },
  { to: '/ask', label: 'Ask Utsho', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => (window.removeEventListener('online', on), window.removeEventListener('offline', off));
  }, []);
  return online;
}

function NavItems({ compact, onNavigate }) {
  const { data: today } = useToday();
  const waiting = (today?.clinic || []).filter((a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN').length + (today?.counts.urgent || 0);
  return (
    <ul className="space-y-0.5">
      {NAV.map((item, i) =>
        item.divider ? (
          <li key={i} className="!my-3 mx-3 h-px bg-charcoal-2" role="separator" />
        ) : (
          <li key={item.to}>
            <NavLink
              to={item.to}
              onClick={onNavigate}
              title={compact ? item.label : undefined}
              className={({ isActive }) =>
                clsx(
                  'group relative flex min-h-[44px] items-center gap-3 rounded px-3 text-md transition-colors',
                  compact && 'justify-center px-0',
                  isActive ? 'font-semibold text-white' : 'text-charcoal-text hover:bg-charcoal-2/60 hover:text-white'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 rounded bg-charcoal-2"
                      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                    >
                      <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-sand" />
                    </motion.span>
                  )}
                  <item.icon className="relative h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {!compact && <span className="relative flex-1">{item.label}</span>}
                  {item.badge && waiting > 0 && (
                    <motion.span
                      key={waiting}
                      initial={{ scale: 0.6 }}
                      animate={{ scale: 1 }}
                      className={clsx(
                        'relative rounded-full bg-sand px-1.5 text-xs font-bold text-charcoal num',
                        compact && 'absolute right-2 top-1.5 px-1'
                      )}
                      aria-label={`${waiting} visits or urgent items waiting today`}
                    >
                      {waiting}
                    </motion.span>
                  )}
                </>
              )}
            </NavLink>
          </li>
        )
      )}
    </ul>
  );
}

function UserMenu({ compact }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="relative">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="absolute bottom-full left-0 z-10 mb-2 w-56 overflow-hidden rounded border border-charcoal-2 bg-charcoal shadow-lift"
          >
            <button onClick={() => (setOpen(false), navigate('/settings'))} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-md text-charcoal-text hover:bg-charcoal-2">
              <Settings className="h-4 w-4" strokeWidth={1.75} /> My profile & settings
            </button>
            <button onClick={() => (logout(), navigate('/login'))} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-md text-charcoal-text hover:bg-charcoal-2">
              <LogOut className="h-4 w-4" strokeWidth={1.75} /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Account menu"
        className={clsx('flex w-full items-center gap-2.5 rounded p-2 text-left hover:bg-charcoal-2/60', compact && 'justify-center')}
      >
        <Avatar name={user?.name} size={34} />
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-md font-semibold text-white">{user?.name}</span>
              <span className="block truncate text-xs text-charcoal-sub">{user?.specialty || user?.role?.toLowerCase()}</span>
            </span>
            <ChevronUp className={clsx('h-4 w-4 text-charcoal-sub transition-transform', !open && 'rotate-180')} />
          </>
        )}
      </button>
    </div>
  );
}

export default function AppShell() {
  const [drawer, setDrawer] = useState(false);
  const online = useOnline();
  const location = useLocation();
  useEffect(() => setDrawer(false), [location.pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  return (
    <div className="min-h-screen min-[700px]:grid min-[700px]:grid-cols-[72px_1fr] min-[1100px]:grid-cols-[232px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded focus:bg-card focus:px-3 focus:py-2 focus:shadow-lift">
        Skip to content
      </a>

      {/* Desktop / tablet sidebar */}
      <nav aria-label="Main" className="sticky top-0 hidden h-screen flex-col bg-charcoal px-3 py-4 min-[700px]:flex">
        <div className="mb-6 px-1 max-[1099px]:flex max-[1099px]:justify-center">
          <span className="max-[1099px]:hidden">
            <Wordmark dark />
          </span>
          <span className="min-[1100px]:hidden">
            <LogoMark />
          </span>
        </div>
        <div className="flex-1 max-[1099px]:hidden">
          <NavItems />
        </div>
        <div className="flex-1 min-[1100px]:hidden">
          <NavItems compact />
        </div>
        <div className="max-[1099px]:hidden">
          <UserMenu />
        </div>
        <div className="min-[1100px]:hidden">
          <UserMenu compact />
        </div>
      </nav>

      {/* Phone top bar + drawer */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-2 backdrop-blur min-[700px]:hidden">
        <Wordmark sub={null} />
        <button onClick={() => setDrawer(true)} aria-label="Open menu" className="flex h-11 w-11 items-center justify-center rounded hover:bg-sunk">
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-charcoal/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.nav
              aria-label="Main"
              className="fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col bg-charcoal px-3 py-4"
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 400, damping: 40 }}
            >
              <div className="mb-6 flex items-center justify-between px-1">
                <Wordmark dark />
                <button onClick={() => setDrawer(false)} aria-label="Close menu" className="flex h-10 w-10 items-center justify-center rounded text-charcoal-text hover:bg-charcoal-2">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1">
                <NavItems onNavigate={() => setDrawer(false)} />
              </div>
              <UserMenu />
            </motion.nav>
          </>
        )}
      </AnimatePresence>

      <div className="min-w-0">
        <AnimatePresence>
          {!online && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              className="overflow-hidden bg-ink-2 text-white"
              role="status"
            >
              <p className="flex items-center gap-2 px-6 py-2 text-md">
                <WifiOff className="h-4 w-4" /> You're offline. Changes can't be saved until the connection is back.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
        <main id="main" tabIndex={-1} className="mx-auto max-w-[1400px] px-4 py-6 outline-none md:px-6 md:py-8">
          {/* keyed so each screen plays its entrance; no exit (Outlet already shows the next route) */}
          <div key={location.pathname.split('/').slice(0, 3).join('/')}>
            <Suspense fallback={<SkeletonRows rows={6} />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}

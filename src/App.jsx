import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { lazy } from 'react';
import { Toaster } from 'react-hot-toast';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import AppShell from './components/AppShell';
import { ConfirmProvider } from './components/Overlays';
import LoginPage from './features/auth/LoginPage';
import { NotFoundPage, RouteErrorPage, StaffOnlyPage } from './features/misc/pages';

// Each feature route is lazy-loaded so the first load stays small.
const TodayPage = lazy(() => import('./features/today/TodayPage'));
const PatientsPage = lazy(() => import('./features/patients/PatientsPage'));
const RegisterPage = lazy(() => import('./features/register/RegisterPage'));
const RecordPage = lazy(() => import('./features/record/RecordPage'));
const SchedulePage = lazy(() => import('./features/schedule/SchedulePage'));
const DoctorsPage = lazy(() => import('./features/doctors/DoctorsPage'));
const DoctorRegisterPage = lazy(() => import('./features/doctors/DoctorRegisterPage'));
const DoctorPage = lazy(() => import('./features/doctors/DoctorPage'));
const AskPage = lazy(() => import('./features/ask/AskPage'));
const BoardPage = lazy(() => import('./features/board/BoardPage'));
const SettingsPage = lazy(() => import('./features/misc/pages').then((m) => ({ default: m.SettingsPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: (n, err) => err?.retryable !== false && err?.status !== 404 && n < 2, refetchOnWindowFocus: true },
  },
});

function RequireAuth() {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (user.role === 'PATIENT') return <StaffOnlyPage />;
  return <Outlet />;
}

function Root() {
  return (
    <AuthProvider>
      <ConfirmProvider>
        <Outlet />
      </ConfirmProvider>
    </AuthProvider>
  );
}

const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/login', element: <LoginPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: '/', element: <Navigate to="/today" replace /> },
              { path: '/today', element: <TodayPage /> },
              { path: '/patients', element: <PatientsPage /> },
              { path: '/patients/new', element: <RegisterPage /> },
              { path: '/patients/:id', element: <RecordPage /> },
              { path: '/patients/:id/:tab', element: <RecordPage /> },
              { path: '/schedule', element: <SchedulePage /> },
              { path: '/doctors', element: <DoctorsPage /> },
              { path: '/doctors/new', element: <DoctorRegisterPage /> },
              { path: '/doctors/:id', element: <DoctorPage /> },
              { path: '/board', element: <BoardPage /> },
              { path: '/ask', element: <AskPage /> },
              { path: '/ask/:patientId', element: <AskPage /> },
              { path: '/settings', element: <SettingsPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
]);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <RouterProvider router={router} />
        <Toaster
          position="bottom-center"
          toastOptions={{
            duration: 4000,
            style: { background: '#2E2925', color: '#FFFDF9', borderRadius: 6, fontFamily: '"IBM Plex Sans", sans-serif', fontSize: 14, padding: '10px 14px' },
            success: { iconTheme: { primary: '#E2B66B', secondary: '#2E2925' } },
            error: { iconTheme: { primary: '#F5E1D9', secondary: '#9A3324' }, duration: 6000 },
          }}
        />
      </MotionConfig>
    </QueryClientProvider>
  );
}

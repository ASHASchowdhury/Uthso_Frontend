import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { session } from '../api/client';
import { auth, doctors } from '../api/endpoints';

const AuthContext = createContext(null);

// Session (user + JWT) lives in sessionStorage and closes with the tab. No patient data is stored in the browser.
const readUser = () => session.read()?.user || null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const qc = useQueryClient();

  const logout = useCallback(() => {
    session.clear();
    qc.clear();
    setUser(null);
  }, [qc]);

  // Any 401 from the backend (expired token) signs the tab out.
  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener('utsho:signed-out', out);
    return () => window.removeEventListener('utsho:signed-out', out);
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await auth.login(email, password);
    const s = res.user;
    const u = { id: s.id, email: s.email, name: s.fullName, role: s.role, doctorId: s.doctorId ?? null };
    session.write({ token: res.accessToken, user: u });
    if (u.doctorId) {
      try {
        const d = await doctors.byId(u.doctorId);
        u.specialty = d.specialization;
      } catch {
        /* doctor profile is optional for the shell */
      }
    }
    session.write({ token: res.accessToken, user: u });
    setUser(u);
    return { ok: true, user: u };
  }, []);

  const value = useMemo(() => ({ user, role: user?.role, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};

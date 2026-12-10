import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { auth, doctors } from '../api/endpoints';

const AuthContext = createContext(null);
const KEY = 'utsho.session';

// Session lives in sessionStorage (closes with the tab). No patient data is stored in the browser.
const readSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);

  const login = useCallback(async (email, password) => {
    const res = await auth.login(email, password);
    if (!res.success) return { ok: false, message: res.message || 'Sign-in failed' };

    const u = { id: res.userId, email: res.email, name: res.fullName, role: res.role };
    if (u.role === 'DOCTOR') {
      try {
        const d = await doctors.byEmail(u.email);
        Object.assign(u, { doctorId: d.id, specialty: d.specialization });
      } catch {
        /* doctor profile is optional for the shell */
      }
    }
    sessionStorage.setItem(KEY, JSON.stringify(u));
    setUser(u);
    return { ok: true, user: u };
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, role: user?.role, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};

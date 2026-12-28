import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type User } from './api.ts';

interface Session {
  user: User | null;
  setUser: (user: User | null) => void;
}
const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession needs a SessionProvider');
  return session;
}

export function SessionProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [user, setUser] = useState<User | null>();
  useEffect(() => {
    api<{ user: User }>('GET', '/auth/me').then(
      (res) => setUser(res.user),
      () => setUser(null),
    );
  }, []);
  const value = useMemo(() => ({ user: user ?? null, setUser }), [user]);
  if (user === undefined) return <p className="loading">Loading…</p>;
  return <SessionContext value={value}>{children}</SessionContext>;
}

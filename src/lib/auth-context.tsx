import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { api } from '@/lib/api';
import { AUTH_ROUTES } from '@/lib/config';
import { clearSession, hydrateSession, saveSession, subscribeToSession } from '@/lib/session-store';
import { clearStoresCache } from '@/lib/stores-cache';
import type { AdminLoginPayload, AuthSession, AuthUser, StaffLoginPayload, StaffUser } from '@/types/auth';

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginAdmin: (payload: AdminLoginPayload) => Promise<void>;
  loginStaff: (payload: StaffLoginPayload) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    hydrateSession().then((initial) => {
      setSession(initial);
      setIsLoading(false);
    });
    return subscribeToSession(setSession);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isLoading,
      isAuthenticated: session !== null,
      async loginAdmin(payload) {
        const { data } = await api.post<AuthSession>(AUTH_ROUTES.login, payload);
        clearStoresCache();
        await saveSession(data);
      },
      async loginStaff(payload) {
        // Backend doesn't tag the user object with `type: "staff"` — add it client-side
        // so AuthUser stays a discriminated union.
        const { data } = await api.post<{ token: string; user: Omit<StaffUser, 'type'> }>(
          AUTH_ROUTES.loginPin,
          payload,
        );
        await saveSession({ token: data.token, user: { ...data.user, type: 'staff' } });
      },
      async logout() {
        clearStoresCache();
        await clearSession();
      },
    }),
    [session, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

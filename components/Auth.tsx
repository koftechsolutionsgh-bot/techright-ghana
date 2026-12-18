"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface AuthUser { id: string; name: string; email: string; phone: string; avatarUrl?: string }
interface Ctx { user: AuthUser | null; loading: boolean; setUser: (u: AuthUser | null) => void; signOut: () => Promise<void>; unread: number; refreshUnread: () => void }
const AuthCtx = createContext<Ctx>({ user: null, loading: true, setUser: () => {}, signOut: async () => {}, unread: 0, refreshUnread: () => {} });
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const refreshUnread = useCallback(() => {
    fetch("/api/inbox/unread", { cache: "no-store" }).then((r) => r.json()).then((d) => setUnread(d.count ?? 0)).catch(() => {});
  }, []);

  // Keep the inbox badge fresh while signed in.
  useEffect(() => {
    if (!user) { setUnread(0); return; }
    refreshUnread();
    const t = setInterval(refreshUnread, 30000);
    return () => clearInterval(t);
  }, [user, refreshUnread]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/signout", { method: "POST" }).catch(() => {});
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, setUser, signOut, unread, refreshUnread }), [user, loading, signOut, unread, refreshUnread]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

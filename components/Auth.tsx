"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { retryAfterMs, startPolling } from "@/lib/poll";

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

  const poller = useRef<ReturnType<typeof startPolling> | null>(null);
  const refreshUnread = useCallback(() => poller.current?.refresh(), []);

  // Keep the inbox badge fresh while signed in and the page is on screen. The last count stays up through a failed check.
  useEffect(() => {
    if (!user) { setUnread(0); return; }
    const p = poller.current = startPolling({
      every: 30_000,
      run: async (signal) => {
        const r = await fetch("/api/inbox/unread", { cache: "no-store", signal });
        if (r.status === 401) { setUnread(0); return "stop"; } // the session has ended
        if (!r.ok) return { retryAfterMs: retryAfterMs(r.headers) };
        const d = await r.json();
        if (!signal.aborted) setUnread(d.count ?? 0);
        return "ok";
      },
    });
    return () => { p.stop(); if (poller.current === p) poller.current = null; };
  }, [user]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/signout", { method: "POST" }).catch(() => {});
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, setUser, signOut, unread, refreshUnread }), [user, loading, signOut, unread, refreshUnread]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

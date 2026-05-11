"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiFetch } from "@/lib/api";

type User = { id: number; username: string };

type AuthCtx = {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthCtx | null>(null);

const publicPaths = new Set(["/login"]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const r = await apiFetch<User>("/me");
    if (r.ok) setUser(r.data);
    else setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (publicPaths.has(pathname)) {
        const r = await apiFetch<User>("/me");
        if (cancelled) return;
        if (r.ok) setUser(r.data);
        else setUser(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const r = await apiFetch<User>("/me");
      if (cancelled) return;
      if (r.ok) {
        setUser(r.data);
        setLoading(false);
      } else {
        setUser(null);
        setLoading(false);
        router.replace(`/login?next=${encodeURIComponent(pathname || "/")}`);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  const logout = useCallback(async () => {
    await apiFetch("/logout", { method: "POST" });
    setUser(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo(
    () => ({ user, loading, refresh, logout }),
    [user, loading, refresh, logout]
  );

  const isPublic = pathname && publicPaths.has(pathname);

  return (
    <AuthContext.Provider value={value}>
      {isPublic ? (
        children
      ) : loading ? (
        <div className="flex min-h-screen items-center justify-center text-slate-400">
          Loading…
        </div>
      ) : user ? (
        <div className="min-h-screen flex flex-col">
          <header className="border-b border-surface-border bg-surface-raised/80 backdrop-blur sticky top-0 z-10">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-6">
              <Link href="/" className="font-semibold text-white no-underline hover:no-underline">
                SOC Alerts
              </Link>
              <nav className="flex gap-4 text-sm text-slate-300">
                <NavLink href="/">Dashboard</NavLink>
                <NavLink href="/alerts">Alerts</NavLink>
              </nav>
              <div className="ml-auto flex items-center gap-3 text-sm">
                <span className="text-slate-500">{user.username}</span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="rounded-md border border-surface-border px-3 py-1.5 text-slate-200 hover:bg-surface-border/50"
                >
                  Log out
                </button>
              </div>
            </div>
          </header>
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">{children}</main>
        </div>
      ) : null}
    </AuthContext.Provider>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = pathname === href || (href !== "/" && pathname?.startsWith(href));
  return (
    <Link
      href={href}
      className={`no-underline hover:text-white ${active ? "text-white font-medium" : ""}`}
    >
      {children}
    </Link>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside provider");
  return ctx;
}

"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, type Stats } from "@/lib/api";

const SEVERITY_KEYS = ["critical", "high", "medium", "low", "info"] as const;
const STATUS_KEYS = ["new", "investigating", "resolved", "false_positive"] as const;
const CATEGORY_KEYS = [
  "malware",
  "phishing",
  "unauthorized_access",
  "data_exfiltration",
  "policy_violation",
  "suspicious_login",
] as const;

const sevBarClass: Record<(typeof SEVERITY_KEYS)[number], string> = {
  critical: "bg-sev-critical",
  high: "bg-sev-high",
  medium: "bg-sev-medium",
  low: "bg-sev-low",
  info: "bg-sev-info",
};

const sevTextClass: Record<(typeof SEVERITY_KEYS)[number], string> = {
  critical: "text-sev-critical",
  high: "text-sev-high",
  medium: "text-sev-medium",
  low: "text-sev-low",
  info: "text-sev-info",
};

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [trendRange, setTrendRange] = useState<"7d" | "14d" | "30d" | "all">("14d");
  const dayPairs = useMemo(
    () => Object.entries(stats?.byDay || {}).sort(([a], [b]) => a.localeCompare(b)),
    [stats]
  );
  const filteredDayPairs = useMemo(() => {
    if (trendRange === "all") return dayPairs;

    const days = trendRange === "7d" ? 7 : trendRange === "14d" ? 14 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const subset = dayPairs.filter(([day]) => {
      const t = new Date(day).getTime();
      return Number.isFinite(t) && t >= cutoff;
    });

    // Keep chart populated even if date parsing/windowing yields no points.
    return subset.length > 0 ? subset : dayPairs;
  }, [dayPairs, trendRange]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await apiFetch<Stats>("/alerts/stats");
      if (cancelled) return;
      if (!r.ok) setErr(r.error || "Failed to load");
      else setStats(r.data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (err) {
    return <p className="text-red-400">{err}</p>;
  }
  if (!stats) {
    return <p className="text-slate-400">Loading dashboard…</p>;
  }

  const maxSev = Math.max(...SEVERITY_KEYS.map((k) => stats.bySeverity[k] || 0), 1);
  const maxCat = Math.max(...CATEGORY_KEYS.map((k) => stats.byCategory[k] || 0), 1);
  const maxSt = Math.max(...STATUS_KEYS.map((k) => stats.byStatus[k] || 0), 1);
  const maxDay = Math.max(...filteredDayPairs.map(([, n]) => n), 1);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold text-white">Dashboard</h1>
        <p className="text-slate-400 mt-1 text-sm">
          At-a-glance view of open alerts. Click a bar to filter the alert list.
        </p>
      </div>

      <div className="rounded-xl border border-surface-border bg-surface-raised p-6">
        <p className="text-sm text-slate-400 uppercase tracking-wide">Total alerts</p>
        <p className="text-4xl font-bold text-white mt-1 tabular-nums">{stats.total}</p>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-white">Alert trend (daily)</h2>
          <div className="inline-flex rounded-lg border border-surface-border bg-surface p-1">
            {([
              ["7d", "7D"],
              ["14d", "14D"],
              ["30d", "30D"],
              ["all", "All"],
            ] as const).map(([value, label]) => {
              const active = trendRange === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTrendRange(value)}
                  className={`rounded-md px-2.5 py-1 text-xs ${
                    active ? "bg-accent text-white" : "text-slate-300 hover:bg-surface-raised"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="rounded-xl border border-surface-border bg-surface-raised p-4">
          {filteredDayPairs.length === 0 ? (
            <p className="text-sm text-slate-400">No trend data available.</p>
          ) : (
            <div className="h-52 flex items-end gap-1 overflow-x-auto">
              {filteredDayPairs.map(([day, count]) => {
                const h = Math.max(6, Math.round((count / maxDay) * 100));
                return (
                  <div
                    key={day}
                    className="min-w-4 h-full flex-1 flex flex-col items-center justify-end"
                    title={`${day}: ${count}`}
                  >
                    <div
                      className="w-full rounded-t bg-accent/80 hover:bg-accent transition-colors"
                      style={{ height: `${h}%` }}
                    />
                    <span className="mt-1 text-[10px] text-slate-500 rotate-[-35deg] origin-top-left whitespace-nowrap">
                      {day.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium text-white mb-4">By severity</h2>
        <div className="space-y-2">
          {SEVERITY_KEYS.map((k) => {
            const n = stats.bySeverity[k] || 0;
            const w = (n / maxSev) * 100;
            return (
              <Link
                key={k}
                href={`/alerts?severity=${k}`}
                className="block group no-underline hover:no-underline"
              >
                <div className="flex justify-between text-sm mb-1">
                  <span className={`capitalize ${sevTextClass[k]} group-hover:underline`}>{k}</span>
                  <span className="text-slate-400 tabular-nums">{n}</span>
                </div>
                <div className="h-2 rounded-full bg-surface overflow-hidden">
                  <div
                    className={`h-full rounded-full ${sevBarClass[k]}`}
                    style={{ width: `${w}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium text-white mb-4">By category</h2>
        <div className="space-y-2">
          {CATEGORY_KEYS.map((k) => {
            const n = stats.byCategory[k] || 0;
            const w = (n / maxCat) * 100;
            return (
              <Link
                key={k}
                href={`/alerts?category=${k}`}
                className="block group no-underline hover:no-underline"
              >
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-200 group-hover:underline">{k.replace(/_/g, " ")}</span>
                  <span className="text-slate-400 tabular-nums">{n}</span>
                </div>
                <div className="h-2 rounded-full bg-surface overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent/80"
                    style={{ width: `${w}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium text-white mb-4">By status</h2>
        <div className="space-y-2">
          {STATUS_KEYS.map((k) => {
            const n = stats.byStatus[k] || 0;
            const w = (n / maxSt) * 100;
            return (
              <Link
                key={k}
                href={`/alerts?status=${k}`}
                className="block group no-underline hover:no-underline"
              >
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-200 capitalize group-hover:underline">
                    {k.replace(/_/g, " ")}
                  </span>
                  <span className="text-slate-400 tabular-nums">{n}</span>
                </div>
                <div className="h-2 rounded-full bg-surface overflow-hidden">
                  <div
                    className="h-full rounded-full bg-slate-500"
                    style={{ width: `${w}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

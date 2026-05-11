"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch, type ListResponse } from "@/lib/api";

const severities = ["critical", "high", "medium", "low", "info"] as const;
const statuses = ["new", "investigating", "resolved", "false_positive"] as const;
const categories = [
  "malware",
  "phishing",
  "unauthorized_access",
  "data_exfiltration",
  "policy_violation",
  "suspicious_login",
] as const;

const sevClass: Record<string, string> = {
  critical: "text-sev-critical",
  high: "text-sev-high",
  medium: "text-sev-medium",
  low: "text-sev-low",
  info: "text-sev-info",
};

export default function AlertsPage() {
  return (
    <Suspense fallback={<p className="text-slate-400">Loading alerts…</p>}>
      <AlertsListInner />
    </Suspense>
  );
}

function AlertsListInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const q = useMemo(() => Object.fromEntries(sp.entries()), [sp]);

  const [data, setData] = useState<ListResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(q)) {
      if (v) p.set(k, v);
    }
    if (!p.get("page")) p.set("page", "1");
    if (!p.get("limit")) p.set("limit", "25");
    if (!p.get("sort")) p.set("sort", "timestamp");
    if (!p.get("order")) p.set("order", "desc");
    return p.toString();
  }, [q]);

  const load = useCallback(async () => {
    setErr(null);
    const r = await apiFetch<ListResponse>(`/alerts?${queryString}`);
    if (!r.ok) {
      setErr(r.error || "Failed to load");
      setData(null);
      return;
    }
    setData(r.data);
  }, [queryString]);

  useEffect(() => {
    void load();
  }, [load]);

  function setParam(key: string, value: string | null) {
    const p = new URLSearchParams(sp.toString());
    if (value === null || value === "") p.delete(key);
    else p.set(key, value);
    p.set("page", "1");
    router.push(`/alerts?${p.toString()}`);
  }

  function setPage(n: number) {
    const p = new URLSearchParams(sp.toString());
    p.set("page", String(n));
    router.push(`/alerts?${p.toString()}`);
  }

  function setSort(sort: string, order: string) {
    const p = new URLSearchParams(sp.toString());
    p.set("sort", sort);
    p.set("order", order);
    p.set("page", "1");
    router.push(`/alerts?${p.toString()}`);
  }

  function presetRange(label: "24h" | "7d" | "30d" | "all") {
    const p = new URLSearchParams(sp.toString());
    if (label === "all") {
      p.delete("from");
      p.delete("to");
    } else {
      const now = Date.now();
      const ms =
        label === "24h" ? 24 * 60 * 60 * 1000 : label === "7d" ? 7 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
      p.set("from", new Date(now - ms).toISOString());
      p.set("to", new Date(now).toISOString());
    }
    p.set("page", "1");
    router.push(`/alerts?${p.toString()}`);
  }

  const page = parseInt(q.page || "1", 10) || 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Alerts</h1>
        <p className="text-slate-400 mt-1 text-sm">Filter, sort, and open an alert for details.</p>
      </div>

      <div className="rounded-xl border border-surface-border bg-surface-raised p-4 flex flex-wrap gap-3 items-end">
        <FilterSelect
          label="Severity"
          value={q.severity || ""}
          options={[...severities]}
          onChange={(v) => setParam("severity", v || null)}
        />
        <FilterSelect
          label="Status"
          value={q.status || ""}
          options={[...statuses]}
          onChange={(v) => setParam("status", v || null)}
        />
        <FilterSelect
          label="Category"
          value={q.category || ""}
          options={[...categories]}
          onChange={(v) => setParam("category", v || null)}
        />
        <div>
          <span className="block text-xs text-slate-400 mb-1">Time range</span>
          <div className="flex gap-1 flex-wrap">
            {(["24h", "7d", "30d", "all"] as const).map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => presetRange(x)}
                className="rounded border border-surface-border px-2 py-1 text-xs text-slate-200 hover:bg-surface-border/40"
              >
                {x === "all" ? "All" : x}
              </button>
            ))}
          </div>
        </div>
        <div className="grow" />
        <button
          type="button"
          onClick={() => router.push("/alerts")}
          className="text-sm text-slate-400 hover:text-white"
        >
          Clear filters
        </button>
      </div>

      <div className="flex flex-wrap gap-2 items-center text-sm">
        <span className="text-slate-500">Sort:</span>
        <button
          type="button"
          className="rounded border border-surface-border px-2 py-1 hover:bg-surface-border/30"
          onClick={() => setSort("timestamp", q.sort === "timestamp" && q.order === "desc" ? "asc" : "desc")}
        >
          Time {q.sort === "timestamp" ? (q.order === "desc" ? "↓" : "↑") : ""}
        </button>
        <button
          type="button"
          className="rounded border border-surface-border px-2 py-1 hover:bg-surface-border/30"
          onClick={() => setSort("severity", q.sort === "severity" && q.order === "desc" ? "asc" : "desc")}
        >
          Severity {q.sort === "severity" ? (q.order === "desc" ? "↓" : "↑") : ""}
        </button>
      </div>

      {err ? <p className="text-red-400">{err}</p> : null}

      {!data ? (
        <p className="text-slate-400">Loading…</p>
      ) : data.data.length === 0 ? (
        <p className="text-slate-400">No alerts match these filters.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-surface-border">
            <table className="w-full text-sm">
              <thead className="bg-surface text-left text-slate-400">
                <tr>
                  <th className="p-3 font-medium">Time</th>
                  <th className="p-3 font-medium">Severity</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Category</th>
                  <th className="p-3 font-medium">Title</th>
                  <th className="p-3 font-medium">Asset</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((a) => (
                  <tr key={a.id} className="border-t border-surface-border hover:bg-surface-raised/50">
                    <td className="p-3 whitespace-nowrap text-slate-400 tabular-nums">
                      {new Date(a.timestamp).toLocaleString()}
                    </td>
                    <td className={`p-3 capitalize font-medium ${sevClass[a.severity] || ""}`}>
                      {a.severity}
                    </td>
                    <td className="p-3 text-slate-300 capitalize">{a.status.replace(/_/g, " ")}</td>
                    <td className="p-3 text-slate-300">{a.category.replace(/_/g, " ")}</td>
                    <td className="p-3">
                      <Link href={`/alerts/${encodeURIComponent(a.id)}`} className="text-white font-medium">
                        {a.title}
                      </Link>
                    </td>
                    <td className="p-3 text-slate-400">{a.affected_asset}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={data.meta.totalPages}
            onPage={setPage}
            total={data.meta.total}
          />
        </>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs text-slate-400 mb-1">{label}</label>
      <select
        className="rounded-md border border-surface-border bg-surface px-2 py-1.5 text-sm text-white min-w-[140px]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o.replace(/_/g, " ")}
          </option>
        ))}
      </select>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  onPage,
  total,
}: {
  page: number;
  totalPages: number;
  onPage: (n: number) => void;
  total: number;
}) {
  return (
    <div className="flex items-center justify-between text-sm text-slate-400">
      <span>
        Page {page} of {totalPages} ({total} total)
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded border border-surface-border px-3 py-1 disabled:opacity-40 hover:bg-surface-border/30"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="rounded border border-surface-border px-3 py-1 disabled:opacity-40 hover:bg-surface-border/30"
        >
          Next
        </button>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, type Alert } from "@/lib/api";

const severities = ["critical", "high", "medium", "low", "info"] as const;
const statuses = ["new", "investigating", "resolved", "false_positive"] as const;

export default function AlertDetailPage() {
  const params = useParams();
  const id = decodeURIComponent(String(params.id));
  const [alert, setAlert] = useState<Alert | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    const r = await apiFetch<Alert>(`/alerts/${encodeURIComponent(id)}`);
    if (!r.ok) {
      setErr(r.error || "Not found");
      setAlert(null);
      return;
    }
    setAlert(r.data);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(body: Record<string, unknown>) {
    if (!alert) return;
    setSaving(true);
    const r = await apiFetch<Alert>(`/alerts/${encodeURIComponent(alert.id)}`, {
      method: "PATCH",
      json: body,
    });
    setSaving(false);
    if (!r.ok) {
      setErr(r.error || "Update failed");
      return;
    }
    setAlert(r.data);
  }

  if (err && !alert) {
    return (
      <div className="space-y-4">
        <p className="text-red-400">{err}</p>
        <Link href="/alerts" className="text-accent">
          Back to list
        </Link>
      </div>
    );
  }
  if (!alert) {
    return <p className="text-slate-400">Loading…</p>;
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/alerts" className="text-sm text-slate-400 no-underline hover:text-white">
            ← Alerts
          </Link>
          <h1 className="text-2xl font-semibold text-white mt-2">{alert.title}</h1>
          <p className="text-slate-500 text-sm mt-1 font-mono">{alert.id}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void patch({ status: "false_positive" })}
            className="rounded-md border border-amber-700/50 bg-amber-950/40 px-3 py-2 text-sm text-amber-100 hover:bg-amber-950/70 disabled:opacity-50"
          >
            Dismiss as false positive
          </button>
        </div>
      </div>

      {err ? <p className="text-sm text-red-400">{err}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Timestamp">{new Date(alert.timestamp).toLocaleString()}</Field>
        <Field label="Source">{alert.source}</Field>
        <Field label="Category">{alert.category.replace(/_/g, " ")}</Field>
        <Field label="Affected asset">{alert.affected_asset}</Field>
        <Field label="Assignee">{alert.assignee ?? "—"}</Field>
      </div>

      <div className="rounded-xl border border-surface-border bg-surface-raised p-4 space-y-3">
        <h2 className="text-sm font-medium text-slate-300">Triage</h2>
        <div className="flex flex-wrap gap-4">
          <label className="text-sm">
            <span className="block text-xs text-slate-500 mb-1">Status</span>
            <select
              className="rounded-md border border-surface-border bg-surface px-2 py-1.5 text-sm text-white"
              value={alert.status}
              disabled={saving}
              onChange={(e) => void patch({ status: e.target.value })}
            >
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="block text-xs text-slate-500 mb-1">Severity</span>
            <select
              className="rounded-md border border-surface-border bg-surface px-2 py-1.5 text-sm text-white"
              value={alert.severity}
              disabled={saving}
              onChange={(e) => void patch({ severity: e.target.value })}
            >
              {severities.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div>
        <h2 className="text-sm font-medium text-slate-300 mb-2">Description</h2>
        <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">{alert.description}</p>
      </div>

      <div>
        <h2 className="text-sm font-medium text-slate-300 mb-2">Raw event</h2>
        <pre className="rounded-xl border border-surface-border bg-surface p-4 text-xs font-mono text-slate-300 overflow-x-auto">
          {JSON.stringify(alert.raw_event, null, 2)}
        </pre>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-sm text-white mt-0.5">{children}</p>
    </div>
  );
}

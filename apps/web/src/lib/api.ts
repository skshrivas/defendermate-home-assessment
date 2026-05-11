const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export function apiUrl(path: string) {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base.replace(/\/$/, "")}${p}`;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { json?: unknown }
): Promise<{ ok: true; data: T } | { ok: false; status: number; error?: string }> {
  const headers: HeadersInit = { ...(init?.headers as Record<string, string>) };
  let body = init?.body;
  if (init?.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(apiUrl(path), {
      ...init,
      headers,
      body,
      credentials: "include",
    });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Network error while connecting to API";
    return { ok: false, status: 0, error: message };
  }
  if (res.status === 401) {
    return { ok: false, status: 401 };
  }
  if (!res.ok) {
    let err = res.statusText;
    try {
      const j = await res.json();
      if (j?.error) err = j.error;
    } catch {
      /* ignore */
    }
    return { ok: false, status: res.status, error: err };
  }
  const data = (await res.json()) as T;
  return { ok: true, data };
}

export type Alert = {
  id: string;
  timestamp: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  status: "new" | "investigating" | "resolved" | "false_positive";
  category: string;
  source: string;
  affected_asset: string;
  assignee: string | null;
  description: string;
  raw_event: unknown;
};

export type Stats = {
  total: number;
  bySeverity: Record<string, number>;
  byCategory: Record<string, number>;
  byStatus: Record<string, number>;
  byDay: Record<string, number>;
};

export type ListMeta = { page: number; limit: number; total: number; totalPages: number };

export type ListResponse = { data: Alert[]; meta: ListMeta };

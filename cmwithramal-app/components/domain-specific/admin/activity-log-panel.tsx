"use client";

import { useMemo, useState } from "react";
import {
  formatDateTime,
  type ActivityLogItem,
  type AdminAccountItem,
} from "./types";

interface ActivityLogPanelProps {
  logs: ActivityLogItem[];
  admins: AdminAccountItem[];
  onRefresh: () => Promise<void>;
  loading: boolean;
}

export default function ActivityLogPanel({
  logs,
  admins,
  onRefresh,
  loading,
}: ActivityLogPanelProps) {
  const [actorFilter, setActorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "success" | "denied">(
    "all"
  );
  const [search, setSearch] = useState("");

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (actorFilter !== "all" && log.actor_username !== actorFilter) {
        return false;
      }
      if (statusFilter !== "all" && log.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.actor_username.toLowerCase().includes(q) ||
        (log.target_label ?? "").toLowerCase().includes(q)
      );
    });
  }, [logs, actorFilter, statusFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-text">
            Admin Activity Audit Log
          </h2>
          <p className="text-xs text-text-muted">
            Every student creation, password reset, permission change, and denied
            attempt is recorded here.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onRefresh()}
          disabled={loading}
          className="cursor-pointer self-start rounded-xl border border-border bg-surface-alt px-4 py-2 text-xs font-semibold text-text hover:border-primary disabled:opacity-60"
        >
          {loading ? "Refreshing..." : "Refresh Logs"}
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-border bg-surface-alt p-4 sm:grid-cols-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search action, admin, or student..."
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs text-text outline-none focus:border-primary"
        />

        <select
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
        >
          <option value="all">All Admins</option>
          {admins.map((a) => (
            <option key={a.id} value={a.username}>
              @{a.username} ({a.full_name})
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "success" | "denied")
          }
          className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
        >
          <option value="all">All Statuses</option>
          <option value="success">Allowed (Success)</option>
          <option value="denied">Blocked (Denied)</option>
        </select>
      </div>

      {/* Log Stream */}
      {filteredLogs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface-alt py-12 text-center text-sm text-text-muted">
          No audit events match your current filters.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredLogs.map((log) => {
            const isDenied = log.status === "denied";
            const detailEntries = Object.entries(log.details || {}).filter(
              ([, v]) => v !== null && v !== undefined && v !== ""
            );

            return (
              <div
                key={log.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isDenied
                    ? "border-red-500/30 bg-red-500/5"
                    : "border-border bg-surface"
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        isDenied
                          ? "bg-red-500/15 text-red-600 dark:text-red-400"
                          : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {log.status}
                    </span>

                    <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                      {log.action}
                    </span>

                    <span className="text-xs font-semibold text-text">
                      by @{log.actor_username}
                    </span>

                    <span className="font-mono text-[10px] text-text-muted">
                      ({log.actor_role})
                    </span>
                  </div>

                  <span className="font-mono text-[11px] text-text-muted">
                    {formatDateTime(log.created_at)}
                  </span>
                </div>

                {log.target_label && (
                  <p className="mt-1.5 text-xs text-text-muted">
                    Target:{" "}
                    <span className="font-semibold text-text">
                      {log.target_label}
                    </span>
                    {log.target_type && (
                      <span className="ml-1.5 font-mono text-[10px]">
                        [{log.target_type}]
                      </span>
                    )}
                  </p>
                )}

                {detailEntries.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {detailEntries.map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded-md border border-border bg-surface-alt px-2 py-0.5 font-mono text-[10px] text-text-muted"
                      >
                        {k}:{" "}
                        <span className="text-text">
                          {Array.isArray(v) ? v.join(", ") || "none" : String(v)}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

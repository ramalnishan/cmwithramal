"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  KNOWN_CENTERS,
  getGradeLabel,
  normalizeClassCenter,
  type MarksAnalyticsPayload,
} from "@/lib/portal/marks-analytics";
import {
  BATCH_OPTIONS,
  formatDateTime,
  type InternalStudentItem,
} from "./types";

interface PaperSummary {
  id: string;
  title: string;
  batch: string;
  maxMarks: number;
  paperDate: string | null;
}

interface EnrichedMarkEntry {
  id: string;
  paperId: string;
  paperTitle: string;
  paperBatch: string;
  paperDate: string | null;
  maxMarks: number;
  studentId: string;
  studentUsername: string;
  studentName: string;
  studentBatch: string;
  institute: string | null;
  center: string;
  marks: number;
  percentage: number;
  remarks: string | null;
  updatedAt: string;
}

interface MarksAnalyticsPanelProps {
  students: InternalStudentItem[];
  canWrite: boolean;
  canDelete: boolean;
  onNotify: (msg: string) => void;
  onRefreshAudit: () => Promise<void>;
}

export default function MarksAnalyticsPanel({
  students,
  canWrite,
  canDelete,
  onNotify,
  onRefreshAudit,
}: MarksAnalyticsPanelProps) {
  // Analytics filters
  const [paperFilter, setPaperFilter] = useState("all");
  const [centerFilter, setCenterFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");
  const [ledgerSearch, setLedgerSearch] = useState("");

  // Loaded data
  const [papers, setPapers] = useState<PaperSummary[]>([]);
  const [entries, setEntries] = useState<EnrichedMarkEntry[]>([]);
  const [analytics, setAnalytics] = useState<MarksAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Entry studio mode: single vs bulk
  const [entryMode, setEntryMode] = useState<"single" | "bulk">("single");
  const [paperMode, setPaperMode] = useState<"existing" | "new">("new");
  const [selectedPaperId, setSelectedPaperId] = useState("");
  const [newPaperTitle, setNewPaperTitle] = useState("");
  const [newPaperBatch, setNewPaperBatch] = useState<string>(BATCH_OPTIONS[0]);
  const [newPaperMax, setNewPaperMax] = useState("100");
  const [newPaperDate, setNewPaperDate] = useState("");

  // Single student form
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [singleMarks, setSingleMarks] = useState("");
  const [singleRemarks, setSingleRemarks] = useState("");

  // Bulk marksheet state
  const [bulkCenter, setBulkCenter] = useState("all");
  const [bulkBatch, setBulkBatch] = useState("all");
  const [bulkInputs, setBulkInputs] = useState<
    Record<string, { marks: string; remarks: string }>
  >({});

  const [saving, setSaving] = useState(false);

  const fetchMarks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        paperId: paperFilter,
        center: centerFilter,
        batch: batchFilter,
      });
      const res = await fetch(`/api/admin/marks?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        papers?: PaperSummary[];
        entries?: EnrichedMarkEntry[];
        analytics?: MarksAnalyticsPayload;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Failed to load marks analytics.");
        return;
      }
      const nextPapers = data.papers ?? [];
      setPapers(nextPapers);
      setEntries(data.entries ?? []);
      setAnalytics(data.analytics ?? null);
      if (nextPapers.length > 0 && !selectedPaperId) {
        setSelectedPaperId(nextPapers[0].id);
      }
    } catch {
      setError("Network error while loading marks.");
    } finally {
      setLoading(false);
    }
  }, [paperFilter, centerFilter, batchFilter, selectedPaperId]);

  // Effect without synchronous setState before await (React 19 compliant)
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const qs = new URLSearchParams({
          paperId: paperFilter,
          center: centerFilter,
          batch: batchFilter,
        });
        const res = await fetch(`/api/admin/marks?${qs.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          papers?: PaperSummary[];
          entries?: EnrichedMarkEntry[];
          analytics?: MarksAnalyticsPayload;
          error?: string;
        };
        if (cancelled) return;
        if (res.ok) {
          const nextPapers = data.papers ?? [];
          setPapers(nextPapers);
          setEntries(data.entries ?? []);
          setAnalytics(data.analytics ?? null);
          if (nextPapers.length > 0) {
            setSelectedPaperId((prev) => prev || nextPapers[0].id);
          }
        } else {
          setError(data.error || "Failed to load marks analytics.");
        }
      } catch {
        if (!cancelled) {
          setError("Network error while loading marks.");
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [paperFilter, centerFilter, batchFilter]);

  const searchableStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.institute ?? "").toLowerCase().includes(q)
      );
    });
  }, [students, studentSearch]);

  const bulkStudents = useMemo(() => {
    return students.filter((s) => {
      if (bulkBatch !== "all" && s.batch !== bulkBatch) return false;
      if (
        bulkCenter !== "all" &&
        normalizeClassCenter(s.institute) !== bulkCenter
      ) {
        return false;
      }
      return true;
    });
  }, [students, bulkBatch, bulkCenter]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.studentName.toLowerCase().includes(q) ||
        e.studentUsername.toLowerCase().includes(q) ||
        e.paperTitle.toLowerCase().includes(q) ||
        e.center.toLowerCase().includes(q)
    );
  }, [entries, ledgerSearch]);

  const handleSaveSingleMark = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedStudentId) {
      setError("Please select a student.");
      return;
    }

    setSaving(true);
    try {
      const payload =
        paperMode === "existing" && selectedPaperId
          ? {
              paperId: selectedPaperId,
              studentId: selectedStudentId,
              marks: Number(singleMarks),
              remarks: singleRemarks,
            }
          : {
              paperTitle: newPaperTitle,
              batch: newPaperBatch,
              maxMarks: Number(newPaperMax),
              paperDate: newPaperDate || null,
              studentId: selectedStudentId,
              marks: Number(singleMarks),
              remarks: singleRemarks,
            };

      const res = await fetch("/api/admin/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        paper?: { id: string; title: string };
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Failed to save mark.");
        return;
      }

      if (data.paper?.id) {
        setSelectedPaperId(data.paper.id);
        setPaperMode("existing");
      }
      setSingleMarks("");
      setSingleRemarks("");
      await fetchMarks();
      await onRefreshAudit();
      onNotify(`Saved mark for ${data.paper?.title || "paper"}.`);
    } catch {
      setError("Network error while saving mark.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBulkMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const filledEntries = bulkStudents
      .map((s) => {
        const val = bulkInputs[s.id];
        if (!val || val.marks.trim() === "") return null;
        return {
          studentId: s.id,
          marks: Number(val.marks),
          remarks: val.remarks,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (filledEntries.length === 0) {
      setError("Enter marks for at least one student before saving.");
      return;
    }

    setSaving(true);
    try {
      const payload =
        paperMode === "existing" && selectedPaperId
          ? { paperId: selectedPaperId, entries: filledEntries }
          : {
              paperTitle: newPaperTitle,
              batch: newPaperBatch,
              maxMarks: Number(newPaperMax),
              paperDate: newPaperDate || null,
              entries: filledEntries,
            };

      const res = await fetch("/api/admin/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        savedCount?: number;
        paper?: { id: string; title: string };
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Failed to save bulk marks.");
        return;
      }

      if (data.paper?.id) {
        setSelectedPaperId(data.paper.id);
        setPaperMode("existing");
      }
      setBulkInputs({});
      await fetchMarks();
      await onRefreshAudit();
      onNotify(
        `Saved ${data.savedCount ?? filledEntries.length} student marks for ${
          data.paper?.title || "paper"
        }.`
      );
    } catch {
      setError("Network error while saving bulk marks.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMark = async (entry: EnrichedMarkEntry) => {
    if (
      !window.confirm(
        `Delete ${entry.studentName}'s mark (${entry.marks}/${entry.maxMarks}) for ${entry.paperTitle}?`
      )
    ) {
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/admin/marks/${entry.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to delete mark.");
        return;
      }
      await fetchMarks();
      await onRefreshAudit();
      onNotify(`Deleted mark entry for ${entry.studentName}.`);
    } catch {
      setError("Network error while deleting mark.");
    }
  };

  const handleLoadEntryForEdit = (entry: EnrichedMarkEntry) => {
    setEntryMode("single");
    setPaperMode("existing");
    setSelectedPaperId(entry.paperId);
    setSelectedStudentId(entry.studentId);
    setSingleMarks(String(entry.marks));
    setSingleRemarks(entry.remarks ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const overall = analytics?.overall;
  const maxDistCount = Math.max(
    1,
    ...(analytics?.distribution.map((d) => d.count) ?? [1])
  );

  return (
    <div className="space-y-8">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </div>
      )}

      {/* =================================================================
          1. MARKS ENTRY STUDIO (Gated by marks:write)
         ================================================================= */}
      {canWrite && (
        <section className="rounded-2xl border border-primary/30 bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
                Marks Entry Studio
              </span>
              <h2 className="mt-0.5 text-lg font-bold text-text">
                Add or Update Paper Marks
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface-alt p-1 sm:w-auto">
              <button
                type="button"
                onClick={() => setEntryMode("single")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  entryMode === "single"
                    ? "bg-surface text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Single Student
              </button>
              <button
                type="button"
                onClick={() => setEntryMode("bulk")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  entryMode === "bulk"
                    ? "bg-surface text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Class Marksheet (Bulk)
              </button>
            </div>
          </div>

          {/* Paper Selector / Creator */}
          <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface-alt p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                1. Target Paper
              </span>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPaperMode("new")}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold ${
                    paperMode === "new"
                      ? "bg-primary text-white"
                      : "bg-surface text-text-muted"
                  }`}
                >
                  + New Paper
                </button>
                {papers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPaperMode("existing")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold ${
                      paperMode === "existing"
                        ? "bg-primary text-white"
                        : "bg-surface text-text-muted"
                    }`}
                  >
                    Existing Paper ({papers.length})
                  </button>
                )}
              </div>
            </div>

            {paperMode === "existing" && papers.length > 0 ? (
              <select
                value={selectedPaperId}
                onChange={(e) => setSelectedPaperId(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-text outline-none focus:border-primary"
              >
                {papers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.batch} · Max {p.maxMarks})
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-text">
                    Paper Title
                  </label>
                  <input
                    type="text"
                    required
                    value={newPaperTitle}
                    onChange={(e) => setNewPaperTitle(e.target.value)}
                    placeholder="e.g. Paper 04 — Integration & Vectors"
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-text">
                    Batch
                  </label>
                  <select
                    value={newPaperBatch}
                    onChange={(e) => setNewPaperBatch(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text outline-none focus:border-primary"
                  >
                    {BATCH_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-text">
                      Max
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={newPaperMax}
                      onChange={(e) => setNewPaperMax(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-surface px-2.5 py-2 font-mono text-sm text-text outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-text">
                      Date
                    </label>
                    <input
                      type="date"
                      value={newPaperDate}
                      onChange={(e) => setNewPaperDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-surface px-2 py-2 text-xs text-text outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Single vs Bulk Entry Form */}
          {entryMode === "single" ? (
            <form onSubmit={handleSaveSingleMark} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-text">
                    2. Select Student
                  </label>
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Quick filter student by name/username..."
                    className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3 py-1.5 text-xs text-text outline-none focus:border-primary"
                  />
                  <select
                    required
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-border bg-surface-alt px-3 py-2 text-sm text-text outline-none focus:border-primary"
                  >
                    <option value="">-- Choose enrolled student --</option>
                    {searchableStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} (@{s.username}) ·{" "}
                        {normalizeClassCenter(s.institute)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-text">
                    3. Marks
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={1000}
                    required
                    value={singleMarks}
                    onChange={(e) => setSingleMarks(e.target.value)}
                    placeholder="e.g. 84"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3 py-2.5 font-mono text-base font-bold text-text outline-none focus:border-primary"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-text">
                    Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={singleRemarks}
                    onChange={(e) => setSingleRemarks(e.target.value)}
                    placeholder="e.g. Strong calculus; review Q6 vectors"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-primary-dark disabled:opacity-60"
                >
                  {saving ? "Saving Mark..." : "Save Student Mark"}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveBulkMarks} className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  2. Filter Marksheet ({bulkStudents.length} students)
                </span>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={bulkCenter}
                    onChange={(e) => setBulkCenter(e.target.value)}
                    className="rounded-xl border border-border bg-surface-alt px-3 py-1.5 text-xs font-semibold text-text outline-none focus:border-primary"
                  >
                    <option value="all">All Centers</option>
                    {KNOWN_CENTERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={bulkBatch}
                    onChange={(e) => setBulkBatch(e.target.value)}
                    className="rounded-xl border border-border bg-surface-alt px-3 py-1.5 text-xs font-semibold text-text outline-none focus:border-primary"
                  >
                    <option value="all">All Batches</option>
                    {BATCH_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-border bg-surface-alt p-3">
                {bulkStudents.length === 0 ? (
                  <p className="py-6 text-center text-xs text-text-muted">
                    No enrolled students in this center/batch filter.
                  </p>
                ) : (
                  bulkStudents.map((s) => {
                    const rowVal = bulkInputs[s.id] ?? {
                      marks: "",
                      remarks: "",
                    };
                    return (
                      <div
                        key={s.id}
                        className="grid items-center gap-2 rounded-lg border border-border bg-surface p-2.5 sm:grid-cols-12"
                      >
                        <div className="sm:col-span-5">
                          <p className="text-xs font-bold text-text">
                            {s.full_name}{" "}
                            <span className="font-mono font-normal text-primary">
                              @{s.username}
                            </span>
                          </p>
                          <p className="text-[10px] text-text-muted">
                            {normalizeClassCenter(s.institute)} · {s.batch}
                          </p>
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            max={1000}
                            placeholder="Marks"
                            value={rowVal.marks}
                            onChange={(e) =>
                              setBulkInputs((prev) => ({
                                ...prev,
                                [s.id]: {
                                  marks: e.target.value,
                                  remarks: rowVal.remarks,
                                },
                              }))
                            }
                            className="w-full rounded-lg border border-border bg-surface-alt px-2.5 py-1.5 font-mono text-xs font-bold text-text outline-none focus:border-primary"
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            placeholder="Optional remark..."
                            value={rowVal.remarks}
                            onChange={(e) =>
                              setBulkInputs((prev) => ({
                                ...prev,
                                [s.id]: {
                                  marks: rowVal.marks,
                                  remarks: e.target.value,
                                },
                              }))
                            }
                            className="w-full rounded-lg border border-border bg-surface-alt px-2.5 py-1.5 text-xs text-text outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-primary-dark disabled:opacity-60"
                >
                  {saving ? "Saving Marksheet..." : "Save Entered Marks"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* =================================================================
          2. CLASS & CENTER ANALYTICS DASHBOARD
         ================================================================= */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
              Performance Analytics
            </span>
            <h2 className="text-lg font-bold text-text sm:text-xl">
              Marks Breakdown by Class Center &amp; Overall
            </h2>
          </div>

          {/* Analytics Filter Bar */}
          <div className="grid gap-2 sm:grid-cols-3">
            <select
              value={paperFilter}
              onChange={(e) => setPaperFilter(e.target.value)}
              className="rounded-xl border border-border bg-surface-alt px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
            >
              <option value="all">All Papers (Overall)</option>
              {papers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.batch})
                </option>
              ))}
            </select>

            <select
              value={centerFilter}
              onChange={(e) => setCenterFilter(e.target.value)}
              className="rounded-xl border border-border bg-surface-alt px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
            >
              <option value="all">Overall (All Centers)</option>
              {KNOWN_CENTERS.map((c) => (
                <option key={c} value={c}>
                  {c} Class
                </option>
              ))}
            </select>

            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="rounded-xl border border-border bg-surface-alt px-3 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
            >
              <option value="all">All Batches</option>
              {BATCH_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <span className="font-mono text-[11px] uppercase text-text-muted">
              Class Average
            </span>
            <p className="mt-1 font-mono text-2xl font-bold text-primary">
              {overall ? `${overall.average}%` : "0%"}
            </p>
            <p className="text-[11px] text-text-muted">
              Median: {overall?.median ?? 0}%
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <span className="font-mono text-[11px] uppercase text-text-muted">
              Highest (Max)
            </span>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {overall ? `${overall.max}%` : "0%"}
            </p>
            <p className="text-[11px] text-text-muted">
              {overall?.distinctionCount ?? 0} distinctions (75%+)
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <span className="font-mono text-[11px] uppercase text-text-muted">
              Lowest (Min)
            </span>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
              {overall ? `${overall.min}%` : "0%"}
            </p>
            <p className="text-[11px] text-text-muted">
              {overall?.passCount ?? 0} passed (35%+)
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <span className="font-mono text-[11px] uppercase text-text-muted">
              Total Graded
            </span>
            <p className="mt-1 font-mono text-2xl font-bold text-text">
              {overall?.count ?? 0}
            </p>
            <p className="text-[11px] text-text-muted">
              {centerFilter === "all" ? "Across all centers" : `${centerFilter} center`}
            </p>
          </div>
        </div>

        {/* Center Comparison + Histogram */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Center Comparison (Nugegoda, Gampaha, Kandy, Online) */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm lg:col-span-7">
            <h3 className="text-sm font-bold text-text">
              Center-by-Center Performance (Nugegoda · Gampaha · Kandy · Online)
            </h3>
            <p className="mt-0.5 text-xs text-text-muted">
              Compare average, max, and min scores across physical &amp; online
              classes.
            </p>

            <div className="mt-4 space-y-3.5">
              {(analytics?.byCenter ?? []).map((row) => (
                <div
                  key={row.center}
                  className="rounded-xl border border-border bg-surface-alt p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-text">
                      {row.center}{" "}
                      <span className="font-mono font-normal text-text-muted">
                        ({row.count} {row.count === 1 ? "entry" : "entries"})
                      </span>
                    </span>
                    <div className="flex gap-3 font-mono text-[11px]">
                      <span className="font-bold text-primary">
                        Avg {row.average}%
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Max {row.max}%
                      </span>
                      <span className="text-amber-600 dark:text-amber-400">
                        Min {row.min}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-indigo-400 transition-all duration-300"
                      style={{ width: `${Math.min(100, row.average)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Score Distribution + Top Performers */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
              <h3 className="text-sm font-bold text-text">
                Grade Distribution
              </h3>
              <div className="mt-4 space-y-2.5">
                {(analytics?.distribution ?? []).map((bucket) => (
                  <div key={bucket.label} className="space-y-1">
                    <div className="flex justify-between font-mono text-[11px]">
                      <span className="text-text-muted">{bucket.label}</span>
                      <span className="font-bold text-text">
                        {bucket.count}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-alt">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{
                          width: `${
                            bucket.count === 0
                              ? 0
                              : Math.round((bucket.count / maxDistCount) * 100)
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
              <h3 className="text-sm font-bold text-text">Top Performers</h3>
              {(analytics?.topPerformers ?? []).length === 0 ? (
                <p className="mt-2 text-xs text-text-muted">
                  No marks recorded for this filter yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {analytics?.topPerformers.map((top, idx) => (
                    <li
                      key={`${top.studentId}-${top.paperTitle}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-border bg-surface-alt px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-text">
                          #{idx + 1} · {top.studentName}
                        </p>
                        <p className="truncate text-[10px] text-text-muted">
                          {top.center} · {top.paperTitle}
                        </p>
                      </div>
                      <span className="ml-2 shrink-0 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {top.marks}/{top.maxMarks} ({top.percentage}%)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          3. RECORDED MARKS LEDGER
         ================================================================= */}
      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-base font-bold text-text">
            Recorded Student Marks ({filteredLedger.length})
          </h3>
          <input
            type="text"
            value={ledgerSearch}
            onChange={(e) => setLedgerSearch(e.target.value)}
            placeholder="Search recorded marks..."
            className="rounded-xl border border-border bg-surface-alt px-3.5 py-2 text-xs text-text outline-none focus:border-primary sm:w-64"
          />
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-text-muted">
            Loading marks...
          </div>
        ) : filteredLedger.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface-alt py-10 text-center text-sm text-text-muted">
            No paper marks recorded for this selection yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredLedger.map((entry) => {
              const grade = getGradeLabel(entry.percentage);
              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-text">
                        {entry.studentName}
                      </span>
                      <span className="font-mono text-xs text-primary">
                        @{entry.studentUsername}
                      </span>
                      <span className="rounded-full border border-border bg-surface-alt px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                        {entry.center}
                      </span>
                      <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                        {entry.paperTitle}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      Updated: {formatDateTime(entry.updatedAt)}
                      {entry.remarks ? ` · Note: "${entry.remarks}"` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-xl border border-border bg-surface-alt px-3 py-1.5 font-mono text-xs font-bold text-text">
                      {entry.marks} / {entry.maxMarks}{" "}
                      <span className="text-primary">({entry.percentage}%)</span>{" "}
                      · Grade {grade}
                    </span>

                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => handleLoadEntryForEdit(entry)}
                        className="cursor-pointer rounded-lg border border-border bg-surface-alt px-3 py-1.5 text-xs font-semibold text-text hover:border-primary"
                      >
                        Edit
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMark(entry)}
                        className="cursor-pointer rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

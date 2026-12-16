"use client";

import { useCallback, useEffect, useState } from "react";

interface PaperStatBlock {
  average: number;
  max: number;
  min: number;
  median?: number;
  count: number;
  rank: number;
  name?: string;
}

interface StudentPaperResult {
  id: string;
  paperId: string;
  paperTitle: string;
  batch: string;
  paperDate: string | null;
  marks: number;
  maxMarks: number;
  percentage: number;
  grade: "A" | "B" | "C" | "S" | "F";
  remarks: string | null;
  updatedAt: string;
  overall: PaperStatBlock;
  center: PaperStatBlock;
}

interface StudentMarksResponse {
  studentCenter: string;
  institute: string | null;
  summary: {
    papersCount: number;
    personalAverage: number;
    bestPercentage: number;
  };
  papers: StudentPaperResult[];
}

function gradeBadgeStyle(grade: StudentPaperResult["grade"]): string {
  switch (grade) {
    case "A":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
    case "B":
      return "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30";
    case "C":
      return "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30";
    case "S":
      return "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30";
    default:
      return "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30";
  }
}

export default function StudentMarksSection() {
  const [data, setData] = useState<StudentMarksResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshMarks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/marks", { cache: "no-store" });
      const payload = (await res.json()) as StudentMarksResponse & {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error || "Unable to load your paper marks.");
        return;
      }
      setData(payload);
    } catch {
      setError("Network error while loading marks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/portal/marks", { cache: "no-store" });
        const payload = (await res.json()) as StudentMarksResponse & {
          error?: string;
        };
        if (cancelled) return;
        if (res.ok) {
          setData(payload);
        } else {
          setError(payload.error || "Unable to load your paper marks.");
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
  }, []);

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
            Exam Performance &amp; Benchmarks
          </span>
          <h3 className="mt-0.5 text-lg font-bold text-text sm:text-xl">
            Your Paper Marks &amp; Class Statistics
          </h3>
          {data?.studentCenter && data.studentCenter !== "Other" && (
            <p className="mt-0.5 text-xs text-text-muted">
              Comparing your score against{" "}
              <span className="font-semibold text-text">
                {data.studentCenter} Class
              </span>{" "}
              and <span className="font-semibold text-text">Overall Cohort</span>
              .
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => refreshMarks()}
          disabled={loading}
          className="cursor-pointer self-start rounded-xl border border-border bg-surface-alt px-3.5 py-2 text-xs font-semibold text-text hover:border-primary disabled:opacity-60"
        >
          {loading ? "Refreshing..." : "Refresh Marks"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </div>
      )}

      {/* Personal Summary KPIs */}
      {data && data.papers.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-surface-alt p-3.5">
            <span className="font-mono text-[10px] uppercase text-text-muted">
              Papers Graded
            </span>
            <p className="mt-1 font-mono text-xl font-bold text-text">
              {data.summary.papersCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-alt p-3.5">
            <span className="font-mono text-[10px] uppercase text-text-muted">
              Your Average
            </span>
            <p className="mt-1 font-mono text-xl font-bold text-primary">
              {data.summary.personalAverage}%
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-alt p-3.5">
            <span className="font-mono text-[10px] uppercase text-text-muted">
              Best Score
            </span>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {data.summary.bestPercentage}%
            </p>
          </div>
        </div>
      )}

      {/* Paper Cards */}
      {!data && !error ? (
        <div className="py-8 text-center text-sm text-text-muted">
          Loading your exam marks...
        </div>
      ) : data && data.papers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface-alt px-4 py-10 text-center text-sm text-text-muted">
          No paper marks have been published for your account yet. Once Ramal
          or an admin updates your marks, they will appear here automatically.
        </div>
      ) : (
        <div className="space-y-4">
          {data?.papers.map((paper) => {
            const minPct = Math.round((paper.overall.min / paper.maxMarks) * 100);
            const avgPct = Math.round(
              (paper.overall.average / paper.maxMarks) * 100
            );
            const maxPct = Math.round((paper.overall.max / paper.maxMarks) * 100);
            const myPct = Math.min(100, Math.round(paper.percentage));

            return (
              <article
                key={paper.id}
                className="rounded-2xl border border-border bg-surface-alt p-4 sm:p-5"
              >
                {/* Header Row */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-text">
                        {paper.paperTitle}
                      </h4>
                      <span className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[10px] text-text-muted">
                        {paper.batch}
                      </span>
                      {paper.paperDate && (
                        <span className="font-mono text-[11px] text-text-muted">
                          {paper.paperDate}
                        </span>
                      )}
                    </div>
                    {paper.remarks && (
                      <p className="mt-1 text-xs text-text-muted">
                        Teacher Remark:{" "}
                        <span className="font-medium text-text">
                          {paper.remarks}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 self-start sm:self-center">
                    <div className="text-right">
                      <span className="block font-mono text-lg font-extrabold text-text">
                        {paper.marks}{" "}
                        <span className="text-xs font-normal text-text-muted">
                          / {paper.maxMarks}
                        </span>
                      </span>
                      <span className="block font-mono text-[11px] font-semibold text-primary">
                        {paper.percentage}%
                      </span>
                    </div>
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border font-mono text-base font-extrabold ${gradeBadgeStyle(
                        paper.grade
                      )}`}
                    >
                      {paper.grade}
                    </span>
                  </div>
                </div>

                {/* Visual Range Position Bar */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between font-mono text-[10px] text-text-muted">
                    <span>0</span>
                    <span>
                      Overall Avg: {paper.overall.average} ({avgPct}%)
                    </span>
                    <span>{paper.maxMarks}</span>
                  </div>
                  <div className="relative h-3 w-full rounded-full bg-surface">
                    {/* Min-to-Max Cohort Span */}
                    <div
                      className="absolute top-0 h-full rounded-full bg-primary/20"
                      style={{
                        left: `${minPct}%`,
                        width: `${Math.max(2, maxPct - minPct)}%`,
                      }}
                    />
                    {/* Class Average Tick */}
                    <div
                      title={`Class Average: ${paper.overall.average}`}
                      className="absolute -top-0.5 h-4 w-0.5 bg-amber-500"
                      style={{ left: `${avgPct}%` }}
                    />
                    {/* Student's Own Mark Marker */}
                    <div
                      title={`Your Score: ${paper.marks}`}
                      className="absolute -top-1 h-5 w-2.5 -translate-x-1/2 rounded-full border-2 border-surface bg-primary shadow"
                      style={{ left: `${myPct}%` }}
                    />
                  </div>
                </div>

                {/* Overall vs Center Comparison Stats */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {/* Overall Class Stats */}
                  <div className="rounded-xl border border-border bg-surface p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-text-muted">
                        Overall Cohort ({paper.overall.count} students)
                      </span>
                      <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                        Rank #{paper.overall.rank}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center font-mono text-xs">
                      <div className="rounded-lg bg-surface-alt p-1.5">
                        <span className="block text-[10px] text-text-muted">
                          Avg
                        </span>
                        <span className="font-bold text-text">
                          {paper.overall.average}
                        </span>
                      </div>
                      <div className="rounded-lg bg-surface-alt p-1.5">
                        <span className="block text-[10px] text-text-muted">
                          Max
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {paper.overall.max}
                        </span>
                      </div>
                      <div className="rounded-lg bg-surface-alt p-1.5">
                        <span className="block text-[10px] text-text-muted">
                          Min
                        </span>
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          {paper.overall.min}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Student's Own Center Stats (Nugegoda / Gampaha / Online / etc.) */}
                  <div className="rounded-xl border border-border bg-surface p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-text-muted">
                        {paper.center.name || "Your"} Class ({paper.center.count}{" "}
                        students)
                      </span>
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        Rank #{paper.center.rank}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center font-mono text-xs">
                      <div className="rounded-lg bg-surface-alt p-1.5">
                        <span className="block text-[10px] text-text-muted">
                          Avg
                        </span>
                        <span className="font-bold text-text">
                          {paper.center.average}
                        </span>
                      </div>
                      <div className="rounded-lg bg-surface-alt p-1.5">
                        <span className="block text-[10px] text-text-muted">
                          Max
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {paper.center.max}
                        </span>
                      </div>
                      <div className="rounded-lg bg-surface-alt p-1.5">
                        <span className="block text-[10px] text-text-muted">
                          Min
                        </span>
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          {paper.center.min}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

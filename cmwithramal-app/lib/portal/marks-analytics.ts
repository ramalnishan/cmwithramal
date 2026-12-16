export const KNOWN_CENTERS = [
  "Nugegoda",
  "Gampaha",
  "Kandy",
  "Online",
] as const;

export type ClassCenter = (typeof KNOWN_CENTERS)[number] | "Other";

export function normalizeClassCenter(
  institute: string | null | undefined
): ClassCenter {
  const val = (institute ?? "").toLowerCase();
  if (val.includes("nugegoda") || val.includes("rotary")) return "Nugegoda";
  if (val.includes("gampaha") || val.includes("susipvan")) return "Gampaha";
  if (val.includes("kandy") || val.includes("apex")) return "Kandy";
  if (val.includes("online") || val.includes("zoom") || val.includes("studio")) {
    return "Online";
  }
  return "Other";
}

export interface ScoreSummaryStats {
  count: number;
  average: number;
  max: number;
  min: number;
  median: number;
  passCount: number; // >= 35%
  distinctionCount: number; // >= 75%
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeScoreSummary(scores: number[]): ScoreSummaryStats {
  if (scores.length === 0) {
    return {
      count: 0,
      average: 0,
      max: 0,
      min: 0,
      median: 0,
      passCount: 0,
      distinctionCount: 0,
    };
  }

  const sorted = [...scores].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];

  return {
    count: sorted.length,
    average: round2(sum / sorted.length),
    max: round2(sorted[sorted.length - 1]),
    min: round2(sorted[0]),
    median: round2(median),
    passCount: sorted.filter((s) => s >= 35).length,
    distinctionCount: sorted.filter((s) => s >= 75).length,
  };
}

export function computeRank(
  myScore: number,
  allScores: number[]
): { rank: number; total: number } {
  if (allScores.length === 0) return { rank: 1, total: 0 };
  const strictlyHigher = allScores.filter((s) => s > myScore).length;
  return { rank: strictlyHigher + 1, total: allScores.length };
}

export function getGradeLabel(percentage: number): "A" | "B" | "C" | "S" | "F" {
  if (percentage >= 75) return "A";
  if (percentage >= 65) return "B";
  if (percentage >= 55) return "C";
  if (percentage >= 35) return "S";
  return "F";
}

export interface AnalyticsMarkInput {
  id: string;
  studentId: string;
  studentName: string;
  studentUsername: string;
  batch: string;
  institute: string | null;
  center: ClassCenter;
  paperId: string;
  paperTitle: string;
  marks: number;
  maxMarks: number;
  percentage: number;
}

export interface CenterAnalyticsRow extends ScoreSummaryStats {
  center: string;
}

export interface DistributionBucket {
  label: string;
  min: number;
  max: number;
  count: number;
}

export interface MarksAnalyticsPayload {
  overall: ScoreSummaryStats;
  byCenter: CenterAnalyticsRow[];
  distribution: DistributionBucket[];
  topPerformers: Array<{
    studentId: string;
    studentName: string;
    studentUsername: string;
    center: ClassCenter;
    paperTitle: string;
    marks: number;
    maxMarks: number;
    percentage: number;
  }>;
}

export function buildMarksAnalytics(
  entries: AnalyticsMarkInput[]
): MarksAnalyticsPayload {
  const percentages = entries.map((e) => e.percentage);
  const overall = computeScoreSummary(percentages);

  // Center breakdown (always include Nugegoda, Gampaha, Kandy, Online + Other if present)
  const centerMap = new Map<string, number[]>();
  for (const c of KNOWN_CENTERS) {
    centerMap.set(c, []);
  }

  for (const entry of entries) {
    const existing = centerMap.get(entry.center) ?? [];
    existing.push(entry.percentage);
    centerMap.set(entry.center, existing);
  }

  const byCenter: CenterAnalyticsRow[] = Array.from(centerMap.entries())
    .filter(([center, vals]) => center !== "Other" || vals.length > 0)
    .map(([center, vals]) => ({
      center,
      ...computeScoreSummary(vals),
    }));

  const distribution: DistributionBucket[] = [
    { label: "0–34 (F)", min: 0, max: 34.999, count: 0 },
    { label: "35–54 (S)", min: 35, max: 54.999, count: 0 },
    { label: "55–64 (C)", min: 55, max: 64.999, count: 0 },
    { label: "65–74 (B)", min: 65, max: 74.999, count: 0 },
    { label: "75–100 (A)", min: 75, max: 1000, count: 0 },
  ];

  for (const p of percentages) {
    const bucket = distribution.find((b) => p >= b.min && p <= b.max);
    if (bucket) bucket.count += 1;
  }

  const topPerformers = [...entries]
    .sort((a, b) => b.percentage - a.percentage || b.marks - a.marks)
    .slice(0, 5)
    .map((e) => ({
      studentId: e.studentId,
      studentName: e.studentName,
      studentUsername: e.studentUsername,
      center: e.center,
      paperTitle: e.paperTitle,
      marks: e.marks,
      maxMarks: e.maxMarks,
      percentage: e.percentage,
    }));

  return {
    overall,
    byCenter,
    distribution,
    topPerformers,
  };
}

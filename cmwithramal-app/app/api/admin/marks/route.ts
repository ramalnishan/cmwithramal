import { NextResponse } from "next/server";
import {
  logAdminActivity,
  requireAdminAuthorization,
} from "@/lib/portal/admin-auth";
import {
  buildMarksAnalytics,
  normalizeClassCenter,
  round2,
  type AnalyticsMarkInput,
} from "@/lib/portal/marks-analytics";
import {
  supabaseSelect,
  supabaseUpsert,
} from "@/lib/portal/supabase";

interface PaperRow {
  id: string;
  title: string;
  batch: string;
  max_marks: number;
  paper_date: string | null;
  created_at: string;
}

interface StudentRow {
  id: string;
  username: string;
  full_name: string;
  batch: string;
  institute: string | null;
}

interface MarkRow {
  id: string;
  paper_id: string;
  student_id: string;
  marks: number;
  remarks: string | null;
  updated_at: string;
  created_at: string;
}

export async function GET(req: Request) {
  const auth = await requireAdminAuthorization({
    permission: "marks:read",
    actionName: "marks:read",
  });
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const paperIdFilter = searchParams.get("paperId") || "all";
    const batchFilter = searchParams.get("batch") || "all";
    const centerFilter = searchParams.get("center") || "all";

    const [papers, students, marksRows] = await Promise.all([
      supabaseSelect<PaperRow>(
        "papers",
        "select=id,title,batch,max_marks,paper_date,created_at&order=created_at.desc"
      ),
      supabaseSelect<StudentRow>(
        "internal_students",
        "select=id,username,full_name,batch,institute"
      ),
      supabaseSelect<MarkRow>(
        "student_paper_marks",
        "select=id,paper_id,student_id,marks,remarks,updated_at,created_at&order=updated_at.desc"
      ),
    ]);

    const paperMap = new Map(papers.map((p) => [p.id, p]));
    const studentMap = new Map(students.map((s) => [s.id, s]));

    const enrichedEntries = marksRows
      .map((m) => {
        const paper = paperMap.get(m.paper_id);
        const student = studentMap.get(m.student_id);
        if (!paper || !student) return null;

        const maxMarks = Number(paper.max_marks) || 100;
        const rawMarks = Number(m.marks);
        const percentage = round2((rawMarks / maxMarks) * 100);
        const center = normalizeClassCenter(student.institute);

        return {
          id: m.id,
          paperId: paper.id,
          paperTitle: paper.title,
          paperBatch: paper.batch,
          paperDate: paper.paper_date,
          maxMarks,
          studentId: student.id,
          studentUsername: student.username,
          studentName: student.full_name,
          studentBatch: student.batch,
          institute: student.institute,
          center,
          marks: rawMarks,
          percentage,
          remarks: m.remarks,
          updatedAt: m.updated_at,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    // Apply analytics filters
    const filtered = enrichedEntries.filter((e) => {
      if (paperIdFilter !== "all" && e.paperId !== paperIdFilter) return false;
      if (batchFilter !== "all" && e.paperBatch !== batchFilter) return false;
      if (centerFilter !== "all" && e.center !== centerFilter) return false;
      return true;
    });

    const analyticsInput: AnalyticsMarkInput[] = filtered.map((e) => ({
      id: e.id,
      studentId: e.studentId,
      studentName: e.studentName,
      studentUsername: e.studentUsername,
      batch: e.studentBatch,
      institute: e.institute,
      center: e.center,
      paperId: e.paperId,
      paperTitle: e.paperTitle,
      marks: e.marks,
      maxMarks: e.maxMarks,
      percentage: e.percentage,
    }));

    const analytics = buildMarksAnalytics(analyticsInput);

    return NextResponse.json({
      papers: papers.map((p) => ({
        id: p.id,
        title: p.title,
        batch: p.batch,
        maxMarks: Number(p.max_marks),
        paperDate: p.paper_date,
      })),
      entries: filtered,
      analytics,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load marks & analytics.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

interface MarkEntryInput {
  studentId: string;
  marks: number;
  remarks?: string;
}

export async function POST(req: Request) {
  const auth = await requireAdminAuthorization({
    permission: "marks:write",
    actionName: "marks:write",
    targetType: "student_paper_marks",
  });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      paperId?: string;
      paperTitle?: string;
      batch?: string;
      maxMarks?: number;
      paperDate?: string | null;
      studentId?: string;
      marks?: number;
      remarks?: string;
      entries?: MarkEntryInput[];
    };

    const entries: MarkEntryInput[] = Array.isArray(body.entries)
      ? body.entries
      : body.studentId !== undefined && body.marks !== undefined
      ? [
          {
            studentId: body.studentId,
            marks: body.marks,
            remarks: body.remarks,
          },
        ]
      : [];

    if (entries.length === 0) {
      return NextResponse.json(
        { error: "Please provide at least one student mark entry." },
        { status: 400 }
      );
    }

    let resolvedPaper: PaperRow | undefined;

    if (body.paperId) {
      const found = await supabaseSelect<PaperRow>(
        "papers",
        `id=eq.${encodeURIComponent(body.paperId)}&select=id,title,batch,max_marks,paper_date,created_at&limit=1`
      );
      resolvedPaper = found[0];
      if (!resolvedPaper) {
        return NextResponse.json(
          { error: "Selected paper was not found." },
          { status: 404 }
        );
      }
    } else {
      const title = (body.paperTitle ?? "").trim();
      const batch = (body.batch ?? "2026 A/L").trim();
      const maxMarks = Number(body.maxMarks ?? 100);

      if (title.length < 2) {
        return NextResponse.json(
          { error: "Please enter a valid paper name (e.g. Paper 01 - Calculus)." },
          { status: 400 }
        );
      }
      if (!Number.isFinite(maxMarks) || maxMarks <= 0 || maxMarks > 1000) {
        return NextResponse.json(
          { error: "Max marks must be between 1 and 1000." },
          { status: 400 }
        );
      }

      const upsertedPapers = await supabaseUpsert<PaperRow>(
        "papers",
        {
          title,
          batch,
          max_marks: maxMarks,
          paper_date: body.paperDate || null,
          created_by: auth.admin.id,
        },
        "title,batch"
      );
      resolvedPaper = upsertedPapers[0];
    }

    if (!resolvedPaper) {
      throw new Error("Could not resolve paper record.");
    }

    const paperMax = Number(resolvedPaper.max_marks) || 100;

    for (const entry of entries) {
      const num = Number(entry.marks);
      if (!entry.studentId || !Number.isFinite(num) || num < 0 || num > paperMax) {
        return NextResponse.json(
          {
            error: `Each mark must be a number between 0 and ${paperMax}.`,
          },
          { status: 400 }
        );
      }
    }

    const savedRows: MarkRow[] = [];
    for (const entry of entries) {
      const res = await supabaseUpsert<MarkRow>(
        "student_paper_marks",
        {
          paper_id: resolvedPaper.id,
          student_id: entry.studentId,
          marks: Number(entry.marks),
          remarks: entry.remarks?.trim() || null,
          updated_by: auth.admin.id,
        },
        "paper_id,student_id"
      );
      if (res[0]) savedRows.push(res[0]);
    }

    await logAdminActivity({
      actor: auth.admin,
      action: "marks:write",
      targetType: "paper",
      targetId: resolvedPaper.id,
      targetLabel: `${resolvedPaper.title} (${resolvedPaper.batch})`,
      details: {
        entries_saved: savedRows.length,
        max_marks: paperMax,
      },
    });

    return NextResponse.json({
      ok: true,
      paper: {
        id: resolvedPaper.id,
        title: resolvedPaper.title,
        batch: resolvedPaper.batch,
        maxMarks: paperMax,
      },
      savedCount: savedRows.length,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save marks.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

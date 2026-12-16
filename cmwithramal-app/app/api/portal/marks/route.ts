import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/portal/session";
import {
  computeRank,
  computeScoreSummary,
  getGradeLabel,
  normalizeClassCenter,
  round2,
} from "@/lib/portal/marks-analytics";
import { supabaseSelect } from "@/lib/portal/supabase";

interface StudentProfileRow {
  id: string;
  batch: string;
  institute: string | null;
}

interface StudentMarkRow {
  id: string;
  paper_id: string;
  student_id: string;
  marks: number;
  remarks: string | null;
  updated_at: string;
}

interface PaperRow {
  id: string;
  title: string;
  batch: string;
  max_marks: number;
  paper_date: string | null;
}

interface CohortMarkRow {
  paper_id: string;
  student_id: string;
  marks: number;
}

interface CohortStudentInstituteRow {
  id: string;
  institute: string | null;
}

export async function GET() {
  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to view your marks." },
      { status: 401 }
    );
  }

  if (session.studentType !== "internal") {
    return NextResponse.json(
      { error: "Paper marks are available only for enrolled class students." },
      { status: 403 }
    );
  }

  try {
    const [profileRows, myMarks] = await Promise.all([
      supabaseSelect<StudentProfileRow>(
        "internal_students",
        `id=eq.${encodeURIComponent(session.id)}&select=id,batch,institute&limit=1`
      ),
      supabaseSelect<StudentMarkRow>(
        "student_paper_marks",
        `student_id=eq.${encodeURIComponent(session.id)}&select=id,paper_id,student_id,marks,remarks,updated_at&order=updated_at.desc`
      ),
    ]);

    const currentProfile = profileRows[0];
    const studentInstitute = currentProfile?.institute ?? session.institute ?? null;
    const studentCenter = normalizeClassCenter(studentInstitute);

    if (myMarks.length === 0) {
      return NextResponse.json({
        studentCenter,
        institute: studentInstitute,
        summary: {
          papersCount: 0,
          personalAverage: 0,
          bestPercentage: 0,
        },
        papers: [],
      });
    }

    const paperIds = Array.from(new Set(myMarks.map((m) => m.paper_id)));
    const inClause = `(${paperIds.map((id) => encodeURIComponent(id)).join(",")})`;

    const [papers, allMarksForPapers, allStudents] = await Promise.all([
      supabaseSelect<PaperRow>(
        "papers",
        `id=in.${inClause}&select=id,title,batch,max_marks,paper_date`
      ),
      supabaseSelect<CohortMarkRow>(
        "student_paper_marks",
        `paper_id=in.${inClause}&select=paper_id,student_id,marks`
      ),
      supabaseSelect<CohortStudentInstituteRow>(
        "internal_students",
        "select=id,institute"
      ),
    ]);

    const paperMap = new Map(papers.map((p) => [p.id, p]));
    const instituteMap = new Map(allStudents.map((s) => [s.id, s.institute]));

    const results = myMarks
      .map((mine) => {
        const paper = paperMap.get(mine.paper_id);
        if (!paper) return null;

        const maxMarks = Number(paper.max_marks) || 100;
        const myRaw = Number(mine.marks);
        const myPct = round2((myRaw / maxMarks) * 100);

        const paperCohort = allMarksForPapers.filter(
          (row) => row.paper_id === paper.id
        );

        const overallRawScores = paperCohort.map((r) => Number(r.marks));
        const overallSummary = computeScoreSummary(overallRawScores);
        const overallRank = computeRank(myRaw, overallRawScores);

        const centerRawScores = paperCohort
          .filter(
            (r) =>
              normalizeClassCenter(instituteMap.get(r.student_id)) ===
              studentCenter
          )
          .map((r) => Number(r.marks));

        const centerSummary = computeScoreSummary(centerRawScores);
        const centerRank = computeRank(myRaw, centerRawScores);

        return {
          id: mine.id,
          paperId: paper.id,
          paperTitle: paper.title,
          batch: paper.batch,
          paperDate: paper.paper_date,
          marks: myRaw,
          maxMarks,
          percentage: myPct,
          grade: getGradeLabel(myPct),
          remarks: mine.remarks,
          updatedAt: mine.updated_at,
          overall: {
            average: overallSummary.average,
            max: overallSummary.max,
            min: overallSummary.min,
            median: overallSummary.median,
            count: overallSummary.count,
            rank: overallRank.rank,
          },
          center: {
            name: studentCenter,
            average: centerSummary.average,
            max: centerSummary.max,
            min: centerSummary.min,
            count: centerSummary.count,
            rank: centerRank.rank,
          },
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const personalPcts = results.map((r) => r.percentage);
    const personalAverage =
      personalPcts.length > 0
        ? round2(
            personalPcts.reduce((acc, v) => acc + v, 0) / personalPcts.length
          )
        : 0;
    const bestPercentage =
      personalPcts.length > 0 ? Math.max(...personalPcts) : 0;

    return NextResponse.json({
      studentCenter,
      institute: studentInstitute,
      summary: {
        papersCount: results.length,
        personalAverage,
        bestPercentage,
      },
      papers: results,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load your marks.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

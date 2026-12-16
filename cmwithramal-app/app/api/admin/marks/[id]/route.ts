import { NextResponse } from "next/server";
import {
  logAdminActivity,
  requireAdminAuthorization,
} from "@/lib/portal/admin-auth";
import { supabaseDelete, supabaseSelect } from "@/lib/portal/supabase";

interface MarkLookupRow {
  id: string;
  paper_id: string;
  student_id: string;
  marks: number;
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const rows = await supabaseSelect<MarkLookupRow>(
      "student_paper_marks",
      `id=eq.${encodeURIComponent(id)}&select=id,paper_id,student_id,marks&limit=1`
    );
    const existing = rows[0];

    const auth = await requireAdminAuthorization({
      permission: "marks:delete",
      actionName: "marks:delete",
      targetType: "student_paper_marks",
      targetId: id,
      targetLabel: existing ? `Mark ${existing.marks}` : id,
    });
    if (!auth.ok) return auth.response;

    if (!existing) {
      return NextResponse.json(
        { error: "Mark record not found." },
        { status: 404 }
      );
    }

    await supabaseDelete(
      "student_paper_marks",
      `id=eq.${encodeURIComponent(id)}`
    );

    await logAdminActivity({
      actor: auth.admin,
      action: "marks:delete",
      targetType: "student_paper_marks",
      targetId: id,
      targetLabel: `Mark ${existing.marks}`,
      details: {
        paper_id: existing.paper_id,
        student_id: existing.student_id,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to delete mark.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

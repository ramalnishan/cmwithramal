import { NextResponse } from "next/server";
import {
  logAdminActivity,
  requireAdminAuthorization,
} from "@/lib/portal/admin-auth";
import { supabaseDelete, supabaseSelect } from "@/lib/portal/supabase";

interface ExternalRow {
  id: string;
  full_name: string;
  phone: string;
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const rows = await supabaseSelect<ExternalRow>(
      "external_students",
      `id=eq.${encodeURIComponent(id)}&select=id,full_name,phone&limit=1`
    );
    const existing = rows[0];
    const targetLabel = existing
      ? `${existing.full_name} (${existing.phone})`
      : id;

    const auth = await requireAdminAuthorization({
      permission: "students:delete",
      actionName: "students:delete",
      targetType: "external_student",
      targetId: id,
      targetLabel,
    });
    if (!auth.ok) return auth.response;

    if (!existing) {
      return NextResponse.json(
        { error: "External student not found." },
        { status: 404 }
      );
    }

    await supabaseDelete(
      "external_students",
      `id=eq.${encodeURIComponent(id)}`
    );

    await logAdminActivity({
      actor: auth.admin,
      action: "students:delete",
      targetType: "external_student",
      targetId: id,
      targetLabel,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to delete external student.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

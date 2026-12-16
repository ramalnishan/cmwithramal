import { NextResponse } from "next/server";
import {
  logAdminActivity,
  requireAdminAuthorization,
} from "@/lib/portal/admin-auth";
import { hasAdminPermission } from "@/lib/portal/admin-permissions";
import { normalizeSriLankaPhone } from "@/lib/portal/phone";
import {
  supabaseDelete,
  supabaseRpc,
  supabaseSelect,
  supabaseUpdate,
} from "@/lib/portal/supabase";
import { sendSmsViaTextLk } from "@/lib/portal/textlk";

interface InternalStudentRow {
  id: string;
  username: string;
  full_name: string;
  batch: string;
  institute: string | null;
  phone: string | null;
  is_active: boolean;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      fullName?: string;
      batch?: string;
      institute?: string | null;
      phone?: string | null;
      isActive?: boolean;
      newPassword?: string;
      sendSms?: boolean;
    };

    // Fetch existing record for clear audit labeling
    const existingRows = await supabaseSelect<InternalStudentRow>(
      "internal_students",
      `id=eq.${encodeURIComponent(id)}&select=id,username,full_name,batch,institute,phone,is_active&limit=1`
    );
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json(
        { error: "Enrolled student not found." },
        { status: 404 }
      );
    }

    const targetLabel = `${existing.full_name} (@${existing.username})`;

    // 1. Handle Password Reset
    if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
      const auth = await requireAdminAuthorization({
        permission: "students:reset_password",
        actionName: "students:reset_password",
        targetType: "internal_student",
        targetId: id,
        targetLabel,
      });
      if (!auth.ok) return auth.response;

      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters long." },
          { status: 400 }
        );
      }

      const sendSms = Boolean(body.sendSms);
      if (sendSms) {
        if (!hasAdminPermission(auth.admin, "sms:send_credentials")) {
          await logAdminActivity({
            actor: auth.admin,
            action: "sms:send_credentials",
            targetType: "internal_student",
            targetId: id,
            targetLabel,
            details: { missing_permission: "sms:send_credentials" },
            status: "denied",
          });
          return NextResponse.json(
            { error: "Permission denied (sms:send_credentials)." },
            { status: 403 }
          );
        }
        if (!existing.phone) {
          return NextResponse.json(
            {
              error:
                "This student does not have a phone number saved. Add one before sending SMS.",
            },
            { status: 400 }
          );
        }
      }

      await supabaseRpc<boolean>("admin_reset_internal_student_password", {
        p_student_id: id,
        p_new_password: body.newPassword,
      });

      let smsSent = false;
      let smsError: string | null = null;

      if (sendSms && existing.phone) {
        try {
          const msg = `CMwithRamal Password Reset — Username: ${existing.username}, New Password: ${body.newPassword}. Sign in at /student-portal`;
          await sendSmsViaTextLk(existing.phone, msg);
          smsSent = true;
        } catch (err) {
          smsError =
            err instanceof Error ? err.message : "Failed to send SMS.";
        }
      }

      await logAdminActivity({
        actor: auth.admin,
        action: "students:reset_password",
        targetType: "internal_student",
        targetId: id,
        targetLabel,
        details: { sms_requested: sendSms, sms_sent: smsSent, sms_error: smsError },
      });

      return NextResponse.json({
        ok: true,
        smsSent,
        smsError,
      });
    }

    // 2. Handle Status Toggle (Activate / Suspend)
    if (
      typeof body.isActive === "boolean" &&
      body.fullName === undefined &&
      body.batch === undefined
    ) {
      const auth = await requireAdminAuthorization({
        permission: "students:toggle_status",
        actionName: "students:toggle_status",
        targetType: "internal_student",
        targetId: id,
        targetLabel,
      });
      if (!auth.ok) return auth.response;

      const updated = await supabaseUpdate<InternalStudentRow>(
        "internal_students",
        `id=eq.${encodeURIComponent(id)}`,
        { is_active: body.isActive }
      );

      await logAdminActivity({
        actor: auth.admin,
        action: "students:toggle_status",
        targetType: "internal_student",
        targetId: id,
        targetLabel,
        details: { is_active: body.isActive },
      });

      return NextResponse.json({ student: updated[0] });
    }

    // 3. Handle Profile Update
    const auth = await requireAdminAuthorization({
      permission: "students:update",
      actionName: "students:update",
      targetType: "internal_student",
      targetId: id,
      targetLabel,
    });
    if (!auth.ok) return auth.response;

    const patch: Record<string, unknown> = {};
    if (typeof body.fullName === "string") {
      if (body.fullName.trim().length < 2) {
        return NextResponse.json(
          { error: "Full name must be at least 2 characters." },
          { status: 400 }
        );
      }
      patch.full_name = body.fullName.trim();
    }
    if (typeof body.batch === "string") {
      patch.batch = body.batch.trim();
    }
    if (body.institute !== undefined) {
      patch.institute = body.institute ? body.institute.trim() : null;
    }
    if (body.phone !== undefined) {
      if (!body.phone) {
        patch.phone = null;
      } else {
        const normalized = normalizeSriLankaPhone(body.phone);
        if (!normalized) {
          return NextResponse.json(
            { error: "Please enter a valid Sri Lankan mobile number." },
            { status: 400 }
          );
        }
        patch.phone = normalized;
      }
    }
    if (typeof body.isActive === "boolean") {
      patch.is_active = body.isActive;
    }

    const updated = await supabaseUpdate<InternalStudentRow>(
      "internal_students",
      `id=eq.${encodeURIComponent(id)}`,
      patch
    );

    await logAdminActivity({
      actor: auth.admin,
      action: "students:update",
      targetType: "internal_student",
      targetId: id,
      targetLabel,
      details: { updated_fields: Object.keys(patch) },
    });

    return NextResponse.json({ student: updated[0] });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update student.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const existingRows = await supabaseSelect<InternalStudentRow>(
      "internal_students",
      `id=eq.${encodeURIComponent(id)}&select=id,username,full_name&limit=1`
    );
    const existing = existingRows[0];
    const targetLabel = existing
      ? `${existing.full_name} (@${existing.username})`
      : id;

    const auth = await requireAdminAuthorization({
      permission: "students:delete",
      actionName: "students:delete",
      targetType: "internal_student",
      targetId: id,
      targetLabel,
    });
    if (!auth.ok) return auth.response;

    if (!existing) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    await supabaseDelete(
      "internal_students",
      `id=eq.${encodeURIComponent(id)}`
    );

    await logAdminActivity({
      actor: auth.admin,
      action: "students:delete",
      targetType: "internal_student",
      targetId: id,
      targetLabel,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to delete student.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

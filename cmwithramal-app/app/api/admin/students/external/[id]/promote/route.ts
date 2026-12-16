import { NextResponse } from "next/server";
import {
  logAdminActivity,
  requireAdminAuthorization,
} from "@/lib/portal/admin-auth";
import { hasAdminPermission } from "@/lib/portal/admin-permissions";
import { supabaseRpc, supabaseSelect } from "@/lib/portal/supabase";
import { sendSmsViaTextLk } from "@/lib/portal/textlk";

interface ExternalStudentRow {
  id: string;
  full_name: string;
  phone: string;
  grade: string;
}

interface CreatedInternalRow {
  id: string;
  username: string;
  full_name: string;
  batch: string;
  institute: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const extRows = await supabaseSelect<ExternalStudentRow>(
      "external_students",
      `id=eq.${encodeURIComponent(id)}&select=id,full_name,phone,grade&limit=1`
    );
    const ext = extRows[0];
    if (!ext) {
      return NextResponse.json(
        { error: "External student not found." },
        { status: 404 }
      );
    }

    const auth = await requireAdminAuthorization({
      permission: "students:promote",
      actionName: "students:promote",
      targetType: "external_student",
      targetId: id,
      targetLabel: `${ext.full_name} (${ext.phone})`,
    });
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      username?: string;
      password?: string;
      batch?: string;
      institute?: string;
      sendSms?: boolean;
    };

    const username = (body.username ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const batch = (body.batch ?? ext.grade).trim();
    const institute = (body.institute ?? "").trim();
    const sendSms = Boolean(body.sendSms);

    if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–32 characters using lowercase letters, numbers, '_', '.', or '-'.",
        },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    if (sendSms && !hasAdminPermission(auth.admin, "sms:send_credentials")) {
      await logAdminActivity({
        actor: auth.admin,
        action: "sms:send_credentials",
        targetType: "external_student",
        targetId: id,
        targetLabel: ext.full_name,
        details: { missing_permission: "sms:send_credentials" },
        status: "denied",
      });
      return NextResponse.json(
        { error: "Permission denied (sms:send_credentials)." },
        { status: 403 }
      );
    }

    const createdRows = await supabaseRpc<CreatedInternalRow[]>(
      "admin_create_internal_student",
      {
        p_username: username,
        p_password: password,
        p_full_name: ext.full_name,
        p_batch: batch,
        p_institute: institute || null,
        p_phone: ext.phone,
      }
    );

    const created = createdRows?.[0];
    if (!created) {
      throw new Error("Could not create enrolled student record.");
    }

    let smsSent = false;
    let smsError: string | null = null;

    if (sendSms && ext.phone) {
      try {
        const msg = `Congratulations! You are now enrolled in CMwithRamal (${batch}). Login at /student-portal — Username: ${created.username}, Password: ${password}`;
        await sendSmsViaTextLk(ext.phone, msg);
        smsSent = true;
      } catch (err) {
        smsError =
          err instanceof Error ? err.message : "Failed to send SMS.";
      }
    }

    await logAdminActivity({
      actor: auth.admin,
      action: "students:promote",
      targetType: "internal_student",
      targetId: created.id,
      targetLabel: `${created.full_name} (@${created.username})`,
      details: {
        from_external_id: ext.id,
        batch: created.batch,
        institute: created.institute,
        sms_requested: sendSms,
        sms_sent: smsSent,
        sms_error: smsError,
      },
    });

    return NextResponse.json({
      student: created,
      smsSent,
      smsError,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to promote student.";
    const status =
      message.includes("23505") || message.toLowerCase().includes("duplicate")
        ? 409
        : 500;
    return NextResponse.json(
      {
        error:
          status === 409
            ? "That username is already taken. Please choose another."
            : message,
      },
      { status }
    );
  }
}

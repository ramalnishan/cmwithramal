import { NextResponse } from "next/server";
import {
  logAdminActivity,
  requireAdminAuthorization,
} from "@/lib/portal/admin-auth";
import { hasAdminPermission } from "@/lib/portal/admin-permissions";
import { normalizeSriLankaPhone } from "@/lib/portal/phone";
import { supabaseRpc } from "@/lib/portal/supabase";
import { sendSmsViaTextLk } from "@/lib/portal/textlk";

interface CreatedStudentRow {
  id: string;
  username: string;
  full_name: string;
  batch: string;
  institute: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

export async function POST(req: Request) {
  const auth = await requireAdminAuthorization({
    permission: "students:create",
    actionName: "students:create",
    targetType: "internal_student",
  });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      username?: string;
      password?: string;
      fullName?: string;
      batch?: string;
      institute?: string;
      phone?: string;
      sendSms?: boolean;
    };

    const username = (body.username ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const fullName = (body.fullName ?? "").trim();
    const batch = (body.batch ?? "2026 A/L").trim();
    const institute = (body.institute ?? "").trim();
    const rawPhone = (body.phone ?? "").trim();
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

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: "Please enter the student's full name." },
        { status: 400 }
      );
    }

    let normalizedPhone: string | null = null;
    if (rawPhone) {
      normalizedPhone = normalizeSriLankaPhone(rawPhone);
      if (!normalizedPhone) {
        return NextResponse.json(
          { error: "Phone number must be a valid Sri Lankan mobile (e.g. 0771234567)." },
          { status: 400 }
        );
      }
    }

    if (sendSms) {
      if (!hasAdminPermission(auth.admin, "sms:send_credentials")) {
        await logAdminActivity({
          actor: auth.admin,
          action: "sms:send_credentials",
          targetType: "internal_student",
          targetLabel: username,
          details: { missing_permission: "sms:send_credentials" },
          status: "denied",
        });
        return NextResponse.json(
          {
            error:
              "Permission denied (sms:send_credentials). You cannot send SMS credentials.",
          },
          { status: 403 }
        );
      }
      if (!normalizedPhone) {
        return NextResponse.json(
          { error: "A valid phone number is required to send SMS credentials." },
          { status: 400 }
        );
      }
    }

    const rows = await supabaseRpc<CreatedStudentRow[]>(
      "admin_create_internal_student",
      {
        p_username: username,
        p_password: password,
        p_full_name: fullName,
        p_batch: batch,
        p_institute: institute || null,
        p_phone: normalizedPhone,
      }
    );

    const created = rows?.[0];
    if (!created) {
      throw new Error("Student record was not returned.");
    }

    let smsSent = false;
    let smsError: string | null = null;

    if (sendSms && normalizedPhone) {
      try {
        const msg = `Welcome to CMwithRamal (${batch})! Your Student Portal login — Username: ${created.username}, Password: ${password}. Sign in at /student-portal`;
        await sendSmsViaTextLk(normalizedPhone, msg);
        smsSent = true;
      } catch (err) {
        smsError =
          err instanceof Error ? err.message : "Failed to send Text.lk SMS.";
      }
    }

    await logAdminActivity({
      actor: auth.admin,
      action: "students:create",
      targetType: "internal_student",
      targetId: created.id,
      targetLabel: `${created.full_name} (@${created.username})`,
      details: {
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
      err instanceof Error ? err.message : "Failed to create student.";
    const status = message.includes("23505") || message.toLowerCase().includes("duplicate")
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

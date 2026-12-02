import { NextResponse } from "next/server";
import { normalizeSriLankaPhone } from "@/lib/portal/phone";
import {
  hashOtp,
  setPortalSessionCookie,
  type PortalSessionUser,
} from "@/lib/portal/session";
import {
  supabaseSelect,
  supabaseUpdate,
  supabaseUpsert,
} from "@/lib/portal/supabase";

interface SmsVerificationRow {
  id: string;
  phone: string;
  full_name: string | null;
  grade: string | null;
  otp_hash: string;
  attempts: number;
  expires_at: string;
  consumed_at: string | null;
}

interface ExternalStudentRow {
  id: string;
  full_name: string;
  phone: string;
  grade: string;
}

const MAX_ATTEMPTS = 5;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      phone?: string;
      otp?: string;
    };

    const normalizedPhone = normalizeSriLankaPhone(body.phone ?? "");
    const otp = (body.otp ?? "").replace(/\s+/g, "");

    if (!normalizedPhone || !/^[0-9]{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "Please enter a valid 6-digit verification code." },
        { status: 400 }
      );
    }

    const records = await supabaseSelect<SmsVerificationRow>(
      "sms_verifications",
      `phone=eq.${encodeURIComponent(
        normalizedPhone
      )}&consumed_at=is.null&order=created_at.desc&limit=1`
    );

    const record = records[0];
    if (!record) {
      return NextResponse.json(
        {
          error:
            "No active verification code found. Please request a new SMS code.",
        },
        { status: 400 }
      );
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: "This verification code has expired. Please request a new one." },
        { status: 400 }
      );
    }

    if (record.attempts >= MAX_ATTEMPTS) {
      return NextResponse.json(
        {
          error:
            "Too many incorrect attempts. Please request a new SMS verification code.",
        },
        { status: 429 }
      );
    }

    const submittedHash = hashOtp(normalizedPhone, otp);
    if (submittedHash !== record.otp_hash) {
      await supabaseUpdate(
        "sms_verifications",
        `id=eq.${encodeURIComponent(record.id)}`,
        { attempts: record.attempts + 1 }
      );
      return NextResponse.json(
        { error: "Incorrect SMS code. Please check and try again." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();

    // Mark OTP as consumed
    await supabaseUpdate(
      "sms_verifications",
      `id=eq.${encodeURIComponent(record.id)}`,
      { consumed_at: nowIso }
    );

    // Upsert external student record and mark verified
    const upserted = await supabaseUpsert<ExternalStudentRow>(
      "external_students",
      {
        phone: normalizedPhone,
        full_name: record.full_name || "External Student",
        grade: record.grade || "Grade 12 (2027 A/L)",
        phone_verified: true,
        verified_at: nowIso,
        last_login_at: nowIso,
      },
      "phone"
    );

    const student = upserted[0];
    if (!student) {
      throw new Error("Could not create external student profile.");
    }

    const sessionUser: Omit<PortalSessionUser, "exp"> = {
      id: student.id,
      studentType: "external",
      fullName: student.full_name,
      phone: student.phone,
      grade: student.grade,
    };

    await setPortalSessionCookie(sessionUser);

    return NextResponse.json({ user: sessionUser });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to verify SMS code.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import {
  formatSriLankaPhone,
  normalizeSriLankaPhone,
} from "@/lib/portal/phone";
import { generateSixDigitOtp, hashOtp } from "@/lib/portal/session";
import { supabaseInsert, supabaseSelect } from "@/lib/portal/supabase";
import { sendSmsViaTextLk } from "@/lib/portal/textlk";

interface ExternalStudentRow {
  id: string;
  full_name: string;
  phone: string;
  grade: string;
  phone_verified: boolean;
}

interface SmsVerificationRow {
  id: string;
  created_at: string;
}

const RESEND_COOLDOWN_SECONDS = 60;
const OTP_EXPIRY_MINUTES = 5;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      mode?: "register" | "login";
      fullName?: string;
      phone?: string;
      grade?: string;
    };

    const mode = body.mode === "login" ? "login" : "register";
    const fullName = body.fullName?.trim() ?? "";
    const grade = body.grade?.trim() ?? "";
    const normalizedPhone = normalizeSriLankaPhone(body.phone ?? "");

    if (!normalizedPhone) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid Sri Lankan mobile number (e.g. 077 123 4567).",
        },
        { status: 400 }
      );
    }

    if (mode === "register") {
      if (fullName.length < 2) {
        return NextResponse.json(
          { error: "Please enter your full name." },
          { status: 400 }
        );
      }
      if (!grade) {
        return NextResponse.json(
          { error: "Please select your grade or A/L batch." },
          { status: 400 }
        );
      }
    }

    // Check existing external student record
    const existingStudents = await supabaseSelect<ExternalStudentRow>(
      "external_students",
      `phone=eq.${encodeURIComponent(normalizedPhone)}&select=id,full_name,phone,grade,phone_verified&limit=1`
    );
    const existingStudent = existingStudents[0];

    if (mode === "register" && existingStudent?.phone_verified) {
      return NextResponse.json(
        {
          error:
            "This phone number is already registered. Switch to 'Already Registered' to sign in via SMS.",
        },
        { status: 409 }
      );
    }

    if (mode === "login" && !existingStudent) {
      return NextResponse.json(
        {
          error:
            "No external student account found for this phone number. Please register first.",
        },
        { status: 404 }
      );
    }

    // Enforce 60-second resend cooldown
    const recentOtps = await supabaseSelect<SmsVerificationRow>(
      "sms_verifications",
      `phone=eq.${encodeURIComponent(normalizedPhone)}&select=id,created_at&order=created_at.desc&limit=1`
    );

    if (recentOtps[0]) {
      const elapsedSeconds =
        (Date.now() - new Date(recentOtps[0].created_at).getTime()) / 1000;
      if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
        const wait = Math.ceil(RESEND_COOLDOWN_SECONDS - elapsedSeconds);
        return NextResponse.json(
          {
            error: `Please wait ${wait} seconds before requesting another SMS code.`,
          },
          { status: 429 }
        );
      }
    }

    const otp = generateSixDigitOtp();
    const otpHash = hashOtp(normalizedPhone, otp);
    const expiresAt = new Date(
      Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000
    ).toISOString();

    await supabaseInsert("sms_verifications", {
      phone: normalizedPhone,
      full_name: mode === "register" ? fullName : existingStudent?.full_name,
      grade: mode === "register" ? grade : existingStudent?.grade,
      otp_hash: otpHash,
      purpose: mode,
      expires_at: expiresAt,
    });

    const smsMessage = `CMwithRamal verification code: ${otp}. Valid for ${OTP_EXPIRY_MINUTES} minutes. Do not share this code with anyone.`;
    await sendSmsViaTextLk(normalizedPhone, smsMessage);

    return NextResponse.json({
      ok: true,
      phone: normalizedPhone,
      displayPhone: formatSriLankaPhone(normalizedPhone),
      expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to send SMS verification.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

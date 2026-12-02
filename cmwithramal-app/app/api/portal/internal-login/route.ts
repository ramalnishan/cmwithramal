import { NextResponse } from "next/server";
import { supabaseRpc } from "@/lib/portal/supabase";
import {
  setPortalSessionCookie,
  type PortalSessionUser,
} from "@/lib/portal/session";

interface InternalStudentRow {
  id: string;
  username: string;
  full_name: string;
  batch: string;
  institute: string | null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      username?: string;
      password?: string;
    };

    const username = body.username?.trim() ?? "";
    const password = body.password ?? "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "Please enter both your username and password." },
        { status: 400 }
      );
    }

    const rows = await supabaseRpc<InternalStudentRow[]>(
      "verify_internal_student",
      {
        p_username: username,
        p_password: password,
      }
    );

    const student = rows?.[0];
    if (!student) {
      return NextResponse.json(
        {
          error:
            "Invalid username or password. Please check the credentials issued by Ramal's admin.",
        },
        { status: 401 }
      );
    }

    const sessionUser: Omit<PortalSessionUser, "exp"> = {
      id: student.id,
      studentType: "internal",
      fullName: student.full_name,
      username: student.username,
      batch: student.batch,
      institute: student.institute,
    };

    await setPortalSessionCookie(sessionUser);

    return NextResponse.json({ user: sessionUser });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to sign in right now.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

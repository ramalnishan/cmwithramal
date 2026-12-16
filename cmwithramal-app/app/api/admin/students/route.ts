import { NextResponse } from "next/server";
import { requireAdminAuthorization } from "@/lib/portal/admin-auth";
import { supabaseSelect } from "@/lib/portal/supabase";

interface InternalStudentListRow {
  id: string;
  username: string;
  full_name: string;
  batch: string;
  institute: string | null;
  phone: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

interface ExternalStudentListRow {
  id: string;
  full_name: string;
  phone: string;
  grade: string;
  phone_verified: boolean;
  verified_at: string | null;
  last_login_at: string | null;
  created_at: string;
}

export async function GET() {
  const auth = await requireAdminAuthorization({
    permission: "students:read",
    actionName: "students:read",
  });
  if (!auth.ok) return auth.response;

  try {
    const [internalStudents, externalStudents] = await Promise.all([
      supabaseSelect<InternalStudentListRow>(
        "internal_students",
        "select=id,username,full_name,batch,institute,phone,is_active,last_login_at,created_at&order=created_at.desc"
      ),
      supabaseSelect<ExternalStudentListRow>(
        "external_students",
        "select=id,full_name,phone,grade,phone_verified,verified_at,last_login_at,created_at&order=created_at.desc"
      ),
    ]);

    return NextResponse.json({
      internalStudents,
      externalStudents,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch students.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

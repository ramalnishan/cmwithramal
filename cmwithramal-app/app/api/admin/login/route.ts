import { NextResponse } from "next/server";
import { supabaseRpc } from "@/lib/portal/supabase";
import {
  logAdminActivity,
  setAdminSessionCookie,
} from "@/lib/portal/admin-auth";
import type { AdminRole, AdminUserProfile } from "@/lib/portal/admin-permissions";

interface VerifyAdminRow {
  id: string;
  username: string;
  full_name: string;
  role: AdminRole;
  permissions: string[] | null;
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
        { error: "Please enter both admin username and password." },
        { status: 400 }
      );
    }

    const rows = await supabaseRpc<VerifyAdminRow[]>("verify_admin_user", {
      p_username: username,
      p_password: password,
    });

    const row = rows?.[0];
    if (!row) {
      return NextResponse.json(
        { error: "Invalid admin credentials or account disabled." },
        { status: 401 }
      );
    }

    const admin: AdminUserProfile = {
      id: row.id,
      username: row.username,
      fullName: row.full_name,
      role: row.role,
      permissions: Array.isArray(row.permissions) ? row.permissions : [],
      isActive: true,
    };

    await setAdminSessionCookie(admin.id);
    await logAdminActivity({
      actor: admin,
      action: "admin:login",
      targetType: "admin_user",
      targetId: admin.id,
      targetLabel: admin.username,
    });

    return NextResponse.json({ admin });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to sign in right now.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

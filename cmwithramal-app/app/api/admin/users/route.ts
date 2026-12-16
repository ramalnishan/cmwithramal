import { NextResponse } from "next/server";
import {
  logAdminActivity,
  requireAdminAuthorization,
} from "@/lib/portal/admin-auth";
import {
  sanitizePermissionList,
  type AdminRole,
} from "@/lib/portal/admin-permissions";
import { supabaseRpc, supabaseSelect } from "@/lib/portal/supabase";

interface AdminUserRow {
  id: string;
  username: string;
  full_name: string;
  role: AdminRole;
  permissions: string[];
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export async function GET() {
  const auth = await requireAdminAuthorization({
    superAdminOnly: true,
    actionName: "admin:list_users",
  });
  if (!auth.ok) return auth.response;

  try {
    const admins = await supabaseSelect<AdminUserRow>(
      "admin_users",
      "select=id,username,full_name,role,permissions,is_active,last_login_at,created_at&order=created_at.asc"
    );

    return NextResponse.json({ admins });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load admin users.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminAuthorization({
    superAdminOnly: true,
    actionName: "admin:create_user",
    targetType: "admin_user",
  });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      username?: string;
      password?: string;
      fullName?: string;
      role?: AdminRole;
      permissions?: string[];
    };

    const username = (body.username ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const fullName = (body.fullName ?? "").trim();
    const role: AdminRole =
      body.role === "super_admin" ? "super_admin" : "admin";
    const permissions =
      role === "super_admin"
        ? ["*"]
        : sanitizePermissionList(body.permissions);

    if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–32 characters using lowercase letters, numbers, '_', '.', or '-'.",
        },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Admin password must be at least 8 characters long." },
        { status: 400 }
      );
    }
    if (fullName.length < 2) {
      return NextResponse.json(
        { error: "Please enter the admin's full name." },
        { status: 400 }
      );
    }

    const rows = await supabaseRpc<AdminUserRow[]>("admin_create_admin_user", {
      p_username: username,
      p_password: password,
      p_full_name: fullName,
      p_role: role,
      p_permissions: permissions,
      p_created_by: auth.admin.id,
    });

    const created = rows?.[0];
    if (!created) {
      throw new Error("Admin user was not returned.");
    }

    await logAdminActivity({
      actor: auth.admin,
      action: "admin:create_user",
      targetType: "admin_user",
      targetId: created.id,
      targetLabel: `${created.full_name} (@${created.username})`,
      details: {
        role: created.role,
        permissions: created.permissions,
      },
    });

    return NextResponse.json({ admin: created });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create admin user.";
    const status =
      message.includes("23505") || message.toLowerCase().includes("duplicate")
        ? 409
        : 500;
    return NextResponse.json(
      {
        error:
          status === 409
            ? "That admin username already exists."
            : message,
      },
      { status }
    );
  }
}

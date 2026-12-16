import { NextResponse } from "next/server";
import {
  logAdminActivity,
  requireAdminAuthorization,
} from "@/lib/portal/admin-auth";
import {
  sanitizePermissionList,
  type AdminRole,
} from "@/lib/portal/admin-permissions";
import {
  supabaseRpc,
  supabaseSelect,
  supabaseUpdate,
} from "@/lib/portal/supabase";

interface AdminUserRow {
  id: string;
  username: string;
  full_name: string;
  role: AdminRole;
  permissions: string[];
  is_active: boolean;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const auth = await requireAdminAuthorization({
    superAdminOnly: true,
    actionName: "admin:update_user",
    targetType: "admin_user",
    targetId: id,
  });
  if (!auth.ok) return auth.response;

  try {
    const existingRows = await supabaseSelect<AdminUserRow>(
      "admin_users",
      `id=eq.${encodeURIComponent(id)}&select=id,username,full_name,role,permissions,is_active&limit=1`
    );
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json(
        { error: "Admin user not found." },
        { status: 404 }
      );
    }

    const body = (await req.json()) as {
      fullName?: string;
      role?: AdminRole;
      permissions?: string[];
      isActive?: boolean;
      newPassword?: string;
    };

    const targetLabel = `${existing.full_name} (@${existing.username})`;

    // Prevent Super Admin from accidentally suspending or demoting themselves
    if (existing.id === auth.admin.id) {
      if (body.isActive === false || body.role === "admin") {
        return NextResponse.json(
          { error: "You cannot deactivate or demote your own Super Admin account." },
          { status: 400 }
        );
      }
    }

    // 1. Optional password reset for another admin
    if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
      if (body.newPassword.length < 8) {
        return NextResponse.json(
          { error: "Admin password must be at least 8 characters long." },
          { status: 400 }
        );
      }
      await supabaseRpc<boolean>("admin_reset_admin_password", {
        p_admin_id: id,
        p_new_password: body.newPassword,
      });

      await logAdminActivity({
        actor: auth.admin,
        action: "admin:reset_password",
        targetType: "admin_user",
        targetId: id,
        targetLabel,
      });

      return NextResponse.json({ ok: true });
    }

    // 2. Role, permissions, active state, or name update
    const patch: Record<string, unknown> = {};
    const detailChanges: Record<string, unknown> = {};

    if (typeof body.fullName === "string" && body.fullName.trim().length >= 2) {
      patch.full_name = body.fullName.trim();
      detailChanges.full_name = patch.full_name;
    }

    if (body.role === "super_admin" || body.role === "admin") {
      patch.role = body.role;
      detailChanges.role = body.role;
      if (body.role === "super_admin") {
        patch.permissions = ["*"];
      }
    }

    if (Array.isArray(body.permissions) && patch.role !== "super_admin") {
      const nextPerms = sanitizePermissionList(body.permissions);
      const prevSet = new Set(existing.permissions);
      const nextSet = new Set<string>(nextPerms);
      const added = nextPerms.filter((p) => !prevSet.has(p));
      const removed = existing.permissions.filter((p) => !nextSet.has(p));

      patch.permissions = nextPerms;
      detailChanges.added_permissions = added;
      detailChanges.removed_permissions = removed;
    }

    if (typeof body.isActive === "boolean") {
      patch.is_active = body.isActive;
      detailChanges.is_active = body.isActive;
    }

    const updated = await supabaseUpdate<AdminUserRow>(
      "admin_users",
      `id=eq.${encodeURIComponent(id)}`,
      patch
    );

    await logAdminActivity({
      actor: auth.admin,
      action:
        "added_permissions" in detailChanges || "removed_permissions" in detailChanges
          ? "admin:update_permissions"
          : "admin:update_user",
      targetType: "admin_user",
      targetId: id,
      targetLabel,
      details: detailChanges,
    });

    return NextResponse.json({ admin: updated[0] });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update admin user.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

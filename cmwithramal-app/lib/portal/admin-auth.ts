import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { supabaseInsert, supabaseSelect } from "@/lib/portal/supabase";
import {
  hasAdminPermission,
  type AdminPermission,
  type AdminRole,
  type AdminUserProfile,
} from "@/lib/portal/admin-permissions";
import { getRequestNow } from "../time";

export const ADMIN_COOKIE_NAME = "cm_admin_session";
const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 3; // 3 days

interface AdminTokenPayload {
  id: string;
  exp: number;
}

interface AdminUserRow {
  id: string;
  username: string;
  full_name: string;
  role: AdminRole;
  permissions: string[] | null;
  is_active: boolean;
}

function getAdminSecret(): string {
  const secret = process.env.PORTAL_SESSION_SECRET;
  if (secret && secret.length >= 16) {
    return `${secret}:admin`;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "PORTAL_SESSION_SECRET is missing or too short in production environment."
    );
  }
  return "cmwithramal-dev-admin-fallback-secret-change-me";
}

function sign(encoded: string): string {
  return createHmac("sha256", getAdminSecret())
    .update(encoded)
    .digest("base64url");
}

export async function createAdminToken(adminId: string): Promise<string> {
  const now = await getRequestNow();

  const payload: AdminTokenPayload = {
    id: adminId,
    exp: Math.floor(now / 1000) + ADMIN_SESSION_MAX_AGE,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  return `${encoded}.${sign(encoded)}`;
}

export async function verifyAdminToken(token: string): Promise<AdminTokenPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = sign(encoded);

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AdminTokenPayload;

    const now = await getRequestNow();

    if (!parsed.id || !parsed.exp || parsed.exp < Math.floor(now / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setAdminSessionCookie(adminId: string) {
  const token = await createAdminToken(adminId);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
}

export async function clearAdminSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
}

/**
 * Reads the admin cookie AND fetches live role/permissions from Supabase
 * so permission revocations or suspensions apply immediately.
 */
export async function getActiveAdminSession(): Promise<AdminUserProfile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;

  const decoded = await verifyAdminToken(token);
  if (!decoded) return null;

  try {
    const rows = await supabaseSelect<AdminUserRow>(
      "admin_users",
      `id=eq.${encodeURIComponent(decoded.id)}&select=id,username,full_name,role,permissions,is_active&limit=1`
    );
    const row = rows[0];
    if (!row || !row.is_active) return null;

    return {
      id: row.id,
      username: row.username,
      fullName: row.full_name,
      role: row.role,
      permissions: Array.isArray(row.permissions) ? row.permissions : [],
      isActive: row.is_active,
    };
  } catch {
    return null;
  }
}

export async function logAdminActivity(params: {
  actor: Pick<AdminUserProfile, "id" | "username" | "role">;
  action: string;
  targetType?: string;
  targetId?: string;
  targetLabel?: string;
  details?: Record<string, unknown>;
  status?: "success" | "denied";
}): Promise<void> {
  try {
    await supabaseInsert("admin_activity_logs", {
      actor_id: params.actor.id,
      actor_username: params.actor.username,
      actor_role: params.actor.role,
      action: params.action,
      target_type: params.targetType ?? null,
      target_id: params.targetId ?? null,
      target_label: params.targetLabel ?? null,
      details: params.details ?? {},
      status: params.status ?? "success",
    });
  } catch {
    // Audit logging must not crash user-facing mutations if network hiccups
  }
}

export async function requireAdminAuthorization(options?: {
  permission?: AdminPermission;
  superAdminOnly?: boolean;
  actionName?: string;
  targetType?: string;
  targetId?: string;
  targetLabel?: string;
}): Promise<
  | { ok: true; admin: AdminUserProfile }
  | { ok: false; response: NextResponse }
> {
  const admin = await getActiveAdminSession();
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Admin authentication required." },
        { status: 401 }
      ),
    };
  }

  if (options?.superAdminOnly && admin.role !== "super_admin") {
    await logAdminActivity({
      actor: admin,
      action: options.actionName || "admin:restricted",
      targetType: options.targetType,
      targetId: options.targetId,
      targetLabel: options.targetLabel,
      details: { reason: "super_admin_required" },
      status: "denied",
    });
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: Super Admin privileges required." },
        { status: 403 }
      ),
    };
  }

  if (options?.permission && !hasAdminPermission(admin, options.permission)) {
    await logAdminActivity({
      actor: admin,
      action: options.actionName || options.permission,
      targetType: options.targetType,
      targetId: options.targetId,
      targetLabel: options.targetLabel,
      details: { missing_permission: options.permission },
      status: "denied",
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Permission denied (${options.permission}). Ask the Super Admin to grant access.`,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, admin };
}

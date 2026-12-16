import { NextResponse } from "next/server";
import { requireAdminAuthorization } from "@/lib/portal/admin-auth";
import { supabaseSelect } from "@/lib/portal/supabase";

export interface AdminActivityLogRow {
  id: string;
  actor_id: string | null;
  actor_username: string;
  actor_role: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  target_label: string | null;
  details: Record<string, unknown>;
  status: "success" | "denied";
  created_at: string;
}

export async function GET(req: Request) {
  const auth = await requireAdminAuthorization({
    superAdminOnly: true,
    actionName: "admin:view_activity",
  });
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const actor = searchParams.get("actor")?.trim();
    const action = searchParams.get("action")?.trim();
    const status = searchParams.get("status")?.trim();

    const filters: string[] = [
      "select=id,actor_id,actor_username,actor_role,action,target_type,target_id,target_label,details,status,created_at",
      "order=created_at.desc",
      "limit=150",
    ];

    if (actor && actor !== "all") {
      filters.push(`actor_username=eq.${encodeURIComponent(actor)}`);
    }
    if (action && action !== "all") {
      filters.push(`action=eq.${encodeURIComponent(action)}`);
    }
    if (status === "success" || status === "denied") {
      filters.push(`status=eq.${status}`);
    }

    const logs = await supabaseSelect<AdminActivityLogRow>(
      "admin_activity_logs",
      filters.join("&")
    );

    return NextResponse.json({ logs });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load activity logs.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

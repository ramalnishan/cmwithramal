import { NextResponse } from "next/server";
import {
  clearAdminSessionCookie,
  getActiveAdminSession,
  logAdminActivity,
} from "@/lib/portal/admin-auth";

export async function POST() {
  const admin = await getActiveAdminSession();
  if (admin) {
    await logAdminActivity({
      actor: admin,
      action: "admin:logout",
      targetType: "admin_user",
      targetId: admin.id,
      targetLabel: admin.username,
    });
  }
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { getActiveAdminSession } from "@/lib/portal/admin-auth";

export async function GET() {
  const admin = await getActiveAdminSession();
  return NextResponse.json({ admin });
}

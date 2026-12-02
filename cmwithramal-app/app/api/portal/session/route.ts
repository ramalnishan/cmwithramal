import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/portal/session";

export async function GET() {
  const user = await getPortalSession();
  return NextResponse.json({ user });
}

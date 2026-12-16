import type { AdminRole } from "@/lib/portal/admin-permissions";

export interface InternalStudentItem {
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

export interface ExternalStudentItem {
  id: string;
  full_name: string;
  phone: string;
  grade: string;
  phone_verified: boolean;
  verified_at: string | null;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminAccountItem {
  id: string;
  username: string;
  full_name: string;
  role: AdminRole;
  permissions: string[];
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface ActivityLogItem {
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

export const BATCH_OPTIONS = [
  "2026 A/L",
  "2027 A/L",
  "2026 A/L Revision",
  "Paper Class",
] as const;

export const INSTITUTE_OPTIONS = [
  "Rotary Hall · Nugegoda",
  "Susipvan · Gampaha",
  "Apex Academy · Kandy",
  "Online Live Studio",
] as const;

export function generateRandomPassword(length = 10): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function suggestUsername(fullName: string, batch: string): string {
  const yearMatch = batch.match(/20\d{2}/);
  const year = yearMatch ? yearMatch[0] : "2026";
  const slug = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 12);
  const rand = Math.floor(100 + Math.random() * 900);
  return slug ? `cm${year.slice(2)}_${slug}_${rand}` : `cm${year}_${rand}`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "Never";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

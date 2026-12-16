export type AdminRole = "super_admin" | "admin";

export const ADMIN_PERMISSIONS = [
  "students:read",
  "students:create",
  "students:update",
  "students:reset_password",
  "students:toggle_status",
  "students:promote",
  "students:delete",
  "sms:send_credentials",
  "marks:read",
  "marks:write",
  "marks:delete",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export interface PermissionMeta {
  key: AdminPermission;
  label: string;
  description: string;
  category: "Read" | "Student Lifecycle" | "Security" | "Messaging" | "Exams & Marks";
}

export const PERMISSION_CATALOG: PermissionMeta[] = [
  {
    key: "students:read",
    label: "View Students",
    description: "View enrolled & external student directories",
    category: "Read",
  },
  {
    key: "students:create",
    label: "Create Student Login",
    description: "Issue new enrolled student usernames & passwords",
    category: "Student Lifecycle",
  },
  {
    key: "students:update",
    label: "Edit Student Details",
    description: "Update name, batch, institute, and phone number",
    category: "Student Lifecycle",
  },
  {
    key: "students:promote",
    label: "Enroll External Student",
    description: "Convert external visitors into enrolled class students",
    category: "Student Lifecycle",
  },
  {
    key: "students:reset_password",
    label: "Reset Student Password",
    description: "Change passwords for enrolled class students",
    category: "Security",
  },
  {
    key: "students:toggle_status",
    label: "Activate / Suspend Access",
    description: "Enable or disable a student's portal login",
    category: "Security",
  },
  {
    key: "students:delete",
    label: "Delete Records",
    description: "Permanently remove student entries",
    category: "Security",
  },
  {
    key: "sms:send_credentials",
    label: "Send Credentials via SMS",
    description: "Deliver login credentials through Text.lk SMS",
    category: "Messaging",
  },
  {
    key: "marks:read",
    label: "View Marks & Analytics",
    description: "View student paper marks and class center analytics",
    category: "Exams & Marks",
  },
  {
    key: "marks:write",
    label: "Add / Update Paper Marks",
    description: "Enter or update student marks for papers",
    category: "Exams & Marks",
  },
  {
    key: "marks:delete",
    label: "Delete Paper Marks",
    description: "Remove recorded paper mark entries",
    category: "Exams & Marks",
  },
];

export interface PolicyPreset {
  id: string;
  name: string;
  description: string;
  permissions: AdminPermission[];
}

export const POLICY_PRESETS: PolicyPreset[] = [
  {
    id: "viewer",
    name: "Read-Only Viewer",
    description: "Can view student lists & marks analytics only.",
    permissions: ["students:read", "marks:read"],
  },
  {
    id: "coordinator",
    name: "Front-Desk Coordinator",
    description: "View, register students, enroll leads, send SMS, and read marks.",
    permissions: [
      "students:read",
      "students:create",
      "students:promote",
      "sms:send_credentials",
      "marks:read",
    ],
  },
  {
    id: "marking_team",
    name: "Paper Marking Assistant",
    description: "View students and enter/update paper marks & analytics.",
    permissions: ["students:read", "marks:read", "marks:write"],
  },
  {
    id: "manager",
    name: "Full Student & Marks Manager",
    description: "All student & marks permissions (cannot manage admins or audit logs).",
    permissions: [...ADMIN_PERMISSIONS],
  },
];

export interface AdminUserProfile {
  id: string;
  username: string;
  fullName: string;
  role: AdminRole;
  permissions: string[];
  isActive: boolean;
}

export function hasAdminPermission(
  admin: Pick<AdminUserProfile, "role" | "permissions">,
  permission: AdminPermission
): boolean {
  if (admin.role === "super_admin") return true;
  if (admin.permissions.includes("*")) return true;
  return admin.permissions.includes(permission);
}

export function sanitizePermissionList(input: unknown): AdminPermission[] {
  if (!Array.isArray(input)) return [];
  const valid = new Set<string>(ADMIN_PERMISSIONS);
  return Array.from(
    new Set(input.filter((p): p is AdminPermission => typeof p === "string" && valid.has(p)))
  );
}

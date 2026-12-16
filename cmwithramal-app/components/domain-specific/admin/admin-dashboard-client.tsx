"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  hasAdminPermission,
  type AdminUserProfile,
} from "@/lib/portal/admin-permissions";
import { formatSriLankaPhone } from "@/lib/portal/phone";
import AdminLoginCard from "./admin-login-card";
import AdminRbacPanel from "./admin-rbac-panel";
import ActivityLogPanel from "./activity-log-panel";
import MarksAnalyticsPanel from "./marks-analytics-panel";
import {
  CreateOrPromoteModal,
  EditStudentModal,
  ResetPasswordModal,
} from "./student-modals";
import {
  formatDateTime,
  type ActivityLogItem,
  type AdminAccountItem,
  type ExternalStudentItem,
  type InternalStudentItem,
} from "./types";

type AdminTab = "enrolled" | "external" | "marks" | "rbac" | "activity";

interface AdminDashboardClientProps {
  initialAdmin: AdminUserProfile | null;
}

export default function AdminDashboardClient({
  initialAdmin,
}: AdminDashboardClientProps) {
  const [admin, setAdmin] = useState<AdminUserProfile | null>(initialAdmin);
  const [activeTab, setActiveTab] = useState<AdminTab>("enrolled");

  // Data collections
  const [internalStudents, setInternalStudents] = useState<
    InternalStudentItem[]
  >([]);
  const [externalStudents, setExternalStudents] = useState<
    ExternalStudentItem[]
  >([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [batchFilter, setBatchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">(
    "all"
  );

  // UI feedback & modals
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [promoteTarget, setPromoteTarget] =
    useState<ExternalStudentItem | null>(null);
  const [editTarget, setEditTarget] = useState<InternalStudentItem | null>(
    null
  );
  const [resetTarget, setResetTarget] = useState<InternalStudentItem | null>(
    null
  );

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadStudents = useCallback(async () => {
    if (!admin) return;
    if (!hasAdminPermission(admin, "students:read")) return;

    setLoadingData(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/students", { cache: "no-store" });
      const data = (await res.json()) as {
        internalStudents?: InternalStudentItem[];
        externalStudents?: ExternalStudentItem[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Unable to load students.");
        return;
      }
      setInternalStudents(data.internalStudents ?? []);
      setExternalStudents(data.externalStudents ?? []);
    } catch {
      setError("Network error while loading students.");
    } finally {
      setLoadingData(false);
    }
  }, [admin]);

  const loadSuperAdminData = useCallback(async () => {
    if (!admin || admin.role !== "super_admin") return;

    try {
      const [usersRes, logsRes] = await Promise.all([
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/activity", { cache: "no-store" }),
      ]);

      if (usersRes.ok) {
        const usersData = (await usersRes.json()) as {
          admins?: AdminAccountItem[];
        };
        setAdminAccounts(usersData.admins ?? []);
      }

      if (logsRes.ok) {
        const logsData = (await logsRes.json()) as {
          logs?: ActivityLogItem[];
        };
        setActivityLogs(logsData.logs ?? []);
      }
    } catch {
      // Non-blocking
    }
  }, [admin]);

  useEffect(() => {
    if (!admin) return;
    let cancelled = false;

    const fetchInitial = async () => {
      try {
        if (hasAdminPermission(admin, "students:read")) {
          const res = await fetch("/api/admin/students", { cache: "no-store" });
          const data = (await res.json()) as {
            internalStudents?: InternalStudentItem[];
            externalStudents?: ExternalStudentItem[];
            error?: string;
          };
          if (!cancelled) {
            if (res.ok) {
              setInternalStudents(data.internalStudents ?? []);
              setExternalStudents(data.externalStudents ?? []);
            } else {
              setError(data.error || "Unable to load students.");
            }
          }
        }

        if (admin.role === "super_admin") {
          const [usersRes, logsRes] = await Promise.all([
            fetch("/api/admin/users", { cache: "no-store" }),
            fetch("/api/admin/activity", { cache: "no-store" }),
          ]);

          if (!cancelled && usersRes.ok) {
            const usersData = (await usersRes.json()) as {
              admins?: AdminAccountItem[];
            };
            setAdminAccounts(usersData.admins ?? []);
          }

          if (!cancelled && logsRes.ok) {
            const logsData = (await logsRes.json()) as {
              logs?: ActivityLogItem[];
            };
            setActivityLogs(logsData.logs ?? []);
          }
        }
      } catch {
        if (!cancelled) {
          setError("Network error while loading admin data.");
        }
      }
    };

    void fetchInitial();

    return () => {
      cancelled = true;
    };
  }, [admin]);

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setAdmin(null);
    setInternalStudents([]);
    setExternalStudents([]);
    setAdminAccounts([]);
    setActivityLogs([]);
  };

  const handleToggleStudentStatus = async (student: InternalStudentItem) => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/students/internal/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !student.is_active }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to update student status.");
        return;
      }
      await loadStudents();
      await loadSuperAdminData();
      notify(
        `@${student.username} is now ${
          !student.is_active ? "Active" : "Suspended"
        }.`
      );
    } catch {
      setError("Network error while updating status.");
    }
  };

  const handleDeleteInternal = async (student: InternalStudentItem) => {
    if (
      !window.confirm(
        `Permanently delete enrolled student ${student.full_name} (@${student.username})?`
      )
    ) {
      return;
    }

    setError(null);
    try {
      const res = await fetch(`/api/admin/students/internal/${student.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to delete student.");
        return;
      }
      await loadStudents();
      await loadSuperAdminData();
      notify(`Deleted @${student.username}.`);
    } catch {
      setError("Network error while deleting student.");
    }
  };

  const handleDeleteExternal = async (student: ExternalStudentItem) => {
    if (
      !window.confirm(
        `Delete external student ${student.full_name} (${formatSriLankaPhone(
          student.phone
        )})?`
      )
    ) {
      return;
    }

    setError(null);
    try {
      const res = await fetch(`/api/admin/students/external/${student.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to delete external student.");
        return;
      }
      await loadStudents();
      await loadSuperAdminData();
      notify(`Removed external student ${student.full_name}.`);
    } catch {
      setError("Network error while deleting external student.");
    }
  };

  // Filtered lists
  const batches = useMemo(() => {
    const set = new Set(internalStudents.map((s) => s.batch));
    return ["all", ...Array.from(set)];
  }, [internalStudents]);

  const filteredInternal = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return internalStudents.filter((s) => {
      if (batchFilter !== "all" && s.batch !== batchFilter) return false;
      if (statusFilter === "active" && !s.is_active) return false;
      if (statusFilter === "disabled" && s.is_active) return false;
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.phone ?? "").includes(q) ||
        (s.institute ?? "").toLowerCase().includes(q)
      );
    });
  }, [internalStudents, searchQuery, batchFilter, statusFilter]);

  const filteredExternal = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return externalStudents.filter((s) => {
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        s.grade.toLowerCase().includes(q)
      );
    });
  }, [externalStudents, searchQuery]);

  // Not signed in -> show Admin Login
  if (!admin) {
    return (
      <div className="py-6 sm:py-10">
        <AdminLoginCard onSuccess={(loggedIn) => setAdmin(loggedIn)} />
      </div>
    );
  }

  const isSuperAdmin = admin.role === "super_admin";
  const canRead = hasAdminPermission(admin, "students:read");
  const canCreate = hasAdminPermission(admin, "students:create");
  const canUpdate = hasAdminPermission(admin, "students:update");
  const canResetPwd = hasAdminPermission(admin, "students:reset_password");
  const canToggleStatus = hasAdminPermission(admin, "students:toggle_status");
  const canPromote = hasAdminPermission(admin, "students:promote");
  const canDelete = hasAdminPermission(admin, "students:delete");
  const canSendSms = hasAdminPermission(admin, "sms:send_credentials");
  const canReadMarks = hasAdminPermission(admin, "marks:read");
  const canWriteMarks = hasAdminPermission(admin, "marks:write");
  const canDeleteMarks = hasAdminPermission(admin, "marks:delete");

  const activeEnrolledCount = internalStudents.filter((s) => s.is_active).length;
  const verifiedExternalCount = externalStudents.filter(
    (s) => s.phone_verified
  ).length;

  return (
    <div className="space-y-6">
      {/* Admin Header Strip */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-0.5 font-mono text-[11px] font-bold uppercase ${
                isSuperAdmin
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                  : "bg-primary/15 text-primary"
              }`}
            >
              {isSuperAdmin ? "Super Admin · Full Access" : "Coordinator Admin"}
            </span>
            <span className="font-mono text-xs text-text-muted">
              @{admin.username}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-text">
            {admin.fullName}&apos;s Management Console
          </h1>
          {!isSuperAdmin && (
            <p className="mt-1 font-mono text-[11px] text-text-muted">
              Permissions:{" "}
              {admin.permissions.length > 0
                ? admin.permissions.join(", ")
                : "None assigned"}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-dark"
            >
              + Add Class Student
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-xl border border-border bg-surface-alt px-4 py-2 text-xs font-semibold text-text hover:border-red-400/50 hover:text-red-500"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Notifications */}
      {toast && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface-alt p-4">
          <span className="font-mono text-[11px] uppercase text-text-muted">
            Enrolled Students
          </span>
          <p className="mt-1 font-mono text-2xl font-bold text-text">
            {internalStudents.length}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
            {activeEnrolledCount} active logins
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface-alt p-4">
          <span className="font-mono text-[11px] uppercase text-text-muted">
            External Visitors
          </span>
          <p className="mt-1 font-mono text-2xl font-bold text-text">
            {externalStudents.length}
          </p>
          <p className="text-[11px] text-text-muted">
            {verifiedExternalCount} SMS verified
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface-alt p-4">
          <span className="font-mono text-[11px] uppercase text-text-muted">
            SMS Delivery
          </span>
          <p className="mt-1 font-mono text-lg font-bold text-text">Text.lk v3</p>
          <p className="text-[11px] text-text-muted">
            {canSendSms ? "Enabled for your role" : "Restricted by IAM"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface-alt p-4">
          <span className="font-mono text-[11px] uppercase text-text-muted">
            {isSuperAdmin ? "Admin Team" : "Access Level"}
          </span>
          <p className="mt-1 font-mono text-2xl font-bold text-primary">
            {isSuperAdmin ? adminAccounts.length : `${admin.permissions.length} perms`}
          </p>
          <p className="text-[11px] text-text-muted">
            {isSuperAdmin ? "IAM policies active" : "Live RBAC enforced"}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("enrolled")}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "enrolled"
              ? "bg-primary text-white"
              : "bg-surface-alt text-text-muted hover:text-text"
          }`}
        >
          Enrolled Students ({internalStudents.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("external")}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "external"
              ? "bg-primary text-white"
              : "bg-surface-alt text-text-muted hover:text-text"
          }`}
        >
          External Students ({externalStudents.length})
        </button>
        {(canReadMarks || canWriteMarks) && (
          <button
            type="button"
            onClick={() => setActiveTab("marks")}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === "marks"
                ? "bg-primary text-white"
                : "bg-surface-alt text-text-muted hover:text-text"
            }`}
          >
            Marks &amp; Analytics
          </button>
        )}
        {isSuperAdmin && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab("rbac")}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === "rbac"
                  ? "bg-amber-600 text-white"
                  : "bg-surface-alt text-text-muted hover:text-text"
              }`}
            >
              Admins &amp; IAM Roles ({adminAccounts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("activity")}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === "activity"
                  ? "bg-amber-600 text-white"
                  : "bg-surface-alt text-text-muted hover:text-text"
              }`}
            >
              Activity Audit Log ({activityLogs.length})
            </button>
          </>
        )}
      </div>

      {/* =================================================================
          TAB 1: ENROLLED CLASS STUDENTS
         ================================================================= */}
      {activeTab === "enrolled" && (
        <div className="space-y-4">
          {!canRead ? (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
              Your coordinator account does not have{" "}
              <span className="font-mono font-bold">students:read</span>{" "}
              permission.
            </div>
          ) : (
            <>
              {/* Search & Filter Row */}
              <div className="grid gap-3 rounded-2xl border border-border bg-surface-alt p-4 sm:grid-cols-4">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, username, phone..."
                  className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs text-text outline-none focus:border-primary sm:col-span-2"
                />

                <select
                  value={batchFilter}
                  onChange={(e) => setBatchFilter(e.target.value)}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                >
                  {batches.map((b) => (
                    <option key={b} value={b}>
                      {b === "all" ? "All Batches" : b}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as "all" | "active" | "disabled"
                    )
                  }
                  className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text outline-none focus:border-primary"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="disabled">Suspended Only</option>
                </select>
              </div>

              {loadingData ? (
                <div className="py-12 text-center text-sm text-text-muted">
                  Loading enrolled students...
                </div>
              ) : filteredInternal.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface-alt py-12 text-center text-sm text-text-muted">
                  No enrolled students found.
                </div>
              ) : (
                <div className="grid gap-3">
                  {filteredInternal.map((student) => (
                    <div
                      key={student.id}
                      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-text">
                            {student.full_name}
                          </span>
                          <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                            @{student.username}
                          </span>
                          <span className="rounded-full border border-border bg-surface-alt px-2 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
                            {student.batch}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              student.is_active
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-red-500/15 text-red-600 dark:text-red-400"
                            }`}
                          >
                            {student.is_active ? "Active" : "Suspended"}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted">
                          {student.institute || "No institute assigned"} ·{" "}
                          {student.phone
                            ? formatSriLankaPhone(student.phone)
                            : "No phone"}{" "}
                          · Last login: {formatDateTime(student.last_login_at)}
                        </p>
                      </div>

                      {/* Permission-Gated Actions */}
                      <div className="flex flex-wrap gap-2">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => setEditTarget(student)}
                            className="cursor-pointer rounded-lg border border-border bg-surface-alt px-3 py-1.5 text-xs font-semibold text-text hover:border-primary"
                          >
                            Edit
                          </button>
                        )}
                        {canResetPwd && (
                          <button
                            type="button"
                            onClick={() => setResetTarget(student)}
                            className="cursor-pointer rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
                          >
                            Reset Password
                          </button>
                        )}
                        {canToggleStatus && (
                          <button
                            type="button"
                            onClick={() => handleToggleStudentStatus(student)}
                            className="cursor-pointer rounded-lg border border-border bg-surface-alt px-3 py-1.5 text-xs font-semibold text-text hover:border-primary"
                          >
                            {student.is_active ? "Suspend" : "Activate"}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteInternal(student)}
                            className="cursor-pointer rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* =================================================================
          TAB 2: EXTERNAL STUDENTS
         ================================================================= */}
      {activeTab === "external" && (
        <div className="space-y-4">
          {!canRead ? (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
              Your coordinator account does not have{" "}
              <span className="font-mono font-bold">students:read</span>{" "}
              permission.
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-border bg-surface-alt p-4">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search external students by name, phone, or grade..."
                  className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-xs text-text outline-none focus:border-primary"
                />
              </div>

              {filteredExternal.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface-alt py-12 text-center text-sm text-text-muted">
                  No external student registrations found.
                </div>
              ) : (
                <div className="grid gap-3">
                  {filteredExternal.map((ext) => (
                    <div
                      key={ext.id}
                      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-text">
                            {ext.full_name}
                          </span>
                          <span className="font-mono text-xs text-text-muted">
                            {formatSriLankaPhone(ext.phone)}
                          </span>
                          <span className="rounded-full border border-border bg-surface-alt px-2 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
                            {ext.grade}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              ext.phone_verified
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                            }`}
                          >
                            {ext.phone_verified ? "SMS Verified" : "Pending"}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted">
                          Registered: {formatDateTime(ext.created_at)} · Last
                          login: {formatDateTime(ext.last_login_at)}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {canPromote && (
                          <button
                            type="button"
                            onClick={() => setPromoteTarget(ext)}
                            className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Enroll in Class →
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteExternal(ext)}
                            className="cursor-pointer rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* =================================================================
          TAB 3: PAPER MARKS & ANALYTICS
         ================================================================= */}
      {activeTab === "marks" && (canReadMarks || canWriteMarks) && (
        <MarksAnalyticsPanel
          students={internalStudents}
          canWrite={canWriteMarks}
          canDelete={canDeleteMarks}
          onNotify={notify}
          onRefreshAudit={loadSuperAdminData}
        />
      )}

      {/* =================================================================
          TAB 4: SUPER ADMIN — ADMINS & IAM PERMISSIONS
         ================================================================= */}
      {activeTab === "rbac" && isSuperAdmin && (
        <AdminRbacPanel
          currentAdminId={admin.id}
          admins={adminAccounts}
          onRefresh={loadSuperAdminData}
          onNotify={notify}
        />
      )}

      {/* =================================================================
          TAB 4: SUPER ADMIN — ACTIVITY AUDIT LOG
         ================================================================= */}
      {activeTab === "activity" && isSuperAdmin && (
        <ActivityLogPanel
          logs={activityLogs}
          admins={adminAccounts}
          onRefresh={loadSuperAdminData}
          loading={loadingData}
        />
      )}

      {/* Modals */}
      {showCreateModal && (
        <CreateOrPromoteModal
          mode="create"
          canSendSms={canSendSms}
          onClose={() => setShowCreateModal(false)}
          onSuccess={async (msg) => {
            setShowCreateModal(false);
            await loadStudents();
            await loadSuperAdminData();
            notify(msg);
          }}
        />
      )}

      {promoteTarget && (
        <CreateOrPromoteModal
          mode="promote"
          externalStudent={promoteTarget}
          canSendSms={canSendSms}
          onClose={() => setPromoteTarget(null)}
          onSuccess={async (msg) => {
            setPromoteTarget(null);
            await loadStudents();
            await loadSuperAdminData();
            notify(msg);
          }}
        />
      )}

      {editTarget && (
        <EditStudentModal
          student={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={async (msg) => {
            setEditTarget(null);
            await loadStudents();
            await loadSuperAdminData();
            notify(msg);
          }}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          student={resetTarget}
          canSendSms={canSendSms}
          onClose={() => setResetTarget(null)}
          onSuccess={async (msg) => {
            setResetTarget(null);
            await loadSuperAdminData();
            notify(msg);
          }}
        />
      )}
    </div>
  );
}

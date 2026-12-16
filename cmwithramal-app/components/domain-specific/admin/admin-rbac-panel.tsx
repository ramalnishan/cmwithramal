"use client";

import { useState } from "react";
import {
  PERMISSION_CATALOG,
  POLICY_PRESETS,
  type AdminPermission,
} from "@/lib/portal/admin-permissions";
import {
  formatDateTime,
  generateRandomPassword,
  type AdminAccountItem,
} from "./types";

interface AdminRbacPanelProps {
  currentAdminId: string;
  admins: AdminAccountItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export default function AdminRbacPanel({
  currentAdminId,
  admins,
  onRefresh,
  onNotify,
}: AdminRbacPanelProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState(() => generateRandomPassword(12));
  const [selectedPermissions, setSelectedPermissions] = useState<
    AdminPermission[]
  >(["students:read", "students:create", "students:promote", "sms:send_credentials"]);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggleNewPerm = (perm: AdminPermission) => {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusyId("create");

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          fullName,
          password,
          role: "admin",
          permissions: selectedPermissions,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to create admin user.");
        return;
      }

      setUsername("");
      setFullName("");
      setPassword(generateRandomPassword(12));
      setShowCreate(false);
      await onRefresh();
      onNotify("Created new admin coordinator account.");
    } catch {
      setError("Network error while creating admin.");
    } finally {
      setBusyId(null);
    }
  };

  const updateAdminPermissions = async (
    admin: AdminAccountItem,
    nextPermissions: string[]
  ) => {
    setError(null);
    setBusyId(admin.id);
    try {
      const res = await fetch(`/api/admin/users/${admin.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions: nextPermissions }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to update permissions.");
        return;
      }
      await onRefresh();
      onNotify(`Updated IAM permissions for @${admin.username}.`);
    } catch {
      setError("Network error while updating permissions.");
    } finally {
      setBusyId(null);
    }
  };

  const toggleAdminActive = async (admin: AdminAccountItem) => {
    setError(null);
    setBusyId(admin.id);
    try {
      const res = await fetch(`/api/admin/users/${admin.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !admin.is_active }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to update admin status.");
        return;
      }
      await onRefresh();
      onNotify(
        `@${admin.username} is now ${!admin.is_active ? "Active" : "Suspended"}.`
      );
    } catch {
      setError("Network error.");
    } finally {
      setBusyId(null);
    }
  };

  const resetAdminPassword = async (admin: AdminAccountItem) => {
    const newPass = window.prompt(
      `Enter a new password (min 8 chars) for @${admin.username}:`,
      generateRandomPassword(12)
    );
    if (!newPass) return;

    setError(null);
    setBusyId(admin.id);
    try {
      const res = await fetch(`/api/admin/users/${admin.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: newPass }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to reset admin password.");
        return;
      }
      onNotify(`Password updated for admin @${admin.username}.`);
    } catch {
      setError("Network error.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-text">
            IAM Roles &amp; Admin Permissions
          </h2>
          <p className="text-xs text-text-muted">
            Add coordinators and grant or revoke individual action permissions in
            real time (AWS IAM style).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((p) => !p)}
          className="cursor-pointer self-start rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-dark"
        >
          {showCreate ? "Close Form" : "+ Add Coordinator Admin"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </div>
      )}

      {/* Create New Coordinator Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateAdmin}
          className="space-y-5 rounded-2xl border border-primary/30 bg-surface-alt p-5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              Create Coordinator Admin
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-text">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Dilshan Silva"
                className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text">
                Admin Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. coord_nugegoda"
                className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-sm text-text outline-none focus:border-primary"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-text">
                  Password (8+ chars)
                </label>
                <button
                  type="button"
                  onClick={() => setPassword(generateRandomPassword(12))}
                  className="cursor-pointer text-[11px] font-semibold text-primary hover:underline"
                >
                  Generate
                </button>
              </div>
              <input
                type="text"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-sm text-text outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Preset Policy Templates */}
          <div>
            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Quick Policy Presets
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {POLICY_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedPermissions([...preset.permissions])}
                  className="cursor-pointer rounded-lg border border-border bg-surface px-3 py-1.5 text-left transition-colors hover:border-primary"
                >
                  <span className="block text-xs font-semibold text-text">
                    {preset.name}
                  </span>
                  <span className="block text-[10px] text-text-muted">
                    {preset.permissions.length} permissions
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Granular Permission Checkboxes */}
          <div>
            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Custom Policy Actions
            </span>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {PERMISSION_CATALOG.map((perm) => {
                const checked = selectedPermissions.includes(perm.key);
                return (
                  <label
                    key={perm.key}
                    className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-xs transition-colors ${
                      checked
                        ? "border-primary/50 bg-primary/10"
                        : "border-border bg-surface"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleNewPerm(perm.key)}
                      className="mt-0.5 accent-primary"
                    />
                    <span>
                      <span className="block font-semibold text-text">
                        {perm.label}
                      </span>
                      <span className="block font-mono text-[10px] text-primary">
                        {perm.key}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="cursor-pointer rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === "create"}
              className="cursor-pointer rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
            >
              {busyId === "create" ? "Creating..." : "Create Admin User"}
            </button>
          </div>
        </form>
      )}

      {/* Existing Admins & Live Permission Matrix */}
      <div className="space-y-4">
        {admins.map((admin) => {
          const isSuper = admin.role === "super_admin";
          const isSelf = admin.id === currentAdminId;
          const isBusy = busyId === admin.id;

          return (
            <div
              key={admin.id}
              className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
            >
              <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-text">
                      {admin.full_name}
                    </h3>
                    <span className="font-mono text-xs text-text-muted">
                      @{admin.username}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        isSuper
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                          : "bg-primary/15 text-primary"
                      }`}
                    >
                      {isSuper ? "Super Admin (*)" : "Coordinator Admin"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        admin.is_active
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-red-500/15 text-red-600 dark:text-red-400"
                      }`}
                    >
                      {admin.is_active ? "Active" : "Suspended"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    Last login: {formatDateTime(admin.last_login_at)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => resetAdminPassword(admin)}
                    className="cursor-pointer rounded-lg border border-border bg-surface-alt px-3 py-1.5 text-xs font-semibold text-text hover:border-primary disabled:opacity-50"
                  >
                    Reset Password
                  </button>
                  {!isSelf && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => toggleAdminActive(admin)}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                        admin.is_active
                          ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {admin.is_active ? "Suspend" : "Activate"}
                    </button>
                  )}
                </div>
              </div>

              {/* Permission Matrix */}
              {isSuper ? (
                <p className="mt-3 font-mono text-xs text-amber-600 dark:text-amber-300">
                  Policy: Allow * on all resources (Full Super Admin access +
                  IAM &amp; Activity Logs)
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      Attached Permissions ({admin.permissions.length} /{" "}
                      {PERMISSION_CATALOG.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {POLICY_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            updateAdminPermissions(admin, [...preset.permissions])
                          }
                          className="cursor-pointer rounded-md border border-border bg-surface-alt px-2 py-1 text-[10px] font-semibold text-text-muted hover:border-primary hover:text-primary disabled:opacity-50"
                        >
                          Apply: {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {PERMISSION_CATALOG.map((perm) => {
                      const hasPerm = admin.permissions.includes(perm.key);
                      return (
                        <label
                          key={perm.key}
                          className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-xs transition-all ${
                            hasPerm
                              ? "border-primary/40 bg-primary/10"
                              : "border-border bg-surface-alt opacity-75"
                          } ${isBusy ? "pointer-events-none opacity-50" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={hasPerm}
                            disabled={isBusy}
                            onChange={() => {
                              const next = hasPerm
                                ? admin.permissions.filter((p) => p !== perm.key)
                                : [...admin.permissions, perm.key];
                              updateAdminPermissions(admin, next);
                            }}
                            className="mt-0.5 accent-primary"
                          />
                          <span>
                            <span className="block font-semibold text-text">
                              {perm.label}
                            </span>
                            <span className="block font-mono text-[10px] text-text-muted">
                              {perm.key}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

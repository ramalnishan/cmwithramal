"use client";

import { useState } from "react";
import {
  BATCH_OPTIONS,
  INSTITUTE_OPTIONS,
  generateRandomPassword,
  suggestUsername,
  type ExternalStudentItem,
  type InternalStudentItem,
} from "./types";

interface CreateOrPromoteModalProps {
  mode: "create" | "promote";
  externalStudent?: ExternalStudentItem | null;
  canSendSms: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function CreateOrPromoteModal({
  mode,
  externalStudent,
  canSendSms,
  onClose,
  onSuccess,
}: CreateOrPromoteModalProps) {
  const initialName = externalStudent?.full_name ?? "";
  const initialBatch = externalStudent?.grade ?? BATCH_OPTIONS[0];

  const [fullName, setFullName] = useState(initialName);
  const [batch, setBatch] = useState<string>(initialBatch);
  const [institute, setInstitute] = useState<string>(INSTITUTE_OPTIONS[0]);
  const [phone, setPhone] = useState(externalStudent?.phone ?? "");
  const [username, setUsername] = useState(() =>
    suggestUsername(initialName, initialBatch)
  );
  const [password, setPassword] = useState(() => generateRandomPassword(10));
  const [sendSms, setSendSms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdSlip, setCreatedSlip] = useState<{
    username: string;
    password: string;
    smsStatus: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint =
        mode === "promote" && externalStudent
          ? `/api/admin/students/external/${externalStudent.id}/promote`
          : "/api/admin/students/internal";

      const payload =
        mode === "promote"
          ? { username, password, batch, institute, sendSms }
          : { fullName, username, password, batch, institute, phone, sendSms };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        student?: InternalStudentItem;
        smsSent?: boolean;
        smsError?: string | null;
        error?: string;
      };

      if (!res.ok || !data.student) {
        setError(data.error || "Operation failed.");
        return;
      }

      const smsStatus = !sendSms
        ? "Not requested"
        : data.smsSent
        ? "Sent via Text.lk SMS"
        : `SMS failed (${data.smsError || "check Text.lk config"})`;

      setCreatedSlip({
        username: data.student.username,
        password,
        smsStatus,
      });
    } catch {
      setError("Network error while saving student.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopySlip = async () => {
    if (!createdSlip) return;
    const text = `CMwithRamal Student Portal\nName: ${fullName}\nUsername: ${createdSlip.username}\nPassword: ${createdSlip.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
              {mode === "promote" ? "Enroll External Visitor" : "New Class Account"}
            </span>
            <h2 className="mt-0.5 text-lg font-bold text-text">
              {mode === "promote"
                ? `Enroll ${externalStudent?.full_name}`
                : "Create Enrolled Student Login"}
            </h2>
          </div>
          <button
            type="button"
            onClick={createdSlip ? () => onSuccess("Student account saved.") : onClose}
            className="cursor-pointer rounded-lg p-1.5 text-text-muted hover:bg-surface-alt hover:text-text"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {createdSlip ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300">
              Student login created! Copy these credentials below before closing.
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-surface-alt p-4 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-text-muted">Student:</span>
                <span className="font-bold text-text">{fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Username:</span>
                <span className="font-bold text-primary">{createdSlip.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Password:</span>
                <span className="font-bold text-text">{createdSlip.password}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2">
                <span className="text-text-muted">SMS Status:</span>
                <span className="text-text">{createdSlip.smsStatus}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleCopySlip}
                className="flex-1 cursor-pointer rounded-xl border border-border bg-surface-alt px-4 py-2.5 text-xs font-semibold text-text hover:border-primary"
              >
                {copied ? "Copied!" : "Copy Login Slip"}
              </button>
              <button
                type="button"
                onClick={() =>
                  onSuccess(
                    `Created login @${createdSlip.username} (${createdSlip.smsStatus}).`
                  )
                }
                className="flex-1 cursor-pointer rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white hover:bg-primary-dark"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-600 dark:text-red-400"
              >
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-text">
                Full Name
              </label>
              <input
                type="text"
                required
                disabled={mode === "promote"}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Kasun Perera"
                className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2 text-sm text-text outline-none focus:border-primary disabled:opacity-70"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-text">
                  Batch / Stream
                </label>
                <select
                  value={batch}
                  onChange={(e) => setBatch(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3 py-2 text-sm text-text outline-none focus:border-primary"
                >
                  {BATCH_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  {!BATCH_OPTIONS.includes(batch as (typeof BATCH_OPTIONS)[number]) && (
                    <option value={batch}>{batch}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text">
                  Institute / Venue
                </label>
                <select
                  value={institute}
                  onChange={(e) => setInstitute(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3 py-2 text-sm text-text outline-none focus:border-primary"
                >
                  {INSTITUTE_OPTIONS.map((inst) => (
                    <option key={inst} value={inst}>
                      {inst}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text">
                Mobile Phone {mode === "create" && "(Optional, required for SMS)"}
              </label>
              <input
                type="tel"
                disabled={mode === "promote"}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="077 123 4567"
                className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2 font-mono text-sm text-text outline-none focus:border-primary disabled:opacity-70"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-text">
                    Username
                  </label>
                  <button
                    type="button"
                    onClick={() => setUsername(suggestUsername(fullName, batch))}
                    className="cursor-pointer text-[11px] font-semibold text-primary hover:underline"
                  >
                    Auto
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2 font-mono text-sm text-text outline-none focus:border-primary"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-text">
                    Initial Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setPassword(generateRandomPassword(10))}
                    className="cursor-pointer text-[11px] font-semibold text-primary hover:underline"
                  >
                    Generate
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2 font-mono text-sm text-text outline-none focus:border-primary"
                />
              </div>
            </div>

            <label
              className={`flex items-start gap-2.5 rounded-xl border border-border bg-surface-alt p-3 text-xs ${
                canSendSms ? "cursor-pointer" : "cursor-not-allowed opacity-60"
              }`}
            >
              <input
                type="checkbox"
                checked={sendSms}
                disabled={!canSendSms}
                onChange={(e) => setSendSms(e.target.checked)}
                className="mt-0.5 accent-primary"
              />
              <span>
                <span className="font-semibold text-text">
                  Send login credentials via Text.lk SMS
                </span>
                <span className="mt-0.5 block text-[11px] text-text-muted">
                  {canSendSms
                    ? "Automatically sends username & password to the student's mobile."
                    : "Requires sms:send_credentials permission from Super Admin."}
                </span>
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text-muted hover:text-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="cursor-pointer rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
              >
                {loading
                  ? "Saving..."
                  : mode === "promote"
                  ? "Confirm Enrollment"
                  : "Create Student Login"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface EditStudentModalProps {
  student: InternalStudentItem;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function EditStudentModal({
  student,
  onClose,
  onSuccess,
}: EditStudentModalProps) {
  const [fullName, setFullName] = useState(student.full_name);
  const [batch, setBatch] = useState(student.batch);
  const [institute, setInstitute] = useState(student.institute ?? "");
  const [phone, setPhone] = useState(student.phone ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`/api/admin/students/internal/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          batch,
          institute: institute || null,
          phone: phone || null,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to update student.");
        return;
      }

      onSuccess(`Updated profile for @${student.username}.`);
    } catch {
      setError("Network error while updating student.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
              Edit Profile · @{student.username}
            </span>
            <h2 className="mt-0.5 text-lg font-bold text-text">
              Update Student Details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-text-muted hover:text-text"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2 text-sm text-text outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text">
              Batch
            </label>
            <select
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3 py-2 text-sm text-text outline-none focus:border-primary"
            >
              {BATCH_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
              {!BATCH_OPTIONS.includes(batch as (typeof BATCH_OPTIONS)[number]) && (
                <option value={batch}>{batch}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text">
              Institute
            </label>
            <input
              type="text"
              value={institute}
              onChange={(e) => setInstitute(e.target.value)}
              placeholder="e.g. Rotary Hall · Nugegoda"
              className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2 text-sm text-text outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text">
              Mobile Phone
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="077 123 4567"
              className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2 font-mono text-sm text-text outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text-muted hover:text-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
            >
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ResetPasswordModalProps {
  student: InternalStudentItem;
  canSendSms: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function ResetPasswordModal({
  student,
  canSendSms,
  onClose,
  onSuccess,
}: ResetPasswordModalProps) {
  const [newPassword, setNewPassword] = useState(() =>
    generateRandomPassword(10)
  );
  const [sendSms, setSendSms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`/api/admin/students/internal/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword, sendSms }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        smsSent?: boolean;
        smsError?: string | null;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Failed to reset password.");
        return;
      }

      const smsNote = !sendSms
        ? ""
        : data.smsSent
        ? " (SMS sent)"
        : ` (SMS failed: ${data.smsError || "error"})`;

      onSuccess(`Password reset for @${student.username}${smsNote}.`);
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Password Reset
            </span>
            <h2 className="mt-0.5 text-lg font-bold text-text">
              {student.full_name} (@{student.username})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-text-muted hover:text-text"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-text">
                New Password
              </label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(newPassword);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="cursor-pointer text-[11px] font-semibold text-text-muted hover:text-text"
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => setNewPassword(generateRandomPassword(10))}
                  className="cursor-pointer text-[11px] font-semibold text-primary hover:underline"
                >
                  Generate
                </button>
              </div>
            </div>
            <input
              type="text"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2 font-mono text-sm text-text outline-none focus:border-primary"
            />
          </div>

          <label
            className={`flex items-start gap-2.5 rounded-xl border border-border bg-surface-alt p-3 text-xs ${
              canSendSms && student.phone
                ? "cursor-pointer"
                : "cursor-not-allowed opacity-60"
            }`}
          >
            <input
              type="checkbox"
              checked={sendSms}
              disabled={!canSendSms || !student.phone}
              onChange={(e) => setSendSms(e.target.checked)}
              className="mt-0.5 accent-primary"
            />
            <span>
              <span className="font-semibold text-text">
                Send new password via Text.lk SMS
              </span>
              <span className="mt-0.5 block text-[11px] text-text-muted">
                {!canSendSms
                  ? "Requires sms:send_credentials permission."
                  : !student.phone
                  ? "No phone number saved for this student."
                  : `Will send SMS to ${student.phone}.`}
              </span>
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text-muted hover:text-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer rounded-xl bg-amber-600 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {loading ? "Updating..." : "Reset Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

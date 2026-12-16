"use client";

import { useState } from "react";
import type { AdminUserProfile } from "@/lib/portal/admin-permissions";

interface AdminLoginCardProps {
  onSuccess: (admin: AdminUserProfile) => void;
}

export default function AdminLoginCard({ onSuccess }: AdminLoginCardProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = (await res.json()) as {
        admin?: AdminUserProfile;
        error?: string;
      };

      if (!res.ok || !data.admin) {
        setError(data.error || "Invalid admin credentials.");
        return;
      }

      onSuccess(data.admin);
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-surface p-6 shadow-lg sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 font-mono text-lg font-bold text-amber-400 dark:bg-primary/20 dark:text-primary">
          IAM
        </span>
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            Restricted Console
          </span>
          <h1 className="text-xl font-bold text-text">CMwithRamal Admin</h1>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-text-muted">
        Sign in with your Super Admin or Coordinator credentials to manage
        enrolled students, review external registrations, and audit portal
        activity.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="admin-username"
            className="block text-xs font-semibold text-text"
          >
            Admin Username
          </label>
          <input
            id="admin-username"
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. ramal"
            className="mt-1.5 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2.5 text-sm text-text outline-none transition-colors focus:border-primary"
          />
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="block text-xs font-semibold text-text"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              className="w-full rounded-xl border border-border bg-surface-alt py-2.5 pl-3.5 pr-16 text-sm text-text outline-none transition-colors focus:border-primary"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-xs font-semibold text-text-muted hover:text-primary"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full cursor-pointer rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-primary/25 transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Authenticating..." : "Sign In to Admin Console"}
        </button>
      </form>
    </div>
  );
}

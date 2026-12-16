"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { PortalSessionUser } from "@/lib/portal/session";
import { formatSriLankaPhone } from "@/lib/portal/phone";
import StudentMarksSection from "./student-marks-section";

type StudentRole = "internal" | "external";
type ExternalMode = "register" | "login";

interface StudentPortalClientProps {
  initialUser: PortalSessionUser | null;
}

const GRADE_OPTIONS = [
  "Grade 12 (2027 A/L)",
  "Grade 13 (2026 A/L)",
  "Revision / Repeat Batch",
  "O/L / Foundation",
];

export default function StudentPortalClient({
  initialUser,
}: StudentPortalClientProps) {
  const [user, setUser] = useState<Omit<PortalSessionUser, "exp"> | null>(
    initialUser
  );
  const [selectedRole, setSelectedRole] = useState<StudentRole | null>(null);

  // Internal student state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // External student state
  const [externalMode, setExternalMode] = useState<ExternalMode>("register");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [grade, setGrade] = useState(GRADE_OPTIONS[0]);
  const [otpStep, setOtpStep] = useState(false);
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [displayPhone, setDisplayPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [resendTimer, setResendTimer] = useState(0);

  // Shared feedback state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Countdown for SMS resend cooldown
  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setInterval(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [resendTimer]);

  const clearMessages = () => {
    setError(null);
    setInfoMessage(null);
  };

  const handleSelectRole = (role: StudentRole) => {
    clearMessages();
    setSelectedRole(role);
    setOtpStep(false);
  };

  // --- Enrolled / Internal Student Login ---
  const handleInternalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const res = await fetch("/api/portal/internal-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = (await res.json()) as {
        user?: Omit<PortalSessionUser, "exp">;
        error?: string;
      };

      if (!res.ok || !data.user) {
        setError(data.error || "Invalid username or password.");
        return;
      }

      setUser(data.user);
      setPassword("");
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // --- External Student: Send SMS OTP ---
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const res = await fetch("/api/portal/external/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: externalMode,
          fullName: externalMode === "register" ? fullName : undefined,
          phone,
          grade: externalMode === "register" ? grade : undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        phone?: string;
        displayPhone?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || "Could not send verification SMS.");
        return;
      }

      setNormalizedPhone(data.phone || phone);
      setDisplayPhone(data.displayPhone || phone);
      setOtpStep(true);
      setOtpCode("");
      setResendTimer(60);
      setInfoMessage(
        `A 6-digit verification code was sent via SMS to ${data.displayPhone || phone}.`
      );
    } catch {
      setError("Network error while sending SMS. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // --- External Student: Verify SMS OTP ---
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const res = await fetch("/api/portal/external/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalizedPhone || phone,
          otp: otpCode,
        }),
      });

      const data = (await res.json()) as {
        user?: Omit<PortalSessionUser, "exp">;
        error?: string;
      };

      if (!res.ok || !data.user) {
        setError(data.error || "Verification failed. Please check the code.");
        return;
      }

      setUser(data.user);
      setOtpCode("");
      setOtpStep(false);
    } catch {
      setError("Network error while verifying code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // --- Sign Out ---
  const handleLogout = async () => {
    setLoading(true);
    try {
      await fetch("/api/portal/logout", { method: "POST" });
      setUser(null);
      setSelectedRole(null);
      setOtpStep(false);
      clearMessages();
    } finally {
      setLoading(false);
    }
  };

  // =========================================================================
  // LOGGED-IN STUDENT PORTAL VIEW
  // =========================================================================
  if (user) {
    const isInternal = user.studentType === "internal";

    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${
                    isInternal
                      ? "bg-primary/15 text-primary"
                      : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {isInternal
                    ? "Enrolled Class Student"
                    : "External Student · SMS Verified"}
                </span>
                {user.batch && (
                  <span className="rounded-full border border-border bg-surface-alt px-2.5 py-0.5 font-mono text-xs text-text-muted">
                    {user.batch}
                  </span>
                )}
                {user.grade && (
                  <span className="rounded-full border border-border bg-surface-alt px-2.5 py-0.5 font-mono text-xs text-text-muted">
                    {user.grade}
                  </span>
                )}
              </div>

              <h2 className="mt-3 text-2xl font-bold text-text sm:text-3xl">
                Welcome, {user.fullName}
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                {isInternal
                  ? `Signed in as @${user.username}${
                      user.institute ? ` · ${user.institute}` : ""
                    }`
                  : `Verified mobile: ${
                      user.phone ? formatSriLankaPhone(user.phone) : ""
                    }`}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loading}
              className="cursor-pointer self-start rounded-xl border border-border bg-surface-alt px-4 py-2 text-xs font-semibold text-text transition-colors hover:border-red-400/50 hover:text-red-500 disabled:opacity-60"
            >
              {loading ? "Signing out..." : "Sign Out"}
            </button>
          </div>
        </div>

        {/* Role-specific Resource Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          {isInternal ? (
            <>
              <div className="rounded-2xl border border-border bg-surface-alt p-5">
                <span className="font-mono text-xs font-bold text-primary">
                  01 · TUTES &amp; NOTES
                </span>
                <h3 className="mt-2 text-base font-bold text-text">
                  Pure &amp; Applied Tutes
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  Access weekly PDF tutes, theorem sheets, and class recordings
                  for your {user.batch || "A/L"} batch.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-surface-alt p-5">
                <span className="font-mono text-xs font-bold text-primary">
                  02 · MOCK EXAMS
                </span>
                <h3 className="mt-2 text-base font-bold text-text">
                  Paper Marks &amp; Ranks
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  Review your timed paper scores, marking-scheme breakdowns, and
                  progress across terms.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-surface-alt p-5">
                <span className="font-mono text-xs font-bold text-primary">
                  03 · MATH LAB
                </span>
                <h3 className="mt-2 text-base font-bold text-text">
                  Interactive Visuals
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  Practice calculus curves, projectiles, and vectors directly in
                  the Math Lab.
                </p>
                <Link
                  href="/math-lab"
                  className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
                >
                  Open Math Lab →
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl border border-border bg-surface-alt p-5">
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  01 · FREE RESOURCES
                </span>
                <h3 className="mt-2 text-base font-bold text-text">
                  Past Paper Library
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  Browse selected A/L Combined Maths past-paper discussions and
                  sample revision tutes.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-surface-alt p-5">
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  02 · MATH LAB
                </span>
                <h3 className="mt-2 text-base font-bold text-text">
                  Interactive Sandbox
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  Explore derivatives, integrals, and kinematics visually with
                  Ramal&apos;s interactive tools.
                </p>
                <Link
                  href="/math-lab"
                  className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
                >
                  Open Math Lab →
                </Link>
              </div>
              <div className="rounded-2xl border border-border bg-surface-alt p-5">
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  03 · JOIN CLASS
                </span>
                <h3 className="mt-2 text-base font-bold text-text">
                  2026 / 2027 Timetables
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  Ready to join Ramal&apos;s physical or online batch? View class
                  times and institute venues.
                </p>
                <Link
                  href="/classes"
                  className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
                >
                  View Class Schedule →
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Live Paper Marks & Class Benchmarks for Enrolled Students */}
        {isInternal && <StudentMarksSection />}
      </div>
    );
  }

  // =========================================================================
  // STEP 1: STUDENT TYPE SELECTION + STEP 2: AUTHENTICATION FORMS
  // =========================================================================
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Step 1: Student Type Selector */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Card A: Enrolled Class Student */}
        <button
          type="button"
          onClick={() => handleSelectRole("internal")}
          className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-6 text-left transition-all ${
            selectedRole === "internal"
              ? "border-primary bg-primary/5 shadow-lg shadow-primary/10 ring-1 ring-primary/40"
              : "border-border bg-surface hover:border-primary/50 hover:bg-surface-alt"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 font-mono text-lg font-bold text-primary">
                ∫
              </span>
              <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                Admin-Issued Login
              </span>
            </div>

            <h2 className="mt-4 text-lg font-bold text-text">
              Class Student (Enrolled)
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
              Already attending Ramal&apos;s physical or online Combined Maths
              classes? Sign in using the username &amp; password issued by our
              admin.
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs font-semibold text-primary">
            <span>Sign in with Username &amp; Password</span>
            <span aria-hidden="true">→</span>
          </div>
        </button>

        {/* Card B: External / Guest Student */}
        <button
          type="button"
          onClick={() => handleSelectRole("external")}
          className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-6 text-left transition-all ${
            selectedRole === "external"
              ? "border-emerald-500 bg-emerald-500/5 shadow-lg shadow-emerald-500/10 ring-1 ring-emerald-500/40"
              : "border-border bg-surface hover:border-emerald-500/50 hover:bg-surface-alt"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 18h.01M8 21h8a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2Z"
                  />
                </svg>
              </span>
              <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                SMS Verification
              </span>
            </div>

            <h2 className="mt-4 text-lg font-bold text-text">
              External Student (New Visitor)
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
              Not in Ramal&apos;s classes yet? Create a quick account with your
              name, phone number, and grade—verified instantly via SMS.
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <span>Create Account &amp; Verify Phone</span>
            <span aria-hidden="true">→</span>
          </div>
        </button>
      </div>

      {/* Prompt if no role chosen yet */}
      {selectedRole === null && (
        <div className="rounded-2xl border border-dashed border-border bg-surface-alt px-6 py-8 text-center">
          <p className="text-sm font-medium text-text">
            Please select whether you are an{" "}
            <span className="font-semibold text-primary">
              Enrolled Class Student
            </span>{" "}
            or an{" "}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              External Student
            </span>{" "}
            above to continue.
          </p>
        </div>
      )}

      {/* ===================================================================
          STEP 2A: ENROLLED CLASS STUDENT LOGIN (NO SIGN UP)
         =================================================================== */}
      {selectedRole === "internal" && (
        <div className="mx-auto max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-md sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                Enrolled Student Login
              </span>
              <h3 className="mt-1 text-xl font-bold text-text">
                Sign in to your Class Account
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedRole(null)}
              className="cursor-pointer text-xs font-medium text-text-muted hover:text-text"
            >
              Change type
            </button>
          </div>

          {/* Admin-only credentials notice */}
          <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs leading-relaxed text-text-muted">
            <span className="font-semibold text-text">Note: </span>
            Self sign-up is disabled for enrolled students. Use the{" "}
            <span className="font-mono font-semibold text-text">username</span>{" "}
            and{" "}
            <span className="font-mono font-semibold text-text">password</span>{" "}
            given to you by class administration.
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleInternalLogin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="internal-username"
                className="block text-xs font-semibold text-text"
              >
                Student Username
              </label>
              <input
                id="internal-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. cm2026_001"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2.5 text-sm text-text outline-none transition-colors focus:border-primary"
              />
            </div>

            <div>
              <label
                htmlFor="internal-password"
                className="block text-xs font-semibold text-text"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="internal-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin-provided password"
                  className="w-full rounded-xl border border-border bg-surface-alt py-2.5 pl-3.5 pr-16 text-sm text-text outline-none transition-colors focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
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
              {loading ? "Verifying Credentials..." : "Sign In to Portal"}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-text-muted">
            Forgot your class login? Contact your institute coordinator or{" "}
            <Link href="/classes" className="font-semibold text-primary hover:underline">
              check institute hotlines
            </Link>
            .
          </p>
        </div>
      )}

      {/* ===================================================================
          STEP 2B: EXTERNAL STUDENT REGISTRATION + TEXT.LK SMS OTP
         =================================================================== */}
      {selectedRole === "external" && (
        <div className="mx-auto max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-md sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                External Student Portal
              </span>
              <h3 className="mt-1 text-xl font-bold text-text">
                {otpStep
                  ? "Verify Your Mobile Number"
                  : externalMode === "register"
                  ? "Create External Student Account"
                  : "Sign In via SMS Code"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedRole(null)}
              className="cursor-pointer text-xs font-medium text-text-muted hover:text-text"
            >
              Change type
            </button>
          </div>

          {/* Toggle between New Registration and Returning External Login */}
          {!otpStep && (
            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface-alt p-1">
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setExternalMode("register");
                }}
                className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors ${
                  externalMode === "register"
                    ? "bg-surface text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                New Account
              </button>
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setExternalMode("login");
                }}
                className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors ${
                  externalMode === "login"
                    ? "bg-surface text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Already Registered?
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400"
            >
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {infoMessage}
            </div>
          )}

          {!otpStep ? (
            <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
              {externalMode === "register" && (
                <div>
                  <label
                    htmlFor="ext-name"
                    className="block text-xs font-semibold text-text"
                  >
                    Full Name
                  </label>
                  <input
                    id="ext-name"
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Nethmi Jayawardena"
                    className="mt-1.5 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2.5 text-sm text-text outline-none transition-colors focus:border-primary"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="ext-phone"
                  className="block text-xs font-semibold text-text"
                >
                  Mobile Phone Number (Sri Lanka)
                </label>
                <input
                  id="ext-phone"
                  type="tel"
                  inputMode="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="077 123 4567"
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2.5 font-mono text-sm text-text outline-none transition-colors focus:border-primary"
                />
                <p className="mt-1 text-[11px] text-text-muted">
                  We&apos;ll send a 6-digit verification code via SMS (Text.lk).
                </p>
              </div>

              {externalMode === "register" && (
                <div>
                  <label
                    htmlFor="ext-grade"
                    className="block text-xs font-semibold text-text"
                  >
                    Grade / Exam Batch
                  </label>
                  <select
                    id="ext-grade"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2.5 text-sm text-text outline-none transition-colors focus:border-primary"
                  >
                    {GRADE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full cursor-pointer rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Sending SMS Code..."
                  : externalMode === "register"
                  ? "Send Verification SMS"
                  : "Send Sign-In Code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
              <div className="rounded-xl border border-border bg-surface-alt p-3.5 text-xs text-text-muted">
                Enter the 6-digit SMS code sent to{" "}
                <span className="font-mono font-semibold text-text">
                  {displayPhone}
                </span>
                .
              </div>

              <div>
                <label
                  htmlFor="ext-otp"
                  className="block text-xs font-semibold text-text"
                >
                  6-Digit SMS Code
                </label>
                <input
                  id="ext-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/[^0-9]/g, ""))
                  }
                  placeholder="••••••"
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface-alt px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.45em] text-text outline-none transition-colors focus:border-primary"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="w-full cursor-pointer rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Verifying Code..." : "Verify & Enter Portal"}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    setOtpStep(false);
                  }}
                  className="cursor-pointer font-medium text-text-muted hover:text-text"
                >
                  ← Edit phone details
                </button>

                <button
                  type="button"
                  disabled={resendTimer > 0 || loading}
                  onClick={() => handleSendOtp()}
                  className="cursor-pointer font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-text-muted disabled:no-underline"
                >
                  {resendTimer > 0
                    ? `Resend in ${resendTimer}s`
                    : "Resend SMS Code"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

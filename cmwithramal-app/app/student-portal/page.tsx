import { Suspense } from "react";
import type { Metadata } from "next";
import { getPortalSession } from "@/lib/portal/session";
import StudentPortalClient from "@/components/domain-specific/student-portal/student-portal-client";

export const metadata: Metadata = {
  title: "Student Portal | CMwithRamal",
  description:
    "Sign in as an Enrolled Class Student or register with SMS verification as an External Student on CMwithRamal.",
};

async function PortalSessionGate() {
  const initialUser = await getPortalSession();
  return <StudentPortalClient initialUser={initialUser} />;
}

function PortalSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface-alt" />
        <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface-alt" />
      </div>
    </div>
  );
}

export default function StudentPortalPage() {
  return (
    <div className="bg-surface">
      {/* Page Header */}
      <section className="border-b border-border bg-gradient-to-b from-primary/10 via-surface to-surface">
        <div className="mx-auto max-w-4xl px-4 py-10 text-center sm:px-6 sm:py-14 lg:px-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs font-semibold text-primary">
            CMwithRamal · Learning Hub
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-text sm:text-4xl">
            Student Portal
          </h1>
          <p className="mx-auto mt-2.5 max-w-xl text-sm text-text-muted sm:text-base">
            Access class tutes, past-paper discussions, and interactive Math Lab
            resources. Choose your student type below to continue.
          </p>
        </div>
      </section>

      {/* Interactive Auth & Portal Section */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Suspense fallback={<PortalSkeleton />}>
          <PortalSessionGate />
        </Suspense>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import ClassSchedule from "@/components/domain-specific/classes/class-schedule";

export const metadata: Metadata = {
  title: "Classes & Venues | CMwithRamal",
  description:
    "2026 & 2027 G.C.E. A/L Combined Mathematics class schedule, institute venues, timings, and Google Maps directions.",
};

export default function ClassesPage() {
  return (
    <div className="bg-surface">
      {/* Page Hero Header */}
      <section className="border-b border-border bg-gradient-to-b from-primary/10 via-surface to-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs font-semibold text-primary">
                2026 &amp; 2027 Cohorts · Pure &amp; Applied
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-text sm:text-4xl lg:text-5xl">
                Class Schedule &amp; Institute Venues
              </h1>
              <p className="mt-3 text-base text-text-muted sm:text-lg">
                Browse weekly timings across Nugegoda, Gampaha, Kandy, and
                Islandwide Online classes—complete with hall details and live
                Google Maps directions.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/get-started"
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/25 transition-colors hover:bg-primary-dark"
              >
                Register for a Class
              </Link>
              <Link
                href="/math-lab"
                className="rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-text transition-colors hover:bg-surface-alt"
              >
                Explore Math Lab
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Schedule & Map Content */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <ClassSchedule />
      </section>
    </div>
  );
}

import Link from "next/link";

export default function CTA() {
  return (
    <section className="relative overflow-hidden bg-primary">
      <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-20 lg:px-8">
        <span className="mb-3 rounded-full border border-white/25 bg-white/10 px-3 py-1 font-mono text-xs font-semibold text-white">
          2026 &amp; 2027 Theory · Revision · Paper Classes
        </span>
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Ready to turn tough equations into confident marks?
        </h2>
        <p className="mt-4 max-w-xl text-lg text-white/85">
          Join Ramal&apos;s Combined Mathematics classes, explore the Math Lab,
          and start mastering Pure &amp; Applied Maths step by step.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/get-started"
            className="rounded-xl bg-white px-6 py-3 text-base font-semibold text-primary shadow-md transition-colors hover:bg-surface-alt"
          >
            Enroll in Next Cohort
          </Link>
          <Link
            href="/math-lab"
            className="rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-white/20"
          >
            Try Math Lab Free
          </Link>
        </div>
      </div>
    </section>
  );
}

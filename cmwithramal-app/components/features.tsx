const features = [
  {
    badge: "Pure Maths",
    symbol: "∫ dx",
    title: "Pure Mathematics from First Principles",
    description:
      "Master Calculus, Algebra, Coordinate Geometry, Trigonometry, and Complex Numbers without blind memorization.",
  },
  {
    badge: "Applied Maths",
    symbol: "F = ma",
    title: "Applied Mechanics & Vector Dynamics",
    description:
      "Visualize Statics, Kinematics, Impulse, Projectiles, and Probability with clear free-body diagrams.",
  },
  {
    badge: "Interactive Lab",
    symbol: "f'(x)",
    title: "Visual Interactive Math Lab",
    description:
      "Explore tangents, area under curves, and harmonic oscillations interactively before tackling exam problems.",
  },
  {
    badge: "Past Papers",
    symbol: "20+ yrs",
    title: "Structured Past-Paper Clinics",
    description:
      "Step-by-step walkthroughs of G.C.E. A/L past papers focused on marking-scheme precision and method marks.",
  },
  {
    badge: "Exam Speed",
    symbol: "180m",
    title: "Weekly Timed Mock Papers",
    description:
      "Build calm exam-hall pacing with timed paper drills, model answers, and personalized error analysis.",
  },
  {
    badge: "Mentorship",
    symbol: "1 : 1",
    title: "Direct Doubt-Clearing with Ramal",
    description:
      "Dedicated Q&A clinics and structured printed & PDF tutes so every student stays confident through exam day.",
  },
];

export default function Features() {
  return (
    <section className="bg-surface py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-block rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            Complete A/L Syllabus Coverage
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-text sm:text-4xl">
            Everything you need to score an A in Combined Maths
          </h2>
          <p className="mt-4 text-lg text-text-muted">
            Structured Pure &amp; Applied lessons, interactive visualizations, and
            disciplined past-paper practice designed by Ramal.
          </p>
        </div>

        {/* Feature grid */}
        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group rounded-2xl border border-border bg-surface-alt p-6 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-11 min-w-11 items-center justify-center rounded-xl bg-primary/10 px-2.5 font-mono text-sm font-bold text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                  {feature.symbol}
                </span>
                <span className="text-xs font-medium text-text-muted">
                  {feature.badge}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-text">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const features = [
  {
    icon: "📚",
    title: "Structured Courses",
    description:
      "Step-by-step curriculum designed to take you from beginner to expert in community management.",
  },
  {
    icon: "🎯",
    title: "Real-World Projects",
    description:
      "Apply what you learn with hands-on projects based on actual community scenarios.",
  },
  {
    icon: "🤝",
    title: "Mentorship & Support",
    description:
      "Get personalised guidance from experienced community leaders who've been in your shoes.",
  },
  {
    icon: "📊",
    title: "Analytics & Insights",
    description:
      "Learn to measure what matters and make data-driven decisions for your community.",
  },
  {
    icon: "🏆",
    title: "Certification",
    description:
      "Earn a recognised certificate to showcase your community management expertise.",
  },
  {
    icon: "🌐",
    title: "Global Network",
    description:
      "Connect with fellow community managers from around the world and grow together.",
  },
];

export default function Features() {
  return (
    <section className="bg-surface py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-text sm:text-4xl">
            Everything you need to succeed
          </h2>
          <p className="mt-4 text-lg text-text-muted">
            Our platform gives you the tools, knowledge, and community to become
            a world-class community manager.
          </p>
        </div>

        {/* Feature grid */}
        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl border border-border bg-surface-alt p-6 transition-shadow hover:shadow-lg"
            >
              <span className="text-3xl">{feature.icon}</span>
              <h3 className="mt-4 text-lg font-semibold text-text">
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

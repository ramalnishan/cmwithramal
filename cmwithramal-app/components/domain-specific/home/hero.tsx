import Link from "next/link";

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-surface to-surface">
      <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-24 text-center sm:px-6 sm:py-32 lg:px-8 lg:py-40">
        {/* Badge */}
        <span className="mb-4 inline-block rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          🚀 New cohort starting soon
        </span>

        {/* Heading */}
        <h1 className="max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-text sm:text-5xl lg:text-6xl">
          Master Community Management{" "}
          <span className="text-primary">with Ramal</span>
        </h1>

        {/* Subheading */}
        <p className="mt-6 max-w-2xl text-lg text-text-muted sm:text-xl">
          Hands-on courses, proven frameworks, and a supportive community to help
          you build, grow, and lead thriving online communities.
        </p>

        {/* CTA buttons */}
        <div className="mt-10 flex flex-col gap-4 sm:flex-row">
          <Link
            href="/courses"
            className="rounded-lg bg-primary px-6 py-3 text-base font-semibold text-white shadow-md transition-colors hover:bg-primary-dark"
          >
            Explore Courses
          </Link>
          <Link
            href="/about"
            className="rounded-lg border border-border bg-surface px-6 py-3 text-base font-semibold text-text transition-colors hover:bg-surface-alt"
          >
            Learn More
          </Link>
        </div>

        {/* Social proof */}
        <p className="mt-12 text-sm text-text-muted">
          Trusted by <span className="font-semibold text-text">2,500+</span>{" "}
          community builders worldwide
        </p>
      </div>
    </section>
  );
}

import Link from "next/link";

export default function CTA() {
  return (
    <section className="bg-primary">
      <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-20 lg:px-8">
        <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Ready to level up your community skills?
        </h2>
        <p className="mt-4 max-w-xl text-lg text-white/80">
          Join thousands of community managers who are already learning, growing,
          and leading with CMwithRamal.
        </p>
        <Link
          href="/get-started"
          className="mt-8 rounded-lg bg-white px-6 py-3 text-base font-semibold text-primary shadow-md transition-colors hover:bg-surface-alt"
        >
          Get Started — It&apos;s Free
        </Link>
      </div>
    </section>
  );
}

import Link from "next/link";
import { cacheLife } from "next/cache";

async function getCurrentYear() {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

const footerSections = [
  {
    title: "Classes",
    links: [
      { label: "Pure Mathematics", href: "/courses#pure" },
      { label: "Applied Mathematics", href: "/courses#applied" },
      { label: "Math Lab", href: "/math-lab" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Past Papers", href: "/past-papers" },
      { label: "About Ramal", href: "/about" },
      { label: "Study Notes", href: "/blog" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Class Timetable", href: "/courses#timetable" },
      { label: "FAQ", href: "/faq" },
    ],
  },
];

export default async function Footer() {
  const year = await getCurrentYear();

  return (
    <footer className="border-t border-border bg-surface-alt">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-4">
          {/* Brand column */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link href="/" className="text-lg font-bold text-primary">
              CMwithRamal
            </Link>
            <p className="mt-2 max-w-xs text-sm text-text-muted">
              Making G.C.E. A/L Pure &amp; Applied Combined Mathematics visual,
              logical, and exam-ready.
            </p>
          </div>

          {/* Link columns */}
          {footerSections.map((section) => (
            <div key={section.title}>
              <h3 className="text-sm font-semibold text-text">{section.title}</h3>
              <ul className="mt-3 flex flex-col gap-2">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-text-muted transition-colors hover:text-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-border pt-6 text-center text-xs text-text-muted">
          &copy; {year} CMwithRamal · Combined Mathematics Portal. All rights
          reserved.
        </div>
      </div>
    </footer>
  );
}

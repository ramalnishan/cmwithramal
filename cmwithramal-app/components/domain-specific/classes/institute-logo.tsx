import type { InstituteLogoKey } from "./schedule-data";

interface InstituteLogoProps {
  logoKey: InstituteLogoKey;
  className?: string;
}

export default function InstituteLogo({
  logoKey,
  className = "h-11 w-11",
}: InstituteLogoProps) {
  switch (logoKey) {
    case "rotary":
      return (
        <div
          className={`flex shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 ring-1 ring-indigo-500/30 dark:text-indigo-400 ${className}`}
          aria-hidden="true"
        >
          {/* Compass / Gear Geometric Mark */}
          <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none">
            <circle
              cx="18"
              cy="18"
              r="11"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <circle
              cx="18"
              cy="18"
              r="4.5"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <path
              d="M18 3v4M18 29v4M3 18h4M29 18h4M7.4 7.4l2.8 2.8M25.8 25.8l2.8 2.8M28.6 7.4l-2.8 2.8M10.2 25.8l-2.8 2.8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    case "susipvan":
      return (
        <div
          className={`flex shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 ring-1 ring-sky-500/30 dark:text-sky-400 ${className}`}
          aria-hidden="true"
        >
          {/* Open Book + Sigma Wisdom Mark */}
          <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none">
            <path
              d="M5 10.5C5 9.1 6.1 8 7.5 8H16c1.1 0 2 .9 2 2v17.5c0-.8-.7-1.5-1.5-1.5H7.5A2.5 2.5 0 0 1 5 23.5v-13Z"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M31 10.5C31 9.1 29.9 8 28.5 8H20c-1.1 0-2 .9-2 2v17.5c0-.8.7-1.5 1.5-1.5h9a2.5 2.5 0 0 0 2.5-2.5v-13Z"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M10 14h4M10 18h4M22 14h4M22 18h4"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    case "apex":
      return (
        <div
          className={`flex shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/30 dark:text-amber-400 ${className}`}
          aria-hidden="true"
        >
          {/* Delta / Summit Peak Mark */}
          <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none">
            <path
              d="M18 5L31 29H5L18 5Z"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M18 14L24.5 25.5H11.5L18 14Z"
              fill="currentColor"
              fillOpacity="0.25"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    case "online":
      return (
        <div
          className={`flex shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30 dark:text-emerald-400 ${className}`}
          aria-hidden="true"
        >
          {/* Live Stream Broadcast + Integral Mark */}
          <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none">
            <rect
              x="5"
              y="8"
              width="26"
              height="17"
              rx="3"
              stroke="currentColor"
              strokeWidth="2.1"
            />
            <path
              d="M13 29h10M18 25v4"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M15.5 13.5L22 16.5L15.5 19.5V13.5Z"
              fill="currentColor"
            />
          </svg>
        </div>
      );
  }
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type StageId = 0 | 1 | 2;

interface StageInfo {
  id: StageId;
  code: string;
  label: string;
  badge: string;
  formula: string;
  caption: string;
}

const STAGES: StageInfo[] = [
  {
    id: 0,
    code: "01",
    label: "Pure Calculus",
    badge: "Pure Maths · Integration & Tangents",
    formula: "f(x) = sin(x) + 0.32x + 1.35",
    caption: "Scroll or drag across the curve to watch Riemann sums converge and the tangent slope update live.",
  },
  {
    id: 1,
    code: "02",
    label: "Applied Mechanics",
    badge: "Applied Maths · Projectile Dynamics",
    formula: "y(x) = x·tan(θ) − g·x² / (2v₀²cos²θ)",
    caption: "Watch velocity vectors vx and vy resolve in real time along a parabolic trajectory.",
  },
  {
    id: 2,
    code: "03",
    label: "SHM & Complex",
    badge: "Combined Mastery · Phasors & Waves",
    formula: "x(t) = A·cos(ωt)  ↔  z = r·e^(iωt)",
    caption: "See how Euler's complex rotation generates Simple Harmonic Motion — linking Pure & Applied Maths.",
  },
];

const FLOATING_SYMBOLS = [
  { symbol: "∫ f(x) dx", top: "12%", left: "6%", speed: 32 },
  { symbol: "dy / dx", top: "22%", right: "7%", speed: -28 },
  { symbol: "F = m·a", bottom: "18%", left: "5%", speed: -22 },
  { symbol: "lim x→∞", top: "68%", right: "6%", speed: 26 },
  { symbol: "e^(iπ) + 1 = 0", bottom: "10%", left: "42%", speed: 18 },
];

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val));
}

// Pure Maths function: f(x) over [0, 6.2]
function evalPure(x: number) {
  return Math.sin(x) + 0.32 * x + 1.35;
}

function evalPureDeriv(x: number) {
  return Math.cos(x) + 0.32;
}

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [manualStage, setManualStage] = useState<StageId | null>(null);
  const [pointerXNorm, setPointerXNorm] = useState<number | null>(null);
  const [launchAngle, setLaunchAngle] = useState(52); // degrees for projectile stage

  // Track scroll progress smoothly across the tall hero container
  useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = -rect.top / scrollable;
      const next = clamp(raw, 0, 1);
      setScrollProgress(next);
    };

    const onScroll = () => {
      // Once user actively scrolls, yield manual tab override back to scroll progress
      setManualStage((prev) => (prev !== null ? null : prev));
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  // Determine active stage either from manual tab click or scroll progress
  const scrollStage: StageId =
    scrollProgress < 0.35 ? 0 : scrollProgress < 0.7 ? 1 : 2;
  const activeStage: StageId = manualStage ?? scrollStage;
  const stageMeta = STAGES[activeStage];

  // Sub-progress inside the current stage [0..1]
  const stageLocalT = (() => {
    if (manualStage !== null) {
      // Pleasant default showcase state when user clicks a tab directly
      return 0.65;
    }
    if (activeStage === 0) return clamp(scrollProgress / 0.35, 0, 1);
    if (activeStage === 1) return clamp((scrollProgress - 0.35) / 0.35, 0, 1);
    return clamp((scrollProgress - 0.7) / 0.3, 0, 1);
  })();

  // Handle clicking a stage pill: jump smoothly to that scroll band OR preview immediately
  const handleSelectStage = (id: StageId) => {
    setPointerXNorm(null);
    setManualStage(id);
    const el = sectionRef.current;
    if (!el) return;
    const scrollable = Math.max(0, el.offsetHeight - window.innerHeight);
    if (scrollable > 40) {
      const targetFraction = id === 0 ? 0.16 : id === 1 ? 0.52 : 0.86;
      const targetTop =
        el.getBoundingClientRect().top + window.scrollY + scrollable * targetFraction;
      window.scrollTo({ top: targetTop, behavior: "smooth" });
    }
  };

  // Pointer scrubbing on the interactive math canvas
  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const norm = clamp((e.clientX - rect.left) / rect.width, 0.06, 0.94);
    setPointerXNorm(norm);
  };

  // --- SVG Coordinate Geometry (viewBox: 0 0 520 300) ---
  const W = 520;
  const H = 300;
  const padX = 44;
  const padY = 34;
  const plotW = W - padX * 2;
  const plotH = H - padY * 2;

  // Stage 0: Calculus calculations
  const xMin = 0;
  const xMax = 6.2;
  const yMaxCalc = 3.8;
  const toSvgXCalc = (x: number) => padX + ((x - xMin) / (xMax - xMin)) * plotW;
  const toSvgYCalc = (y: number) => H - padY - (y / yMaxCalc) * plotH;

  const riemannN = Math.round(4 + stageLocalT * 18); // 4 -> 22 rectangles
  const riemannDx = (xMax - xMin) / riemannN;
  const riemannRects = Array.from({ length: riemannN }, (_, i) => {
    const xLeft = xMin + i * riemannDx;
    const xMid = xLeft + riemannDx / 2;
    const val = evalPure(xMid);
    const rx = toSvgXCalc(xLeft);
    const rw = toSvgXCalc(xLeft + riemannDx) - rx;
    const ry = toSvgYCalc(val);
    const rh = toSvgYCalc(0) - ry;
    return { x: rx, y: ry, width: Math.max(1, rw - 1), height: Math.max(0, rh), val };
  });
  const riemannSum = riemannRects.reduce((acc, r) => acc + r.val * riemannDx, 0);

  const calcSampleX =
    pointerXNorm !== null
      ? xMin + pointerXNorm * (xMax - xMin)
      : 0.7 + stageLocalT * 4.7;
  const calcSampleY = evalPure(calcSampleX);
  const calcSlope = evalPureDeriv(calcSampleX);

  const calcCurvePoints = Array.from({ length: 80 }, (_, i) => {
    const x = xMin + (i / 79) * (xMax - xMin);
    return `${toSvgXCalc(x).toFixed(1)},${toSvgYCalc(evalPure(x)).toFixed(1)}`;
  }).join(" ");

  // Tangent line segment around calcSampleX
  const tangDx = 1.15;
  const tx1 = calcSampleX - tangDx;
  const ty1 = calcSampleY - calcSlope * tangDx;
  const tx2 = calcSampleX + tangDx;
  const ty2 = calcSampleY + calcSlope * tangDx;

  // Stage 1: Projectile calculations (v0 = 24 m/s, g = 9.81 m/s^2)
  const v0 = 24;
  const g = 9.81;
  const rad = (launchAngle * Math.PI) / 180;
  const vx0 = v0 * Math.cos(rad);
  const vy0 = v0 * Math.sin(rad);
  const tFlight = (2 * vy0) / g;
  const maxRange = vx0 * tFlight;
  const maxHeight = (vy0 * vy0) / (2 * g);

  const projScaleX = plotW / 62; // fixed scale up to 62m so angle changes feel physical!
  const projScaleY = plotH / 31; // fixed scale up to 31m
  const toSvgXProj = (x: number) => padX + x * projScaleX;
  const toSvgYProj = (y: number) => H - padY - y * projScaleY;

  const projProgress =
    pointerXNorm !== null ? clamp(pointerXNorm, 0.05, 0.98) : 0.1 + stageLocalT * 0.88;
  const currentT = projProgress * tFlight;
  const projX = vx0 * currentT;
  const projY = Math.max(0, vy0 * currentT - 0.5 * g * currentT * currentT);
  const projVy = vy0 - g * currentT;
  const projSpeed = Math.hypot(vx0, projVy);

  const projFullPath = Array.from({ length: 65 }, (_, i) => {
    const t = (i / 64) * tFlight;
    const x = vx0 * t;
    const y = Math.max(0, vy0 * t - 0.5 * g * t * t);
    return `${toSvgXProj(x).toFixed(1)},${toSvgYProj(y).toFixed(1)}`;
  }).join(" ");

  const projActivePath = Array.from({ length: 45 }, (_, i) => {
    const t = (i / 44) * currentT;
    const x = vx0 * t;
    const y = Math.max(0, vy0 * t - 0.5 * g * t * t);
    return `${toSvgXProj(x).toFixed(1)},${toSvgYProj(y).toFixed(1)}`;
  }).join(" ");

  // Stage 2: Phasor + Simple Harmonic Wave
  const circleCx = padX + 82;
  const circleCy = H / 2;
  const circleR = 64;
  const waveStartX = circleCx + circleR + 34;
  const waveWidth = W - padX - waveStartX;
  const omegaT =
    pointerXNorm !== null
      ? pointerXNorm * Math.PI * 3.2
      : 0.4 + stageLocalT * Math.PI * 3.2;
  const phasorX = circleCx + circleR * Math.cos(omegaT);
  const phasorY = circleCy - circleR * Math.sin(omegaT);

  const shmWavePoints = Array.from({ length: 90 }, (_, i) => {
    const frac = i / 89;
    const x = waveStartX + frac * waveWidth;
    const angle = omegaT - frac * Math.PI * 2.6;
    const y = circleCy - circleR * Math.sin(angle);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  return (
    <section
      ref={sectionRef}
      className="relative overflow-x-clip bg-gradient-to-b from-surface via-surface to-surface-alt lg:h-[220vh] min-h-[175vh]"
    >
      {/* Sticky Viewport Stage */}
      <div className="sticky top-[57px] flex min-h-[calc(100dvh-57px)] items-center py-6 sm:py-10 lg:py-8">
        {/* Mathematical Blueprint Grid Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-25"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--color-border) 1px, transparent 1px), linear-gradient(to bottom, var(--color-border) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        {/* Scroll-Reactive Ambient Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-primary/15 blur-3xl transition-transform duration-300"
          style={{
            transform: `translate3d(${(scrollProgress - 0.5) * 90}px, ${scrollProgress * 40}px, 0)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-accent/15 blur-3xl transition-transform duration-300"
          style={{
            transform: `translate3d(${(0.5 - scrollProgress) * 80}px, ${-scrollProgress * 35}px, 0)`,
          }}
        />

        {/* Floating Parallax Math Notation */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block">
          {FLOATING_SYMBOLS.map((item) => (
            <span
              key={item.symbol}
              className="absolute select-none font-mono text-xs font-semibold tracking-wide text-primary/30 dark:text-primary/40"
              style={{
                top: item.top,
                left: item.left,
                right: item.right,
                bottom: item.bottom,
                transform: `translateY(${scrollProgress * item.speed}px)`,
              }}
            >
              {item.symbol}
            </span>
          ))}
        </div>

        {/* Main Content Grid */}
        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
          {/* Left Column: Teacher Identity, Value Prop, Navigation CTAs */}
          <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left">
            {/* Live Syllabus Badge */}
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
              G.C.E. A/L Combined Mathematics · Pure &amp; Applied
            </div>

            {/* Hero Headline */}
            <h1 className="max-w-xl text-3xl font-extrabold leading-[1.12] tracking-tight text-text sm:text-5xl lg:text-[3.35rem]">
              See the Geometry Behind{" "}
              <span className="bg-gradient-to-r from-primary via-indigo-500 to-accent bg-clip-text text-transparent">
                Every Equation
              </span>
            </h1>

            {/* Subtitle */}
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-text-muted sm:mt-4 sm:text-base lg:text-lg">
              Master Calculus, Mechanics, Vectors, and Past Papers with{" "}
              <span className="font-semibold text-text">Ramal</span>. Scroll down
              to watch the chalkboard come alive—or interact directly with the
              graph.
            </p>

            {/* Interactive Module Stepper Pills */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:mt-6 lg:justify-start">
              {STAGES.map((stage) => {
                const isActive = activeStage === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => handleSelectStage(stage.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "border-primary bg-primary text-white shadow-sm shadow-primary/30"
                        : "border-border bg-surface/90 text-text-muted hover:border-primary/50 hover:text-text"
                    }`}
                  >
                    <span className="font-mono opacity-80">{stage.code}</span>
                    <span>{stage.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="mt-5 flex w-full flex-col gap-2.5 sm:mt-6 sm:w-auto sm:flex-row sm:gap-3">
              <Link
                href="/courses"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary/25 transition-all hover:-translate-y-0.5 hover:bg-primary-dark sm:px-6 sm:py-3 sm:text-base"
              >
                Explore 2026/27 Classes
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13 7l5 5m0 0l-5 5m5-5H6"
                  />
                </svg>
              </Link>
              <Link
                href="/math-lab"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface/90 px-5 py-2.5 text-sm font-semibold text-text backdrop-blur-sm transition-all hover:border-primary/50 hover:bg-surface-alt sm:px-6 sm:py-3 sm:text-base"
              >
                <span className="font-mono text-primary">∫</span>
                Open Math Lab
              </Link>
            </div>

            {/* Teacher Credibility Stats */}
            <div className="mt-5 grid w-full max-w-md grid-cols-3 divide-x divide-border rounded-xl border border-border bg-surface/80 py-2.5 backdrop-blur-sm sm:mt-7">
              <div className="px-2">
                <p className="font-mono text-base font-bold text-text sm:text-lg">
                  50 / 50
                </p>
                <p className="text-[11px] text-text-muted">Pure &amp; Applied</p>
              </div>
              <div className="px-2">
                <p className="font-mono text-base font-bold text-text sm:text-lg">
                  20+ Yrs
                </p>
                <p className="text-[11px] text-text-muted">Past Paper Bank</p>
              </div>
              <div className="px-2">
                <p className="font-mono text-base font-bold text-primary sm:text-lg">
                  2,500+
                </p>
                <p className="text-[11px] text-text-muted">A/L Students</p>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Scroll-Driven Math Lab Card */}
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-slate-100 shadow-2xl shadow-primary/15 sm:p-5">
              {/* Top Telemetry Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-300 sm:text-xs">
                    {stageMeta.badge}
                  </span>
                </div>
                <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-amber-300 border border-slate-800">
                  {stageMeta.formula}
                </span>
              </div>

              {/* Scroll Progress Track */}
              <div className="mt-2.5 flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Scroll Story
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-400 to-amber-400 transition-[width] duration-75"
                    style={{
                      width: `${Math.round(
                        (manualStage !== null
                          ? (manualStage + 0.5) / 3
                          : scrollProgress) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  {Math.round(
                    (manualStage !== null
                      ? (manualStage + 0.5) / 3
                      : scrollProgress) * 100
                  )}
                  %
                </span>
              </div>

              {/* Interactive SVG Coordinate Plane */}
              <div className="relative mt-2.5 rounded-xl border border-slate-800/80 bg-slate-900/70 p-1.5">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${W} ${H}`}
                  onPointerMove={handlePointerMove}
                  onPointerLeave={() => setPointerXNorm(null)}
                  className="h-44 w-full touch-pan-y select-none sm:h-60 lg:h-[275px]"
                  role="img"
                  aria-label="Interactive Combined Mathematics visualization"
                >
                  <defs>
                    <pattern
                      id="math-grid"
                      width="26"
                      height="26"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 26 0 L 0 0 0 26"
                        fill="none"
                        stroke="rgba(148,163,184,0.12)"
                        strokeWidth="1"
                      />
                    </pattern>
                    <linearGradient id="curve-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                  </defs>

                  {/* Coordinate Grid */}
                  <rect width={W} height={H} fill="url(#math-grid)" rx="8" />

                  {/* STAGE 0: PURE CALCULUS (Riemann Sum + Tangent) */}
                  {activeStage === 0 && (
                    <g>
                      {/* Axes */}
                      <line
                        x1={padX}
                        y1={toSvgYCalc(0)}
                        x2={W - padX + 12}
                        y2={toSvgYCalc(0)}
                        stroke="#475569"
                        strokeWidth="1.5"
                      />
                      <line
                        x1={padX}
                        y1={padY - 10}
                        x2={padX}
                        y2={toSvgYCalc(0) + 10}
                        stroke="#475569"
                        strokeWidth="1.5"
                      />
                      <text x={W - padX + 4} y={toSvgYCalc(0) - 6} fill="#94a3b8" fontSize="11" fontFamily="monospace">
                        x
                      </text>
                      <text x={padX + 8} y={padY - 2} fill="#94a3b8" fontSize="11" fontFamily="monospace">
                        y
                      </text>

                      {/* Riemann Rectangles */}
                      {riemannRects.map((rect, idx) => (
                        <rect
                          key={idx}
                          x={rect.x}
                          y={rect.y}
                          width={rect.width}
                          height={rect.height}
                          fill="rgba(99, 102, 241, 0.24)"
                          stroke="rgba(129, 140, 248, 0.55)"
                          strokeWidth="1"
                          rx="1"
                        />
                      ))}

                      {/* Function Curve */}
                      <polyline
                        fill="none"
                        stroke="url(#curve-grad)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        points={calcCurvePoints}
                      />

                      {/* Tangent Line */}
                      <line
                        x1={toSvgXCalc(tx1)}
                        y1={toSvgYCalc(ty1)}
                        x2={toSvgXCalc(tx2)}
                        y2={toSvgYCalc(ty2)}
                        stroke="#fbbf24"
                        strokeWidth="2.2"
                        strokeDasharray="5 3"
                      />

                      {/* Projection drop-line */}
                      <line
                        x1={toSvgXCalc(calcSampleX)}
                        y1={toSvgYCalc(calcSampleY)}
                        x2={toSvgXCalc(calcSampleX)}
                        y2={toSvgYCalc(0)}
                        stroke="rgba(251, 191, 36, 0.45)"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />

                      {/* Moving Point P */}
                      <circle
                        cx={toSvgXCalc(calcSampleX)}
                        cy={toSvgYCalc(calcSampleY)}
                        r="6"
                        fill="#fbbf24"
                        stroke="#0f172a"
                        strokeWidth="2"
                      />
                      <text
                        x={Math.min(W - 110, toSvgXCalc(calcSampleX) + 10)}
                        y={Math.max(24, toSvgYCalc(calcSampleY) - 10)}
                        fill="#fde68a"
                        fontSize="11"
                        fontFamily="monospace"
                      >
                        P({calcSampleX.toFixed(1)}, {calcSampleY.toFixed(2)})
                      </text>
                    </g>
                  )}

                  {/* STAGE 1: APPLIED MECHANICS (Projectile & Vectors) */}
                  {activeStage === 1 && (
                    <g>
                      {/* Ground & Vertical Axis */}
                      <line
                        x1={padX}
                        y1={toSvgYProj(0)}
                        x2={W - padX + 12}
                        y2={toSvgYProj(0)}
                        stroke="#475569"
                        strokeWidth="1.8"
                      />
                      <line
                        x1={padX}
                        y1={padY - 10}
                        x2={padX}
                        y2={toSvgYProj(0)}
                        stroke="#475569"
                        strokeWidth="1.5"
                      />

                      {/* Full Ghost Trajectory */}
                      <polyline
                        fill="none"
                        stroke="rgba(148, 163, 184, 0.25)"
                        strokeWidth="2"
                        strokeDasharray="5 5"
                        points={projFullPath}
                      />

                      {/* Active Traced Trajectory */}
                      <polyline
                        fill="none"
                        stroke="url(#curve-grad)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        points={projActivePath}
                      />

                      {/* Max Height Marker */}
                      <line
                        x1={toSvgXProj(maxRange / 2)}
                        y1={toSvgYProj(0)}
                        x2={toSvgXProj(maxRange / 2)}
                        y2={toSvgYProj(maxHeight)}
                        stroke="rgba(56, 189, 248, 0.35)"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={toSvgXProj(maxRange / 2) - 24}
                        y={Math.max(18, toSvgYProj(maxHeight) - 8)}
                        fill="#7dd3fc"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        H={maxHeight.toFixed(1)}m
                      </text>

                      {/* Particle & Velocity Vectors */}
                      {(() => {
                        const px = toSvgXProj(projX);
                        const py = toSvgYProj(projY);
                        const vecScale = 2.1;
                        const vxEnd = px + vx0 * vecScale;
                        const vyEnd = py - projVy * vecScale;
                        return (
                          <g>
                            {/* Horizontal vx vector */}
                            <line
                              x1={px}
                              y1={py}
                              x2={vxEnd}
                              y2={py}
                              stroke="#34d399"
                              strokeWidth="2.2"
                            />
                            <text
                              x={vxEnd + 4}
                              y={py + 4}
                              fill="#6ee7b7"
                              fontSize="10"
                              fontFamily="monospace"
                            >
                              vx
                            </text>

                            {/* Vertical vy vector */}
                            <line
                              x1={px}
                              y1={py}
                              x2={px}
                              y2={vyEnd}
                              stroke="#fbbf24"
                              strokeWidth="2.2"
                            />
                            <text
                              x={px + 6}
                              y={vyEnd + (projVy >= 0 ? -4 : 10)}
                              fill="#fde68a"
                              fontSize="10"
                              fontFamily="monospace"
                            >
                              vy
                            </text>

                            {/* Resultant v vector */}
                            <line
                              x1={px}
                              y1={py}
                              x2={vxEnd}
                              y2={vyEnd}
                              stroke="#f472b6"
                              strokeWidth="2"
                              strokeDasharray="3 2"
                            />

                            {/* Particle */}
                            <circle
                              cx={px}
                              cy={py}
                              r="6.5"
                              fill="#fbbf24"
                              stroke="#0f172a"
                              strokeWidth="2"
                            />
                          </g>
                        );
                      })()}

                      {/* Launch angle arc */}
                      <text
                        x={padX + 14}
                        y={toSvgYProj(0) - 10}
                        fill="#cbd5e1"
                        fontSize="11"
                        fontFamily="monospace"
                      >
                        θ = {launchAngle}°
                      </text>
                    </g>
                  )}

                  {/* STAGE 2: PHASOR / COMPLEX & SHM WAVE */}
                  {activeStage === 2 && (
                    <g>
                      {/* Unit Circle Axes */}
                      <line
                        x1={circleCx - circleR - 14}
                        y1={circleCy}
                        x2={W - padX + 8}
                        y2={circleCy}
                        stroke="#475569"
                        strokeWidth="1.2"
                      />
                      <line
                        x1={circleCx}
                        y1={circleCy - circleR - 16}
                        x2={circleCx}
                        y2={circleCy + circleR + 16}
                        stroke="#475569"
                        strokeWidth="1.2"
                      />

                      {/* Complex Circle */}
                      <circle
                        cx={circleCx}
                        cy={circleCy}
                        r={circleR}
                        fill="rgba(99, 102, 241, 0.08)"
                        stroke="rgba(129, 140, 248, 0.6)"
                        strokeWidth="2"
                      />

                      {/* Rotating Phasor Vector */}
                      <line
                        x1={circleCx}
                        y1={circleCy}
                        x2={phasorX}
                        y2={phasorY}
                        stroke="#fbbf24"
                        strokeWidth="2.5"
                      />

                      {/* Horizontal Projection Line to Wave */}
                      <line
                        x1={phasorX}
                        y1={phasorY}
                        x2={waveStartX}
                        y2={phasorY}
                        stroke="#34d399"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                      />

                      {/* SHM Sine Wave */}
                      <polyline
                        fill="none"
                        stroke="url(#curve-grad)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        points={shmWavePoints}
                      />

                      {/* Wave Start Dot & Phasor Tip */}
                      <circle
                        cx={phasorX}
                        cy={phasorY}
                        r="5.5"
                        fill="#fbbf24"
                        stroke="#0f172a"
                        strokeWidth="2"
                      />
                      <circle
                        cx={waveStartX}
                        cy={phasorY}
                        r="5"
                        fill="#34d399"
                        stroke="#0f172a"
                        strokeWidth="2"
                      />

                      <text
                        x={circleCx - 30}
                        y={circleCy - circleR - 22}
                        fill="#a5b4fc"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        Im (z)
                      </text>
                      <text
                        x={waveStartX}
                        y={circleCy - circleR - 22}
                        fill="#7dd3fc"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        x(t) = A sin(ωt)
                      </text>
                    </g>
                  )}
                </svg>
              </div>

              {/* Live Mathematical Readouts + Interactive Controls */}
              <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                {activeStage === 0 && (
                  <>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        Rectangles (n)
                      </span>
                      <span className="text-sm font-bold text-indigo-300">
                        {riemannN} strips
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        Slope f&apos;(x)
                      </span>
                      <span className="text-sm font-bold text-amber-300">
                        {calcSlope >= 0 ? "+" : ""}
                        {calcSlope.toFixed(2)}
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        Approx ∫f(x)dx
                      </span>
                      <span className="text-sm font-bold text-emerald-300">
                        {riemannSum.toFixed(2)}
                      </span>
                    </div>
                  </>
                )}

                {activeStage === 1 && (
                  <>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        Speed |v|
                      </span>
                      <span className="text-sm font-bold text-pink-300">
                        {projSpeed.toFixed(1)} m/s
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        Height y(t)
                      </span>
                      <span className="text-sm font-bold text-amber-300">
                        {projY.toFixed(1)} m
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        Range R
                      </span>
                      <span className="text-sm font-bold text-emerald-300">
                        {maxRange.toFixed(1)} m
                      </span>
                    </div>
                  </>
                )}

                {activeStage === 2 && (
                  <>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        Phase ωt
                      </span>
                      <span className="text-sm font-bold text-indigo-300">
                        {((omegaT * 180) / Math.PI).toFixed(0)}°
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        Displacement
                      </span>
                      <span className="text-sm font-bold text-emerald-300">
                        {Math.sin(omegaT).toFixed(2)} A
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2">
                      <span className="block text-[10px] text-slate-400">
                        cos² + sin²
                      </span>
                      <span className="text-sm font-bold text-amber-300">
                        1.00
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Interactive Footer Row inside Card (Angle slider in Stage 1 or hint) */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <p className="max-w-sm leading-snug">{stageMeta.caption}</p>
                {activeStage === 1 && (
                  <label className="flex items-center gap-2 font-mono text-amber-300">
                    <span>θ:{launchAngle}°</span>
                    <input
                      type="range"
                      min={25}
                      max={75}
                      value={launchAngle}
                      onChange={(e) => setLaunchAngle(Number(e.target.value))}
                      className="h-1.5 w-20 accent-amber-400 cursor-pointer"
                      aria-label="Adjust launch angle theta"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Scroll Cue */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-surface/80 px-3 py-1 text-[11px] font-medium text-text-muted backdrop-blur-sm transition-opacity duration-300 sm:flex ${
            scrollProgress > 0.88 ? "opacity-0" : "opacity-100"
          }`}
        >
          <span>Scroll to animate proofs</span>
          <span className="animate-bounce text-primary">↓</span>
        </div>
      </div>
    </section>
  );
}

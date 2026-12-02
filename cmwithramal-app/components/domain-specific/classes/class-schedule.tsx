"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import InstituteLogo from "./institute-logo";
import {
  DAYS_ORDER,
  INSTITUTES,
  type BatchType,
  type ClassMode,
  type InstituteVenue,
} from "./schedule-data";

type BatchFilter = "All" | BatchType;
type ModeFilter = "All" | ClassMode;

const BATCH_FILTERS: BatchFilter[] = [
  "All",
  "2026 A/L",
  "2027 A/L",
  "Revision & Paper",
];

const MODE_FILTERS: ModeFilter[] = ["All", "Physical", "Online Live"];

export default function ClassSchedule() {
  const [batchFilter, setBatchFilter] = useState<BatchFilter>("All");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("All");
  const [cityFilter, setCityFilter] = useState<string>("All");
  const [selectedVenueId, setSelectedVenueId] = useState<string>(
    INSTITUTES[0].id
  );

  const mapSectionRef = useRef<HTMLDivElement>(null);

  const cities = useMemo(
    () => ["All", ...INSTITUTES.map((inst) => inst.city)],
    []
  );

  // Filter institutes and their inner sessions
  const filteredInstitutes = useMemo(() => {
    return INSTITUTES.filter(
      (inst) => cityFilter === "All" || inst.city === cityFilter
    )
      .map((inst) => ({
        ...inst,
        sessions: inst.sessions.filter((session) => {
          const batchOk =
            batchFilter === "All" || session.batch === batchFilter;
          const modeOk = modeFilter === "All" || session.mode === modeFilter;
          return batchOk && modeOk;
        }),
      }))
      .filter((inst) => inst.sessions.length > 0);
  }, [batchFilter, modeFilter, cityFilter]);

  // Flatten sessions for weekly timetable strip
  const weeklySlots = useMemo(() => {
    return filteredInstitutes.flatMap((inst) =>
      inst.sessions.map((session) => ({
        institute: inst,
        session,
      }))
    );
  }, [filteredInstitutes]);

  const selectedVenue: InstituteVenue = useMemo(() => {
    return (
      INSTITUTES.find((inst) => inst.id === selectedVenueId) ?? INSTITUTES[0]
    );
  }, [selectedVenueId]);

  const handleSelectVenue = (venueId: string, scrollToMapOnMobile = false) => {
    setSelectedVenueId(venueId);
    if (
      scrollToMapOnMobile &&
      typeof window !== "undefined" &&
      window.innerWidth < 1024
    ) {
      mapSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  const resetFilters = () => {
    setBatchFilter("All");
    setModeFilter("All");
    setCityFilter("All");
  };

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${selectedVenue.coordinates.lat},${selectedVenue.coordinates.lng}`;
  const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${selectedVenue.coordinates.lat},${selectedVenue.coordinates.lng}&z=15&output=embed`;

  return (
    <div className="space-y-10">
      {/* Filter Controls Card */}
      <section
        aria-label="Filter class schedule"
        className="rounded-2xl border border-border bg-surface-alt p-4 sm:p-6"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Batch filter */}
          <div className="space-y-2">
            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Select Batch
            </span>
            <div className="flex flex-wrap gap-2">
              {BATCH_FILTERS.map((batch) => {
                const active = batchFilter === batch;
                return (
                  <button
                    key={batch}
                    type="button"
                    onClick={() => setBatchFilter(batch)}
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? "border-primary bg-primary text-white shadow-sm shadow-primary/25"
                        : "border-border bg-surface text-text-muted hover:border-primary/50 hover:text-text"
                    }`}
                  >
                    {batch}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode + City filters */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Class Mode
              </span>
              <div className="flex flex-wrap gap-2">
                {MODE_FILTERS.map((mode) => {
                  const active = modeFilter === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setModeFilter(mode)}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? "border-primary bg-primary text-white shadow-sm"
                          : "border-border bg-surface text-text-muted hover:border-primary/50 hover:text-text"
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="city-filter"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted"
              >
                Location / Town
              </label>
              <select
                id="city-filter"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-text outline-none transition-colors focus:border-primary sm:w-40"
              >
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city === "All" ? "All Locations" : city}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Weekly At-a-Glance Timetable Strip */}
      <section aria-label="Weekly timetable overview" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">
            Weekly Timetable Glance
          </h2>
          <span className="font-mono text-xs text-text-muted">
            {weeklySlots.length} active{" "}
            {weeklySlots.length === 1 ? "session" : "sessions"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {DAYS_ORDER.map((day) => {
            const dayItems = weeklySlots.filter(
              (item) => item.session.day === day
            );
            return (
              <div
                key={day}
                className="flex flex-col rounded-xl border border-border bg-surface-alt p-3"
              >
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-text">
                    {day.slice(0, 3)}
                  </span>
                  <span className="font-mono text-[11px] text-text-muted">
                    {dayItems.length}
                  </span>
                </div>

                {dayItems.length === 0 ? (
                  <p className="mt-3 text-[11px] text-text-muted">
                    No matching class
                  </p>
                ) : (
                  <div className="mt-2.5 flex flex-col gap-2">
                    {dayItems.map(({ institute, session }) => {
                      const isSelected = institute.id === selectedVenueId;
                      return (
                        <button
                          key={session.id}
                          type="button"
                          onClick={() => handleSelectVenue(institute.id, true)}
                          className={`cursor-pointer rounded-lg border p-2 text-left transition-all ${
                            isSelected
                              ? "border-primary bg-primary/10"
                              : "border-border bg-surface hover:border-primary/40"
                          }`}
                        >
                          <p className="font-mono text-[10px] font-bold text-primary">
                            {session.time}
                          </p>
                          <p className="mt-0.5 truncate text-xs font-semibold text-text">
                            {session.batch}
                          </p>
                          <p className="truncate text-[11px] text-text-muted">
                            {institute.shortName}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Content: Institute Cards (Left) + Interactive Google Map Panel (Right) */}
      {filteredInstitutes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface-alt px-6 py-14 text-center">
          <p className="text-base font-semibold text-text">
            No classes match the selected filters.
          </p>
          <p className="mt-1 text-sm text-text-muted">
            Try clearing your batch, mode, or location filter to see all venues.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary-dark"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Institute Cards with Logos, Times & Venues */}
          <div className="space-y-5 lg:col-span-7">
            {filteredInstitutes.map((inst) => {
              const isSelected = inst.id === selectedVenueId;
              const instMapsUrl = `https://www.google.com/maps/search/?api=1&query=${inst.coordinates.lat},${inst.coordinates.lng}`;

              return (
                <article
                  key={inst.id}
                  className={`rounded-2xl border bg-surface p-5 transition-all sm:p-6 ${
                    isSelected
                      ? "border-primary shadow-lg shadow-primary/10 ring-1 ring-primary/30"
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  {/* Institute Header: Logo + Name + Map Controls */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      <InstituteLogo logoKey={inst.logoKey} />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold text-text">
                            {inst.name}
                          </h3>
                          <span className="rounded-full border border-border bg-surface-alt px-2.5 py-0.5 text-[11px] font-semibold text-text-muted">
                            {inst.city}
                          </span>
                        </div>
                        <p className="mt-1 flex items-start gap-1.5 text-sm text-text-muted">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M17.657 16.657L13.414 20.9a2 2 0 0 1-2.828 0l-4.243-4.243a8 8 0 1 1 11.314 0Z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M15 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                            />
                          </svg>
                          <span>{inst.address}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {inst.landmark}
                        </p>
                      </div>
                    </div>

                    {/* Map Action Buttons */}
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectVenue(inst.id, true)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isSelected
                            ? "border-primary bg-primary text-white"
                            : "border-border bg-surface-alt text-text hover:border-primary/50"
                        }`}
                      >
                        {inst.isOnlineOnly
                          ? isSelected
                            ? "Selected"
                            : "Studio Details"
                          : isSelected
                          ? "Showing on Map"
                          : "View on Map"}
                      </button>

                      {!inst.isOnlineOnly && (
                        <a
                          href={instMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
                        >
                          Google Maps
                          <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Class Sessions List inside this Institute */}
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {inst.sessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex flex-col justify-between rounded-xl border border-border bg-surface-alt p-3.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                              {session.batch}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                session.mode === "Online Live"
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              }`}
                            >
                              {session.mode}
                            </span>
                          </div>

                          <h4 className="mt-2 text-sm font-semibold leading-snug text-text">
                            {session.title}
                          </h4>
                        </div>

                        <div className="mt-3 space-y-1 border-t border-border/80 pt-2.5 text-xs text-text-muted">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-text">
                              {session.day}
                            </span>
                            <span className="font-mono text-[11px] text-primary">
                              {session.time}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span>{session.hall}</span>
                            <span>{session.medium} Medium</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Contact Footer inside Institute Card */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-text-muted">
                    <span>
                      Institute Hotline:{" "}
                      <a
                        href={`tel:${inst.phone.replace(/\s+/g, "")}`}
                        className="font-mono font-semibold text-text hover:text-primary"
                      >
                        {inst.phone}
                      </a>
                    </span>
                    <Link
                      href="/get-started"
                      className="font-semibold text-primary hover:underline"
                    >
                      Reserve seat for this batch →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Right Column: Sticky Google Maps Location Explorer */}
          <aside
            ref={mapSectionRef}
            aria-label="Venue Google Map location"
            className="scroll-mt-20 lg:sticky lg:top-20 lg:col-span-5"
          >
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-lg">
              {/* Quick Venue Switcher Tabs */}
              <div className="border-b border-border bg-surface-alt px-4 py-3">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  Interactive Venue Map
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {INSTITUTES.map((inst) => {
                    const active = inst.id === selectedVenue.id;
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => setSelectedVenueId(inst.id)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-border bg-surface text-text-muted hover:text-text"
                        }`}
                      >
                        {inst.city}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Institute Summary */}
              <div className="flex items-center gap-3 border-b border-border p-4">
                <InstituteLogo
                  logoKey={selectedVenue.logoKey}
                  className="h-10 w-10"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-bold text-text">
                    {selectedVenue.name}
                  </h3>
                  <p className="truncate text-xs text-text-muted">
                    {selectedVenue.address}
                  </p>
                </div>
              </div>

              {/* Map Embed or Online Studio Preview */}
              {selectedVenue.isOnlineOnly ? (
                <div className="bg-slate-950 p-6 text-slate-100">
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                    <div className="flex items-center gap-2 font-mono text-xs font-semibold text-emerald-300">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                      ONLINE LIVE STUDIO · ISLANDWIDE
                    </div>
                    <p className="mt-2 text-sm text-slate-200">
                      Join from anywhere in Sri Lanka via Zoom HD + the
                      CMwithRamal LMS portal. Printed tutes are couriered to
                      your home before each unit begins.
                    </p>
                    <ul className="mt-4 space-y-1.5 font-mono text-xs text-slate-300">
                      <li>• 1080p Digital Whiteboard &amp; Math Lab Demos</li>
                      <li>• 30-Day Replay Recordings Included</li>
                      <li>• WhatsApp &amp; LMS Doubt-Clearing Support</li>
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="relative aspect-[4/3] w-full bg-surface-alt">
                  <iframe
                    key={selectedVenue.id}
                    title={`Google Map location for ${selectedVenue.name}`}
                    src={googleMapsEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                    allowFullScreen
                  />
                </div>
              )}

              {/* Map Footer Info & Directions CTA */}
              <div className="space-y-3 p-4">
                <div className="rounded-xl border border-border bg-surface-alt p-3 text-xs text-text-muted">
                  <span className="font-semibold text-text">Directions Note: </span>
                  {selectedVenue.landmark}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  {!selectedVenue.isOnlineOnly ? (
                    <a
                      href={googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-primary-dark"
                    >
                      Open in Google Maps
                      <span aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    <Link
                      href="/get-started"
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-primary-dark"
                    >
                      Register for Online Live
                    </Link>
                  )}

                  <a
                    href={`tel:${selectedVenue.phone.replace(/\s+/g, "")}`}
                    className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 font-mono text-xs font-semibold text-text transition-colors hover:border-primary/50"
                  >
                    Call {selectedVenue.phone}
                  </a>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

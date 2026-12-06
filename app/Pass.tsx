"use client";
import { forwardRef } from "react";
import type { FlightLog } from "@/lib/types";
import { barcode, compact, hourLabel } from "@/lib/format";

const SITE_LABEL = (process.env.NEXT_PUBLIC_SITE_URL || "flightlog.vercel.app").replace(/^https?:\/\//, "");

function Field({ label, value, approx }: { label: string; value: string; approx?: boolean }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <span className="field-value">
        {approx && <span className="approx">~</span>}
        {value}
      </span>
    </div>
  );
}

/** The exported artwork: the pass sitting on Veteran's mint backdrop. */
const Pass = forwardRef<HTMLDivElement, { log: FlightLog }>(function Pass({ log }, ref) {
  const avatar = !log.avatar
    ? null
    : /^(blob|data):/.test(log.avatar)
      ? log.avatar
      : `/api/avatar?url=${encodeURIComponent(log.avatar)}`;
  const initial = (log.name || log.handle).slice(0, 1).toUpperCase();
  const approx = log.approximate;

  return (
    <div className="frame" ref={ref}>
      <article className="pass" aria-label={`Flight log for @${log.handle}`}>
        <header className="pass-top">
          <span className="airline">Flight Log {log.year}</span>
          <span className="serial">No. {log.serial}</span>
        </header>

        <section className="passenger">
          <div className="avatar">
            {avatar ? <img src={avatar} alt="" crossOrigin="anonymous" /> : <span>{initial}</span>}
          </div>
          <div className="who">
            <span className="name">{log.name}</span>
            <span className="handle">@{log.handle}</span>
          </div>
        </section>

        <section className="route">
          <div className="leg">
            <span className="leg-label">Departed</span>
            <span className="leg-code">JAN</span>
          </div>
          <div className="flightpath" aria-hidden>
            <svg viewBox="0 0 120 24" preserveAspectRatio="none">
              <path d="M2 20 Q60 -6 118 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 4" />
            </svg>
            <svg className="plane" viewBox="0 0 24 24" width="22" height="22">
              <path
                fill="currentColor"
                d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
              />
            </svg>
          </div>
          <div className="leg leg-right">
            <span className="leg-label">Landed</span>
            <span className="leg-code">DEC</span>
          </div>
        </section>

        <section className="rank-row">
          <div className="stamp" data-rank={log.rank.id}>
            <span className="stamp-kicker">Pilot rank</span>
            <span className="stamp-title">{log.rank.title}</span>
          </div>
          <p className="tagline">{log.rank.tagline}</p>
        </section>

        <section className="grid">
          <Field label="Flights logged" value={compact(log.flights)} approx={approx} />
          <Field label="Air miles (views)" value={compact(log.airMiles)} approx={approx} />
          <Field label="Landings (likes)" value={compact(log.landings)} approx={approx} />
          <Field label="Peak season" value={log.peakSeason} />
          <Field label="Cruise hour" value={hourLabel(log.cruiseHour)} />
          <Field label="Callsign" value={`"${log.callsign}"`} />
        </section>

        {log.topPost && (
          <section className="altitude">
            <div className="alt-head">
              <span className="field-label">Highest altitude</span>
              <span className="alt-views">{compact(log.topPost.views)} views</span>
            </div>
            <p className="alt-text">{log.topPost.text || "(a post with media only)"}</p>
          </section>
        )}

        <section className="copilots">
          <span className="field-label">Co-pilots</span>
          <span className="copilot-list">
            {log.coPilots.length ? log.coPilots.map((c) => `@${c}`).join("   ") : "Flew solo this year"}
          </span>
        </section>

        <div className="perforation" aria-hidden />

        <footer className="stub">
          <div className="stub-left">
            <span className="field-label">Next destination: {log.year + 1}</span>
            <span className="destination">{log.rank.destination}</span>
          </div>
          <div className="barcode" aria-hidden>
            {barcode(log.serial).map((w, i) => (
              <i key={i} style={{ width: w }} />
            ))}
          </div>
        </footer>
        <div className="credit">
          <span>Get yours at {SITE_LABEL}</span>
          <span>Built by @callmeveteran_</span>
        </div>
        {log.mock && <div className="mock-flag">Sample data</div>}
      </article>
    </div>
  );
});

export default Pass;

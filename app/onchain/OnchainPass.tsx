"use client";
import { forwardRef } from "react";
import type { OnchainLog } from "@/lib/onchain-types";
import { CHAIN_CODES, CHAIN_INK, CHAIN_NAMES } from "@/lib/onchain";
import { barcode, compact } from "@/lib/format";

const SITE_LABEL = (process.env.NEXT_PUBLIC_SITE_URL || "flightlog.vercel.app").replace(/^https?:\/\//, "");
const TILTS = [-9, 6, -3, 11, -12, 4, -6];

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <span className="field-value">{value}</span>
    </div>
  );
}

const OnchainPass = forwardRef<HTMLDivElement, { log: OnchainLog }>(function OnchainPass({ log }, ref) {
  return (
    <div className="frame" ref={ref}>
      <article className="pass onchain" aria-label={`Onchain flight log for ${log.label}`}>
        <header className="pass-top">
          <span className="airline">Onchain Flight Log {log.year}</span>
          <span className="serial">No. {log.serial}</span>
        </header>

        <section className="passenger">
          <div className="avatar fleet-badge">{log.fleet.length}</div>
          <div className="who">
            <span className="name">{log.label}</span>
            <span className="handle fleet-line">
              {log.fleet.slice(0, 2).join(", ")}
              {log.fleet.length > 2 ? ` +${log.fleet.length - 2} more` : ""}
            </span>
          </div>
        </section>

        <section className="rank-row">
          <div className="stamp">
            <span className="stamp-kicker">Pilot rank</span>
            <span className="stamp-title">{log.rank.title}</span>
          </div>
          <p className="tagline">{log.rank.tagline}</p>
        </section>

        <section className="visas">
          <span className="field-label">
            Chains visited: {log.chains.length}
          </span>
          <div className="visa-row">
            {log.chains.map((c, i) => (
              <div
                key={c.chain}
                className="visa"
                style={{ color: CHAIN_INK[c.chain], transform: `rotate(${TILTS[i % TILTS.length]}deg)` }}
                title={CHAIN_NAMES[c.chain]}
              >
                <span className="visa-code">{CHAIN_CODES[c.chain]}</span>
                <span className="visa-count">{compact(c.txs)} tx</span>
              </div>
            ))}
          </div>
        </section>

        <section className="grid">
          <Field label="Flights (transactions)" value={compact(log.flights)} />
          <Field label="Fuel burned (gas)" value={`$${compact(log.fuelUsd)}`} />
          <Field label="Souvenirs (NFTs minted)" value={compact(log.mints)} />
          <Field label="Destinations (apps)" value={compact(log.destinations)} />
          <Field label="Favourite destination" value={log.favouriteDestination} />
          <Field label="Peak season" value={log.peakSeason} />
          <Field label="Fleet" value={`${log.fleet.length} wallet${log.fleet.length === 1 ? "" : "s"}`} />
          <Field label="First flight" value={log.firstFlight} />
          <Field label="Longest layover" value={`${log.longestLayover} days`} />
        </section>

        {log.topMint && (
          <section className="altitude">
            <div className="alt-head">
              <span className="field-label">Best souvenir</span>
              <span className="alt-views">
                {CHAIN_NAMES[log.topMint.chain]}, {log.topMint.date}
              </span>
            </div>
            <p className="alt-text">{log.topMint.name}</p>
          </section>
        )}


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
          <span>Get yours at {SITE_LABEL}/onchain</span>
          <span>Built by @callmeveteran_</span>
        </div>
        {log.mock && <div className="mock-flag">Sample data</div>}
      </article>
    </div>
  );
});

export default OnchainPass;

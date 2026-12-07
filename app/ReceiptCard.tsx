"use client";
import { forwardRef } from "react";
import { CHAIN_NAMES, type Receipt } from "@/lib/receipts";
import { barcode } from "@/lib/format";

export const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://onchainreceipts.vercel.app";
const SITE_LABEL = SITE.replace(/^https?:\/\//, "");

const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const int = (n: number) => Math.round(n).toLocaleString("en-US");

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="rc-line">
      <span>{k}</span>
      <i aria-hidden />
      <span>{v}</span>
    </div>
  );
}

/** The shareable card: a thermal-paper receipt of the year. Exported as a PNG. */
const ReceiptCard = forwardRef<HTMLDivElement, { r: Receipt }>(function ReceiptCard({ r }, ref) {
  return (
    <div className="rc-frame" ref={ref}>
      <div className="rc-paper">
        <header className="rc-head">
          <span className="rc-logo">Receipts</span>
          <span className="rc-sub">Onchain year in review, {r.year}</span>
          <span className="rc-meta">
            Receipt no. {r.receiptNo}
            {r.sample ? " (sample)" : ""}
          </span>
        </header>

        <div className="rc-rule" />
        <Line k="Transactions" v={int(r.txs)} />
        <Line k="Chains" v={String(r.chains.length)} />
        <Line k="Home chain" v={CHAIN_NAMES[r.chains[0].chain]} />
        <Line k="Money in" v={usd(r.moneyIn)} />
        <Line k="Money out" v={usd(r.moneyOut)} />
        <Line k="Gas paid" v={usd(r.gasUsd)} />
        <Line k="NFTs minted" v={int(r.mints)} />
        <Line k="Top app" v={r.topApp} />
        <Line k="Busiest month" v={r.busiestMonth} />
        <Line k="Longest streak" v={`${r.longestStreak} days`} />
        <div className="rc-rule" />

        <div className="rc-total">
          <span className="rc-total-k">Personality</span>
          <span className="rc-total-v">{r.persona.name}</span>
          <span className="rc-total-line">{r.persona.line}</span>
        </div>

        <div className="rc-code" aria-hidden>
          {barcode(r.receiptNo, 58).map((w, i) => (
            <b key={i} style={{ width: w }} />
          ))}
        </div>
        <p className="rc-thanks">The chain keeps receipts.</p>
        <footer className="rc-foot">
          <span>{SITE_LABEL}</span>
          <span>Built by @callmeveteran_</span>
        </footer>
      </div>
    </div>
  );
});

export default ReceiptCard;

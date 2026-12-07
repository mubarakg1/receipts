"use client";
import { useEffect, useState } from "react";

const CHAINS = ["Ethereum", "Base", "Arbitrum", "Optimism", "Polygon", "Solana"];
const LINES = [
  "Pulling every transaction you signed in 2026",
  "Adding up your gas. Brace yourself",
  "Counting the NFTs you minted at 3am",
  "Following the money in and out",
  "Finding the app you couldn't leave",
  "Working out your onchain personality",
];

/**
 * Full-screen "receipt printer" shown while the lookup runs (10 to 30 seconds).
 * Progress is paced to feel honest: it eases toward 95% and only completes when the data arrives.
 */
export default function Loading({ walletCount, done, onFinished }: { walletCount: number; done: boolean; onFinished: () => void }) {
  const [t, setT] = useState(0);
  const [finishAt, setFinishAt] = useState<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      setT((performance.now() - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (done && finishAt === null) setFinishAt(t);
  }, [done, finishAt, t]);

  useEffect(() => {
    if (finishAt !== null && t - finishAt > 1.3) onFinished();
  }, [finishAt, t, onFinished]);

  const easing = 95 * (1 - Math.exp(-t / 9));
  const pct = finishAt === null ? easing : Math.min(100, easing + ((100 - easing) * (t - finishAt)) / 0.6);
  // One chain prints roughly every 2.4 seconds; when the data lands, the rest print at once.
  const printed = finishAt === null ? Math.min(CHAINS.length, Math.floor(t / 2.4) + 1) : CHAINS.length;
  const line = finishAt !== null ? "Your receipt is ready" : LINES[Math.floor(t / 3.2) % LINES.length];

  return (
    <div className="ld" role="status" aria-live="polite">
      <div className="ld-printer">
        <div className="ld-area">
        <div className="ld-paper" style={{ transform: `translateY(${Math.max(0, 100 - Math.min(100, pct * 1.25))}%)` }}>
          <span className="ld-logo">Receipts</span>
          <span className="ld-sub">
            {walletCount} wallet{walletCount === 1 ? "" : "s"}, 2026
          </span>
          <span className="ld-rule" />
          {CHAINS.map((c, i) => (
            <span key={c} className={`ld-row ${i < printed ? "on" : ""}`}>
              <span>{c}</span>
              <i />
              <b>{i < printed - 1 || finishAt !== null ? "read" : i === printed - 1 ? "reading" : ""}</b>
            </span>
          ))}
          <span className="ld-rule" />
          <span className="ld-total">
            <span>Total</span>
            <b>{finishAt !== null ? "printed" : "…"}</b>
          </span>
        </div>
        </div>
        <div className="ld-slot" />
      </div>
      <div className="ld-pct">{Math.floor(pct)}%</div>
      <p className="ld-line" key={line}>
        {line}
        {finishAt === null && <span className="ld-dots" aria-hidden />}
      </p>
      <p className="ld-fine">This takes 10 to 30 seconds. Keep this tab open.</p>
    </div>
  );
}

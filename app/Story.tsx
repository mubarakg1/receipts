"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toBlob } from "html-to-image";
import ReceiptCard, { SITE } from "./ReceiptCard";
import { CHAIN_NAMES, type Receipt } from "@/lib/receipts";
import { hourLabel } from "@/lib/format";

const SLIDE_MS = 5200;
const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
/** Big numbers stay readable on a phone: $1.2M, $48K, $930. */
const usdShort = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e5 ? `$${Math.round(n / 1e3)}K` : usd(n);
const int = (n: number) => Math.round(n).toLocaleString("en-US");

/** Counts up to a number once, when the slide appears. */
function CountUp({ to, format = int }: { to: number; format?: (n: number) => string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setV(to);
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start - 350) / 1100);
      const eased = p <= 0 ? 0 : 1 - Math.pow(1 - p, 3);
      setV(to * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{format(v)}</>;
}

type Slide = { tone: string; body: React.ReactNode; print?: [string, string][]; final?: boolean };

function buildSlides(r: Receipt): Slide[] {
  const top = r.chains[0];
  const max = Math.max(...r.chains.map((c) => c.txs));
  const list: Slide[] = [
    {
      tone: "blue",
      body: (
        <>
          <p className="k-small d1">{r.year} left receipts.</p>
          <h2 className="k-huge d2">Let&apos;s read yours.</h2>
          <p className="k-note d3">
            {r.walletCount} wallet{r.walletCount === 1 ? "" : "s"}, one year, every transaction.
          </p>
        </>
      ),
      print: [["Wallets read", String(r.walletCount)], ["Year", String(r.year)]],
    },
    {
      tone: "orange",
      body: (
        <>
          <p className="k-small d1">You signed</p>
          <h2 className="k-number d2">
            <CountUp to={r.txs} />
          </h2>
          <p className="k-small d3">transactions this year.</p>
          <p className="k-note d4">
            {r.busiestMonth} was your busiest month, with {int(r.busiestMonthTxs)} of them.
          </p>
        </>
      ),
      print: [["Transactions", int(r.txs)], ["Busiest month", r.busiestMonth]],
    },
    {
      tone: "lilac",
      body: (
        <>
          <p className="k-small d1">You touched</p>
          <h2 className="k-huge d2">
            {r.chains.length} chain{r.chains.length === 1 ? "" : "s"}.
          </h2>
          <ul className="k-bars">
            {r.chains.map((c, i) => (
              <li key={c.chain} style={{ animationDelay: `${700 + i * 120}ms` }}>
                <span className="k-bar-name">{CHAIN_NAMES[c.chain]}</span>
                <span className="k-bar" style={{ width: `${Math.max(8, (c.txs / max) * 100)}%` }} />
                <span className="k-bar-n">{int(c.txs)}</span>
              </li>
            ))}
          </ul>
          <p className="k-note d4">{CHAIN_NAMES[top.chain]} was home.</p>
        </>
      ),
      print: [["Chains", String(r.chains.length)], ["Home chain", CHAIN_NAMES[top.chain]]],
    },
    {
      tone: "yellow",
      body: (
        <>
          <p className="k-small d1">Money moved</p>
          <h2 className="k-number d2">
            <CountUp to={r.moneyIn + r.moneyOut} format={usdShort} />
          </h2>
          <p className="k-small d3">through your wallets.</p>
          <p className="k-note d4">
            {usd(r.moneyIn)} came in. {usd(r.moneyOut)} went out.
          </p>
        </>
      ),
      print: [["Money in", usd(r.moneyIn)], ["Money out", usd(r.moneyOut)]],
    },
    {
      tone: "ink",
      body: (
        <>
          <p className="k-small d1">You paid</p>
          <h2 className="k-number d2">
            <CountUp to={r.gasUsd} format={usd} />
          </h2>
          <p className="k-small d3">in gas.</p>
          <p className="k-note d4">Your priciest transaction alone cost {usd(r.priciestTxUsd)}.</p>
        </>
      ),
      print: [["Gas paid", usd(r.gasUsd)], ["Priciest tx", usd(r.priciestTxUsd)]],
    },
    r.mints > 0
      ? {
          tone: "blue",
          body: (
            <>
              <p className="k-small d1">You minted</p>
              <h2 className="k-number d2">
                <CountUp to={r.mints} />
              </h2>
              <p className="k-small d3">NFT{r.mints === 1 ? "" : "s"}.</p>
              {r.bestMint && (
                <p className="k-note d4">
                  The one worth framing: {r.bestMint.name} on {CHAIN_NAMES[r.bestMint.chain]}.
                </p>
              )}
            </>
          ),
        }
      : {
          tone: "blue",
          body: (
            <>
              <p className="k-small d1">NFTs minted</p>
              <h2 className="k-number d2">0</h2>
              <p className="k-note d4">Not one. That&apos;s discipline.</p>
            </>
          ),
        },
    {
      tone: "orange",
      body: (
        <>
          <p className="k-small d1">The app you couldn&apos;t leave</p>
          <h2 className="k-huge k-word d2">{r.topApp}</h2>
          <p className="k-note d4">
            {int(r.topAppTxs)} transactions there, out of {int(r.apps)} apps you tried this year.
          </p>
        </>
      ),
    },
    {
      tone: "lilac",
      body: (
        <>
          <p className="k-small d1">Longest streak</p>
          <h2 className="k-number d2">
            <CountUp to={r.longestStreak} /> days
          </h2>
          <p className="k-small d3">onchain without missing one.</p>
          <p className="k-note d4">
            Your first transaction of the year was on {r.firstTx}. You sign the most around {hourLabel(r.peakHour)}.
          </p>
        </>
      ),
    },
    {
      tone: "ink",
      body: (
        <>
          <p className="k-small d1">Your onchain personality</p>
          <h2 className="k-huge k-word d2">{r.persona.name}</h2>
          <p className="k-note d4">{r.persona.line}</p>
        </>
      ),
    },
    { tone: "yellow", final: true, body: null },
  ];
  list[5].print = [["NFTs minted", int(r.mints)], ...(r.bestMint ? [["Best mint", r.bestMint.name] as [string, string]] : [])];
  list[6].print = [["Top app", r.topApp], ["Apps used", int(r.apps)]];
  list[7].print = [["Longest streak", `${r.longestStreak} days`], ["First tx", r.firstTx]];
  list[8].print = [["Personality", r.persona.name]];
  return list;
}

function SoundIcon({ off }: { off: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      {off ? (
        <path d="M17 9l5 6M22 9l-5 6" />
      ) : (
        <>
          <path d="M16.5 8.5a5 5 0 0 1 0 7" />
          <path d="M19.5 5.5a9 9 0 0 1 0 13" />
        </>
      )}
    </svg>
  );
}

export default function Story({
  r,
  audio,
  onRestart,
}: {
  r: Receipt;
  audio: React.MutableRefObject<HTMLAudioElement | null>;
  onRestart: () => void;
}) {
  const [muted, setMuted] = useState(() => !!audio.current?.muted);
  function toggleSound() {
    const a = audio.current;
    const next = !muted;
    setMuted(next);
    if (a) {
      a.muted = next;
      if (!next && a.paused) a.play().catch(() => {});
    }
    try {
      localStorage.setItem("receipts-muted", next ? "1" : "0");
    } catch {}
  }
  const slides = buildSlides(r);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const last = slides.length - 1;

  const next = useCallback(() => setI((n) => Math.min(last, n + 1)), [last]);
  const prev = useCallback(() => setI((n) => Math.max(0, n - 1)), []);

  useEffect(() => {
    if (i === last || paused) return;
    const t = setTimeout(next, SLIDE_MS);
    return () => clearTimeout(t);
  }, [i, paused, last, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  async function png() {
    if (!cardRef.current) return null;
    await document.fonts.ready;
    return toBlob(cardRef.current, { pixelRatio: 2 });
  }

  async function save() {
    setSaving(true);
    try {
      const blob = await png();
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `receipts-${r.year}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    const text = `my ${r.year} onchain receipt.\n\n${int(r.txs)} transactions. ${r.chains.length} chains. ${usd(r.gasUsd)} in gas.\n\npersonality: ${r.persona.name.toLowerCase()}.\n\nget yours: ${SITE}`;
    try {
      const blob = await png();
      const file = blob && new File([blob], `receipts-${r.year}.png`, { type: "image/png" });
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    } catch {
      /* fall back to the post composer */
    }
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  async function copy() {
    await navigator.clipboard.writeText(SITE);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  const s = slides[i];

  return (
    <div className={`st st-${s.tone}`} role="region" aria-label="Your year in review">
      <div className="st-bars" aria-hidden>
        {slides.map((_, n) => (
          <span key={n} className="st-bar">
            <span
              className={n < i ? "full" : n === i ? (n === last ? "full" : "run") : ""}
              style={n === i && n !== last ? { animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? "paused" : "running" } : undefined}
              key={`${n}-${i}`}
            />
          </span>
        ))}
      </div>
      <div className="st-top">
        <span className="st-brand">Receipts {r.year}</span>
        <span className="st-controls">
          <button
            className="st-icon"
            onClick={toggleSound}
            aria-label={muted ? "Turn sound on" : "Turn sound off"}
            aria-pressed={muted}
          >
            <SoundIcon off={muted} />
          </button>
          <button className="st-icon" onClick={onRestart} aria-label="Close and start over">
            <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </span>
      </div>

      {s.final ? (
        <div className="st-final">
          <div className="st-card-wrap">
            <ReceiptCard ref={cardRef} r={r} />
          </div>
          <div className="st-actions">
            <button className="btn-solid" onClick={share}>
              Share on X
            </button>
            <button className="btn-line" onClick={copy}>
              {copied ? "Link copied" : "Copy link"}
            </button>
            <button className="btn-line" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save image"}
            </button>
          </div>
          <button
            className="st-replay"
            onClick={() => {
              if (audio.current) {
                audio.current.currentTime = 0;
                if (!muted) audio.current.play().catch(() => {});
              }
              setI(0);
            }}
          >
            Watch again
          </button>
        </div>
      ) : (
        <>
          <div className="st-body" key={i}>
            {s.body}
          </div>
          {s.print && (
            <div className="st-print" key={`print-${i}`} aria-hidden>
              <span className="st-print-no">Receipt no. {r.receiptNo}</span>
              {s.print.map(([k, v]) => (
                <div className="rc-line" key={k}>
                  <span>{k}</span>
                  <i />
                  <span>{v}</span>
                </div>
              ))}
            </div>
          )}
          <button className="st-tap st-tap-prev" onClick={prev} aria-label="Previous" />
          <button
            className="st-tap st-tap-next"
            onClick={next}
            onPointerDown={() => setPaused(true)}
            onPointerUp={() => setPaused(false)}
            onPointerLeave={() => setPaused(false)}
            aria-label="Next"
          />
        </>
      )}
    </div>
  );
}

"use client";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./receipts.css";
import { useRef, useState } from "react";
import Story from "./Story";
import { parseWallets, sampleReceipt, type Receipt } from "@/lib/receipts";

export default function Home() {
  const [text, setText] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const wallets = parseWallets(text);
  const audio = useRef<HTMLAudioElement | null>(null);

  // Started inside the click so browsers allow the sound to play.
  function startMusic() {
    if (!audio.current) {
      audio.current = new Audio("/reels.mp3");
      audio.current.loop = true;
      audio.current.volume = 0.8;
    }
    let muted = false;
    try {
      muted = localStorage.getItem("receipts-muted") === "1";
    } catch {}
    audio.current.muted = muted;
    audio.current.currentTime = 0;
    audio.current.play().catch(() => {});
  }

  if (receipt) {
    return (
      <main className="rc-root rc-stage">
        <Story
          r={receipt}
          audio={audio}
          onRestart={() => {
            audio.current?.pause();
            setReceipt(null);
          }}
        />
      </main>
    );
  }

  return (
    <main className="rc-root">
      <section className="rc-hero">
       <div className="rc-hero-copy">
        <h1>2026 left receipts.</h1>
        <p className="rc-lede">
          Paste your wallets. Get your whole year back: every chain, every mint, every dollar of gas.
        </p>
        <form
          className="rc-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!wallets.length || loading) return;
            startMusic();
            setError("");
            setLoading(true);
            try {
              const res = await fetch("/api/receipt", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ wallets: wallets.map((w) => w.value), tz: -new Date().getTimezoneOffset() }),
              });
              const json = await res.json();
              if (!res.ok) throw new Error(json.error || "Something went wrong. Try again.");
              setReceipt(json);
            } catch (err: any) {
              audio.current?.pause();
              setError(err.message || "Something went wrong. Try again.");
            } finally {
              setLoading(false);
            }
          }}
        >
          <label htmlFor="w">Your wallets: EVM, Solana, ENS or .sol, one per line</label>
          <textarea
            id="w"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"Paste wallets, one per line\n0x…  name.eth  Solana address"}
            spellCheck={false}
            autoComplete="off"
          />
          <div className="rc-form-row">
            <span className="rc-count" aria-live="polite">
              {wallets.length === 0
                ? "Up to 10 wallets"
                : `${wallets.length} wallet${wallets.length === 1 ? "" : "s"} ready`}
            </span>
            <button type="submit" className="btn-solid" disabled={!wallets.length || loading}>
              {loading ? "Reading the chain…" : "Read my receipts"}
            </button>
          </div>
          {loading && (
            <p className="rc-loading" aria-live="polite">
              Pulling every transaction from {wallets.length} wallet{wallets.length === 1 ? "" : "s"} across 6 chains.
              This takes 10 to 30 seconds.
            </p>
          )}
          {error && (
            <p className="rc-error" role="alert">
              {error}
            </p>
          )}
          <p className="rc-fine">
            Read-only. No connecting, no signing, nothing stored.
          </p>
          <button
            type="button"
            className="rc-example"
            onClick={() => {
              startMusic();
              setReceipt(sampleReceipt([{ value: "example.eth", kind: "name" }], 2026));
            }}
          >
            Watch an example first
          </button>
        </form>
       </div>
        <Preview />
      </section>
      <footer className="rc-sitefoot">Built by @callmeveteran_</footer>
    </main>
  );
}

/** A fanned stack of sample slides, so people see what they get before pasting anything. */
const TAPE =
  "TRANSACTIONS ........ 1,284   MONEY IN ........ $48,210   GAS PAID ........ $412   CHAINS ........ 5   NFTS MINTED ........ 23   TOP APP ........ UNISWAP   ** THE CHAIN KEEPS RECEIPTS **   ";

/** A strip of receipt paper that scrolls endlessly behind the preview. */
function Tape({ className, reverse }: { className: string; reverse?: boolean }) {
  return (
    <div className={`tape ${className}`}>
      <div className={`tape-run${reverse ? " tape-rev" : ""}`}>
        <span>{TAPE.repeat(3)}</span>
        <span>{TAPE.repeat(3)}</span>
      </div>
    </div>
  );
}

function Preview() {
  return (
    <div className="pv" aria-hidden>
      <div className="pv-glow" />
      <Tape className="tape-a" />
      <Tape className="tape-b" reverse />
      <div className="pv-card pv-receipt">
        <span className="pv-logo">Receipts</span>
        <span className="pv-line"><span>Transactions</span><i /><b>1,284</b></span>
        <span className="pv-line"><span>Money in</span><i /><b>$48,210</b></span>
        <span className="pv-line"><span>Gas paid</span><i /><b>$412</b></span>
        <span className="pv-line"><span>NFTs minted</span><i /><b>23</b></span>
        <span className="pv-line"><span>Top app</span><i /><b>Uniswap</b></span>
        <span className="pv-code">
          {Array.from({ length: 30 }, (_, i) => (
            <em key={i} style={{ width: 1 + ((i * 7) % 4) }} />
          ))}
        </span>
      </div>
      <div className="pv-card pv-orange">
        <span className="pv-bars"><i className="on" /><i className="on" /><i /><i /><i /></span>
        <span className="pv-small">You signed</span>
        <span className="pv-num">1,284</span>
        <span className="pv-small">transactions this year.</span>
      </div>
      <div className="pv-card pv-lilac">
        <span className="pv-bars"><i className="on" /><i className="on" /><i className="on" /><i /><i /></span>
        <span className="pv-small">You touched</span>
        <span className="pv-big">5 chains.</span>
        <span className="pv-chain"><span>Base</span><b style={{ width: "92%" }} /></span>
        <span className="pv-chain"><span>Solana</span><b style={{ width: "64%" }} /></span>
        <span className="pv-chain"><span>Ethereum</span><b style={{ width: "38%" }} /></span>
      </div>
      <div className="pv-card pv-ink">
        <span className="pv-bars"><i className="on" /><i className="on" /><i className="on" /><i className="on" /><i /></span>
        <span className="pv-small">Your onchain personality</span>
        <span className="pv-big">Chain Hopper</span>
      </div>
    </div>
  );
}

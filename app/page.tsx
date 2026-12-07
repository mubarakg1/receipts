"use client";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./receipts.css";
import { useRef, useState } from "react";
import Story from "./Story";
import Loading from "./Loading";
import { parseWallets, sampleReceipt, type Receipt } from "@/lib/receipts";

export default function Home() {
  const [text, setText] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Receipt | null>(null);
  const wallets = parseWallets(text);
  const audio = useRef<HTMLAudioElement | null>(null);

  function getAudio() {
    if (!audio.current) {
      audio.current = new Audio("/reels.mp3");
      audio.current.loop = true;
      audio.current.volume = 0.8;
      audio.current.preload = "auto";
    }
    return audio.current;
  }

  /** Phones only allow sound after a tap. This unlocks it during the tap without playing anything audible. */
  function unlockMusic() {
    const a = getAudio();
    a.dataset.started = "";
    a.muted = true;
    a.play()
      .then(() => {
        if (a.dataset.started) return; // the reels already started the song
        a.pause();
        a.currentTime = 0;
      })
      .catch(() => {});
  }

  /** Starts the song from the top, used when the reels begin. */
  function startMusic() {
    const a = getAudio();
    let muted = false;
    try {
      muted = localStorage.getItem("receipts-muted") === "1";
    } catch {}
    a.dataset.started = "1";
    a.muted = muted;
    a.currentTime = 0;
    a.play().catch(() => {});
  }

  if (loading) {
    return (
      <main className="rc-root rc-loadstage">
        <Backdrop />
        <Loading
          walletCount={wallets.length}
          done={!!pending}
          onFinished={() => {
            startMusic(); // the song drops with the first reel, not during the wait
            setReceipt(pending);
            setPending(null);
            setLoading(false);
          }}
        />
      </main>
    );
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
      <Backdrop />
      <section className="rc-hero">
       <div className="rc-hero-copy">
        <h1>
          Your 2026 wallets, <span className="rc-h1-pop">wrapped.</span>
        </h1>
        <p className="rc-lede">
          Paste your wallets. Get your whole year back: every chain, every mint, every dollar of gas.
        </p>
        <form
          className="rc-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!wallets.length || loading) return;
            unlockMusic();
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
              setPending(json); // the loading screen finishes its print, then hands over
            } catch (err: any) {
              audio.current?.pause();
              setError(err.message || "Something went wrong. Try again.");
              setLoading(false);
            }
          }}
        >
          <label htmlFor="w">Your wallets</label>
          <textarea
            id="w"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your wallet addresses, one per line"
            spellCheck={false}
            autoComplete="off"
          />
          <div className="rc-form-row">
            <span className="rc-count" aria-live="polite">
              {wallets.length === 0
                ? "EVM and Solana, up to 10"
                : `${wallets.length} wallet${wallets.length === 1 ? "" : "s"} ready`}
            </span>
            <button type="submit" className="btn-solid" disabled={!wallets.length || loading}>
              {loading ? "Reading the chain…" : "Read my receipts"}
            </button>
          </div>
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
function Preview() {
  return (
    <div className="pv" aria-hidden>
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

/** Slowly drifting colour fields behind everything, with film grain on top. */
function Backdrop() {
  return (
    <div className="bd" aria-hidden>
      <i className="bd-a" />
      <i className="bd-b" />
      <i className="bd-c" />
      <i className="bd-d" />
      <i className="bd-e" />
      <span className="bd-grain" />
    </div>
  );
}

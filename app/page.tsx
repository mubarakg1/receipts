"use client";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./receipts.css";
import { useRef, useState } from "react";
import Story from "./Story";
import { parseWallets, type Receipt } from "@/lib/receipts";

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
        <h1>2026 left receipts.</h1>
        <p className="rc-lede">
          Paste every wallet you used this year. We read the whole year back to you: every chain, every mint, every
          dollar of gas, and the app you couldn&apos;t leave.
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
          <label htmlFor="w">Wallet addresses or ENS / .sol names, one per line</label>
          <textarea
            id="w"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"0x…\nname.eth\nSolana address"}
            spellCheck={false}
            autoComplete="off"
          />
          <div className="rc-form-row">
            <span className="rc-count" aria-live="polite">
              {wallets.length === 0
                ? "EVM and Solana, up to 10 wallets"
                : `${wallets.length} wallet${wallets.length === 1 ? "" : "s"} ready`}
            </span>
            <button type="submit" className="btn-solid" disabled={!wallets.length || loading}>
              {loading ? "Reading the chain…" : "Read my receipts"}
            </button>
          </div>
          {loading && (
            <p className="rc-loading" aria-live="polite">
              Pulling every transaction from {wallets.length} wallet{wallets.length === 1 ? "" : "s"} across 7 chains.
              This takes 10 to 30 seconds.
            </p>
          )}
          {error && (
            <p className="rc-error" role="alert">
              {error}
            </p>
          )}
          <p className="rc-fine">
            Read-only. No wallet connection, no signatures, and your addresses are never shown on your receipt or
            stored.
          </p>
        </form>
      </section>
      <footer className="rc-sitefoot">Built by @callmeveteran_</footer>
    </main>
  );
}

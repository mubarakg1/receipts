"use client";
import { useRef, useState } from "react";
import { toBlob } from "html-to-image";
import OnchainPass from "./OnchainPass";
import { parseWallets, sampleOnchainLog, shortAddr } from "@/lib/onchain";
import type { OnchainLog } from "@/lib/onchain-types";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://flightlog.vercel.app";

export default function Onchain() {
  const [text, setText] = useState("");
  const [log, setLog] = useState<OnchainLog | null>(null);
  const [saving, setSaving] = useState(false);
  const passRef = useRef<HTMLDivElement>(null);
  const wallets = parseWallets(text);

  function print(e: React.FormEvent) {
    e.preventDefault();
    if (!wallets.length) return;
    setLog(sampleOnchainLog(wallets, 2026));
    if (window.innerWidth < 1080) {
      requestAnimationFrame(() => document.querySelector(".hero-pass")?.scrollIntoView({ behavior: "smooth" }));
    }
  }

  async function download() {
    if (!passRef.current || !log) return;
    setSaving(true);
    try {
      await document.fonts.ready;
      const blob = await toBlob(passRef.current, { pixelRatio: 2, backgroundColor: "#96EEBB" });
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `onchain-flight-log-${log.serial}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    } finally {
      setSaving(false);
    }
  }

  function share() {
    if (!log) return;
    const text = `my ${log.year} onchain, logged like a flight.\n\n${log.flights} transactions across ${log.chains.length} chains.\n\npilot rank: ${log.rank.title.toLowerCase()}.\n\nget yours: ${SITE}/onchain\n\nbuilt by @callmeveteran_`;
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  return (
    <main className="page">
      <section className="hero">
        <div className="hero-copy">
          <h1>Your 2026 onchain, logged like a flight.</h1>
          <p className="lede">
            Paste all your wallets. We put every chain you touched, every mint and every dollar of gas into one
            boarding pass.
          </p>

          <form className="board" onSubmit={print}>
            <label htmlFor="wallets" className="board-label">
              Your wallets (EVM, Solana, ENS or .sol, up to 10)
            </label>
            <textarea
              id="wallets"
              className="wallet-box"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"0x3f5c…a91e\nveteran.eth\n7xKX…pL2q"}
              rows={4}
              spellCheck={false}
              autoComplete="off"
            />
            {wallets.length > 0 && (
              <ul className="chips" aria-label="Wallets found">
                {wallets.map((w) => (
                  <li key={w.value}>
                    {w.kind === "solana" ? "Solana" : w.kind === "evm" ? "EVM" : "Name"}: {shortAddr(w.value)}
                  </li>
                ))}
              </ul>
            )}
            <button type="submit" className="manual-go" disabled={!wallets.length}>
              Print my pass
            </button>
            <p className="fine">Read-only. We never ask you to connect or sign anything, and nothing is stored.</p>
          </form>
        </div>

        <div className="hero-pass">
          {log ? (
            <>
              <div className="pass-wrap">
                <OnchainPass ref={passRef} log={log} />
              </div>
              <div className="actions">
                <button onClick={download} disabled={saving}>
                  {saving ? "Saving…" : "Download image"}
                </button>
                <button className="ghost" onClick={share}>
                  Share on X
                </button>
              </div>
              {log.mock && <p className="fine">Sample data for the design preview. Real numbers come next.</p>}
            </>
          ) : (
            <div className="placeholder" aria-hidden>
              <div className="ph-pass">
                <span>Onchain Flight Log 2026</span>
                <strong>Your pass prints here</strong>
              </div>
            </div>
          )}
        </div>
      </section>

      <footer className="site-foot">
        <span>
          Built by{" "}
          <a href="https://x.com/callmeveteran_" target="_blank" rel="noopener">
            @callmeveteran_
          </a>
        </span>
        <span>Never sign a message to see your stats. This site will never ask you to.</span>
      </footer>
    </main>
  );
}

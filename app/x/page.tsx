"use client";
import { useEffect, useRef, useState } from "react";
import { toBlob } from "html-to-image";
import Pass from "./Pass";
import ManualForm from "./ManualForm";
import { buildManualLog } from "@/lib/manual";
import type { FlightLog } from "@/lib/types";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://flightlog.vercel.app";

const BOARD = [
  "Contacting the tower",
  "Pulling your 2026 flight records",
  "Measuring your highest altitude",
  "Finding your co-pilots",
  "Printing your boarding pass",
];

type State =
  | { kind: "idle" }
  | { kind: "loading"; step: number }
  | { kind: "done"; log: FlightLog }
  | { kind: "manual"; handle: string; note: string }
  | { kind: "error"; message: string };

export default function Home() {
  const [handle, setHandle] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [saving, setSaving] = useState(false);
  const passRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get("u");
    if (u) {
      setHandle(u);
      run(u);
    }
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(input: string) {
    const u = input.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//, "").split(/[/?]/)[0];
    if (!u) return;
    setState({ kind: "loading", step: 0 });
    let step = 0;
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      step = Math.min(step + 1, BOARD.length - 1);
      setState((s) => (s.kind === "loading" ? { kind: "loading", step } : s));
    }, 1400);
    try {
      const tz = -new Date().getTimezoneOffset();
      const res = await fetch(`/api/flightlog?u=${encodeURIComponent(u)}&tz=${tz}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Something went wrong. Try again.");
      if (json.manual) {
        setState({ kind: "manual", handle: u, note: json.error });
        return;
      }
      setState({ kind: "done", log: json });
      history.replaceState(null, "", `?u=${encodeURIComponent(json.handle)}`);
      if (window.innerWidth < 1080) {
        requestAnimationFrame(() =>
          document.querySelector(".hero-pass")?.scrollIntoView({ behavior: "smooth", block: "start" }),
        );
      }
    } catch (e: any) {
      setState({ kind: "error", message: e.message || "Something went wrong. Try again." });
    } finally {
      if (timer.current) clearInterval(timer.current);
    }
  }

  async function renderPng(): Promise<Blob | null> {
    if (!passRef.current) return null;
    await document.fonts.ready;
    return toBlob(passRef.current, { pixelRatio: 2, cacheBust: true, backgroundColor: "#96EEBB" });
  }

  async function download() {
    if (state.kind !== "done") return;
    setSaving(true);
    try {
      const blob = await renderPng();
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `flight-log-${state.log.handle}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    if (state.kind !== "done") return;
    const log = state.log;
    const text = `my ${log.year} on X, logged like a flight.\n\npilot rank: ${log.rank.title.toLowerCase()}.\n\nget yours: ${SITE}\n\nbuilt by @callmeveteran_`;
    try {
      const blob = await renderPng();
      const file = blob && new File([blob], `flight-log-${log.handle}.png`, { type: "image/png" });
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    } catch {
      /* fall through to the post composer */
    }
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  const loading = state.kind === "loading";

  return (
    <main className="page">
      <section className="hero">
        <div className="hero-copy">
          <h1>Your 2026 on X, logged like a flight.</h1>
          <p className="lede">
            Type your handle and get your year as a pilot&apos;s boarding pass: your rank, how far you flew, your
            highest post and the co-pilots who flew with you.
          </p>

          <form
            className="board"
            onSubmit={(e) => {
              e.preventDefault();
              run(handle);
            }}
          >
            <label htmlFor="handle" className="board-label">
              Your X handle
            </label>
            <div className="board-row">
              <span className="at" aria-hidden>
                @
              </span>
              <input
                id="handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="callmeveteran_"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={40}
              />
              <button type="submit" disabled={loading || !handle.trim()}>
                {loading ? "Taxiing…" : "Print my pass"}
              </button>
            </div>
            <p className="fine">Public accounts only. No login, no wallet, nothing to pay.</p>
          </form>

          {state.kind === "loading" && (
            <ol className="tower" aria-live="polite">
              {BOARD.slice(0, state.step + 1).map((line, i) => (
                <li key={line} className={i === state.step ? "now" : "done"}>
                  {line}
                </li>
              ))}
            </ol>
          )}
          {state.kind === "manual" && (
            <ManualForm
              handle={state.handle}
              note={state.note}
              onSubmit={(m) => {
                const log = buildManualLog(m, 2026);
                setState({ kind: "done", log });
                if (window.innerWidth < 1080) {
                  requestAnimationFrame(() =>
                    document.querySelector(".hero-pass")?.scrollIntoView({ behavior: "smooth", block: "start" }),
                  );
                }
              }}
            />
          )}
          {state.kind === "error" && (
            <p className="error" role="alert">
              {state.message}
            </p>
          )}
        </div>

        <div className="hero-pass">
          {state.kind === "done" ? (
            <>
              <div className="pass-wrap">
                <Pass ref={passRef} log={state.log} />
              </div>
              <div className="actions">
                <button onClick={download} disabled={saving}>
                  {saving ? "Saving…" : "Download image"}
                </button>
                <button className="ghost" onClick={share}>
                  Share on X
                </button>
              </div>
              {state.log.mock && (
                <p className="fine">This is sample data. Real stats switch on once the data key is added.</p>
              )}
              {state.log.approximate && !state.log.mock && (
                <p className="fine">Numbers marked ~ are estimated from a sample of your posts.</p>
              )}
            </>
          ) : (
            <div className="placeholder" aria-hidden>
              <div className="ph-pass">
                <span>Flight Log 2026</span>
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
        <span>Not affiliated with X Corp.</span>
        <span>
          Want your account left out?{" "}
          <a href="https://x.com/callmeveteran_" target="_blank" rel="noopener">
            Send a DM
          </a>
        </span>
      </footer>
    </main>
  );
}

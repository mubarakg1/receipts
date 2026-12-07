import { NextRequest, NextResponse } from "next/server";
import { parseWallets, sampleReceipt, type Receipt } from "@/lib/receipts";
import {
  EVM_CHAINS,
  alchemyYear,
  buildReceipt,
  contractName,
  evmYear,
  prices,
  resolveName,
  solanaYear,
  type Flow,
  type Mint,
  type Tx,
  debugLog,
  setDebug,
  setDeadline,
} from "@/lib/chaindata";

export const runtime = "nodejs";
export const maxDuration = 60;

const YEAR = Number(process.env.RECEIPT_YEAR || 2026);
const START = Math.floor(Date.UTC(YEAR, 0, 1) / 1000);
const END = Math.floor(Date.UTC(YEAR + 1, 0, 1) / 1000);
const TTL = 24 * 60 * 60 * 1000;

type Raw = { txs: Tx[]; mints: Mint[]; flows: Flow[]; own: string[]; appNames: Record<string, string>; walletCount: number };
const cache = new Map<string, { at: number; raw: Raw }>();
const inflight = new Map<string, Promise<Raw>>();

// Free-tier budget guards (per server instance).
const DAILY = Number(process.env.DAILY_LOOKUPS || 150);
let day = "";
let used = 0;
const hits = new Map<string, number[]>();

function receiptNo(key: string) {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return String(100000 + (h % 900000));
}

async function load(wallets: { value: string; kind: "evm" | "solana" | "name" }[], budgetMs?: number): Promise<Raw> {
  setDeadline(budgetMs || Number(process.env.LOOKUP_BUDGET_MS || 40000));
  // Resolve ENS / .sol names to addresses first.
  const resolved = (
    await Promise.all(wallets.map((w) => (w.kind === "name" ? resolveName(w.value) : Promise.resolve(w))))
  ).filter(Boolean) as { value: string; kind: "evm" | "solana" }[];
  const unique = [...new Map(resolved.map((w) => [w.kind === "evm" ? w.value.toLowerCase() : w.value, w])).values()];
  if (!unique.length) throw new Error("names");

  const jobs: Promise<{ txs: Tx[]; mints: Mint[]; flows?: Flow[] }>[] = [];
  for (const w of unique) {
    if (w.kind === "solana") {
      jobs.push(process.env.HELIUS_API_KEY ? solanaYear(w.value, START, END) : Promise.resolve({ txs: [], mints: [] }));
    } else {
      for (const chain of EVM_CHAINS) {
        const run =
          chain.via === "alchemy"
            ? process.env.ALCHEMY_API_KEY
              ? alchemyYear(w.value, chain, START, END)
              : null
            : process.env.BLOCKSCOUT_API_KEY
              ? evmYear(w.value, chain, START, END)
              : null;
        if (!run) continue;
        // One chain failing should never sink the whole receipt.
        jobs.push(
          run.catch((e) => {
            if (String(e?.message).startsWith("auth:")) throw e; // a bad key must not look like "no activity"
            return { txs: [], mints: [] };
          }),
        );
      }
    }
  }
  const parts = await Promise.all(jobs);
  const txs = parts.flatMap((p) => p.txs);
  const mints = parts.flatMap((p) => p.mints);
  const flows = parts.flatMap((p) => p.flows || []);
  const own = unique.map((w) => (w.kind === "evm" ? w.value.toLowerCase() : w.value));

  // Name the most-used EVM contract.
  const counts = new Map<string, number>();
  for (const t of txs) if (t.app) counts.set(`${t.chain}:${t.app}`, (counts.get(`${t.chain}:${t.app}`) || 0) + 1);
  // Name the three most-used contracts; the receipt shows the busiest one that has a real name.
  const appNames: Record<string, string> = {};
  const topKeys = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  await Promise.all(
    topKeys.map(async (key) => {
      const [chainId, addr] = key.split(":");
      const chain = EVM_CHAINS.find((c) => c.id === chainId);
      if (chain && addr.startsWith("0x")) {
        const name = await contractName(chain.chainId, addr);
        if (name) appNames[key] = name;
      }
    }),
  );
  return { txs, mints, flows, own, appNames, walletCount: unique.length };
}

async function handle(req: NextRequest, list: string, tzRaw: unknown, budgetMs?: number) {
  const tz = Math.max(-840, Math.min(840, Number(tzRaw) || 0));
  const wallets = parseWallets(list);
  if (!wallets.length) {
    return NextResponse.json({ error: "Paste at least one EVM or Solana wallet, or an ENS / .sol name." }, { status: 400 });
  }

  if (process.env.DEMO === "1" || (!process.env.BLOCKSCOUT_API_KEY && !process.env.HELIUS_API_KEY && !process.env.ALCHEMY_API_KEY)) {
    return NextResponse.json(sampleReceipt(wallets, YEAR));
  }

  const key = wallets
    .map((w) => (w.kind === "solana" ? w.value : w.value.toLowerCase()))
    .sort()
    .join("|");

  try {
    let entry = cache.get(key);
    if (!entry || Date.now() - entry.at > TTL) {
      const today = new Date().toISOString().slice(0, 10);
      if (today !== day) {
        day = today;
        used = 0;
      }
      if (used >= DAILY) {
        return NextResponse.json(
          { error: "Today's free lookups are all used up. Come back tomorrow, your receipts aren't going anywhere." },
          { status: 429 },
        );
      }
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
      const recent = (hits.get(ip) || []).filter((t) => Date.now() - t < 60 * 60 * 1000);
      if (recent.length >= Number(process.env.LOOKUPS_PER_HOUR || 8)) {
        return NextResponse.json({ error: "Too many lookups from your connection. Try again in a bit." }, { status: 429 });
      }
      hits.set(ip, [...recent, Date.now()]);

      let p = inflight.get(key);
      if (!p) {
        used++;
        p = load(wallets, budgetMs);
        inflight.set(key, p);
      }
      try {
        entry = { at: Date.now(), raw: await p };
      } finally {
        inflight.delete(key);
      }
      cache.set(key, entry);
    }

    const { raw } = entry;
    if (!raw.txs.length) {
      return NextResponse.json(
        { error: `No transactions signed by these wallets in ${YEAR}. Double-check the addresses, or add the wallets you actually used.` },
        { status: 404 },
      );
    }
    const receipt: Receipt = buildReceipt({
      year: YEAR,
      walletCount: raw.walletCount,
      txs: raw.txs,
      mints: raw.mints,
      prices: await prices(),
      appNames: raw.appNames,
      flows: raw.flows,
      ownWallets: new Set(raw.own),
      tzOffsetMinutes: tz,
      receiptNo: receiptNo(key),
    });
    return NextResponse.json(receipt);
  } catch (e: any) {
    if (e?.message === "names") {
      return NextResponse.json({ error: "We couldn't find the wallets behind those names. Try pasting the addresses." }, { status: 404 });
    }
    if (String(e?.message).startsWith("auth:")) {
      console.error("data provider rejected the API key", e?.message);
      return NextResponse.json({ error: "The site's data key was rejected. The owner needs to fix it." }, { status: 503 });
    }
    console.error("receipt lookup failed", e);
    return NextResponse.json(
      { error: "The chain is busy right now. Give it a minute and try again." },
      { status: 502 },
    );
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const list = Array.isArray(body?.wallets) ? body.wallets.join("\n") : String(body?.wallets || "");
  return handle(req, list, body?.tz);
}

// GET ?w=addr1,addr2&tz=60 — handy for testing a deployment from a browser.
// Off by default, so wallet addresses never land in URL logs on the live site.
export async function GET(req: NextRequest) {
  if (process.env.ALLOW_GET_TEST !== "1") return NextResponse.json({ error: "Use POST." }, { status: 405 });
  if (req.nextUrl.searchParams.get("debug") === "1") {
    // Runs the lookup fresh and returns the raw service replies instead of a receipt.
    setDebug(true);
    try {
      const wallets = parseWallets(req.nextUrl.searchParams.get("w") || "");
      const t0 = Date.now();
      const budget = Number(req.nextUrl.searchParams.get("budget")) || undefined;
      const raw = await load(wallets, budget);
      return NextResponse.json({
        ms: Date.now() - t0,
        txs: raw.txs.length,
        mints: raw.mints.length,
        calls: debugLog.map((c) => ({ ...c, body: c.body.slice(0, 160) })),
      });
    } catch (e: any) {
      return NextResponse.json({ error: String(e?.message || e), calls: debugLog });
    } finally {
      setDebug(false);
    }
  }
  const budget = Number(req.nextUrl.searchParams.get("budget")) || undefined;
  return handle(req, req.nextUrl.searchParams.get("w") || "", req.nextUrl.searchParams.get("tz"), budget);
}

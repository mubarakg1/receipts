/* Pulls a year of real onchain activity for a set of wallets and turns it into a Receipt.
   EVM chains: Blockscout PRO API (Etherscan-compatible routes). Solana: Helius Parsed Events. */
import { CHAIN_NAMES, MONTHS, pickPersona, type ChainId, type Receipt, type WalletKind } from "./receipts";

/* Blockscout's free plan covers Ethereum, Arbitrum and Optimism; Base and Polygon need its paid plan,
   so those two come from Alchemy's free tier instead. BNB is left out: neither free source gives timestamps for it. */
export const EVM_CHAINS: { id: ChainId; chainId: number; native: PriceKey; via: "blockscout" | "alchemy"; slug?: string }[] = [
  { id: "ethereum", chainId: 1, native: "eth", via: "blockscout" },
  { id: "base", chainId: 8453, native: "eth", via: "alchemy", slug: "base-mainnet" },
  { id: "arbitrum", chainId: 42161, native: "eth", via: "blockscout" },
  { id: "optimism", chainId: 10, native: "eth", via: "blockscout" },
  { id: "polygon", chainId: 137, native: "pol", via: "alchemy", slug: "polygon-mainnet" },
];

/** Well-known contracts, so the "app you couldn't leave" reads as a name instead of an address. */
export const KNOWN_APPS: Record<string, string> = {
  "0x3fc91a3afd70395cd496c647d5a6cc9d4b2b7fad": "Uniswap",
  "0x7a250d5630b4cf539739df2c5dacb4c659f2488d": "Uniswap",
  "0xe592427a0aece92de3edee1f18e0157c05861564": "Uniswap",
  "0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45": "Uniswap",
  "0x66a9893cc07d91d95644aedd05d03f95e1dba8af": "Uniswap",
  "0x6ff5693b99212da76ad316178a184ab56d299b43": "Uniswap",
  "0x0000000000000068f116a894984e2db1123eb395": "OpenSea",
  "0x00000000000000adc04c56bf30ac9d3c0aaf14dc": "OpenSea",
  "0xcf77a3ba9a5ca399b7c97c74d54e5b1beb874e43": "Aerodrome",
  "0x111111125421ca6dc452d289314280a0f8842a65": "1inch",
  "0xdef1c0ded9bec7f1a1670819833240f027b25eff": "0x / Matcha",
};

type PriceKey = "eth" | "pol" | "bnb" | "sol";
const ZERO = "0x0000000000000000000000000000000000000000";

/** One normalised transaction sent by one of the wallets. */
export interface Tx {
  chain: ChainId;
  ts: number; // unix seconds
  feeNative: number; // in whole coins
  app: string | null; // contract address (EVM) or protocol/program name (Solana)
}

export interface Mint {
  chain: ChainId;
  ts: number;
  name: string;
}

export class FetchError extends Error {}

/** Strips spaces, line breaks and a pasted "?api-key=" URL down to the bare key. */
export function cleanKey(v: string | undefined): string {
  const s = (v || "").replace(/\s+/g, "");
  const m = /api-?key=([^&]+)/i.exec(s);
  return m ? m[1] : s;
}

/* ---------- small helpers ---------- */

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Keeps Blockscout under its free 5 requests/second. */
let lastCall = 0;
async function throttle(minGapMs = 220) {
  const now = Date.now();
  const wait = Math.max(0, lastCall + minGapMs - now);
  lastCall = now + wait;
  if (wait) await sleep(wait);
}

/** Raw replies from the data services, collected only when debugging a deployment. */
export const debugLog: { url: string; status: number; body: string }[] = [];
export let debugOn = false;
export function setDebug(on: boolean) {
  debugOn = on;
  debugLog.length = 0;
}

/** Wall-clock budget for one lookup, so a huge wallet can't run past the server's time limit. */
let deadline = Infinity;
export function setDeadline(msFromNow: number) {
  deadline = Date.now() + msFromNow;
}
export const outOfTime = () => Date.now() > deadline;

async function getJson(url: string, init?: RequestInit, attempt = 0): Promise<any> {
  if (outOfTime()) throw new FetchError("timeout");
  const left = Math.max(1000, Math.min(15000, deadline - Date.now()));
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(left) });
  if (debugOn) {
    const text = await res.clone().text();
    debugLog.push({
      url: url.replace(/(apikey|api-key)=[^&]+/g, "$1=***"),
      status: res.status,
      body: (init?.body ? `REQ ${String(init.body).slice(0, 300)} | RES ` : "") + text.slice(0, 700),
    });
  }
  if ((res.status === 429 || res.status >= 500) && attempt < 2) {
    await sleep(800 * (attempt + 1));
    return getJson(url, init, attempt + 1);
  }
  if (res.status === 401 || res.status === 403) throw new FetchError(`auth:${new URL(url).host}`);
  if (!res.ok) throw new FetchError(`${res.status} from ${new URL(url).host}`);
  return res.json();
}

/* ---------- names ---------- */

export async function resolveName(name: string): Promise<{ value: string; kind: WalletKind } | null> {
  try {
    if (name.toLowerCase().endsWith(".eth")) {
      const j = await getJson(`https://api.ensdata.net/${encodeURIComponent(name.toLowerCase())}`);
      return /^0x[a-fA-F0-9]{40}$/.test(j?.address || "") ? { value: j.address, kind: "evm" } : null;
    }
    if (name.toLowerCase().endsWith(".sol")) {
      const j = await getJson(`https://sns-sdk-proxy.bonfida.workers.dev/resolve/${encodeURIComponent(name.slice(0, -4))}`);
      return j?.s === "ok" && typeof j.result === "string" ? { value: j.result, kind: "solana" } : null;
    }
  } catch {
    /* unresolvable names are skipped */
  }
  return null;
}

/* ---------- prices ---------- */

let priceCache: { at: number; p: Record<PriceKey, number> } | null = null;
// Rough fallbacks so a price outage never blocks a receipt; refreshed from CoinGecko when reachable.
const FALLBACK: Record<PriceKey, number> = { eth: 2700, pol: 0.25, bnb: 600, sol: 150 };

export async function prices(): Promise<Record<PriceKey, number>> {
  if (priceCache && Date.now() - priceCache.at < 60 * 60 * 1000) return priceCache.p;
  try {
    const j = await getJson(
      "https://api.coingecko.com/api/v3/simple/price?ids=ethereum,binancecoin,polygon-ecosystem-token,solana&vs_currencies=usd",
    );
    const p = {
      eth: j.ethereum?.usd ?? FALLBACK.eth,
      bnb: j.binancecoin?.usd ?? FALLBACK.bnb,
      pol: j["polygon-ecosystem-token"]?.usd ?? FALLBACK.pol,
      sol: j.solana?.usd ?? FALLBACK.sol,
    };
    priceCache = { at: Date.now(), p };
    return p;
  } catch {
    return FALLBACK;
  }
}

/* ---------- EVM via Blockscout ---------- */

function bsUrl(chainId: number, params: Record<string, string>) {
  const key = cleanKey(process.env.BLOCKSCOUT_API_KEY);
  return `https://api.blockscout.com/v2/api?${new URLSearchParams({ chain_id: String(chainId), ...params, apikey: key })}`;
}

async function bs(chainId: number, params: Record<string, string>): Promise<any[]> {
  await throttle();
  const j = await getJson(bsUrl(chainId, params));
  // Etherscan-style: status "0" with "No transactions found" is an empty result, not an error.
  if (Array.isArray(j?.result)) return j.result;
  return [];
}

const MAX_TX_PAGES = Number(process.env.MAX_TX_PAGES || 3);

export async function evmYear(address: string, chain: (typeof EVM_CHAINS)[number], start: number, end: number) {
  const txs: Tx[] = [];
  const sentHashes = new Set<string>();
  const me = address.toLowerCase();
  for (let page = 1; page <= MAX_TX_PAGES; page++) {
    if (page > 1 && outOfTime()) break;
    const rows = await bs(chain.chainId, {
      module: "account",
      action: "txlist",
      address,
      filter_by: "from",
      start_timestamp: String(start),
      end_timestamp: String(end),
      sort: "desc",
      page: String(page),
      offset: "1000",
    });
    for (const r of rows) {
      const ts = Number(r.timeStamp);
      if (!(ts >= start && ts < end) || String(r.from).toLowerCase() !== me) continue;
      const fee = (Number(r.gasUsed) * Number(r.gasPrice)) / 1e18;
      const isCall = r.input && r.input !== "0x" && r.to;
      txs.push({ chain: chain.id, ts, feeNative: isFinite(fee) ? fee : 0, app: isCall ? String(r.to).toLowerCase() : null });
      if (r.hash) sentHashes.add(String(r.hash).toLowerCase());
    }
    if (rows.length < 1000) break;
  }

  const mints: Mint[] = [];
  if (txs.length && !outOfTime()) {
    for (const action of ["tokennfttx", "token1155tx"]) {
      const rows = await bs(chain.chainId, {
        module: "account",
        action,
        address,
        sort: "desc",
        page: "1",
        offset: "500",
      }).catch(() => []);
      for (const r of rows) {
        const ts = Number(r.timeStamp);
        if (!(ts >= start && ts < end)) continue;
        // A real mint is one this wallet paid for; NFTs minted *into* it by others (spam airdrops) don't count.
        const mine = !r.hash || sentHashes.has(String(r.hash).toLowerCase());
        if (String(r.from).toLowerCase() === ZERO && String(r.to).toLowerCase() === me && mine) {
          const id = r.tokenID ? ` #${String(r.tokenID).slice(0, 8)}` : "";
          mints.push({ chain: chain.id, ts, name: `${r.tokenName || r.tokenSymbol || "Unnamed NFT"}${id}` });
        }
      }
    }
  }
  return { txs, mints };
}

/* ---------- Base and Polygon via Alchemy ---------- */

const MAX_ALCHEMY_PAGES = Number(process.env.MAX_ALCHEMY_PAGES || 3);
const MAX_RECEIPTS = Number(process.env.MAX_RECEIPTS || 400);

function alchemyUrl(slug: string) {
  return `https://${slug}.g.alchemy.com/v2/${cleanKey(process.env.ALCHEMY_API_KEY)}`;
}

async function rpc(slug: string, body: unknown) {
  return getJson(alchemyUrl(slug), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function transfers(slug: string, params: Record<string, unknown>, start: number) {
  const out: any[] = [];
  let pageKey: string | undefined;
  for (let page = 0; page < MAX_ALCHEMY_PAGES; page++) {
    if (page > 0 && outOfTime()) break;
    const j = await rpc(slug, {
      id: 1,
      jsonrpc: "2.0",
      method: "alchemy_getAssetTransfers",
      params: [{ fromBlock: "0x0", toBlock: "latest", withMetadata: true, order: "desc", maxCount: "0x3e8", ...params, ...(pageKey ? { pageKey } : {}) }],
    });
    if (j?.error) throw new FetchError(`alchemy: ${j.error.message || "error"}`);
    const rows: any[] = j?.result?.transfers || [];
    out.push(...rows);
    pageKey = j?.result?.pageKey;
    const oldest = rows.length ? Date.parse(rows[rows.length - 1]?.metadata?.blockTimestamp) / 1000 : 0;
    if (!pageKey || oldest < start) break; // newest-first, so once we pass Jan 1 we're done
  }
  return out;
}

export async function alchemyYear(address: string, chain: (typeof EVM_CHAINS)[number], start: number, end: number) {
  const slug = chain.slug!;
  const me = address.toLowerCase();
  const sent = await transfers(slug, { fromAddress: address, category: ["external"], excludeZeroValue: false }, start);

  // One transfer row per transaction hash, inside the year.
  const byHash = new Map<string, { ts: number; to: string | null; value: number }>();
  for (const r of sent) {
    const ts = Math.floor(Date.parse(r?.metadata?.blockTimestamp) / 1000);
    if (!(ts >= start && ts < end) || String(r.from).toLowerCase() !== me || byHash.has(r.hash)) continue;
    byHash.set(r.hash, { ts, to: r.to ? String(r.to).toLowerCase() : null, value: Number(r.value || 0) });
  }

  // Gas: read receipts (batched) for up to MAX_RECEIPTS transactions, average the rest.
  const hashes = [...byHash.keys()];
  const fees = new Map<string, number>();
  const sample = hashes.slice(0, MAX_RECEIPTS);
  for (let i = 0; i < sample.length && !outOfTime(); i += 100) {
    const batch = sample.slice(i, i + 100).map((h, k) => ({ id: k, jsonrpc: "2.0", method: "eth_getTransactionReceipt", params: [h] }));
    const res = await rpc(slug, batch).catch(() => []);
    for (const item of Array.isArray(res) ? res : []) {
      const rc = item?.result;
      if (!rc?.transactionHash) continue;
      const wei =
        BigInt(rc.gasUsed || "0x0") * BigInt(rc.effectiveGasPrice || "0x0") + BigInt(rc.l1Fee || "0x0");
      fees.set(rc.transactionHash, Number(wei) / 1e18);
    }
  }
  const avgFee = fees.size ? [...fees.values()].reduce((a, b) => a + b, 0) / fees.size : 0;

  const txs: Tx[] = hashes.map((h) => {
    const t = byHash.get(h)!;
    // A zero-value call is almost always an app interaction; a value transfer may just be a payment.
    const app = t.to && (t.value === 0 || KNOWN_APPS[t.to]) ? t.to : null;
    return { chain: chain.id, ts: t.ts, feeNative: fees.get(h) ?? avgFee, app };
  });

  const mints: Mint[] = [];
  if (txs.length && !outOfTime()) {
    const got = await transfers(
      slug,
      { fromAddress: "0x0000000000000000000000000000000000000000", toAddress: address, category: ["erc721", "erc1155"], excludeZeroValue: false },
      start,
    ).catch(() => []);
    for (const r of got) {
      const ts = Math.floor(Date.parse(r?.metadata?.blockTimestamp) / 1000);
      if (!(ts >= start && ts < end)) continue;
      if (!byHash.has(r.hash)) continue; // minted into the wallet by someone else
      const id = r.tokenId ? ` #${BigInt(r.tokenId).toString().slice(0, 8)}` : "";
      mints.push({ chain: chain.id, ts, name: `${r.asset || "NFT"}${id}` });
    }
  }
  return { txs, mints };
}

/** Human name for the most used contract, e.g. "UniversalRouter" or "Aerodrome: Router". */
export async function contractName(chainId: number, address: string): Promise<string | null> {
  if (KNOWN_APPS[address.toLowerCase()]) return KNOWN_APPS[address.toLowerCase()];
  if (EVM_CHAINS.find((c) => c.chainId === chainId)?.via !== "blockscout") return null;
  try {
    await throttle();
    const key = cleanKey(process.env.BLOCKSCOUT_API_KEY);
    const j = await getJson(`https://api.blockscout.com/${chainId}/api/v2/addresses/${address}?apikey=${key}`);
    const tag = j?.metadata?.tags?.find((t: any) => t?.tagType === "name" || t?.tagType === "protocol")?.name;
    return tag || j?.name || null;
  } catch {
    return null;
  }
}

/* ---------- Solana via Helius Parsed Events ---------- */

const MAX_SOL_PAGES = Number(process.env.MAX_SOL_PAGES || 10);

export async function solanaYear(address: string, start: number, end: number) {
  const key = cleanKey(process.env.HELIUS_API_KEY);
  const url = `https://mainnet.helius-rpc.com/v1/parsed-events/transaction-history?api-key=${key}`;
  const txs: Tx[] = [];
  const mints: Mint[] = [];
  let paginationToken: string | undefined;

  for (let page = 0; page < MAX_SOL_PAGES; page++) {
    if (page > 0 && outOfTime()) break;
    const body: Record<string, unknown> = {
      address,
      limit: 100,
      sortOrder: "desc",
      time: { gte: start, lt: end },
    };
    if (paginationToken) body.paginationToken = paginationToken;
    if (page > 0) await sleep(400); // stay under the free plan's request rate
    let j: any;
    try {
      j = await getJson(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    } catch (e: any) {
      if (page === 0 || String(e?.message).startsWith("auth:")) throw e;
      break; // keep the pages already read
    }
    for (const item of j?.data || []) {
      const p = item?.parsed;
      if (!p || item.parserStatus !== "OK") continue;
      const ts = Number(p.blockTime);
      // Only count what this wallet signed and paid for.
      if (p.feePayer !== address) continue;
      const type = String(p.summary?.type || "").toLowerCase();
      const protocol = p.summary?.parsedData?.protocol;
      const program = (p.instructions || []).find(
        (ins: any) => ins?.programName && !/system|compute budget|token program|associated token/i.test(ins.programName),
      )?.programName;
      txs.push({ chain: "solana", ts, feeNative: Number(p.fee || 0) / 1e9, app: protocol || program || null });

      const nftIn = (p.tokenTransfers || []).find(
        (t: any) => t?.toUserAccount === address && /nonfungible/i.test(String(t?.tokenStandard || "")),
      );
      if (type.includes("mint") && nftIn) {
        mints.push({ chain: "solana", ts, name: protocol ? `${protocol} mint` : "Solana NFT" });
      }
    }
    paginationToken = j?.paginationToken;
    if (!paginationToken) break;
  }
  return { txs, mints };
}

/* ---------- turning activity into a receipt ---------- */

function pretty(name: string) {
  // "jupiter" -> "Jupiter", "UniversalRouter" stays, "magic_eden" -> "Magic Eden"
  return name
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function buildReceipt(input: {
  year: number;
  walletCount: number;
  txs: Tx[];
  mints: Mint[];
  prices: Record<PriceKey, number>;
  appNames: Record<string, string>; // contract address -> readable name
  tzOffsetMinutes: number;
  receiptNo: string;
}): Receipt {
  const { year, txs, mints, prices: px, appNames, tzOffsetMinutes } = input;
  const priceOf = (c: ChainId) =>
    c === "solana" ? px.sol : c === "polygon" ? px.pol : c === "bnb" ? px.bnb : px.eth;

  const chainCount = new Map<ChainId, number>();
  const monthCount = new Array(12).fill(0);
  const hourCount = new Array(24).fill(0);
  const appCount = new Map<string, number>();
  const days = new Set<number>();
  let gasUsd = 0;
  let priciest = 0;
  let first = Infinity;

  for (const t of txs) {
    chainCount.set(t.chain, (chainCount.get(t.chain) || 0) + 1);
    const local = new Date((t.ts + tzOffsetMinutes * 60) * 1000);
    monthCount[local.getUTCMonth()]++;
    hourCount[local.getUTCHours()]++;
    days.add(Math.floor((t.ts + tzOffsetMinutes * 60) / 86400));
    const usd = t.feeNative * priceOf(t.chain);
    gasUsd += usd;
    priciest = Math.max(priciest, usd);
    first = Math.min(first, t.ts);
    if (t.app) {
      const key = `${t.chain}:${t.app}`;
      appCount.set(key, (appCount.get(key) || 0) + 1);
    }
  }

  // Longest run of consecutive active days.
  const sorted = [...days].sort((a, b) => a - b);
  let streak = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && sorted[i] === sorted[i - 1] + 1 ? run + 1 : 1;
    streak = Math.max(streak, run);
  }

  const chains = [...chainCount.entries()]
    .map(([chain, n]) => ({ chain, txs: n }))
    .sort((a, b) => b.txs - a.txs);
  const busiest = monthCount.reduce((bi, v, i, a) => (v > a[bi] ? i : bi), 0);
  const peakHour = hourCount.reduce((bi, v, i, a) => (v > a[bi] ? i : bi), 0);

  const apps = [...appCount.entries()].sort((a, b) => b[1] - a[1]);
  const [topKey, topN] = apps[0] || ["", 0];
  const topRaw = topKey.split(":").slice(1).join(":");
  const topApp = appNames[topKey] || (topRaw.startsWith("0x") ? `${topRaw.slice(0, 6)}…${topRaw.slice(-4)}` : pretty(topRaw)) || "None";

  const bestMint = mints.length
    ? (() => {
        // The mint from the collection they minted most from reads best.
        const byName = new Map<string, Mint[]>();
        for (const m of mints) {
          const k = m.name.replace(/ #.*$/, "");
          byName.set(k, [...(byName.get(k) || []), m]);
        }
        const [, group] = [...byName.entries()].sort((a, b) => b[1].length - a[1].length)[0];
        return { name: group[0].name, chain: group[0].chain };
      })()
    : null;

  const firstDate = isFinite(first) ? new Date((first + tzOffsetMinutes * 60) * 1000) : null;

  const base = {
    year,
    walletCount: input.walletCount,
    txs: txs.length,
    busiestMonth: MONTHS[busiest],
    busiestMonthTxs: monthCount[busiest],
    chains: chains.length ? chains : [{ chain: "ethereum" as ChainId, txs: 0 }],
    gasUsd,
    priciestTxUsd: priciest,
    mints: mints.length,
    bestMint,
    apps: appCount.size,
    topApp,
    topAppTxs: topN,
    longestStreak: streak,
    firstTx: firstDate ? `${firstDate.getUTCDate()} ${MONTHS[firstDate.getUTCMonth()]}` : "never",
    peakHour,
    receiptNo: input.receiptNo,
    sample: false,
  };
  return { ...base, persona: pickPersona(base) };
}

export { CHAIN_NAMES };

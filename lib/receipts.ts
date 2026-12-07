/* Data model and sample data for "Receipts", the onchain year-in-review. */

export type ChainId = "ethereum" | "base" | "arbitrum" | "optimism" | "polygon" | "bnb" | "solana";

export const CHAIN_NAMES: Record<ChainId, string> = {
  ethereum: "Ethereum",
  base: "Base",
  arbitrum: "Arbitrum",
  optimism: "Optimism",
  polygon: "Polygon",
  bnb: "BNB Chain",
  solana: "Solana",
};

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export interface Persona {
  id: string;
  name: string;
  line: string;
}

export interface Receipt {
  year: number;
  walletCount: number;
  txs: number;
  busiestMonth: string;
  busiestMonthTxs: number;
  chains: { chain: ChainId; txs: number }[]; // sorted desc
  gasUsd: number;
  priciestTxUsd: number;
  mints: number;
  bestMint: { name: string; chain: ChainId } | null;
  apps: number;
  topApp: string;
  topAppTxs: number;
  longestStreak: number; // consecutive active days
  firstTx: string; // e.g. "4 January"
  peakHour: number; // 0-23, viewer local
  persona: Persona;
  receiptNo: string;
  moneyIn: number; // USD, native coins + official stablecoins, today's prices
  moneyOut: number;
  sample: boolean;
}

export const PERSONAS: Record<string, Persona> = {
  hopper: { id: "hopper", name: "Chain Hopper", line: "You don't have a home chain. You have a passport." },
  collector: { id: "collector", name: "Collector", line: "If it was mintable, you minted it." },
  degen: { id: "degen", name: "Full-Time Degen", line: "Sleep was optional. Signing wasn't." },
  hunter: { id: "hunter", name: "Airdrop Hunter", line: "First in every new app. Waiting on every snapshot." },
  whale: { id: "whale", name: "Gas Whale", line: "Mainnet fees never scared you." },
  diamond: { id: "diamond", name: "Diamond Hands", line: "Few moves. All of them on purpose." },
};

export function pickPersona(r: Pick<Receipt, "txs" | "chains" | "mints" | "apps" | "gasUsd">): Persona {
  if (r.txs < 40) return PERSONAS.diamond;
  if (r.chains.length >= 5) return PERSONAS.hopper;
  if (r.mints >= 25) return PERSONAS.collector;
  if (r.gasUsd >= 1500) return PERSONAS.whale;
  if (r.apps >= 60) return PERSONAS.hunter;
  return PERSONAS.degen;
}

export type WalletKind = "evm" | "solana" | "name";

/** Finds wallet addresses and ENS / .sol names in whatever was pasted. */
export function parseWallets(input: string): { value: string; kind: WalletKind }[] {
  const seen = new Set<string>();
  const out: { value: string; kind: WalletKind }[] = [];
  for (const raw of input.split(/[\s,;]+/)) {
    const v = raw.trim();
    if (!v) continue;
    let kind: WalletKind | null = null;
    if (/^0x[a-fA-F0-9]{40}$/.test(v)) kind = "evm";
    else if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v)) kind = "solana";
    else if (/^[a-z0-9-]+\.(eth|sol)$/i.test(v)) kind = "name";
    if (!kind) continue;
    const key = kind === "solana" ? v : v.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ value: v, kind });
  }
  return out.slice(0, 10);
}

function rng(seed: string) {
  let s = 2166136261;
  for (const c of seed) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    s ^= s >>> 13;
    return (s >>> 0) / 4294967296;
  };
}

const APPS = ["Uniswap", "Jupiter", "Aerodrome", "Magic Eden", "OpenSea", "Hyperliquid", "Pump.fun", "Zora", "Relay", "Aave"];
const MINTS = ["Base Day One", "Onchain Summer Pass", "Zora Orb #2211", "Mad Lads Raffle", "Farcaster OG", "Pudgy Rods #88"];

/** Deterministic sample receipt so the design can be reviewed before real data is wired in. */
export function sampleReceipt(wallets: { value: string; kind: WalletKind }[], year: number): Receipt {
  const seed = wallets.map((w) => w.value.toLowerCase()).sort().join("|") || "sample";
  const r = rng(seed);
  const pool: ChainId[] = wallets.some((w) => w.kind === "solana")
    ? ["solana", "base", "ethereum", "arbitrum", "bnb", "optimism", "polygon"]
    : ["base", "ethereum", "arbitrum", "optimism", "polygon", "bnb", "solana"];
  const chains = pool
    .slice(0, 2 + Math.floor(r() * 5))
    .map((chain, i) => ({ chain, txs: Math.floor((420 / (i + 1)) * (0.4 + r())) }))
    .sort((a, b) => b.txs - a.txs);
  const txs = chains.reduce((s, c) => s + c.txs, 0);
  const mints = Math.floor(r() * 48);
  const gasUsd = Math.round(40 + r() * 2200);
  const apps = 10 + Math.floor(r() * 90);
  const month = Math.floor(r() * 11);
  const topApp = APPS[Math.floor(r() * APPS.length)];

  const base = {
    year,
    walletCount: wallets.length,
    txs,
    busiestMonth: MONTHS[month],
    busiestMonthTxs: Math.round(txs * (0.14 + r() * 0.1)),
    chains,
    gasUsd,
    priciestTxUsd: Math.round(8 + r() * 140),
    mints,
    bestMint: mints ? { name: MINTS[Math.floor(r() * MINTS.length)], chain: chains[0].chain } : null,
    apps,
    topApp,
    topAppTxs: Math.round(txs * (0.12 + r() * 0.2)),
    longestStreak: 3 + Math.floor(r() * 40),
    firstTx: `${1 + Math.floor(r() * 9)} January`,
    peakHour: Math.floor(r() * 24),
    receiptNo: String(100000 + Math.floor(r() * 899999)),
    moneyIn: Math.round(2000 + r() * 40000),
    moneyOut: Math.round(1500 + r() * 38000),
    sample: true,
  };
  return { ...base, persona: pickPersona(base) };
}

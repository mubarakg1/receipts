import type { ChainId, ChainVisit, OnchainLog, OnchainRank } from "./onchain-types";
import { MONTHS, serialFor } from "./stats";

export const CHAIN_NAMES: Record<ChainId, string> = {
  ethereum: "Ethereum",
  base: "Base",
  arbitrum: "Arbitrum",
  optimism: "Optimism",
  polygon: "Polygon",
  bnb: "BNB Chain",
  solana: "Solana",
};

/** Three-letter "airport codes" for each chain. */
export const CHAIN_CODES: Record<ChainId, string> = {
  ethereum: "ETH",
  base: "BSE",
  arbitrum: "ARB",
  optimism: "OPT",
  polygon: "POL",
  bnb: "BNB",
  solana: "SOL",
};

/** Ink colour for each chain's passport stamp (darkened where needed so it reads on white). */
export const CHAIN_INK: Record<ChainId, string> = {
  ethereum: "#4A5FC1",
  base: "#0052FF",
  arbitrum: "#1F7FC4",
  optimism: "#E0221B",
  polygon: "#7B3FE4",
  bnb: "#B88A00",
  solana: "#8A3FFC",
};

export type WalletKind = "evm" | "solana" | "name";

/** Pulls every wallet address or ENS / .sol name out of whatever the person pasted. */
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
    const key = kind === "evm" || kind === "name" ? v.toLowerCase() : v;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ value: v, kind });
  }
  return out.slice(0, 10);
}

export function shortAddr(a: string) {
  if (/\.(eth|sol)$/i.test(a)) return a;
  return a.length > 12 ? `${a.slice(0, 5)}…${a.slice(-4)}` : a;
}

export const ONCHAIN_RANKS: Record<string, OnchainRank> = {
  hopper: {
    id: "hopper",
    title: "CHAIN HOPPER",
    tagline: "Passport full of stamps. You never stay on one chain for long.",
    destination: "More stamps. Fewer bridges gone wrong.",
  },
  collector: {
    id: "collector",
    title: "COLLECTOR",
    tagline: "You came back from every trip with a souvenir minted onchain.",
    destination: "Fewer mints, better ones.",
  },
  degen: {
    id: "degen",
    title: "DEGEN ACE",
    tagline: "Hundreds of flights, full throttle, zero hesitation.",
    destination: "Same speed. Tighter landings.",
  },
  hunter: {
    id: "hunter",
    title: "AIRDROP HUNTER",
    tagline: "Small flights to many destinations. You touch every new app first.",
    destination: "May the snapshots be kind.",
  },
  guzzler: {
    id: "guzzler",
    title: "GAS GUZZLER",
    tagline: "You pay the toll on the expensive runways and don't look back.",
    destination: "Fly Layer 2 once in a while.",
  },
  diamond: {
    id: "diamond",
    title: "DIAMOND HANDS",
    tagline: "Few flights, long holds. You let the market come to you.",
    destination: "Patience pays. Stay on course.",
  },
};

export function pickOnchainRank(x: {
  flights: number;
  chains: number;
  mints: number;
  destinations: number;
  fuelUsd: number;
}): OnchainRank {
  if (x.flights < 40) return ONCHAIN_RANKS.diamond;
  if (x.chains >= 5) return ONCHAIN_RANKS.hopper;
  if (x.mints >= 25) return ONCHAIN_RANKS.collector;
  if (x.fuelUsd >= 1500) return ONCHAIN_RANKS.guzzler;
  if (x.destinations >= 60) return ONCHAIN_RANKS.hunter;
  return ONCHAIN_RANKS.degen;
}

/* ---------- Sample data, so the design can be reviewed before any data provider is wired ---------- */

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
const MINTS = ["Base Day One", "Onchain Summer Pass", "Zora Orb #2211", "Mad Lads Raffle", "Bricktopian #418", "Farcaster OG"];

export function sampleOnchainLog(wallets: { value: string; kind: WalletKind }[], year: number): OnchainLog {
  const seed = wallets.map((w) => w.value.toLowerCase()).join("|") || "veteran";
  const r = rng(seed);
  const pool: ChainId[] = wallets.some((w) => w.kind === "solana")
    ? ["solana", "base", "ethereum", "arbitrum", "bnb", "optimism", "polygon"]
    : ["base", "ethereum", "arbitrum", "optimism", "polygon", "bnb", "solana"];
  const chainCount = 2 + Math.floor(r() * 5);
  const chains: ChainVisit[] = pool
    .slice(0, chainCount)
    .map((chain, i) => ({ chain, txs: Math.floor((400 / (i + 1)) * (0.4 + r())) }))
    .sort((a, b) => b.txs - a.txs);
  const flights = chains.reduce((s, c) => s + c.txs, 0);
  const mints = Math.floor(r() * 48);
  const fuelUsd = Math.round(40 + r() * 2200);
  const destinations = 10 + Math.floor(r() * 90);
  const topChain = chains[0].chain;

  return {
    year,
    label: wallets[0] ? shortAddr(wallets[0].value) : "veteran.eth",
    fleet: wallets.map((w) => shortAddr(w.value)),
    flights,
    chains,
    fuelUsd,
    mints,
    topMint: mints
      ? { name: MINTS[Math.floor(r() * MINTS.length)], chain: topChain, date: `${1 + Math.floor(r() * 27)} ${MONTHS[Math.floor(r() * 11)].slice(0, 3)}` }
      : null,
    favouriteDestination: APPS[Math.floor(r() * APPS.length)],
    destinations,
    peakSeason: MONTHS[Math.floor(r() * 11)],
    longestLayover: 3 + Math.floor(r() * 60),
    firstFlight: `${1 + Math.floor(r() * 9)} Jan`,
    rank: pickOnchainRank({ flights, chains: chains.length, mints, destinations, fuelUsd }),
    serial: serialFor(seed, year).replace("FL", "OC"),
    mock: true,
  };
}

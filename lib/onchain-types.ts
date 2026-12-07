export type ChainId = "ethereum" | "base" | "arbitrum" | "optimism" | "polygon" | "bnb" | "solana";

export interface ChainVisit {
  chain: ChainId;
  txs: number;
}

export interface OnchainRank {
  id: string;
  title: string;
  tagline: string;
  destination: string;
}

export interface OnchainLog {
  year: number;
  label: string; // ENS / .sol name, or shortened first wallet
  fleet: string[]; // shortened wallet addresses
  flights: number; // transactions sent
  chains: ChainVisit[]; // sorted by txs, desc
  fuelUsd: number; // gas spent in USD
  mints: number; // NFTs minted
  topMint: { name: string; chain: ChainId; date: string } | null;
  favouriteDestination: string; // most-used app/protocol
  destinations: number; // distinct contracts/apps used
  peakSeason: string;
  longestLayover: number; // longest stretch with no activity, in days
  firstFlight: string; // date of first tx of the year
  rank: OnchainRank;
  serial: string;
  mock: boolean;
}

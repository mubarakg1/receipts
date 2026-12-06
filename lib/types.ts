export type RankId =
  | "cadet"
  | "stunt"
  | "ace"
  | "wingman"
  | "night"
  | "longhaul"
  | "autopilot";

export interface Rank {
  id: RankId;
  title: string;
  tagline: string;
  destination: string;
}

export interface FlightLog {
  handle: string;
  name: string;
  avatar: string | null;
  verified: boolean;
  followers: number;
  year: number;
  approximate: boolean;
  flights: number; // posts in the year
  airMiles: number; // total views
  landings: number; // total likes received
  topPost: { text: string; views: number; likes: number; url: string } | null;
  coPilots: string[]; // handles
  peakSeason: string; // month name
  months: number[]; // 12 counts
  cruiseHour: number; // 0-23 in viewer's time zone
  callsign: string; // most used word
  replyShare: number; // 0-1
  rank: Rank;
  serial: string; // ticket number
  mock: boolean;
}

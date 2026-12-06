import type { FlightLog, Rank, RankId } from "./types";

export interface RawTweet {
  id: string;
  url?: string;
  text: string;
  createdAt: string;
  likeCount: number;
  viewCount: number;
  isReply: boolean;
  inReplyToUsername?: string;
  mentions: string[];
}

export interface RawUser {
  handle: string;
  name: string;
  avatar: string | null;
  verified: boolean;
  followers: number;
}

/** Tweets sampled for one month, plus how many we estimate were posted in it. */
export interface MonthSample {
  tweets: RawTweet[];
  estimatedTotal: number;
  exact: boolean;
}

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const RANKS: Record<RankId, Rank> = {
  cadet: {
    id: "cadet",
    title: "CADET",
    tagline: "Still in flight school. Every ace started on the runway.",
    destination: "First solo flight. Post every day and watch the gauges move.",
  },
  stunt: {
    id: "stunt",
    title: "STUNT PILOT",
    tagline: "Quiet most days, then one post that shook the whole airspace.",
    destination: "Turn the one-off loop into a flight pattern.",
  },
  ace: {
    id: "ace",
    title: "ACE",
    tagline: "When you take off, the timeline looks up.",
    destination: "Higher altitude. The sky has more room.",
  },
  wingman: {
    id: "wingman",
    title: "WINGMAN",
    tagline: "You live in the replies and keep the whole squadron flying.",
    destination: "Lead a formation of your own.",
  },
  night: {
    id: "night",
    title: "NIGHT FLYER",
    tagline: "Your best runs happen while everyone else is asleep.",
    destination: "Same hours, bigger runway.",
  },
  longhaul: {
    id: "longhaul",
    title: "LONG-HAUL",
    tagline: "No short hops. You fly full thoughts, start to finish.",
    destination: "Longer routes, more passengers on board.",
  },
  autopilot: {
    id: "autopilot",
    title: "AUTOPILOT",
    tagline: "Steady altitude, steady heading, steady posting.",
    destination: "Keep the heading. Add one bold manoeuvre.",
  },
};

const STOP = new Set(
  (
    "the a an and or but if then so to of in on at by for with from as is are was were be been being it its " +
    "this that these those i me my we our you your he she they them their his her him not no yes do does did " +
    "done have has had will would can could should just also about into out up down over more most very what " +
    "when where who why how all any some one two get got go going gonna im ive dont cant wont thats theres " +
    "here there than too only like really much many make made still even back well need want know think time " +
    "today day new now see let lets take said say says because while every after before again other same each " +
    "people thing things way good great right thanks thank lol https http amp yeah okay ok"
  ).split(" "),
);

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function serialFor(handle: string, year: number): string {
  const h = hashString(handle.toLowerCase()).toString(36).toUpperCase().padStart(6, "0").slice(0, 6);
  return `FL${String(year).slice(2)}-${h}`;
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function pickRank(input: {
  flights: number;
  avgViews: number;
  medianViews: number;
  topViews: number;
  replyShare: number;
  nightShare: number;
  avgLen: number;
}): Rank {
  const { flights, avgViews, medianViews, topViews, replyShare, nightShare, avgLen } = input;
  if (flights < 60) return RANKS.cadet;
  if (topViews >= 50_000 && topViews > Math.max(medianViews, 1) * 25) return RANKS.stunt;
  if (avgViews >= 15_000 || medianViews >= 5_000) return RANKS.ace;
  if (replyShare >= 0.6) return RANKS.wingman;
  if (nightShare >= 0.33) return RANKS.night;
  if (avgLen >= 170) return RANKS.longhaul;
  return RANKS.autopilot;
}

/**
 * Build the flight log from per-month samples.
 * tzOffsetMinutes: the viewer's offset from UTC (e.g. +60 for Lagos), used for the hour stats.
 */
export function buildFlightLog(
  user: RawUser,
  months: MonthSample[],
  topCandidates: RawTweet[],
  year: number,
  tzOffsetMinutes: number,
  mock = false,
): FlightLog {
  const all = months.flatMap((m) => m.tweets);
  const sampled = all.length;
  const flights = Math.round(months.reduce((s, m) => s + m.estimatedTotal, 0));
  const approximate = months.some((m) => !m.exact);
  const scale = sampled ? flights / sampled : 0;

  const views = all.map((t) => t.viewCount || 0);
  const airMiles = Math.round(views.reduce((a, b) => a + b, 0) * scale);
  const landings = Math.round(all.reduce((s, t) => s + (t.likeCount || 0), 0) * scale);

  const pool = [...topCandidates, ...all].filter((t) => !t.isReply || t.viewCount > 0);
  const top = pool.reduce<RawTweet | null>((best, t) => (!best || t.viewCount > best.viewCount ? t : best), null);

  const copilotCounts = new Map<string, number>();
  const self = user.handle.toLowerCase();
  for (const t of all) {
    const names = new Set<string>();
    if (t.inReplyToUsername) names.add(t.inReplyToUsername);
    for (const m of t.mentions) names.add(m);
    for (const n of names) {
      const k = n.toLowerCase();
      if (!k || k === self) continue;
      copilotCounts.set(n, (copilotCounts.get(n) || 0) + 1);
    }
  }
  const coPilots = [...copilotCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([n]) => n);

  const monthCounts = months.map((m) => Math.round(m.estimatedTotal));
  const peakIdx = monthCounts.reduce((bi, v, i, arr) => (v > arr[bi] ? i : bi), 0);

  const hours = new Array(24).fill(0);
  for (const t of all) {
    const d = new Date(t.createdAt);
    if (isNaN(d.getTime())) continue;
    const local = new Date(d.getTime() + tzOffsetMinutes * 60_000);
    hours[local.getUTCHours()]++;
  }
  const cruiseHour = hours.reduce((bi, v, i, arr) => (v > arr[bi] ? i : bi), 0);
  const night = [0, 1, 2, 3, 4].reduce((s, h) => s + hours[h], 0);
  const nightShare = sampled ? night / sampled : 0;

  const words = new Map<string, number>();
  for (const t of all) {
    const clean = t.text
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/@\w+/g, " ")
      .replace(/[^\p{L}\p{N}$#\s']/gu, " ")
      .replace(/'/g, "");
    for (const w of clean.split(/\s+/)) {
      if (w.length < 4 || STOP.has(w) || /^\d+$/.test(w)) continue;
      words.set(w, (words.get(w) || 0) + 1);
    }
  }
  const callsign = [...words.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "gm";

  const replyShare = sampled ? all.filter((t) => t.isReply).length / sampled : 0;
  const avgLen = sampled ? all.reduce((s, t) => s + t.text.length, 0) / sampled : 0;
  const avgViews = sampled ? views.reduce((a, b) => a + b, 0) / sampled : 0;

  const rank = pickRank({
    flights,
    avgViews,
    medianViews: median(views),
    topViews: top?.viewCount ?? 0,
    replyShare,
    nightShare,
    avgLen,
  });

  return {
    handle: user.handle,
    name: user.name,
    avatar: user.avatar,
    verified: user.verified,
    followers: user.followers,
    year,
    approximate,
    flights,
    airMiles,
    landings,
    topPost: top
      ? {
          text: top.text.replace(/https?:\/\/t\.co\/\S+/g, "").trim().slice(0, 140),
          views: top.viewCount,
          likes: top.likeCount,
          url: top.url || `https://x.com/${user.handle}/status/${top.id}`,
        }
      : null,
    coPilots,
    peakSeason: MONTHS[peakIdx],
    months: monthCounts,
    cruiseHour,
    callsign,
    replyShare,
    rank,
    serial: serialFor(user.handle, year),
    mock,
  };
}

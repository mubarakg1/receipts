import type { FlightLog } from "./types";
import { pickRank, serialFor } from "./stats";

export interface ManualInput {
  handle: string;
  name: string;
  photo: string | null; // data URL of an uploaded picture
  posts: number;
  views: number;
  likes: number;
  topText: string;
  topViews: number;
  peakSeason: string;
  cruiseHour: number;
  callsign: string;
  coPilots: string;
  mostlyReplies: boolean;
}

/** Builds a pass from numbers the person typed in themselves. Costs nothing to run. */
export function buildManualLog(m: ManualInput, year: number): FlightLog {
  const handle = m.handle.replace(/^@/, "").trim() || "pilot";
  const posts = Math.max(0, m.posts);
  const avgViews = posts ? m.views / posts : 0;
  const isNight = m.cruiseHour >= 0 && m.cruiseHour <= 4;

  const rank = pickRank({
    flights: posts,
    avgViews,
    medianViews: avgViews * 0.4,
    topViews: m.topViews,
    replyShare: m.mostlyReplies ? 0.7 : 0.3,
    nightShare: isNight ? 0.5 : 0,
    avgLen: 0,
  });

  return {
    handle,
    name: m.name.trim() || handle,
    avatar: m.photo,
    verified: false,
    followers: 0,
    year,
    approximate: false,
    flights: posts,
    airMiles: m.views,
    landings: m.likes,
    topPost: m.topText.trim()
      ? { text: m.topText.trim().slice(0, 140), views: m.topViews, likes: 0, url: "" }
      : null,
    coPilots: m.coPilots
      .split(/[\s,]+/)
      .map((c) => c.replace(/^@/, ""))
      .filter((c) => /^[A-Za-z0-9_]{1,15}$/.test(c))
      .slice(0, 3),
    peakSeason: m.peakSeason,
    months: [],
    cruiseHour: m.cruiseHour,
    callsign: m.callsign.trim().split(/\s+/)[0]?.slice(0, 14) || "gm",
    replyShare: m.mostlyReplies ? 0.7 : 0.3,
    rank,
    serial: serialFor(handle, year),
    mock: false,
  };
}

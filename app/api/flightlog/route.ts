import { NextRequest, NextResponse } from "next/server";
import { buildFlightLog } from "@/lib/stats";
import { getUser, getYear, LookupError } from "@/lib/xdata";
import { mockData } from "@/lib/mock";
import type { FlightLog } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const YEAR = Number(process.env.LOG_YEAR || 2026);
const TTL = 1000 * 60 * 60 * 24;
const HANDLE = /^[A-Za-z0-9_]{1,15}$/;

// Raw yearly data cached per handle (per server instance) so repeat lookups cost nothing.
const cache = new Map<string, { at: number; data: Awaited<ReturnType<typeof load>> }>();
const inflight = new Map<string, Promise<Awaited<ReturnType<typeof load>>>>();

// Daily budget: once this many fresh lookups have run today, visitors fill in their own pass instead.
const DAILY_LOOKUPS = Number(process.env.DAILY_LOOKUPS || 25);
let day = "";
let usedToday = 0;
function budgetLeft() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    usedToday = 0;
  }
  return usedToday < DAILY_LOOKUPS;
}

const MANUAL = (reason: string) =>
  NextResponse.json({ manual: true, error: reason }, { status: 200 });

// Simple per-IP limit to protect the API budget.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > Number(process.env.LOOKUPS_PER_HOUR || 12);
}

const optOut = new Set(
  (process.env.OPT_OUT || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

async function load(handle: string) {
  const user = await getUser(handle);
  const { months, top } = await getYear(user.handle, YEAR);
  return { user, months, top };
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("u") || "").trim().replace(/^@/, "");
  const tz = Math.max(-840, Math.min(840, Number(req.nextUrl.searchParams.get("tz")) || 0));

  if (!HANDLE.test(raw)) {
    return NextResponse.json({ error: "That doesn't look like an X handle." }, { status: 400 });
  }
  const key = raw.toLowerCase();
  if (optOut.has(key)) {
    return NextResponse.json({ error: "This account has opted out of flight logs." }, { status: 403 });
  }

  // Preview mode with clearly-marked sample data (only when DEMO=1).
  if (process.env.DEMO === "1") {
    const m = mockData(raw, YEAR);
    const log: FlightLog = buildFlightLog(m.user, m.months, m.top, YEAR, tz, true);
    return NextResponse.json(log);
  }

  try {
    let entry = cache.get(key);
    if (!entry || Date.now() - entry.at > TTL) {
      if (!process.env.TWITTERAPI_KEY) {
        return MANUAL("Fill in your own numbers below and your pass prints instantly.");
      }
      if (!budgetLeft()) {
        return MANUAL("Today's automatic lookups are fully booked. Fill in your numbers below and your pass prints instantly.");
      }
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
      if (limited(ip)) {
        return NextResponse.json(
          { error: "Too many lookups from your connection. Try again in a bit." },
          { status: 429 },
        );
      }
      let p = inflight.get(key);
      if (!p) {
        usedToday++;
        p = load(raw);
        inflight.set(key, p);
      }
      try {
        entry = { at: Date.now(), data: await p };
      } finally {
        inflight.delete(key);
      }
      cache.set(key, entry);
    }
    const { user, months, top } = entry.data;
    return NextResponse.json(buildFlightLog(user, months, top, YEAR, tz));
  } catch (e) {
    if (e instanceof LookupError && e.code !== "upstream") {
      return NextResponse.json({ error: e.message }, { status: 404 });
    }
    // Out of credits or the data service is down: never leave the visitor stuck.
    console.error(e);
    return MANUAL("Automatic lookup isn't available right now. Fill in your numbers below and your pass prints instantly.");
  }
}

import type { MonthSample, RawTweet, RawUser } from "./stats";

/** Deterministic sample data, used when no API key is set, so the site can be previewed for free. */
function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    s ^= s >>> 13;
    return (s >>> 0) / 4294967296;
  };
}

function seedOf(s: string) {
  let h = 7;
  for (const c of s.toLowerCase()) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return h;
}

const LINES = [
  "gm. building in public is still the cheat code",
  "new project to look at. the team is shipping fast",
  "most people quit right before the curve bends",
  "AI video is going to eat the whole content stack",
  "spent the night editing this. worth every minute",
  "the timeline is loud but the builders are quiet",
  "bitcoin will test everyone's patience this cycle",
  "consistency beats talent when talent stops showing up",
  "if you are early, act like it. stack the reps",
  "this campaign was one of the cleanest I have run",
];
// Clearly fake handles, so preview cards never pair someone with a real account.
const FRIENDS = ["sample_copilot", "demo_wingman", "test_navigator", "mock_tower", "preview_crew", "fake_radar"];

export function mockData(handle: string, year: number) {
  const r = rng(seedOf(handle));
  const level = r();
  const perMonthBase = Math.floor(20 + level * 220);
  const now = new Date();
  const months: MonthSample[] = [];
  for (let m = 0; m < 12; m++) {
    const start = Date.UTC(year, m, 1);
    const end = Math.min(Date.UTC(year, m + 1, 1), now.getTime());
    if (start >= end) {
      months.push({ tweets: [], estimatedTotal: 0, exact: true });
      continue;
    }
    const count = Math.floor(perMonthBase * (0.5 + r()));
    const sampleN = Math.min(count, 60);
    const tweets: RawTweet[] = [];
    for (let i = 0; i < sampleN; i++) {
      const isReply = r() < 0.45;
      const friend = FRIENDS[Math.floor(r() * r() * FRIENDS.length)];
      const t = start + r() * (end - start);
      const views = Math.floor(Math.pow(r(), 3) * 40000 * (0.3 + level) + 80);
      tweets.push({
        id: String(1_900_000_000_000_000_000 + Math.floor(r() * 1e15)),
        text: LINES[Math.floor(r() * LINES.length)],
        createdAt: new Date(t).toUTCString(),
        likeCount: Math.floor(views / (25 + r() * 40)),
        viewCount: views,
        isReply,
        inReplyToUsername: isReply ? friend : undefined,
        mentions: !isReply && r() < 0.2 ? [friend] : [],
      });
    }
    months.push({ tweets, estimatedTotal: count, exact: count <= 60 });
  }
  const user: RawUser = {
    handle,
    name: handle,
    avatar: null,
    verified: r() > 0.5,
    followers: Math.floor(500 + level * 30000),
  };
  return { user, months, top: [] as RawTweet[] };
}

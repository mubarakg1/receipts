import type { MonthSample, RawTweet, RawUser } from "./stats";

const BASE = "https://api.twitterapi.io/twitter";

/** Pages fetched per month (20 posts each). At 1 page a lookup costs about $0.04; raise it for more accuracy. */
const PAGES_PER_MONTH = Number(process.env.PAGES_PER_MONTH || 1);

export class LookupError extends Error {
  constructor(public code: "not_found" | "suspended" | "protected" | "upstream", message: string) {
    super(message);
  }
}

async function call(path: string, params: Record<string, string>, attempt = 0): Promise<any> {
  const key = process.env.TWITTERAPI_KEY;
  if (!key) throw new LookupError("upstream", "missing api key");
  const url = `${BASE}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { "X-API-Key": key }, cache: "no-store" });
  if ((res.status === 503 || res.status === 429) && attempt < 3) {
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    return call(path, params, attempt + 1);
  }
  if (!res.ok) throw new LookupError("upstream", `upstream ${res.status}`);
  return res.json();
}

export async function getUser(handle: string): Promise<RawUser> {
  const json = await call("/user/info", { userName: handle });
  if (json.status === "error" || !json.data) throw new LookupError("not_found", "That handle doesn't exist.");
  const d = json.data;
  if (d.unavailable) throw new LookupError("suspended", "That account is unavailable.");
  if (d.protected) throw new LookupError("protected", "That account is private. Flight logs only work for public accounts.");
  return {
    handle: d.userName || handle,
    name: d.name || handle,
    avatar: d.profilePicture ? String(d.profilePicture).replace("_normal", "_400x400") : null,
    verified: !!d.isBlueVerified,
    followers: d.followers || 0,
  };
}

function toRaw(t: any): RawTweet {
  return {
    id: String(t.id),
    url: t.url,
    text: t.text || "",
    createdAt: t.createdAt,
    likeCount: t.likeCount || 0,
    viewCount: t.viewCount || 0,
    isReply: !!t.isReply,
    inReplyToUsername: t.inReplyToUsername || undefined,
    mentions: (t.entities?.user_mentions || []).map((m: any) => m.screen_name).filter(Boolean),
  };
}

const unix = (d: Date) => String(Math.floor(d.getTime() / 1000));

async function sampleMonth(handle: string, year: number, month: number): Promise<MonthSample> {
  const start = new Date(Date.UTC(year, month, 1));
  const monthEnd = new Date(Date.UTC(year, month + 1, 1));
  const now = new Date();
  const end = monthEnd > now ? now : monthEnd;
  if (start >= end) return { tweets: [], estimatedTotal: 0, exact: true };

  const query = `from:${handle} since_time:${unix(start)} until_time:${unix(end)} -filter:retweets`;
  const tweets: RawTweet[] = [];
  let cursor = "";
  let exhausted = false;
  for (let page = 0; page < PAGES_PER_MONTH; page++) {
    const json = await call("/tweet/advanced_search", { query, queryType: "Latest", cursor });
    for (const t of json.tweets || []) tweets.push(toRaw(t));
    if (!json.has_next_page || !json.next_cursor) {
      exhausted = true;
      break;
    }
    cursor = json.next_cursor;
  }
  if (exhausted || tweets.length === 0) return { tweets, estimatedTotal: tweets.length, exact: true };

  // Not every post was read: extrapolate from the posting rate across the stretch we did read.
  const oldest = Math.min(...tweets.map((t) => new Date(t.createdAt).getTime()).filter((n) => !isNaN(n)));
  const covered = Math.max(end.getTime() - oldest, 60 * 60 * 1000);
  const span = end.getTime() - start.getTime();
  const estimatedTotal = Math.max(tweets.length, (tweets.length * span) / covered);
  return { tweets, estimatedTotal, exact: false };
}

async function pool<T>(items: (() => Promise<T>)[], limit: number): Promise<T[]> {
  const out: T[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await items[idx]();
      }
    }),
  );
  return out;
}

export async function getYear(handle: string, year: number) {
  const months = await pool(
    Array.from({ length: 12 }, (_, m) => () => sampleMonth(handle, year, m)),
    4,
  );
  const topJson = await call("/tweet/advanced_search", {
    query: `from:${handle} since_time:${unix(new Date(Date.UTC(year, 0, 1)))} until_time:${unix(
      new Date(Date.UTC(year + 1, 0, 1)),
    )} -filter:replies -filter:retweets`,
    queryType: "Top",
    cursor: "",
  }).catch(() => ({ tweets: [] }));
  const top = (topJson.tweets || []).map(toRaw);
  return { months, top };
}

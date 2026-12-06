import { NextRequest } from "next/server";

export const runtime = "nodejs";

// Re-serves X profile pictures from our own origin so the card can be exported as a PNG.
export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url") || "";
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return new Response("bad url", { status: 400 });
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "pbs.twimg.com") {
    return new Response("forbidden", { status: 403 });
  }
  const res = await fetch(parsed.toString());
  if (!res.ok) return new Response("not found", { status: 404 });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") || "image/jpeg",
      "cache-control": "public, max-age=86400",
    },
  });
}

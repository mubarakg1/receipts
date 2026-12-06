# Flight Log 2026

Your year on X, logged like a flight. Type a handle, get a boarding pass with your pilot rank, flights, air miles, co-pilots and highest altitude. Built by [@callmeveteran_](https://x.com/callmeveteran_).

## Setup

Environment variables (Vercel → Project → Settings → Environment Variables):

| Name | What it does |
| --- | --- |
| `TWITTERAPI_KEY` | Key from twitterapi.io (free $1 trial credit on sign-up). Without it, visitors fill in their own numbers, which costs nothing. |
| `NEXT_PUBLIC_SITE_URL` | Your live URL, shown on the card and in share text. |
| `PAGES_PER_MONTH` | Optional. Posts read per month = this × 20 (default 1). Higher is more accurate and costs more. |
| `DAILY_LOOKUPS` | Optional. Automatic lookups per day before the site switches to fill-it-yourself (default 25). |
| `DEMO` | Optional. Set to `1` to preview with sample data. |
| `LOOKUPS_PER_HOUR` | Optional. Fresh lookups allowed per visitor per hour (default 12). |
| `OPT_OUT` | Optional. Comma-separated handles that asked to be left out. |

Cost: with the defaults a fresh lookup reads at most ~240 posts, about $0.04 on twitterapi.io, and the daily cap keeps spending to about $1 a day. Repeat lookups are cached for 24 hours. If the key runs out of credit, the site falls back to fill-it-yourself instead of breaking.

## Develop

```
npm install
npm run dev
```

# Flight Log 2026

Your year on X, logged like a flight. Type a handle, get a boarding pass with your pilot rank, flights, air miles, co-pilots and highest altitude. Built by [@callmeveteran_](https://x.com/callmeveteran_).

## Setup

Environment variables (Vercel → Project → Settings → Environment Variables):

| Name | What it does |
| --- | --- |
| `TWITTERAPI_KEY` | Key from twitterapi.io. Without it the site runs on sample data. |
| `NEXT_PUBLIC_SITE_URL` | Your live URL, shown on the card and in share text. |
| `PAGES_PER_MONTH` | Optional. Posts read per month = this × 20 (default 3). Higher is more accurate and costs more. |
| `LOOKUPS_PER_HOUR` | Optional. Fresh lookups allowed per visitor per hour (default 12). |
| `OPT_OUT` | Optional. Comma-separated handles that asked to be left out. |

Cost: each fresh lookup reads at most ~740 posts, about $0.11 on twitterapi.io. Repeat lookups of the same handle are cached for 24 hours.

## Develop

```
npm install
npm run dev
```

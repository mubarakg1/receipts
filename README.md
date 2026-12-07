# Receipts 2026

Your onchain year in review, played as reels. Paste your wallets (EVM, Solana, ENS, .sol) and get every chain, mint and dollar of gas, ending in a shareable receipt. Built by [@callmeveteran_](https://x.com/callmeveteran_).

## Environment variables (Vercel → Project → Settings → Environment Variables)

| Name | What it does |
| --- | --- |
| `BLOCKSCOUT_API_KEY` | Free key from dev.blockscout.com (`proapi_…`). Ethereum, Arbitrum, Optimism (Base and Polygon need Blockscout's paid plan). |
| `ALCHEMY_API_KEY` | Free key from dashboard.alchemy.com. Base and Polygon. |
| `HELIUS_API_KEY` | Free key from dashboard.helius.dev. Solana. |
| `NEXT_PUBLIC_SITE_URL` | Your live URL, printed on the receipt and in share text. |
| `DAILY_LOOKUPS` | Optional. Fresh lookups per day before the site asks people to come back tomorrow (default 150). |
| `LOOKUPS_PER_HOUR` | Optional. Per visitor (default 8). |
| `DEMO` | Optional. `1` = sample data only. |
| `ALLOW_GET_TEST` | Optional. `1` turns on `GET /api/receipt?w=…` for testing. Leave off in production. |

With no keys set, the site runs on sample data.

Free-tier maths: one wallet costs roughly 8–12 Blockscout calls (20 credits each) and 1–10 Helius calls (10 credits each). Results are cached per wallet set for 24 hours.

The X edition (handle-based) lives at `/x`.

## Develop

```
npm install
npm run dev
```

# Cricket 26 Mega Auction

Single-player T20 mega auction: you vs seven strategic AI franchises. Built for Vercel with persistent auction state and bid ledger.

## Stack
Next.js App Router, React, Vercel Blob persistence.

## Local development
1. `npm install`
2. Connect a Vercel Blob store and set `BLOB_READ_WRITE_TOKEN` in `.env.local`.
3. `npm run dev`

## Auction rules
- Eight franchises, ₹150 Cr purse each
- No overseas-player limit
- Marquee-first auction order
- Nationality-based player pools
- Seven AI bidders with distinct budget and squad-building strategies
- Durable bid history and squad/purse state

The initial player roster is a starter pool and can be extended through the in-app player manager / CSV import.
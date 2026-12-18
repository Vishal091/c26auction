# Cricket 26 Mega Auction

A single-player T20 mega-auction simulator: **Vats XI vs seven strategic AI franchises**.

## Current features
- Eight franchises, each starting with ₹150 Cr.
- No overseas-player limit.
- Marquee-first auction order and nationality-filtered player pool.
- Seven AI bidding profiles with different aggression, budget discipline and role preferences.
- Bid increments: ₹20 lakh below ₹10 Cr; ₹50 lakh from ₹10 Cr onward.
- Hammer/unsold workflow, squad lists, remaining purse and bid ledger.
- Add players manually or import a CSV player register.
- Auction resumes from the prior chat state: Bumrah is live at ₹14 Cr with Hyderabad Titans leading; Vats XI's last bid was ₹13 Cr.

## Stack
- Next.js App Router + React
- Neon PostgreSQL via `@neondatabase/serverless`
- Vercel deployment target

## Database setup
1. Create a Neon PostgreSQL database.
2. Copy its pooled connection string.
3. Set `DATABASE_URL` in local `.env.local` and later in Vercel Project Settings → Environment Variables.
4. The API creates the required tables on first request. The SQL reference schema is in `db/schema.sql`.

## Local development
```bash
npm install
cp .env.example .env.local
# Set DATABASE_URL in .env.local
npm run dev
```

## Player pool
The bundled register starts with 160 seeded player entries spanning India, Australia, England, Pakistan, South Africa, New Zealand, West Indies, Sri Lanka, Bangladesh, Afghanistan, Ireland, Zimbabwe, Netherlands, Scotland and associate nations. It is a curated starter pool, not a complete or verified list of every player installed in Cricket 26. It is not a complete or verified list of every player installed in Cricket 26. Use CSV import to load or expand the exact roster you want. CSV columns:

```csv
name,country,role,tier,base,quality
Example Player,India,Batter,Domestic,0.2,75
```

Quality values and base prices are editable game-balancing estimates, not official Cricket 26 ratings.
